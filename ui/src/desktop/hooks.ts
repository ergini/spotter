import { useEffect, useRef, useState } from "react";
import { onChannel, sky, type Settings } from "./bridge";
import { setLocale } from "./i18n";

// Follows the system's light or dark setting. The CSS in spotter.css reads .dark.
export function useScheme(): void {
  useEffect(() => {
    const query = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
}

// Subscribes to one ui event name for the life of the component.
export function useUi(name: string, handler: (data: any) => void): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => onChannel("ui", name, (data) => latest.current(data)), [name]);
}

export function useChannel(channel: "mark" | "clear", handler: (data: any) => void): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => onChannel(channel, null, (data) => latest.current(data)), [channel]);
}

// Loads the settings once and keeps them in state. The language follows them.
export function useSettings(): [Settings | null, (next: Settings) => void] {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    let live = true;
    sky.invoke("settings").then((saved: Settings) => {
      if (!live) return;
      setLocale(saved.locale);
      setSettings(saved);
    });
    return () => {
      live = false;
    };
  }, []);
  return [settings, (next) => {
    setLocale(next.locale);
    setSettings(next);
  }];
}
