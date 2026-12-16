// The example: a made-up invoicing app. The ring is drawn by measuring the
// element the current step points at, so it moves the way it would on a real screen.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DEMO_STEPS } from './lib/demo.js';

type Rect = { left: number; top: number; width: number; height: number };

function Row({ a, b, c }: { a: string; b: string; c: string }) {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-3 border-t border-border py-3 sm:grid-cols-[1fr_1.6fr_1fr]">
      <span className="font-medium">{a}</span>
      <span className="hidden text-muted-foreground sm:block">{b}</span>
      <span className="text-right tabular-nums text-muted-foreground">{c}</span>
    </div>
  );
}

function Rates() {
  return (
    <>
      <Row a="Reduced" b="7%" c="Germany" />
      <Row a="Zero" b="0%" c="Export" />
    </>
  );
}

function Card({ title, text, target }: { title: string; text: string; target?: string }) {
  return (
    <div data-target={target} className="grid gap-0.5 rounded-xl border border-border bg-card px-4 py-4">
      <b className="font-[560]">{title}</b>
      <span className="text-muted-foreground">{text}</span>
    </div>
  );
}

const VIEWS: Record<string, () => ReactNode> = {
  invoices: () => (
    <>
      <h3 className="mb-4 text-xl font-[560] tracking-tight">Invoices</h3>
      <Row a="1042" b="Berg Möbel" c="1,240.00" />
      <Row a="1043" b="Lindqvist AB" c="860.00" />
      <Row a="1044" b="Atelier Roux" c="430.00" />
      <Row a="1045" b="Keller GmbH" c="2,115.00" />
    </>
  ),
  settings: () => (
    <>
      <h3 className="mb-4 text-xl font-[560] tracking-tight">Settings</h3>
      <div className="grid grid-cols-2 gap-3">
        <Card title="Company" text="Name, address, logo" />
        <Card title="Reminders" text="When and how often" />
        <Card title="Tax rates" text="VAT per country" target="demo-tax" />
        <Card title="Team" text="Who can do what" />
      </div>
    </>
  ),
  rates: () => (
    <>
      <div className="mb-4 flex items-start justify-between">
        <h3 className="text-xl font-[560] tracking-tight">Tax rates</h3>
        <span data-target="demo-add" className="inline-flex min-h-9 items-center rounded-lg border border-border bg-card px-4 font-medium">Add rate</span>
      </div>
      <Rates />
    </>
  ),
  form: () => (
    <>
      <h3 className="mb-4 text-xl font-[560] tracking-tight">New tax rate</h3>
      <div className="grid max-w-72 gap-3">
        <label className="grid gap-1.5 text-muted-foreground">Name<span className="rounded-lg border border-border bg-card px-3 py-2 text-foreground">Standard</span></label>
        <label className="grid gap-1.5 text-muted-foreground">Rate<span className="rounded-lg border border-border bg-card px-3 py-2 text-foreground">19%</span></label>
        <span data-target="demo-save" className="inline-flex min-h-9 w-fit items-center rounded-lg bg-primary px-4 font-medium text-primary-foreground">Save</span>
      </div>
    </>
  ),
  saved: () => (
    <>
      <div className="mb-4 flex items-start justify-between">
        <h3 className="text-xl font-[560] tracking-tight">Tax rates</h3>
        <span className="inline-flex min-h-9 items-center rounded-lg border border-border bg-card px-4 font-medium">Add rate</span>
      </div>
      <Row a="Standard" b="19%" c="Germany" />
      <Rates />
    </>
  ),
};

const NAV = [
  { label: 'Invoices', on: ['invoices'] },
  { label: 'Customers', on: [] },
  { label: 'Reports', on: [] },
  { label: 'Settings', on: ['settings', 'rates', 'form', 'saved'], target: 'demo-settings' },
];

export function FakeScreen({ step, onPress }: { step: number; onPress?: (targetId: string) => void }) {
  const current = DEMO_STEPS[Math.min(step, DEMO_STEPS.length - 1)];
  const view = current.view;
  const box = useRef<HTMLDivElement>(null);
  const [ring, setRing] = useState<Rect | null>(null);

  // Measure the target after every step, and when the box changes size.
  useLayoutEffect(() => {
    const measure = () => {
      const base = box.current;
      if (!base || !current.targetId) return setRing(null);
      const el = base.querySelector<HTMLElement>(`[data-target="${current.targetId}"]`);
      if (!el) return setRing(null);
      const b = base.getBoundingClientRect();
      const e = el.getBoundingClientRect();
      setRing({
        left: ((e.left - b.left) / b.width) * 100,
        top: ((e.top - b.top) / b.height) * 100,
        width: (e.width / b.width) * 100,
        height: (e.height / b.height) * 100,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [current.targetId, view]);

  return (
    <div
      ref={box}
      className="relative overflow-hidden rounded-2xl border border-border bg-card text-sm"
      onClick={(e) => {
        const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-target]');
        if (hit && hit.dataset.target === current.targetId) onPress?.(hit.dataset.target);
      }}
    >
      <div className="flex gap-1.5 border-b border-border px-4 py-3.5">
        <i className="size-2.5 rounded-full bg-border" />
        <i className="size-2.5 rounded-full bg-border" />
        <i className="size-2.5 rounded-full bg-border" />
      </div>
      <div className="grid min-h-[360px] grid-cols-1 sm:grid-cols-[150px_1fr]">
        <nav className="flex flex-wrap gap-0.5 border-b border-border p-2 sm:grid sm:content-start sm:border-b-0 sm:border-r sm:p-3">
          {NAV.map((item) => {
            const on = item.on.includes(view);
            return (
              <span
                key={item.label}
                data-target={item.target}
                className={`flex min-h-9 items-center rounded-lg px-3 ${on ? 'bg-accent font-[520] text-foreground' : 'text-muted-foreground'}`}
              >
                {item.label}
              </span>
            );
          })}
        </nav>
        <div className="min-w-0 p-4 sm:p-6">{VIEWS[view]?.()}</div>
      </div>
      {ring && (
        <div
          aria-hidden="true"
          className="spot-ring pointer-events-none absolute !shadow-none transition-[left,top,width,height] duration-500 ease-out"
          style={{
            left: `calc(${ring.left}% - 6px)`,
            top: `calc(${ring.top}% - 6px)`,
            width: `calc(${ring.width}% + 12px)`,
            height: `calc(${ring.height}% + 12px)`,
          }}
        />
      )}
    </div>
  );
}
