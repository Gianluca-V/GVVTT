import {
  AmbientLight,
  CircleGeometry,
  Color,
  Fog,
  Group,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PointLight,
  Scene,
  SpotLight,
  Vector3,
  WebGLRenderer,
} from "three";
import { Effects, openAir } from "../effects/Effects";
import { PROP_EFFECTS } from "../effects/props";
import { Furniture, type Standing, standingAt } from "../map/furnish";
import { surroundingsOf } from "../map/lights3d";
import { modelOf } from "../models";
import type { Built } from "../models/kit";
import type { SeenToken } from "../table/model";

/** Squares per side of the lair. The effects need every place to be positive. */
const SIDE = 24;
const MIDDLE = SIDE / 2;
/** Braziers that fit in front of the dragon. */
export const BRAZIERS = 7;
/** Milliseconds between two drawings: nothing here moves fast. */
const PACE = 1000 / 40;
/** Seconds that a fire takes to catch, or to go out. */
const CATCH = 0.7;
const ROCK = "#6f625a";
const GOLD = "#d9a441";

/** What is in the lair: model, place from the middle, scale, and degrees. */
const PIECES: readonly (readonly [id: string, x: number, y: number, scale: number, turn: number, color: string])[] = [
  ["gold-hoard", -1.2, -1.1, 2.5, 20, GOLD],
  ["gold-hoard", 2.4, -2.2, 2.9, 200, GOLD],
  ["gold-hoard", -3.6, -3.1, 2.3, 100, GOLD],
  ["gold-pile", 0.6, 0.9, 1.5, 0, GOLD],
  ["gold-pile", 4.1, -0.2, 1.7, 80, GOLD],
  ["gold-pile", -3.7, -0.3, 1.5, 200, GOLD],
  ["chest-treasure", 3.1, 0.7, 1.5, -28, "#7a5230"],
  ["pedestal-sword", -4.9, -1.4, 1.5, 20, ROCK],
  ["skull-pile", -2.4, 0.9, 1.1, 30, "#d8ccb0"],
  ["ribcage", 5.7, -1.1, 1.3, 60, "#d8ccb0"],
  ["stalagmites", -6.8, -3.6, 2.6, 0, ROCK],
  ["stalagmites", 6.9, -4, 3, 90, ROCK],
  ["stalagmites", -5.6, -6.6, 3.4, 180, ROCK],
  ["stalagmites", 3.6, -7.4, 3.6, 40, ROCK],
  ["rock-spire", -8.2, -5.8, 3.6, 0, ROCK],
  ["rock-spire", 8.4, -6, 4, 120, ROCK],
  ["rock-spire", -2.4, -8.2, 4.2, 60, ROCK],
  ["boulder", 7.6, -1.4, 1.5, 0, ROCK],
  ["boulder", -7.2, -0.9, 1.3, 200, ROCK],
];

interface Brazier {
  cold: Standing;
  hot: Standing;
  lamp: PointLight;
  /** From 0, without fire, to 1. */
  heat: number;
  isLit: boolean;
}

