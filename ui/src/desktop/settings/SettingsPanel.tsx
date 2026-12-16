import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Checkbox } from "@/ui/checkbox";
import { Switch } from "@/ui/switch";
import { Kbd } from "@/ui/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/ui/segmented-control";
import { Textarea } from "@/ui/textarea";
import { Hint, Label, Section, Select } from "../ui";
import { sky, message, type Permissions, type Settings } from "../bridge";
import { t } from "../i18n";
import { names, descriptions, localProviders, keyHelp, usesWhisper, canSpeak, gatewayProviders } from "../logic/providers.js";
import { actionLabel, isReady, stateLabel } from "../logic/permissions.js";
import { checkAccess, readPermissions, tested } from "./permissions";
import { loadConnection, savePayload, keyMissing, type Choice, type Form } from "./connection";
import { BrainPicker } from "../first/BrainPicker";
import { ExternalLink, Power } from "../icons";

type Tab = "connection" | "permissions" | "preferences" | "about";
const tabs: [Tab, string][] = [
  ["connection", "Connection"],
  ["permissions", "Permissions"],
  ["preferences", "Preferences"],
  ["about", "About"],
];

const providerGroups: [string | null, string[]][] = [
  [null, ["chatgpt", "gemini", "routerlive", "api", "openrouter", "trustedrouter", "vercel", "deepseek", "custom"]],
  ["On this computer", ["studio", "ollama", "minicpm"]],
];

// Models can be typed in for these connections when the list does not have them.
const typedModels = ["ollama", "api", ...gatewayProviders];

