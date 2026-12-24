import { useSyncExternalStore } from "react";

/** A choice that this browser remembers, the same for every part of the page that asks. */
export function keptSwitch(key: string) {
  const listeners = new Set<() => void>();
  let isOn: boolean | undefined;
  const read = (): boolean => {
    try {
      return localStorage.getItem(key) === "yes";
    } catch {
      // Some browsers keep nothing in private windows.
      return false;
    }
  };
  const get = () => (isOn ??= read());
  const set = (next: boolean) => {
    isOn = next;
    try {
      if (next) localStorage.setItem(key, "yes");
      else localStorage.removeItem(key);
    } catch {
      // It lasts until the page closes.
    }
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get) };
}
