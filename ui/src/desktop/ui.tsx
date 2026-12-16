// Small shared pieces: section labels, hints, selects. Built on the coss
// primitives where they fit; a native select is used because a Base UI popup
// would be cut off at the edge of a window that is only as tall as its content.
import type { ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Label({ htmlFor, children, className }: { htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("text-[13px] font-medium text-foreground", className)}>
      {children}
    </label>
  );
}

export function Hint({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <p id={id} dir="auto" className={cn("text-[12.5px] leading-snug text-muted-foreground", className)}>
      {children}
    </p>
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement> & { className?: string }) {
  const { className, ...rest } = props;
  return (
    <select
      {...rest}
      className={cn(
        "h-9 w-full min-w-0 cursor-pointer rounded-lg border border-input bg-background px-2.5 text-[14px] text-foreground outline-none transition-shadow focus-visible:ring-[3px] focus-visible:ring-ring/24 focus-visible:border-ring disabled:opacity-60",
        className,
      )}
    />
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 border-t border-border pt-4 first:border-t-0 first:pt-0">
      {title ? <h3 className="text-[12px] font-medium text-muted-foreground">{title}</h3> : null}
      {children}
    </section>
  );
}
