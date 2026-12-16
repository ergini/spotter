// The page: the start screen with the example running on it, the working view,
// the Model dialog and the footer.
import { useEffect, useState } from 'react';
import { Button } from '@/ui/button';
import { useStore, canShare, isMobile, startExample, finishOpenRouterIfAny, openSettings } from './store';
import { shareWindow, canFloat } from './share';
import { Picture } from './Stage';
import { Controls } from './Controls';
import { FakeScreen } from './FakeScreen';
import { SettingsDialog } from './Settings';
import { DEMO_STEPS } from './lib/demo.js';

const GITHUB = 'https://github.com/ergini/spotter';

function Header() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
      <a href="./" className="flex items-center gap-2.5 text-[17px] font-[600] tracking-[-0.02em] text-foreground no-underline">
        <svg viewBox="84 84 352 352" aria-hidden="true" className="size-[22px] text-foreground">
          <rect x="104" y="104" width="248" height="248" rx="78" fill="none" stroke="#FF5A1F" strokeWidth="40" />
          <path d="M228 228 420 300c10 4 10 18 0 21l-74 25a11 11 0 0 0-7 7l-25 74c-4 10-18 10-21 0L221 235c-2-5 3-10 7-7Z" fill="currentColor" />
        </svg>
        Spotter
      </a>
      <nav className="flex items-center gap-1">
        <Button variant="ghost" size="lg" onClick={openSettings}>
          Model
        </Button>
        <Button variant="ghost" size="lg" render={<a href={GITHUB} target="_blank" rel="noopener" />}>
          Code
        </Button>
      </nav>
    </header>
  );
}

// The example, on the start screen. It runs by itself; pressing the ringed spot moves it on.
function StartStage() {
  const [step, setStep] = useState(0);
  const last = DEMO_STEPS.length - 1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (reduced) return;
    const t = window.setTimeout(() => setStep((s) => (s >= last ? 0 : s + 1)), step === last ? 3800 : 2800);
    return () => window.clearTimeout(t);
  }, [step, last, reduced]);
  return (
    <div className="min-w-0">
      <FakeScreen step={step} onPress={() => setStep((s) => Math.min(s + 1, last))} />
    </div>
  );
}

function Start() {
  const notice = useStore((s) => s.notice);
  const mobile = isMobile();
  const sharing = canShare();
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:pt-16">
      <div className="grid gap-7">
        <h1 className="text-[44px] font-[520] leading-[1.02] tracking-[-0.045em] text-balance sm:text-[64px]">
          Stuck on a screen?
          <br />
          <span className="text-muted-foreground">Spotter points at the next click.</span>
        </h1>
        <p className="max-w-md text-lg leading-relaxed text-muted-foreground text-pretty">
          Share a window, say what you want to do, and follow the ring. You do the clicking.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          {sharing ? (
            <Button size="xl" onClick={shareWindow}>
              Share a window
            </Button>
          ) : (
            <Button size="xl" onClick={startExample}>
              Try the example
            </Button>
          )}
        </div>
        {mobile && <p className="text-sm text-muted-foreground">Phones can't share their screen with a web page. The example works here.</p>}
        {!mobile && !canFloat() && <p className="text-sm text-muted-foreground">The floating window needs Chrome or Edge 116 or newer. In other browsers Spotter works in this tab.</p>}
        {notice && <p className="text-sm text-foreground">{notice}</p>}
        <div className="grid gap-2 border-t border-border pt-6 text-sm text-muted-foreground">
          <p>One picture goes to the AI you pick, each time you ask. Nothing goes to Ergin.</p>
          <p>
            Want it on your real screen?{' '}
            <a className="text-foreground underline underline-offset-3" href={`${GITHUB}/releases/latest`} target="_blank" rel="noopener">
              Get the app for Mac, Windows and Linux
            </a>
          </p>
        </div>
      </div>
      <StartStage />
    </section>
  );
}

function Work() {
  const floating = useStore((s) => s.floating);
  const live = useStore((s) => s.live);
  const mode = useStore((s) => s.mode);
  return (
    <section className="mx-auto grid max-w-6xl items-start gap-8 px-6 pb-20 pt-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      <Picture className="w-full" />
      <aside className="grid min-w-0 content-start gap-4 lg:sticky lg:top-6">
        {live && floating && <p className="text-sm text-muted-foreground">Spotter is floating above your shared window. You can use it from there.</p>}
        {live && !floating && !canFloat() && mode === 'share' && (
          <p className="text-sm text-muted-foreground">Floating needs Chrome or Edge 116 or newer. Spotter stays in this tab.</p>
        )}
        <Controls variant="page" />
      </aside>
    </section>
  );
}

export function App() {
  const view = useStore((s) => s.view);
  useEffect(() => {
    finishOpenRouterIfAny();
    if (location.hash === '#example') startExample();
  }, []);
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1">{view === 'start' ? <Start /> : <Work />}</main>
      <footer className="px-6 pb-8 text-center text-sm text-muted-foreground">
        Made by{' '}
        <a className="text-foreground underline underline-offset-3" href="https://ergini.com" target="_blank" rel="noopener">
          Ergin
        </a>
      </footer>
      <SettingsDialog />
    </div>
  );
}
