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
