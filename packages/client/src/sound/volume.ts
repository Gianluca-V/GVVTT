import { useSyncExternalStore } from "react";

const KEY = "gvvtt:volume";
const listeners = new Set<() => void>();

function read(): number {
  try {
    const saved = Number.parseFloat(localStorage.getItem(KEY) ?? "");
    return saved >= 0 && saved <= 1 ? saved : 1;
  } catch {
    // Some browsers keep nothing in private windows.
    return 1;
  }
}

let volume: number | undefined;
const current = () => (volume ??= read());

function setVolume(next: number): void {
  volume = next;
  try {
    localStorage.setItem(KEY, String(next));
  } catch {
    // It lasts until the page closes.
  }
  for (const listener of listeners) listener();
}

/** How loud this person wants everything, from 0 to 1. The others do not hear the difference. */
export function useOwnVolume(): [number, (volume: number) => void] {
  const value = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, current);
  return [value, setVolume];
}
