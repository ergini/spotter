import { useEffect, useLayoutEffect, useReducer, useRef, useState, type FormEvent } from "react";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { SegmentedControl, SegmentedControlItem } from "@/ui/segmented-control";
import { sky, message, type GuideData, type Mode, type Settings, type StepData } from "../bridge";
import { t } from "../i18n";
import { useScheme, useSettings, useUi } from "../hooks";
import { Voice } from "../voice";
import { SettingsPanel } from "../settings/SettingsPanel";
import { FirstStart } from "../first/FirstStart";
import { stepView } from "../logic/step.js";
import { goAction, stateLine, answerOpen, placeholderFor, modeLines, modeNames } from "../logic/bar-state.js";
import { names } from "../logic/providers.js";
import { Mic, ArrowUp, Square, Settings as GearIcon, X, Copy, Bookmark, SkipForward, Check, ExternalLink, Mark } from "../icons";
import { Hint } from "../ui";
import { cn } from "@/lib/utils";

type View = "bar" | "settings" | "first";
const modes: Mode[] = ["show", "ask", "do"];

export function Bar() {
  useScheme();
  const [settings, setSettings] = useSettings();
  const [view, setView] = useState<View>("bar");
  const [input, setInput] = useState("");
  const [spoken, setSpoken] = useState("");
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [voice] = useState(() => new Voice());
  const [approval, setApproval] = useState(false);
  const [answer, setAnswer] = useState("");
  const [whisperHelp, setWhisperHelp] = useState(false);
  const [listening, setListening] = useState(false);
  const [step, setStep] = useState<StepData | null>(null);
  const [guide, setGuide] = useState<GuideData | null>(null);
  const [hover, setHover] = useState<Mode | null>(null);
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [reconnect, setReconnect] = useState(false);
  const starting = useRef<number | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => voice.onChange(rerender), [voice]);

  // Engine events. Names and meanings match bar.js exactly, plus the new step and guide events.
  const status = (text: string, help = false) => {
    setWhisperHelp(help);
    setListening(text === "Listening…" || text === t("Listening…"));
    setAnswer(text);
  };
  useUi("setup", (text: string) => {
    setInput(text);
    setView("settings");
  });
  useUi("reconnect", () => {
    if (view === "bar") openSettings(true);
  });
  useUi("focus", () => inputRef.current?.focus());
  useUi("review", (on: boolean) => setApproval(!!on));
  useUi("status", (text: string) => status(text));
  useUi("whisperUnavailable", (text: string) => status(text, true));
  useUi("partial", (text: string) => setSpoken(text));
  useUi("busy", (on: boolean) => {
    if (on && whisperHelp) setAnswer("");
    setBusy(!!on);
    voice.setBusy(!!on);
  });
  useUi("reset", () => {
    voice.reset();
    setApproval(false);
    setSpoken("");
    setStep(null);
  });
  useUi("release", () => voice.release());
  useUi("cancel", () => voice.cancelRecording());
  useUi("media", (data: unknown) => voice.handle(data));
  useUi("updateProgress", (text: string) => setProgress(text || ""));
  useUi("step", (data: StepData) => setStep(data));
  useUi("guide", (data: GuideData) => {
    setStep(null);
    // The engine sends steps 0 when the offered guide is dropped, so an empty guide clears the offer.
    setGuide(data.steps > 0 ? data : null);
  });

  // The bar's window is only as tall as its content, so the engine gets the new height on every change.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const send = () => sky.send("resize", Math.ceil(el.getBoundingClientRect().height), view !== "bar");
    send();
    const observer = new ResizeObserver(send);
    observer.observe(el);
    return () => observer.disconnect();
  }, [view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.key !== "Escape") return;
      if (view !== "bar") setView("bar");
      else sky.send("hide");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [view]);

  // Start-up: first start, login launch, or auto-listen, as bar.js does.
  useEffect(() => {
    if (!settings) return;
    if (settings.wayland) return;
    if (!settings.onboarded) {
      setView("first");
      return;
    }
    if (settings.startedAtLogin) return;
    if (settings.autoListen) beginVoice(true);
    else if (settings.provider === "chatgpt") sky.send("warm");
    // Runs once per settings load: the first time they arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.onboarded]);

  if (!settings) return <div className="p-4 text-muted-foreground">{t("Loading…")}</div>;

  const wayland = !!settings.wayland;
  const language = settings.languages.find((l) => l.id === settings.language);
  const hint = language?.examples && language.id !== "en" ? "“" + language.examples[0] + "”" : t("What do you need?");
  const placeholder = wayland ? "label Hello" : placeholderFor(spoken, hint);
  const identity = wayland
    ? t("Wayland · Local commands only")
    : `${t(names[settings.provider] ?? settings.provider)} · ${settings.models[settings.provider] || t("Automatic model")}`;
  const mode = settings.mode ?? "show";
  const panelOpen = view !== "bar";
  const go = goAction({ text: input, voice: voice.voice, wayland });

  function openSettings(reconnectNow = false) {
    sky.send("stop");
    setReconnect(reconnectNow);
    setView("settings");
  }

  async function beginVoice(automatic = false) {
    if (starting.current !== undefined) return;
    const ticket = Math.random();
    starting.current = ticket;
    try {
      if (!settings?.onboarded) {
        openSettings();
        return;
      }
      await voice.start(automatic);
    } catch (e) {
      sky.send("stop");
      setTimeout(() => status(message(e)), 60);
    } finally {
      if (starting.current === ticket) starting.current = undefined;
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (view !== "bar") return;
    if (input.trim()) {
      setSpoken("");
      sky.send("command", input);
      setInput("");
    } else if (wayland) return;
    else if (voice.voice) sky.send("stop");
    else beginVoice();
  }

  async function chooseMode(next: Mode) {
    try {
      const saved = await sky.invoke("mode", next);
      setSettings({ ...settings!, mode: saved });
    } catch (e) {
      status(message(e));
    }
  }

  const view2 = stepView(step, busy || voice.busy);
  const liveSharing = !!settings.liveModels[settings.provider] || settings.provider === "minicpm";
  const caption = hover
    ? modeLines[hover]
    : voice.voice || busy
      ? stateLine({ voice: voice.voice, sharing: liveSharing, busy, working: t("Working"), listening: language?.status?.listening ?? t("Listening") })
      : modeLines[mode];
  const showAnswer = answerOpen({ approval, text: answer, listeningMessage: listening, voice: voice.voice, identityShown: !panelOpen, stepText: view2?.text });

  return (
    <div ref={wrapRef} className="w-[560px] p-2" dir="auto">
      <div className="overflow-hidden rounded-[22px] border border-border bg-card text-card-foreground shadow-[0_10px_30px_-12px_rgb(11_31_26/0.35)]">
        {panelOpen && view === "first" ? (
          <FirstStart settings={settings} onSaved={setSettings} onDone={() => setView("bar")} />
        ) : null}
        {panelOpen && view === "settings" ? (
          <SettingsPanel
            key={String(reconnect)}
            settings={settings}
            reconnect={reconnect}
            progress={progress}
            onSaved={(next) => {
              setSettings(next);
              setView("bar");
            }}
            onClose={() => setView("bar")}
          />
        ) : null}

        {!panelOpen ? (
          <form onSubmit={submit} className="flex flex-col">
            <div className="drag flex items-center gap-1.5 ps-2.5 pe-2 pt-2">
              <Mark size={26} title={t("Drag to move Spotter")} className="me-1" />
              <div className="flex min-w-0 flex-1 items-center">
                <input
                  ref={inputRef}
                  id="prompt"
                  aria-label={t("What do you need?")}
                  dir="auto"
                  lang={language?.id}
                  placeholder={placeholder}
                  value={input}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setInput(e.target.value);
                    if (!wayland && e.target.value.length === 1) sky.send("warm");
                  }}
                  className="h-10 w-full min-w-0 bg-transparent px-1.5 text-[16px] text-foreground outline-none placeholder:text-muted-foreground"
                 
                />
              </div>
              <SegmentedControl size="sm" className="no-drag bg-muted" aria-label={t("How much should Spotter do")}>
                {modes.map((m) => (
                  <SegmentedControlItem
                    key={m}
                    data-checked={mode === m ? "" : undefined}
                    aria-pressed={mode === m}
                    onMouseEnter={() => setHover(m)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(m)}
                    onBlur={() => setHover(null)}
                    onClick={() => chooseMode(m)}
                    className="px-2.5"
                  >
                    {t(modeNames[m])}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
              <button
                type="submit"
                aria-label={go === "run" ? t("Run command") : voice.voice ? t("End voice") : t("Start voice")}
                title={go === "run" ? t("Run command") : voice.voice ? t("End voice") : t("Start voice")}
                hidden={go === "hidden"}
                className={cn(
                  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-colors",
                  go === "run" || voice.voice ? "bg-primary text-primary-foreground hover:bg-primary/90" : "text-foreground hover:bg-accent",
                )}
               
              >
                {go === "run" ? <ArrowUp /> : voice.voice ? <Square className="size-3.5" fill="currentColor" /> : <Mic />}
              </button>
              {!wayland ? (
                <button
                  type="button"
                  aria-label={t("Settings")}
                  title={t("Settings")}
                  onClick={() => openSettings()}
                  className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                 
                >
                  <GearIcon />
                </button>
              ) : null}
            </div>
            <div className="flex min-h-6 items-center gap-2 px-4 pb-2.5 pt-0.5" aria-live="polite">
              <span className="min-w-0 flex-1 truncate text-[12.5px] leading-5 text-muted-foreground" dir="auto">
                {caption}
              </span>
              {busy || voice.voice ? (
                <button
                  type="button"
                  onClick={() => sky.send("stop")}
                  className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[12.5px] font-[520] text-foreground hover:bg-accent"
                >
                  <Square className="size-2.5" fill="currentColor" />
                  {t("Stop")}
                </button>
              ) : null}
              {!wayland ? (
                <span className="max-w-[45%] truncate text-[12px] text-muted-foreground/80" title={identity} dir="auto">
                  {identity}
                </span>
              ) : null}
            </div>
          </form>
        ) : null}

        {!panelOpen ? (
          <div className="flex flex-col gap-2 px-2.5 pb-2.5">
            {approval ? (
              <div role="status" className="self-start rounded-full bg-warning/12 px-3 py-1 text-[13px] font-medium text-warning-foreground">
                {t("Waiting for approval")}
              </div>
            ) : null}
            {view2 ? <StepPanel view={view2} /> : null}
            {guide && !view2 ? <GuideOffer key={guide.title + guide.steps} guide={guide} onDismiss={() => { sky.send("dropGuide"); setGuide(null); }} /> : null}
            {showAnswer ? (
              <div className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2.5">
                <div role="status" dir="auto" className="min-w-0 flex-1 whitespace-pre-wrap text-[14px] leading-relaxed text-foreground">
                  {answer}
                </div>
                <button type="button" aria-label={t("Dismiss")} title={t("Dismiss")} onClick={() => status("")} className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
                  <X className="size-4" />
                </button>
              </div>
            ) : null}
            {showAnswer && whisperHelp ? (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => sky.invoke("localGuide", "whisper").catch((e) => status(message(e)))}>
                  {t("Local setup guide")} <ExternalLink />
                </Button>
                <Button size="sm" variant="ghost" onClick={async () => {
                  status(t("Checking local Whisper…"), true);
                  try {
                    const problem = await sky.invoke("checkWhisper");
                    status(problem || t("Whisper ready. Press the microphone to start."), !!problem);
                  } catch (e) {
                    status(message(e));
                  }
                }}>
                  {t("Refresh")}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function StepPanel({ view }: { view: NonNullable<ReturnType<typeof stepView>> }) {
  return (
    <div className="rounded-xl bg-muted px-3.5 py-3" aria-live="polite">
      <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
        <span className="font-medium text-foreground">{view.label}</span>
        <span>· {view.status}</span>
        <span className="ms-auto flex items-center gap-1">
          {view.copy ? (
            <Button size="sm" variant="ghost" onClick={() => sky.invoke("copyTyped")}>
              <Copy /> {t("Copy text")}
            </Button>
          ) : null}
          {view.skip ? (
            <Button size="sm" variant="ghost" onClick={() => sky.send("skip")}>
              <SkipForward /> {t("Skip")}
            </Button>
          ) : null}
        </span>
      </div>
      <p dir="auto" className="mt-1.5 text-[15px] leading-snug text-foreground">
        {view.text}
      </p>
      <div className="mt-2.5 flex justify-end">
        {view.primary === "next" ? (
          <Button className="press-next" onClick={() => sky.send("next")}>
            <Check /> {t(view.primaryLabel)}
          </Button>
        ) : (
          <Button variant="outline" onClick={() => sky.send("stop")}>
            <Square className="size-3.5" fill="currentColor" /> {t(view.primaryLabel)}
          </Button>
        )}
      </div>
    </div>
  );
}

function GuideOffer({ guide, onDismiss }: { guide: GuideData; onDismiss: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(guide.title);
  const [includeTyped, setIncludeTyped] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setError("");
    try {
      const result = await sky.invoke("saveGuide", { title: title.trim() || guide.title, includeTyped });
      if (result) setSaved(true);
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border px-3.5 py-2.5">
      <div className="flex items-center gap-2">
        {saved ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-[13.5px] text-foreground"><Check className="size-4" /> {t("Guide saved")}</span>
            <Button size="sm" variant="ghost" className="ms-auto" onClick={() => sky.invoke("openGuide").catch((e) => setError(message(e)))}>
              {t("Open")}
            </Button>
          </>
        ) : (
          <>
            <button type="button" className="inline-flex items-center gap-1.5 text-[13.5px] text-foreground hover:underline underline-offset-4" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              <Bookmark className="size-4" /> {t("Save as guide")}
            </button>
            <span className="text-[12px] text-muted-foreground">{guide.steps === 1 ? t("1 step") : t("{n} steps", { n: guide.steps })}</span>
          </>
        )}
        <button type="button" aria-label={t("Dismiss")} title={t("Dismiss")} onClick={onDismiss} className="ms-auto grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
          <X className="size-4" />
        </button>
      </div>
      {open && !saved ? (
        <div className="flex flex-col gap-2.5 pt-1">
          <label className="flex flex-col gap-1 text-[12.5px] text-muted-foreground">
            {t("Title")}
            <Input size="default" value={title} dir="auto" onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-[13px] text-foreground">
            <input type="checkbox" checked={includeTyped} onChange={(e) => setIncludeTyped(e.target.checked)} className="size-4 accent-[var(--primary)]" />
            {t("Include what was typed")}
          </label>
          <Hint>{t("One file with a picture for each step. Pictures stay in memory until you save.")}</Hint>
          <div className="flex items-center justify-end gap-2">
            <Button size="sm" variant="default" onClick={save}>{t("Save guide")}</Button>
          </div>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-[13px] text-destructive-foreground">{error}</p> : null}
    </div>
  );
}
