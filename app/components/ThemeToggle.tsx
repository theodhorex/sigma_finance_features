"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "./icons";

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const isLight = () => document.documentElement.classList.contains("light");

export default function ThemeToggle() {
  const light = useSyncExternalStore(subscribe, isLight, () => false);

  function toggle() {
    const next = !isLight();
    document.documentElement.classList.toggle("light", next);
    try {
      localStorage.setItem("theme", next ? "light" : "dark");
    } catch {}
    listeners.forEach((l) => l());
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={light ? "Beralih ke tema gelap" : "Beralih ke tema terang"}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-fg transition-colors hover:bg-surface-2"
    >
      {light ? <Sun /> : <Moon />}
    </button>
  );
}
