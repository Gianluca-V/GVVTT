import type { SeenMusic, SeenNoise } from "@gvvtt/server";
import { assetUrl } from "../ui/controls";
import { trackAt } from "./listen";

/** Milliseconds between two looks at what should sound. */
const STEP = 200;
/** Seconds that a page can be away from the others before it jumps. */
const DRIFT = 1.5;
/** How much of the way to its volume a sound goes in each step. */
const FADE = 0.25;

interface Channel {
  audio: HTMLAudioElement;
  assetId: string;
  target: number;
}

/** Everything that sounds in this page. The volume of this person goes over all of it. */
export class Mixer {
  private readonly channels = new Map<string, Channel>();
  private readonly once = new Set<{ audio: HTMLAudioElement; volume: number }>();
  private music: readonly SeenMusic[] = [];
  private noises: readonly SeenNoise[] = [];
  private master = 1;
  private timer: ReturnType<typeof setInterval> | undefined;
  /** Browsers stay silent until somebody touches the page. */
  private isBlocked = false;

  constructor(
    private readonly now: () => number,
    private readonly onBlocked: (isBlocked: boolean) => void,
  ) {
    addEventListener("pointerdown", this.unblock);
    addEventListener("keydown", this.unblock);
  }

  play(music: readonly SeenMusic[], noises: readonly SeenNoise[]): void {
    this.music = music;
    this.noises = noises;
    if (music.length || noises.length) this.timer ??= setInterval(this.step, STEP);
    this.step();
  }

  setVolume(volume: number): void {
    this.master = volume;
    for (const { audio, volume: own } of this.once) audio.volume = own * volume;
    this.step();
  }

  effect(assetId: string, volume: number): void {
    const audio = new Audio(assetUrl(assetId));
    const one = { audio, volume };
    audio.volume = volume * this.master;
    this.once.add(one);
    const forget = () => this.once.delete(one);
    audio.addEventListener("ended", forget);
    audio.addEventListener("error", forget);
    // What could not sound now would only surprise later.
    audio.play().catch(() => {
      forget();
      this.block();
    });
  }

  close(): void {
    removeEventListener("pointerdown", this.unblock);
    removeEventListener("keydown", this.unblock);
    clearInterval(this.timer);
    for (const { audio } of [...this.channels.values(), ...this.once]) audio.pause();
    this.channels.clear();
    this.once.clear();
  }

  private readonly step = (): void => {
    const now = this.now();
    const wanted = new Set<string>();
    for (const list of this.music) {
      const place = trackAt(list, now);
      const track = place && list.tracks[place.index];
      if (!track) continue;
      const key = `music:${list.id}`;
      wanted.add(key);
      this.tune(key, track.assetId, list.volume, place.offset);
    }
    for (const { id, assetId, volume } of this.noises) {
      const key = `noise:${id}`;
      wanted.add(key);
      this.tune(key, assetId, volume);
    }
    for (const [key, channel] of this.channels) {
      if (!wanted.has(key)) channel.target = 0;
      const { audio } = channel;
      const goal = channel.target * this.master;
      const next = audio.volume + (goal - audio.volume) * FADE;
      audio.volume = Math.abs(goal - next) < 0.01 ? goal : next;
      if (!wanted.has(key) && audio.volume === 0) {
        audio.pause();
        this.channels.delete(key);
      }
    }
    if (this.channels.size === 0 && !this.music.length && !this.noises.length) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  };

  /** Without an offset, it is something that never ends, such as a fire. */
  private tune(key: string, assetId: string, volume: number, offset?: number): void {
    let channel = this.channels.get(key);
    if (channel?.assetId !== assetId) {
      channel?.audio.pause();
      const audio = new Audio(assetUrl(assetId));
      // The next track of a list goes on with the volume that the last one had.
      audio.volume = channel?.audio.volume ?? 0;
      audio.loop = offset === undefined;
      channel = { audio, assetId, target: volume };
      this.channels.set(key, channel);
      if (offset !== undefined) audio.currentTime = offset;
    }
    channel.target = volume;
    const { audio } = channel;
    const isAway = offset !== undefined && Math.abs(audio.currentTime - offset) > DRIFT;
    if (isAway && !audio.seeking && audio.readyState > 0) audio.currentTime = offset;
    const isOver = audio.ended && !isAway;
    if (audio.paused && !isOver && !this.isBlocked) audio.play().catch(this.refused);
  }

  private readonly refused = (error: unknown): void => {
    // Pausing it while it was loading is not a refusal.
    if (error instanceof DOMException && error.name === "NotAllowedError") this.block();
  };

  private block(): void {
    this.isBlocked = true;
    this.onBlocked(true);
  }

  private readonly unblock = (): void => {
    if (!this.isBlocked) return;
    this.isBlocked = false;
    this.onBlocked(false);
    this.step();
  };
}
