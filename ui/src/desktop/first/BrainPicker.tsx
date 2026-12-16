import { t } from "../i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

// The four ways to power Spotter, in plain words. Each one names what leaves
// the computer, because that is the real choice people are making.
export const brains: { id: string; title: string; body: string }[] = [
  {
    id: "gemini",
    title: "Gemini key",
    body: "The simplest start. Paste a Google AI Studio key. On the free tier, Google may use what's sent to improve its products.",
  },
  {
    id: "chatgpt",
    title: "ChatGPT plan",
    body: "Sign in with the ChatGPT plan you already have. Uses your plan's limits. Screenshots go to ChatGPT.",
  },
  {
    id: "openrouter",
    title: "Claude or other models",
    body: "Through OpenRouter. Paste one OpenRouter key and pick a model. The model's provider receives what's sent.",
  },
  {
    id: "ollama",
    title: "Ollama on this computer",
    body: "Nothing leaves this computer. Needs Ollama running with a vision model.",
  },
];

export function BrainPicker({
  selected,
  selectOnly = false,
  onPick,
  onBack,
}: {
  selected?: string;
  selectOnly?: boolean;
  onPick: (id: string) => void;
  onBack?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label={t("Choose a connection")} className="flex flex-col gap-2">
        {brains.map((b) => {
          const on = selected === b.id;
          return (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(b.id)}
              className={cn(
                "flex flex-col gap-1 rounded-xl border px-3.5 py-3 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                on ? "border-primary bg-accent" : "border-border bg-card hover:bg-accent",
              )}
            >
              <span className="text-[14px] font-medium text-foreground">{t(b.title)}</span>
              <span dir="auto" className="text-[12.5px] leading-snug text-muted-foreground">
                {t(b.body)}
              </span>
            </button>
          );
        })}
      </div>
      {selectOnly && onBack ? (
        <div>
          <Button variant="ghost" size="sm" onClick={onBack}>
            {t("Back")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
