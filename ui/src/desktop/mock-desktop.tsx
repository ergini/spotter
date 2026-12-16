// DEV ONLY. A busy desktop behind the windows, so the bar, the review and the
// overlay are judged on something they will really sit on.
export function MockDesktop() {
  const windows: { x: number; y: number; w: number; h: number; title: string; tone: string }[] = [
    { x: 40, y: 150, w: 620, h: 420, title: "main.swift: Xcode", tone: "#f4f1ea" },
    { x: 700, y: 90, w: 560, h: 330, title: "Docs: Release notes", tone: "#fbfbf9" },
    { x: 660, y: 470, w: 720, h: 330, title: "Terminal: ~/work", tone: "#1c2320" },
    { x: 120, y: 520, w: 460, h: 300, title: "Mail: Inbox (14)", tone: "#eef3f7" },
  ];
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "linear-gradient(160deg,#5b7c6d 0%,#2c4a40 45%,#1d2b33 100%)" }}>
      <div className="absolute inset-x-0 top-0 flex h-6 items-center gap-4 bg-[#e8ece9]/90 px-4 text-[12px] text-[#22302b]">
        <span className="font-semibold">Finder</span><span>File</span><span>Edit</span><span>View</span><span>Window</span>
        <span className="ms-auto">Tue 16 Dec  09:41</span>
      </div>
      {windows.map((w) => (
        <div key={w.title} className="absolute overflow-hidden rounded-[10px] border border-black/20 shadow-[0_12px_30px_rgb(0_0_0/0.35)]" style={{ left: w.x, top: w.y, width: w.w, height: w.h, background: w.tone }}>
          <div className="flex h-7 items-center gap-1.5 border-b border-black/10 px-3" style={{ background: "rgba(0,0,0,0.06)" }}>
            <span className="size-2.5 rounded-full bg-[#ff5f57]" /><span className="size-2.5 rounded-full bg-[#febc2e]" /><span className="size-2.5 rounded-full bg-[#28c840]" />
            <span className="ms-3 text-[12px] text-[#3a4a44]">{w.title}</span>
          </div>
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 14 }).map((_, i) => (
              <div key={i} className="h-2.5 rounded-full" style={{ width: `${40 + ((i * 37) % 55)}%`, background: w.tone === "#1c2320" ? "#5d7a6e" : "#b9c3bd" }} />
            ))}
          </div>
        </div>
      ))}
      <button type="button" className="absolute rounded-lg bg-[#2f6fd6] px-4 py-2 text-[14px] font-medium text-white shadow" style={{ left: 300, top: 330 }}>Export PDF</button>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2 rounded-2xl bg-white/25 p-2 backdrop-blur-sm">
        {["#e4572e", "#29335c", "#f3a712", "#a8c686", "#669bbc", "#7d5ba6", "#ff7f11", "#2ec4b6"].map((c) => (
          <span key={c} className="size-10 rounded-xl" style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}

// The scene for the picture in the README: one calm window, one thing to click.
const INVOICES = [
  ["Berg Möbel", "Paid", "1,240.00"],
  ["Lindqvist AB", "Due Friday", "860.00"],
  ["Keller GmbH", "9 days late", "2,115.00"],
  ["Atelier Roux", "Due Monday", "430.00"],
  ["Norden Studio", "Paid", "3,900.00"],
];

export function ReadmeDesktop({ view = "list" }: { view?: "list" | "customer" }) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "radial-gradient(120% 90% at 78% 8%,#2f5a4c 0%,#17382f 46%,#0c211c 100%)" }}>
      <div className="absolute overflow-hidden rounded-[18px] bg-[#f3f8f5] font-sans text-[#12302a] shadow-[0_40px_90px_rgb(4_14_12/0.5)]" style={{ left: 270, top: 70, width: 900, height: 560 }}>
        <div className="flex h-12 items-center gap-2 border-b border-[#12302a]/10 px-5">
          <span className="size-3 rounded-full bg-[#12302a]/15" /><span className="size-3 rounded-full bg-[#12302a]/15" /><span className="size-3 rounded-full bg-[#12302a]/15" />
          <span className="ms-4 text-[14px] text-[#12302a]/70">Invoices</span>
        </div>
        {view === "customer" ? (
          <div className="px-12 pt-12">
            <div className="text-[30px] font-medium">Keller GmbH</div>
            <div className="mt-1 text-[16px] text-[#12302a]/65">Invoice 2041, 9 days late</div>
            <div className="mt-10 flex border-y border-[#12302a]/10 py-5 text-[17px]">
              <span>Open amount</span>
              <span className="ms-auto tabular-nums">2,115.00</span>
            </div>
            <div className="mt-10 flex gap-4 text-[16px] font-medium">
              <span className="rounded-xl bg-[#12302a] px-6 py-3.5 text-[#f3f8f5]">Send reminder</span>
              <span className="rounded-xl border border-[#12302a]/20 px-6 py-3.5">Mark as paid</span>
            </div>
          </div>
        ) : (
          <div className="px-8 pt-5">
            {INVOICES.map(([name, due, sum]) => (
              <div key={name} className="flex h-[88px] items-center border-b border-[#12302a]/10 px-4">
                <div>
                  <div className="text-[18px] font-medium">{name}</div>
                  <div className="mt-0.5 text-[14px] text-[#12302a]/65">{due}</div>
                </div>
                <span className="ms-auto text-[17px] tabular-nums">{sum}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
