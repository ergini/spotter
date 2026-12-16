// The answer, the question field and the buttons. The page and the floating
// window show the same controls; the floating one leaves out what needs the page.
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Switch } from '@/ui/switch';
import { useStore, set, submitQuestion, next, stopAll, setMuted, toggleFollow, setCovering, floatingSupported } from './store';
import { bringBack } from './share';

function capital(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

export function Controls({ variant }: { variant: 'page' | 'float' }) {
  const answer = useStore((s) => s.answer);
  const task = useStore((s) => s.task);
  const mode = useStore((s) => s.mode);
  const live = useStore((s) => s.live);
  const busy = useStore((s) => s.busy);
  const status = useStore((s) => s.status);
  const floating = useStore((s) => s.floating);
  const muted = useStore((s) => s.muted);
  const follow = useStore((s) => s.follow);
  const whole = useStore((s) => s.wholeWindow);
  const covering = useStore((s) => s.covering);
  const awaiting = useStore((s) => s.awaiting);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const example = mode === 'example';
  const done = !!answer?.done;
  const Rec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = text;
    setText('');
    submitQuestion(value);
  };

  const rec = useRef<any>(null);
  const listen = () => {
    if (rec.current) return rec.current.stop();
    const r = new Rec();
    rec.current = r;
    r.lang = navigator.language || 'en-US';
    r.interimResults = false;
    r.onresult = (ev: any) => setText(ev.results[0][0].transcript);
    r.onend = () => {
      rec.current = null;
      setListening(false);
    };
    r.start();
    setListening(true);
  };

  return (
    <div className={`grid content-start ${variant === 'float' ? 'gap-3' : 'gap-4'}`}>
      {task && !example && <p className="text-sm text-muted-foreground">&ldquo;{task}&rdquo;</p>}
      {example && <p className="text-sm text-muted-foreground">You asked: &ldquo;{task}&rdquo;</p>}

      {answer && (
        <div className="grid gap-1.5" aria-live="polite">
          {answer.where && <p className="text-sm font-[520] text-muted-foreground">{capital(answer.where)}</p>}
          <p className={`font-[560] tracking-[-0.025em] text-balance ${variant === 'float' ? 'text-xl leading-snug' : 'text-2xl leading-tight'}`}>{answer.say}</p>
        </div>
      )}

      {done && (
        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          <p className="font-[520] text-foreground">Done.</p>
          <p className="mt-1">
            Made by{' '}
            <a className="text-foreground underline underline-offset-3" href="https://ergini.com" target="_blank" rel="noopener">
              Ergin
            </a>
            , who builds this kind of thing into company software.
          </p>
        </div>
      )}

      {!example && (
        <form onSubmit={onSubmit} className="flex gap-2">
          <Input
            type="text"
            aria-label="What do you want to do?"
            placeholder={awaiting ? 'Answer the question' : 'What do you want to do?'}
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            size="lg"
            className="min-w-0 flex-1"
            disabled={!live}
          />
          {Rec && (
            <Button type="button" variant="outline" size="lg" onClick={listen} aria-pressed={listening}>
              {listening ? 'Listening' : 'Speak'}
            </Button>
          )}
          <Button type="submit" variant="outline" size="lg" disabled={!live || busy}>
            Ask
          </Button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="lg"
          className="border-flare bg-flare text-flare-ink hover:bg-flare/90"
          onClick={next}
          disabled={busy || done || (!example && !task)}
        >
          {busy ? 'Looking...' : 'Next'}
        </Button>
        {variant === 'page' && live && !example && !floating && floatingSupported() && (
          <Button type="button" variant="outline" size="lg" onClick={bringBack}>
            Show the floating window
          </Button>
        )}
        <Button type="button" variant="ghost" size="lg" onClick={stopAll}>
          {example ? 'Leave the example' : 'Stop'}
        </Button>
      </div>

      {status && (
        <p className="text-sm text-muted-foreground" role="status">
          {status}
        </p>
      )}

      {!example && (
        <details className="group border-t border-border pt-3">
          <summary className="flex min-h-9 cursor-pointer list-none items-center text-sm text-muted-foreground marker:hidden [&::-webkit-details-marker]:hidden">
            More
            <span className="ms-1 group-open:hidden">+</span>
            <span className="ms-1 hidden group-open:inline">-</span>
          </summary>
          <div className="mt-2 grid gap-1">
            <label className="flex min-h-10 cursor-pointer items-center justify-between gap-4 text-sm">
              <span>Follow along</span>
              <Switch checked={follow} onCheckedChange={(on) => toggleFollow(on)} aria-label="Follow along" />
            </label>
            <label className="flex min-h-10 cursor-pointer items-center justify-between gap-4 text-sm">
              <span>Read it out loud</span>
              <Switch checked={!muted} onCheckedChange={(on) => setMuted(!on)} aria-label="Read it out loud" />
            </label>
            <label className="flex min-h-10 cursor-pointer items-center justify-between gap-4 text-sm">
              <span>Whole window</span>
              <Switch checked={whole} onCheckedChange={(on) => set({ wholeWindow: on })} aria-label="Whole window" />
            </label>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="button" variant={covering ? 'default' : 'outline'} size="default" onClick={() => setCovering(!covering)}>
                {covering ? 'Done blacking out' : 'Black out something'}
              </Button>
            </div>
            {Rec && <p className="text-xs text-muted-foreground">Speech uses the browser maker&apos;s speech service.</p>}
            {covering && (
              <p className="text-xs text-muted-foreground">Drag over anything private. It is painted black before the picture is sent.</p>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
