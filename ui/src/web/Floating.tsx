// The floating window (Document Picture-in-Picture): it does the whole job by
// itself. The picture of the shared window, the answer, the question field,
// Next and Stop. It stays above the shared window.
import { Button } from '@/ui/button';
import { Picture } from './Stage';
import { Controls } from './Controls';
import { useStore } from './store';
import { shareWindow } from './share';

export function Floating() {
  const live = useStore((s) => s.live);
  return (
    <div className="flex min-h-dvh flex-col gap-3 bg-background p-3.5 text-foreground">
      {!live && (
        <div className="flex items-center justify-between">
          <span className="text-sm font-[600] tracking-[-0.01em]">Spotter</span>
          <Button type="button" size="sm" onClick={shareWindow}>
            Share a window
          </Button>
        </div>
      )}
      {live ? (
        <Picture className="w-full shrink-0" fixedRatio="16 / 10" />
      ) : (
        <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
          Press Share a window, then pick the window to point at. Spotter stays on top of it.
        </p>
      )}
      <Controls variant="float" />
    </div>
  );
}