/** The home of a red dragon, with a brazier for each campaign that burns while it is hosted. */
export class Lair {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.5, 60);
  private readonly place = new Furniture();
  private readonly beast = new Furniture();
  private readonly body = new Group();
  private readonly air = openAir(SIDE, SIDE);
  private readonly effects = new Effects(this.air);
  private readonly glow = new PointLight("#ff7a2a", 0, 14, 1.5);
  private readonly back = new SpotLight("#ff6a1e", 420, 40, 0.75, 0.9, 1.7);
  private readonly front = new SpotLight("#ffb47a", 70, 40, 0.5, 1, 1.6);
  private readonly ground = new Mesh(
    new CircleGeometry(SIDE, 48).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ color: "#3b2d26", roughness: 0.95 }),
  );
  private braziers: Brazier[] = [];
  private chosen = -1;
  private readonly look = { x: 0, y: 0 };
  private readonly eye = { x: 0, y: 0 };
  private frame = 0;
  private last = 0;
  private kept = "";
  /** How much fire there is in all, which wakes the dragon up. */
  private warmth = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly isCalm: boolean,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    const dark = new Color("#14100e");
    this.scene.background = dark;
    this.scene.fog = new Fog(dark, 15, 31);
    this.scene.environment = surroundingsOf(this.renderer);
    this.scene.environmentIntensity = 0.1;
    this.effects.isCalm = isCalm;

    this.ground.position.set(MIDDLE, 0, MIDDLE);
    this.ground.receiveShadow = true;
    // Behind the dragon, so that its wings and its horns are drawn by the fire.
    this.back.position.set(MIDDLE + 5, 8.5, MIDDLE - 11);
    this.back.target.position.set(MIDDLE, 2.5, MIDDLE - 2);
    this.front.position.set(MIDDLE - 6, 7, MIDDLE + 10);
    this.front.target.position.set(MIDDLE, 2.5, MIDDLE - 2);
    this.front.castShadow = true;
    this.front.shadow.mapSize.set(1024, 1024);
    this.front.shadow.bias = -0.002;
    this.front.shadow.normalBias = 0.1;
    this.glow.position.set(MIDDLE - 0.6, 1.6, MIDDLE + 1.6);
    this.scene.add(new AmbientLight("#8a6a58", 0.35), this.ground, this.place, this.body, this.effects);
    this.scene.add(this.back, this.back.target, this.front, this.front.target, this.glow);

    this.body.position.set(MIDDLE, 0, MIDDLE - 2.3);
    this.body.add(this.beast);
    const dragon = stand("creature-adult-red-dragon", 0, 0, 7.4, -14, "#a82a20", 0.55);
    if (dragon) this.beast.put([dragon]);
    for (let index = 0; index < BRAZIERS; index++) {
      // A fixed number of lamps, because every change of it compiles again.
      const lamp = new PointLight("#ff8a3a", 0, 9, 1.5);
      this.scene.add(lamp);
      this.lamps.push(lamp);
    }
  }

  private readonly lamps: PointLight[] = [];

  /** One brazier for each campaign, in their order, and whether it burns. */
  setFires(lit: readonly boolean[]): void {
    const shown = lit.length ? lit.slice(0, BRAZIERS) : [false];
    if (shown.length !== this.braziers.length) {
      for (const lamp of this.lamps) lamp.intensity = 0;
      this.braziers = shown.flatMap((isLit, index) => this.brazierAt(index, shown.length, isLit) ?? []);
    }
    for (const [index, brazier] of this.braziers.entries()) brazier.isLit = shown[index] ?? false;
    if (this.isCalm) for (const brazier of this.braziers) brazier.heat = brazier.isLit ? 1 : 0;
    this.arrange();
    if (this.isCalm) this.draw(0);
  }

  /** The fire of one campaign answers to whoever is about to choose it. */
  point(index: number): void {
    this.chosen = index;
    if (this.isCalm) this.draw(0);
  }

  /** Where the pointer is, from -1 to 1 on each side. */
  lookAt(x: number, y: number): void {
    Object.assign(this.look, { x, y });
  }

  /** `free` is the part of the page that nothing covers, where the dragon has to be. */
  resize(width: number, height: number, free: { x: number; y: number; width: number; height: number }): void {
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // The whole dragon fits in the free part, whatever its shape.
    const tall = Math.min(free.height / height, (free.width / height) * 0.86);
    this.camera.fov = Math.min(74, (Math.atan(0.272 / Math.max(0.2, tall)) * 360) / Math.PI);
    this.camera.setViewOffset(
      width,
      height,
      width / 2 - (free.x + free.width / 2),
      height / 2 - (free.y + free.height / 2),
      width,
      height,
    );
    this.draw(performance.now());
  }

  start(): void {
    if (this.isCalm || this.frame) return;
    const next = (now: number) => {
      this.frame = requestAnimationFrame(next);
      if (now - this.last < PACE) return;
      this.draw(now);
    };
    this.frame = requestAnimationFrame(next);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  dispose(): void {
    this.stop();
    this.effects.dispose();
    this.place.dispose();
    this.beast.dispose();
    this.scene.environment?.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.front.dispose();
    this.back.dispose();
    for (const lamp of [...this.lamps, this.glow]) lamp.dispose();
    this.renderer.dispose();
  }

  private brazierAt(index: number, count: number, isLit: boolean): Brazier | undefined {
    const lamp = this.lamps[index];
    // An arc in front of the hoard, whose ends come closer to whoever looks.
    const away = count === 1 ? 0 : (index / (count - 1)) * 2 - 1;
    const wide = Math.min(2.55, 0.85 * count);
    const [x, y] = [away * wide, 2.5 + away ** 2 * 0.5];
    const hot = stand("brazier", x, y, 1.35 * Math.min(1, 4 / count), 0, "#ff8a2a");
    if (!hot || !lamp) return undefined;
    const model = { ...hot.model, parts: new Map([...hot.model.parts].filter(([surface]) => surface !== "fire")) };
    const cold = { ...hot, model, token: { ...hot.token, model: "brazier-cold" } };
    const at = standingAt(hot, hot.model.glow ?? [0, 1, 0]);
    lamp.position.set(at.x, at.z + 0.35, at.y);
    return { cold, hot, lamp, heat: 0, isLit };
  }

  /** Puts everything where it is, with fire or without it. */
  private arrange(): void {
    const burning = this.braziers.map(({ isLit }) => isLit);
    const key = burning.join();
    if (key === this.kept) return;
    this.kept = key;
    this.place.put([...PLACE(), ...this.braziers.map(({ cold, hot, isLit }) => (isLit ? hot : cold))]);
    const flames = PROP_EFFECTS["fx-flame"];
    const sparks = PROP_EFFECTS["fx-fire-sparks"];
    const embers = PROP_EFFECTS["fx-sky-embers"];
    this.effects.keep([
      ...this.braziers.flatMap(({ hot, isLit }, index) => {
        if (!isLit) return [];
        const { x, y, z } = standingAt(hot, hot.model.glow ?? [0, 1, 0]);
        const at = { x, y, z: z - 0.2, side: 1.25, turn: 0 };
        return [
          ...(flames ? [{ id: `flame-${index}`, effect: flames, at }] : []),
          ...(sparks ? [{ id: `sparks-${index}`, effect: sparks, at }] : []),
        ];
      }),
      ...(embers && burning.includes(true)
        ? [{ id: "embers", effect: embers, at: { x: MIDDLE, y: MIDDLE, z: 0, side: 1, turn: 0 } }]
        : []),
    ]);
  }

  private draw(now: number): void {
    const passed = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const seconds = this.isCalm ? 0 : now / 1000;
    for (const [index, brazier] of this.braziers.entries()) {
      const step = this.isCalm ? 1 : passed / CATCH;
      brazier.heat += Math.max(-step, Math.min(step, (brazier.isLit ? 1 : 0) - brazier.heat));
      const { heat, isLit, lamp } = brazier;
      // It catches with a flare that goes down to its usual size.
      const flare = isLit ? 1 + Math.sin(Math.min(1, heat) * Math.PI) * 2.2 : 1;
      const flicker = this.isCalm ? 1 : 0.9 + 0.1 * Math.sin(seconds * 11 + index * 2.1) * Math.sin(seconds * 7.3 + index);
      lamp.intensity = heat * flare * flicker * (this.chosen === index ? 34 : 17);
    }
    const fire = Math.min(1, this.braziers.reduce((sum, { heat }) => sum + heat, 0) / 2);
    this.warmth += (fire - this.warmth) * (this.isCalm ? 1 : Math.min(1, passed * 1.6));
    const breath = this.isCalm ? 0 : Math.sin(seconds * 0.95);
    this.glow.intensity = 5 + this.warmth * 34 + breath * 2;
    this.back.intensity = 260 + this.warmth * 340;
    this.front.intensity = 30 + this.warmth * 130;
    this.body.scale.set(1 + breath * 0.004, 1 + breath * 0.011, 1 + breath * 0.006);

    const ease = Math.min(1, passed * 2.5);
    this.eye.x += (this.look.x - this.eye.x) * ease;
    this.eye.y += (this.look.y - this.eye.y) * ease;
    this.body.rotation.y = this.eye.x * 0.07;
    const drift = this.isCalm ? 0 : Math.sin(seconds * 0.16) * 0.35;
    this.camera.position.set(MIDDLE + this.eye.x * 0.7 + drift, 2.5 - this.eye.y * 0.35, MIDDLE + 13.5);
    this.camera.lookAt(new Vector3(MIDDLE, 3.05, MIDDLE - 1));
    this.effects.tick(now);
    this.renderer.render(this.scene, this.camera);
  }
}

let pieces: Standing[] | undefined;
const PLACE = () =>
  (pieces ??= PIECES.flatMap(([id, x, y, scale, turn, color]) => stand(id, x, y, scale, turn, color) ?? []));

/** Something of the catalog, at some squares from the middle. */
function stand(id: string, x: number, y: number, scale: number, turn: number, color: string, z = 0): Standing | undefined {
  const model: Built | undefined = modelOf(id, color);
  if (!model) return undefined;
  const token: SeenToken = {
    ...{ id: `${id} ${x} ${y}`, sceneId: "", name: "", size: "medium", color, hidden: false, model: id },
    ...{ position: { x, y, elevation: 0 }, conditions: [] },
  } as unknown as SeenToken;
  const isBeast = id.startsWith("creature-");
  const [middleX, middleY] = isBeast ? [0, 0] : [MIDDLE, MIDDLE];
  return { token, model, x: middleX + x, y: middleY + y, z, turn: (turn * Math.PI) / 180, scale };
}
