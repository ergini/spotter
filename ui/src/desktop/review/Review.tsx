import { Button } from "@/ui/button";
import { Mark } from "../icons";
import { useScheme } from "../hooks";

// The review window. controls/review-preload.js fills the elements with fixed
// ids (title, action, details, preview, note, shortcut, cancel, allow) and wires
// Allow and Cancel to the engine. So those ids stay on the real elements, and
// React renders no text inside them: the preload writes it.
export function Review() {
  useScheme();
  return (
    <div className="flex h-full flex-col gap-2.5 rounded-[18px] border border-border bg-card p-4 text-card-foreground">
      <header className="flex items-center gap-2 text-[14px] font-semibold">
        <Mark size={22} />
        <span>Spotter</span>
        <span id="title" className="ms-auto text-[13px] font-medium text-muted-foreground" />
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-1.5">
        <b id="action" className="text-[17px] leading-tight tracking-[-0.01em]" />
        <div id="details" dir="auto" className="max-h-[64px] overflow-auto whitespace-pre-wrap break-words text-[13.5px] leading-5 text-muted-foreground" />
        <img id="preview" hidden alt="" className="max-h-[118px] max-w-full self-start rounded-lg border border-border object-contain" />
      </main>
      <p id="note" className="text-[12.5px] leading-snug text-muted-foreground" />
      <footer className="flex items-center gap-2">
        <Button id="cancel" variant="outline" size="default" />
        <kbd id="shortcut" className="ms-auto inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-muted px-1.5 font-sans text-[12px] font-medium text-muted-foreground" />
        <Button id="allow" size="default" className="press-next min-w-28" />
      </footer>
    </div>
  );
}
