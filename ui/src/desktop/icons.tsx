// Icons come from lucide (MIT). The mark is the brand's own file.
export { Mic, ArrowUp, SlidersHorizontal, Square, X, Check, Copy, ExternalLink, Power, Settings, RotateCw, SkipForward, Bookmark, Save } from "lucide-react";
// The mark is drawn inline so its arrow takes the text colour: pine on light, mist on dark.
export function Mark({ size = 26, title, className = "" }: { size?: number; title?: string; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="84 84 352 352" width={size} height={size} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title} className={"shrink-0 select-none text-pine-950 dark:text-mist-100 " + className}>
      {title ? <title>{title}</title> : null}
      <rect x="104" y="104" width="248" height="248" rx="78" fill="none" stroke="#FF5A1F" strokeWidth="40" />
      <path d="M228 228 420 300c10 4 10 18 0 21l-74 25a11 11 0 0 0-7 7l-25 74c-4 10-18 10-21 0L221 235c-2-5 3-10 7-7Z" fill="currentColor" />
    </svg>
  );
}