export function SettingsPanel({
  settings,
  onSaved,
  onClose,
  reconnect = false,
  progress = "",
}: {
  settings: Settings;
  progress?: string;
  onSaved: (next: Settings) => void;
  onClose: () => void;
  reconnect?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("connection");
  const [picking, setPicking] = useState(false);
  const [warn, setWarn] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Form>(() => ({
    provider: settings.provider,
    model: settings.models[settings.provider] ?? "",
    baseUrl: settings.customBaseUrl ?? settings.credentials.custom?.envBaseUrl ?? "",
    key: "",
    remove: false,
    localVoice: !!settings.localVoice,
    language: settings.language,
    speed: settings.speed ?? "",
    preferences: settings.preferences,
    slow: settings.slow,
    shareControls: settings.shareControls,
    autoListen: settings.autoListen,
  }));
  const [choices, setChoices] = useState<Choice[]>([]);
  const [typing, setTyping] = useState(false);
  const [localSpeech, setLocalSpeech] = useState(false);
  const [loading, setLoading] = useState(false);
  const [account, setAccount] = useState("");
  const [loginNeeded, setLoginNeeded] = useState(false);
  const [loadWarn, setLoadWarn] = useState("");
  const [remove, setRemove] = useState(false);
  const [perms, setPerms] = useState<Permissions | null>(null);
  const [checking, setChecking] = useState(false);
  const [updateText, setUpdateText] = useState("");
  const generation = useRef(0);

  const { provider } = form;
  const chatWhisper = provider === "chatgpt" && form.localVoice;
  const ctx = { platform: settings.platform, gnome: !!settings.gnome };
  const credential = settings.credentials[provider];
  const isCustom = provider === "custom";
  const language = settings.languages.find((l) => l.id === form.language);
  const listed = choices.find((m) => m.id === form.model);
  const speaks = canSpeak({
    provider,
    chatWhisper,
    localSpeech,
    modelHasAudio: !!listed?.audio,
    languageWhisper: language?.whisper,
    modelListed: !!listed,
  });
  const tiers = provider === "chatgpt" ? listed?.tiers : undefined;
  const ctxRef = useRef({ chatWhisper, reconnect, settings });
  ctxRef.current = { chatWhisper, reconnect, settings };

  // Each connection loads its own models. A stale answer never overwrites a newer one.
  useEffect(() => {
    const ticket = ++generation.current;
    const { chatWhisper: cw, reconnect: rc, settings: s } = ctxRef.current;
    setLoading(true);
    setLoadWarn("");
    setTyping(false);
    loadConnection(s, provider, { chatWhisper: cw, detect: rc && provider === s.provider })
      .then((r) => {
        if (ticket !== generation.current) return;
        if (r.fallback) {
          setForm((f) => ({ ...f, provider: r.fallback! }));
          return;
        }
        setChoices(r.models);
        setLocalSpeech(r.localSpeech);
        setLoadWarn(r.warn);
        setLoginNeeded(r.loginNeeded);
        setAccount(r.account);
        setForm((f) => {
          const saved = f.model;
          const inList = r.models.some((m) => m.id === saved);
          // A saved model the list does not show stays, shown as typed in.
          if (inList) return f;
          const typed = !!saved && (r.custom || typedModels.includes(provider));
          if (typed) {
            setTyping(true);
            return f;
          }
          const first = r.models.find((m) => m.preferred)?.id ?? r.models[0]?.id ?? "";
          return { ...f, model: first };
        });
      })
      .catch((e) => {
        if (ticket === generation.current) setLoadWarn(message(e));
      })
      .finally(() => {
        if (ticket === generation.current) setLoading(false);
      });
  }, [provider]);

  useEffect(() => {
    if (provider !== "chatgpt") return;
    let live = true;
    sky
      .invoke("gatewayModels", "chatgpt")
      .then((r: any) => live && setLocalSpeech(!!r.speech))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [provider, form.localVoice]);

  useEffect(() => {
    if (tab !== "permissions") return;
    readPermissions().then(setPerms).catch(() => {});
  }, [tab]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  function changeProvider(next: string) {
    setRemove(false);
    setWarn("");
    setForm((f) => ({
      ...f,
      provider: next,
      key: "",
      // Switching connections must never opt anyone into sharing the screen on launch.
      autoListen: false,
      model: next === settings.provider ? settings.models[next] ?? "" : "",
    }));
  }

  async function refreshLocal() {
    const ticket = ++generation.current;
    setLoading(true);
    try {
      const r = await loadConnection(settings, provider, { chatWhisper });
      if (ticket !== generation.current) return;
      setChoices(r.models);
      setLocalSpeech(r.localSpeech);
      setLoadWarn(r.warn);
    } catch (e) {
      setLoadWarn(message(e));
    } finally {
      setLoading(false);
    }
  }

  async function signIn() {
    setLoading(true);
    try {
      const r = await loadConnection(settings, "chatgpt", { login: true, chatWhisper });
      setChoices(r.models);
      setLoginNeeded(r.loginNeeded);
      setAccount(r.account);
      setForm((f) => ({ ...f, model: r.models.find((m) => m.preferred)?.id ?? r.models[0]?.id ?? f.model }));
    } catch (e) {
      setWarn(message(e));
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    setWarn("");
    if (keyMissing(settings, form) && !remove) {
      setTab("connection");
      setWarn(t("Enter your {provider} API key or choose another connection.", { provider: names[provider] }));
      return;
    }
    if (isCustom && !form.baseUrl.trim()) {
      setTab("connection");
      setWarn(t("Enter the API base URL."));
      return;
    }
    if (!form.model.trim()) {
      setTab("connection");
      setWarn(t("Choose a model first."));
      return;
    }
    setSaving(true);
    try {
      const payload = savePayload({ ...form, key: remove ? "" : form.key }, !!credential, form.baseUrl.trim());
      const next: Settings = await sky.invoke("save", {
        ...payload,
        remove,
        autoListen: speaks && form.autoListen,
      });
      onSaved(next);
    } catch (e) {
      setTab("connection");
      setWarn(message(e));
    } finally {
      setSaving(false);
    }
  }

  async function runPermissions(list: string[]) {
    setChecking(true);
    setWarn("");
    try {
      const { errors, perms: fresh } = await checkAccess(list, ctx);
      setPerms(fresh);
      if (errors.length) setWarn(errors.join(" "));
    } catch (e) {
      setWarn(message(e));
    } finally {
      setChecking(false);
    }
  }

  const modelOptions = useMemo(
    () =>
      choices.map((m) => ({
        id: m.id,
        label: m.id + (m.audio && (!usesWhisper(provider, chatWhisper) || chatWhisper) ? t(" · Voice") : ""),
      })),
    [choices, provider, chatWhisper],
  );

  const capability = provider === "minicpm" ? t("Live audio + video") : speaks ? t("Voice + screen") : t("Text + screen");
  const canType = isCustom || typedModels.includes(provider);

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex items-center gap-2 px-4 pt-3">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em]">{t("Spotter settings")}</h2>
        <button
          type="button"
          aria-label={t("Close settings")}
          onClick={onClose}
          className="ms-auto grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className="px-4 pt-3">
        <SegmentedControl className="flex w-full" size="sm">
          {tabs.map(([id, label]) => (
            <SegmentedControlItem
              key={id}
              data-checked={tab === id ? "" : undefined}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className="flex-1"
            >
              {t(label)}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2 pt-4" style={{ maxHeight: 440 }}>
        {tab === "connection" && picking ? (
          <BrainPicker
            selectOnly
            onPick={(id) => {
              setPicking(false);
              changeProvider(id);
            }}
            onBack={() => setPicking(false)}
          />
        ) : null}

        {tab === "connection" && !picking ? (
          <div className="flex flex-col gap-4">
            <Section>
              <div className="flex items-center justify-between">
                <Label htmlFor="provider">{t("Provider")}</Label>
                <button type="button" className="text-[13px] text-primary underline-offset-4 hover:underline" onClick={() => setPicking(true)}>
                  {t("Help me choose")}
                </button>
              </div>
              <Select id="provider" value={provider} onChange={(e) => changeProvider(e.target.value)}>
                {providerGroups.map(([group, ids]) => (
                  <optgroup key={group ?? "main"} label={group ? t(group) : undefined}>
                    {ids.map((id) => (
                      <option key={id} value={id}>
                        {names[id]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
              {provider === "chatgpt" ? (
                <div className="flex items-center gap-2">
                  <Hint id="account">{loading ? t("Checking ChatGPT…") : t(account)}</Hint>
                  {loginNeeded ? (
                    <Button size="sm" variant="outline" className="ms-auto" onClick={signIn} disabled={loading}>
                      {t("Sign in")} <ExternalLink />
                    </Button>
                  ) : null}
                </div>
              ) : null}
              <Hint>{t(descriptions[provider] ?? "")}</Hint>
            </Section>

            {provider === "chatgpt" ? (
              <Section>
                <label className="flex items-center justify-between gap-3 text-[14px]">
                  <span>{t("Use local Whisper for voice")}</span>
                  <Checkbox checked={form.localVoice} onCheckedChange={(v) => set("localVoice", !!v)} aria-describedby="chatVoiceDetail" />
                </label>
                <Hint id="chatVoiceDetail">
                  {t("Run simple commands like “scroll down” on this computer. Other requests send text and a screenshot to ChatGPT. Requires a local Whisper server.")}
                </Hint>
              </Section>
            ) : null}

            {localProviders.includes(provider) || chatWhisper ? (
              <Section>
                <div className="flex items-center gap-2">
                  <Hint>
                    {loading
                      ? t("Checking local services…")
                      : loadWarn
                        ? t(loadWarn)
                        : localSpeech
                          ? t("Whisper ready")
                          : t("Text only · Start Whisper to use voice")}
                  </Hint>
                  <Button size="sm" variant="ghost" className="ms-auto" onClick={refreshLocal} disabled={loading}>
                    {t("Refresh")}
                  </Button>
                </div>
                {provider === "ollama" || provider === "studio" ? (
                  <button type="button" className="self-start text-[13px] text-primary underline-offset-4 hover:underline" onClick={() => sky.invoke("localGuide").catch((e) => setWarn(message(e)))}>
                    {t("Local setup guide")} <ExternalLink />
                  </button>
                ) : null}
              </Section>
            ) : null}

            {isCustom ? (
              <Section>
                <Label htmlFor="baseUrl">{t("Base URL")}</Label>
                <Input
                  id="baseUrl"
                  size="lg"
                  value={form.baseUrl}
                  onChange={(e) => set("baseUrl", e.target.value)}
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="https://gateway.example.com/v1"
                />
                <Hint>{t("Use HTTPS or a local server. Spotter adds /chat/completions.")}</Hint>
              </Section>
            ) : null}

            {credential ? (
              <Section>
                <div className="flex items-center gap-2">
                  <Label htmlFor="key">
                    {isCustom ? t("API key (optional)") : t("{provider} API key", { provider: names[provider] })}
                  </Label>
                  {!credential.env && !isCustom ? (
                    <Button size="sm" variant="ghost" className="ms-auto" onClick={() => sky.invoke("getKey", provider).catch((e) => setWarn(message(e)))}>
                      {t("Get a key")} <ExternalLink />
                    </Button>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    id="key"
                    size="lg"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={form.key}
                    disabled={!!credential.env}
                    onChange={(e) => {
                      set("key", e.target.value);
                      setRemove(false);
                    }}
                    placeholder={
                      credential.env
                        ? t("Using {variable}", { variable: credential.env })
                        : credential.saved && !remove
                          ? t("Saved in your key store")
                          : remove
                            ? t("Key will be removed on save")
                            : keyHelp[provider]
                              ? t(keyHelp[provider])
                              : "sk-…"
                    }
                  />
                  {credential.saved && !credential.env && !remove ? (
                    <Button size="lg" variant="outline" onClick={() => setRemove(true)}>
                      {t("Remove")}
                    </Button>
                  ) : null}
                </div>
              </Section>
            ) : null}

            <Section>
              <Label htmlFor="modelList">{t("Model")}</Label>
              {isCustom ? (
                <Input
                  id="model"
                  size="lg"
                  aria-label={t("Custom model ID")}
                  autoComplete="off"
                  spellCheck={false}
                  value={form.model}
                  onChange={(e) => set("model", e.target.value)}
                />
              ) : (
                <>
                  <Select
                    id="modelList"
                    aria-label={t("Model")}
                    value={typing ? "custom" : form.model}
                    disabled={loading}
                    onChange={(e) => {
                      if (e.target.value === "custom") {
                        setTyping(true);
                        return;
                      }
                      setTyping(false);
                      set("model", e.target.value);
                    }}
                  >
                    {modelOptions.length === 0 ? (
                      <option value="">{loading ? t("Loading vision models…") : t("No available models")}</option>
                    ) : null}
                    {modelOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                    {canType ? <option value="custom">{t("Custom model…")}</option> : null}
                  </Select>
                  {typing && canType ? (
                    <Input
                      size="lg"
                      aria-label={t("Custom model ID")}
                      autoComplete="off"
                      spellCheck={false}
                      value={form.model}
                      onChange={(e) => set("model", e.target.value)}
                    />
                  ) : null}
                </>
              )}
              <p className="text-[12.5px] text-muted-foreground">{capability}</p>
              {tiers?.length ? (
                <>
                  <Label htmlFor="speed">{t("Processing speed")}</Label>
                  <Select id="speed" value={form.speed} onChange={(e) => set("speed", e.target.value)}>
                    <option value="">{t("Use Codex settings")}</option>
                    {tiers.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.name}
                      </option>
                    ))}
                  </Select>
                </>
              ) : null}
            </Section>

            {loadWarn && !loading ? <Hint className="text-warning-foreground">{t(loadWarn)}</Hint> : null}
            {warn ? <p role="alert" className="text-[13px] leading-snug text-destructive-foreground">{warn}</p> : null}
          </div>
        ) : null}

        {tab === "permissions" ? (
          <div className="flex flex-col gap-4">
            <Hint>{t("Check access on this device. These tests keep the screen and microphone samples on your computer.")}</Hint>
            <PermissionRows perms={perms} platform={settings.platform} checking={checking} onCheck={(n) => runPermissions([n])} />
            <div>
              <Button variant="outline" size="sm" disabled={checking} onClick={() => runPermissions(["input", "screen", "mic"])}>
                {t("Check all permissions")}
              </Button>
            </div>
            {speaks ? (
              <Section>
                <label className="flex items-center justify-between gap-3 text-[14px]">
                  <span>{t("Listen automatically on launch")}</span>
                  <Switch checked={form.autoListen} onCheckedChange={(v) => set("autoListen", !!v)} />
                </label>
                <Hint>
                  {t("Starts the microphone when Spotter opens. Spoken commands and screen images go to {provider}.", { provider: names[provider] })}
                </Hint>
              </Section>
            ) : (
              <Hint>{t("You can check access now. Choose a voice model or enable local speech to listen.")}</Hint>
            )}
            {warn ? <p role="alert" className="text-[13px] text-destructive-foreground">{warn}</p> : null}
          </div>
        ) : null}

        {tab === "preferences" ? (
          <div className="flex flex-col gap-4">
            <Section>
              <Label htmlFor="language">{t("Language")}</Label>
              <Select id="language" value={form.language} onChange={(e) => set("language", e.target.value)}>
                <option value="auto">{t("Automatic · Match my request")}</option>
                {settings.languages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.native && l.native !== l.label ? `${l.label} · ${l.native}` : l.label}
                  </option>
                ))}
              </Select>
              <Hint>
                {usesWhisper(provider, chatWhisper)
                  ? t("Use multilingual Whisper for speech. Older base.en installs only recognize English.")
                  : t("Applies to commands and replies. Voice support depends on the model.")}
              </Hint>
            </Section>
            <Section>
              <Label htmlFor="preferences">{t("Custom instructions")}</Label>
              <Textarea
                id="preferences"
                dir="auto"
                maxLength={3000}
                rows={3}
                value={form.preferences}
                placeholder={t("How should Spotter work with you?")}
                onChange={(e) => set("preferences", e.target.value)}
              />
            </Section>
            <Section title={t("Start and move")}>
              <label className="flex items-center justify-between gap-3 text-[14px]">
                <span>{t("Start Spotter at login")}</span>
                <Switch
                  checked={!!settings.startAtLogin}
                  disabled={!settings.startAtLoginAvailable || !!settings.startAtLoginError}
                  onCheckedChange={async (v) => {
                    try {
                      const on = await sky.invoke("startAtLogin", !!v);
                      onSaved({ ...settings, startAtLogin: on });
                    } catch (e) {
                      setWarn(message(e));
                    }
                  }}
                />
              </label>
              <Hint>
                {settings.startAtLoginAvailable
                  ? t("Opens quietly in the tray with the shortcut ready. The microphone and screen stay off until you ask. Quit closes Spotter until the next login or launch.")
                  : t("Available in the installed app. Use an OS launcher shortcut to open Spotter from a closed state.")}
              </Hint>
              {settings.startAtLoginError ? <Hint className="text-destructive-foreground">{settings.startAtLoginError}</Hint> : null}
              <div className="flex items-center justify-between text-[14px]">
                <span>{t("Show Spotter")}</span>
                <Kbd>{settings.shortcut}</Kbd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="pointerMode">{t("Pointer tolerance")}</Label>
                <Select
                  id="pointerMode"
                  className="w-52"
                  value={settings.pointerMode}
                  onChange={async (e) => {
                    try {
                      await sky.invoke("pointerMode", e.target.value);
                      onSaved({ ...settings, pointerMode: e.target.value as Settings["pointerMode"] });
                    } catch (err) {
                      setWarn(message(err));
                    }
                  }}
                >
                  <option value="sensitive">{t("Sensitive · 5 px")}</option>
                  <option value="standard">{t("Standard · 10 px")}</option>
                  <option value="controller">{t("Controller · 16 px")}</option>
                </Select>
              </div>
              <Hint>{t("Choose Controller for stick drift. Larger movements still pause Spotter. Changes apply immediately.")}</Hint>
            </Section>
            <Section title={t("Control")}>
              <label className="flex items-center justify-between gap-3 text-[14px]">
                <span>{t("Slower mouse movement")}</span>
                <Switch checked={form.slow} onCheckedChange={(v) => set("slow", !!v)} />
              </label>
              {!settings.hypr && !settings.gnome && provider !== "minicpm" ? (
                <>
                  <label className="flex items-center justify-between gap-3 text-[14px]">
                    <span>{t("Share control names with the model")}</span>
                    <Switch checked={form.shareControls} onCheckedChange={(v) => set("shareControls", !!v)} />
                  </label>
                  <Hint>
                    {t("Spotter checks targets locally. This also sends active window labels and positions with screen requests. Labels may include private text you can’t see.")}
                  </Hint>
                </>
              ) : null}
            </Section>
            <Section>
              <details className="text-[13px] text-muted-foreground">
                <summary className="cursor-pointer text-foreground">{t("Local commands & shortcuts")}</summary>
                <p className="mt-2 leading-relaxed">
                  {t("Try “open calculator”, “scroll down”, “press primary+a”, “type Hello”, “label Look here”, “screenshot” or “record 3”. Drag the logo to move the bar. Press Esc twice to stop and hide.")}
                </p>
              </details>
            </Section>
            <Section>
              <div>
                <Button variant="outline" onClick={() => sky.send("quit")}>
                  <Power /> {t("Quit Spotter")}
                </Button>
              </div>
            </Section>
            {warn ? <p role="alert" className="text-[13px] text-destructive-foreground">{warn}</p> : null}
          </div>
        ) : null}

        {tab === "about" ? (
          <div className="flex flex-col gap-4">
            <Section>
              <div className="flex items-baseline gap-2">
                <span className="text-[16px] font-semibold">{settings.appName}</span>
                <span className="text-[13px] text-muted-foreground">{t("Version {version}", { version: settings.version })}</span>
              </div>
              <div className="flex items-center gap-2">
                <Hint>{progress || updateText || t("Updates from GitHub")}</Hint>
                <Button
                  size="sm"
                  variant="outline"
                  className="ms-auto"
                  onClick={async () => {
                    setUpdateText(t("Checking for updates…"));
                    try {
                      await sky.invoke("checkUpdates");
                      setUpdateText("");
                    } catch (e) {
                      setUpdateText(message(e));
                    }
                  }}
                >
                  {t("Check for updates")}
                </Button>
              </div>
              {settings.packaged ? (
                <label className="flex items-center justify-between gap-3 text-[14px]">
                  <span>{t("Check GitHub daily for updates")}</span>
                  <Switch
                    checked={settings.automaticUpdates}
                    onCheckedChange={async (v) => {
                      try {
                        await sky.invoke("automaticUpdates", !!v);
                        onSaved({ ...settings, automaticUpdates: !!v });
                      } catch (e) {
                        setWarn(message(e));
                      }
                    }}
                  />
                </label>
              ) : null}
            </Section>
            <Section>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                {t("Built on Opensky by Saad Kamal and contributors, MIT.")}
              </p>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                {t("Spotter is made by Ergin.")}{" "}
                <a className="text-primary underline-offset-4 hover:underline" href="https://ergini.com" target="_blank" rel="noreferrer">
                  ergini.com
                </a>
              </p>
            </Section>
            {warn ? <p role="alert" className="text-[13px] text-destructive-foreground">{warn}</p> : null}
          </div>
        ) : null}
      </div>

      {tab !== "about" && !picking ? (
        <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
          <Button variant="ghost" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button variant="default" disabled={saving || loading} onClick={save}>
            {t("Save changes")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function PermissionRows({
  perms,
  platform,
  checking,
  onCheck,
}: {
  perms: Permissions | null;
  platform: string;
  checking: boolean;
  onCheck: (name: string) => void;
}): ReactNode {
  if (!perms) return <Hint>{t("Checking access…")}</Hint>;
  const rows: { id: "input" | "screen" | "mic"; name: string; detail: string }[] = [
    { id: "input", name: platform === "darwin" ? t("Accessibility") : t("Desktop control"), detail: t(perms.detail) },
    { id: "screen", name: t("Screen capture"), detail: t(perms.screenDetail || "Read your screen to locate controls.") },
    { id: "mic", name: t("Microphone"), detail: t("Listen for spoken commands. Optional for typing.") },
  ];
  return (
    <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
      {rows.map((row) => {
        const state = perms[row.id];
        const ready = isReady(row.id, state, tested);
        return (
          <div key={row.id} className="flex items-center gap-3 px-3.5 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-medium">{row.name}</div>
              <div dir="auto" className="text-[12.5px] leading-snug text-muted-foreground">
                {row.detail}
              </div>
              <div className="mt-0.5 text-[12px] text-muted-foreground">{t(stateLabel(state, ready))}</div>
            </div>
            {ready ? (
              <span className="text-[13px] font-medium text-success-foreground">{t("✓ Ready")}</span>
            ) : (
              <Button size="sm" variant="outline" disabled={checking || state === "restricted"} onClick={() => onCheck(row.id)}>
                {t(actionLabel(state))}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
