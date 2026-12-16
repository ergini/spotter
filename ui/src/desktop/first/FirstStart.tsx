import { useEffect, useState } from "react";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Hint, Label } from "../ui";
import { sky, message, type Permissions, type Settings } from "../bridge";
import { t } from "../i18n";
import { loadConnection, type Choice } from "../settings/connection";
import { checkAccess, readPermissions } from "../settings/permissions";
import { PermissionRows } from "../settings/SettingsPanel";
import { BrainPicker } from "./BrainPicker";
import { ExternalLink } from "../icons";
import { keyHelp } from "../logic/providers.js";

const steps = ["Pick a brain", "Give access", "Try it"];

// Three short screens. Nothing is saved until the first screen's Continue, and
// nothing listens or captures until the person asks.
export function FirstStart({ settings, onDone, onSaved }: { settings: Settings; onDone: () => void; onSaved: (next: Settings) => void }) {
  const [step, setStep] = useState(0);
  const [brain, setBrain] = useState<string>("");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [local, setLocal] = useState<{ ollama?: string; speech?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState("");
  const [perms, setPerms] = useState<Permissions | null>(null);
  const [checking, setChecking] = useState(false);
  const [command, setCommand] = useState("label Hello");
  const [ran, setRan] = useState(false);

  const cred = brain ? settings.credentials[brain] : undefined;
  const keyNeeded = brain === "gemini" || brain === "openrouter";
  const ready =
    brain === "gemini" || brain === "openrouter"
      ? !!key.trim() || !!cred?.saved || !!cred?.env
      : !!model;

  function pick(id: string) {
    setBrain(id);
    setWarn("");
    setModel(id === "gemini" ? settings.liveModels.gemini?.[0] ?? "" : id === "openrouter" ? settings.defaults.openrouter ?? "" : "");
    setLocal(null);
  }

  async function signIn() {
    setBusy(true);
    setWarn("");
    try {
      const list: Choice[] = await loadConnection(settings, "chatgpt", { login: true }).then((r) => r.models);
      setModel(list.find((m) => m.preferred)?.id ?? list[0]?.id ?? "");
      if (!list.length) setWarn(t("Sign in to ChatGPT in the browser window, then try again."));
    } catch (e) {
      setWarn(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function checkLocal() {
    setBusy(true);
    setWarn("");
    try {
      const found = await sky.invoke("localSetup");
      setLocal(found);
      setModel(found.ollama ?? "");
    } catch (e) {
      setWarn(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function next() {
    setBusy(true);
    setWarn("");
    try {
      const saved: Settings = await sky.invoke("save", {
        provider: brain,
        model,
        language: settings.language,
        speed: "",
        localVoice: false,
        key: keyNeeded ? key.trim() : "",
        remove: false,
        preferences: settings.preferences,
        slow: settings.slow,
        shareControls: false,
        autoListen: false,
      });
      onSaved(saved);
      setStep(1);
    } catch (e) {
      setWarn(message(e));
    } finally {
      setBusy(false);
    }
  }

  // Permission state is live: it is read again when the person returns from System Settings.
  useEffect(() => {
    if (step !== 1) return;
    const refresh = () => readPermissions().then(setPerms).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 2000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [step]);

  async function checkAll() {
    setChecking(true);
    setWarn("");
    try {
      const { errors, perms: fresh } = await checkAccess(["input", "screen", "mic"], {
        platform: settings.platform,
        gnome: !!settings.gnome,
      });
      setPerms(fresh);
      if (errors.length) setWarn(errors.join(" "));
    } catch (e) {
      setWarn(message(e));
    } finally {
      setChecking(false);
    }
  }

  async function checkOne(name: string) {
    setChecking(true);
    setWarn("");
    try {
      const { errors, perms: fresh } = await checkAccess([name], { platform: settings.platform, gnome: !!settings.gnome });
      setPerms(fresh);
      if (errors.length) setWarn(errors.join(" "));
    } catch (e) {
      setWarn(message(e));
    } finally {
      setChecking(false);
    }
  }

  const accessOk = perms?.input === "ready" || perms?.input === "test";

  return (
    <div className="flex flex-col gap-4 p-4">
      <header className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t("Set up Spotter")}</h2>
          <p className="text-[12.5px] text-muted-foreground">{t("Step {n} of 3 · {name}", { n: step + 1, name: t(steps[step]) })}</p>
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          {steps.map((_, i) => (
            <span key={i} className={"h-1.5 w-6 rounded-full " + (i <= step ? "bg-primary" : "bg-border")} />
          ))}
        </div>
      </header>

      {step === 0 ? (
        <div className="flex flex-col gap-3">
          <Hint>{t("Pick what answers your requests. You can change this later in Settings.")}</Hint>
          <BrainPicker selected={brain} onPick={pick} />
          {brain === "chatgpt" ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={signIn} disabled={busy}>
                {t("Sign in with ChatGPT")} <ExternalLink />
              </Button>
              {model ? <Hint>{t("Connected to ChatGPT")}</Hint> : null}
            </div>
          ) : null}
          {brain === "ollama" ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={checkLocal} disabled={busy}>
                  {t("Check this computer")}
                </Button>
                {model ? <Hint>{t("Found {model}", { model })}</Hint> : null}
              </div>
              {local && !model ? (
                <Hint>
                  {t("No vision model found. Run this in a terminal, then check again:")}{" "}
                  <code className="font-code text-foreground">ollama pull qwen3-vl:2b-instruct</code>
                </Hint>
              ) : null}
            </div>
          ) : null}
          {keyNeeded ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="firstKey">{brain === "gemini" ? t("Google AI Studio key") : t("OpenRouter key")}</Label>
                <button
                  type="button"
                  className="ms-auto text-[13px] text-primary underline-offset-4 hover:underline"
                  onClick={() => sky.invoke("getKey", brain).catch((e) => setWarn(message(e)))}
                >
                  {t("Get a key")} <ExternalLink />
                </button>
              </div>
              <Input
                id="firstKey"
                size="lg"
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder={cred?.saved ? t("Saved in your key store") : t(keyHelp[brain] ?? "sk-…")}
              />
              <Hint>{brain === "gemini" ? t("Google receives what you ask and what's on your main screen while Spotter listens.") : t("Your prompts and screenshots go to the model you pick.")}</Hint>
            </div>
          ) : null}
          {warn ? <p role="alert" className="text-[13px] text-destructive-foreground">{warn}</p> : null}
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={onDone}>
              {t("Skip for now")}
            </Button>
            <Button className="press-next" disabled={!ready || busy} onClick={next}>
              {t("Continue")}
            </Button>
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="flex flex-col gap-3">
          <Hint>{t("Spotter needs these to point at things and to see the screen. Nothing is recorded in the background.")}</Hint>
          <PermissionRows perms={perms} platform={settings.platform} checking={checking} onCheck={checkOne} />
          <div>
            <Button variant="outline" size="sm" onClick={checkAll} disabled={checking}>
              {t("Check all")}
            </Button>
          </div>
          {warn ? <p role="alert" className="text-[13px] leading-snug text-destructive-foreground">{warn}</p> : null}
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={() => setStep(0)}>
              {t("Back")}
            </Button>
            <div className="flex items-center gap-2">
              {!accessOk ? (
                <Button variant="ghost" onClick={() => setStep(2)}>
                  {t("Later")}
                </Button>
              ) : null}
              <Button className="press-next" onClick={() => setStep(2)}>
                {t("Continue")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-3">
          <Hint>{t("Try it. No key is needed. Type this and press Enter.")}</Hint>
          <div className="flex items-center gap-2">
            <Input
              size="lg"
              aria-label={t("Command")}
              value={command}
              dir="auto"
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && command.trim()) {
                  sky.send("command", command);
                  setRan(true);
                }
              }}
            />
            <Button
              variant="outline"
              disabled={!command.trim()}
              onClick={() => {
                sky.send("command", command);
                setRan(true);
              }}
            >
              {t("Run")}
            </Button>
          </div>
          <Hint>
            {ran
              ? t("If a label appeared on your screen, Spotter works here. Try “scroll down” next.")
              : t("Spotter puts a label on the screen where you can see it.")}
          </Hint>
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={() => setStep(1)}>
              {t("Back")}
            </Button>
            <Button className="press-next" onClick={onDone}>
              {t("Done")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
