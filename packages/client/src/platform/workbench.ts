import type { Command, Cue, ModuleInfo } from "@gvvtt/server";
import { language } from "../i18n";
import type { Entries } from "../table/model";

/** What the script of a module receives. */
export interface ModuleApi {
  id: string;
  language: string;
  isGm: boolean;
  /** What this person sees of the table, as `kind:id`. */
  entries(): Entries;
  /** Runs after each change. Returns how to stop, like the rest. */
  onChange(listener: () => void): () => void;
  onCue(listener: (cue: Cue) => void): () => void;
  /** Does something at the table, with the permissions of this person. */
  run(command: Command): Promise<unknown>;
  /** A section of the tab of the group. `render` can return how to leave it. */
  addPanel(panel: ModulePanel): () => void;
  /** What happens when somebody writes `/name` in the chat. */
  addCommand(name: string, act: (rest: string) => void): () => void;
}

export interface ModulePanel {
  title: string;
  render(element: HTMLElement): void | (() => void);
}

type Table = Pick<ModuleApi, "isGm" | "entries" | "onChange" | "onCue" | "run">;
type Script = { default?(api: ModuleApi): unknown };

/** What the modules added to this page. */
export class Workbench {
  private panels: readonly (ModulePanel & { key: string })[] = [];
  private readonly commands = new Map<string, (rest: string) => void>();
  private readonly listeners = new Set<() => void>();
  private readonly running = new Map<string, () => void>();
  private added = 0;

  constructor(
    private readonly table: Table,
    private readonly load: (url: string) => Promise<Script> = (url) => import(/* @vite-ignore */ url),
  ) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getPanels = () => this.panels;

  /** Whether some module knew what to do. */
  obey(text: string): boolean {
    const [, name = "", rest = ""] = /^\/(\S+)\s*([^]*)$/.exec(text.trim()) ?? [];
    const act = this.commands.get(name.toLowerCase());
    if (!act) return false;
    guarded(name, () => act(rest));
    return true;
  }

  /** Begins those that are new and leaves those that are no longer wanted. */
  use(modules: readonly ModuleInfo[]): void {
    const wanted = new Set(modules.map(({ id }) => id));
    for (const [id, stop] of this.running) {
      if (wanted.has(id)) continue;
      this.running.delete(id);
      stop();
    }
    for (const module of modules) if (!this.running.has(module.id)) this.start(module);
  }

  close(): void {
    this.use([]);
  }

  private start({ id, script, style }: ModuleInfo): void {
    const stops = new Set<() => void>();
    let isOver = false;
    this.running.set(id, () => {
      isOver = true;
      for (const stop of stops) guarded(id, stop);
    });
    /** Whatever it adds is taken away with it. */
    const until = (stop: () => void) => {
      const once = () => {
        if (stops.delete(once)) stop();
      };
      stops.add(once);
      return once;
    };
    if (style) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `/modules/${id}/${style}`;
      document.head.append(link);
      until(() => link.remove());
    }
    if (!script) return;
    const { isGm, entries, run } = this.table;
    const api: ModuleApi = {
      ...{ id, language, isGm, entries, run },
      onChange: (listener) => until(this.table.onChange(() => guarded(id, listener))),
      onCue: (listener) => until(this.table.onCue((cue) => guarded(id, () => listener(cue)))),
      addPanel: (panel) => {
        const key = `${id}:${++this.added}`;
        this.setPanels([...this.panels, { ...panel, key }]);
        return until(() => this.setPanels(this.panels.filter((one) => one.key !== key)));
      },
      addCommand: (name, act) => {
        const word = name.toLowerCase();
        this.commands.set(word, act);
        return until(() => {
          if (this.commands.get(word) === act) this.commands.delete(word);
        });
      },
    };
    this.load(`/modules/${id}/${script}`)
      .then(async (loaded) => {
        if (isOver) return;
        const stop = await loaded.default?.(api);
        if (typeof stop !== "function") return;
        if (isOver) stop();
        else until(stop as () => void);
      })
      .catch((error: unknown) => console.error(`The module "${id}" failed`, error));
  }

  private setPanels(panels: typeof this.panels): void {
    this.panels = panels;
    for (const listener of this.listeners) listener();
  }
}

/** A module that fails must not take the table with it. */
function guarded(id: string, act: () => void): void {
  try {
    act();
  } catch (error) {
    console.error(`The module "${id}" failed`, error);
  }
}
