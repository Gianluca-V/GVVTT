import type { LightLevel } from "@gvvtt/rules";
import {
  AmbientLight,
  DirectionalLight,
  PMREMGenerator,
  PointLight,
  type Scene,
  SRGBColorSpace,
  type Texture,
  type WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { SeenToken } from "../table/model";
import { type Standing, standingAt } from "./furnish";
import { glowsOf } from "./lighting";

/** Lamps that shine on the models. A fixed number, because every change of it compiles again. */
const LAMPS = 8;
/** Those that also cast shadows, which cost six drawings each. */
const SHADOWS = 3;
const FEET_PER_SQUARE = 5;

/** How strong the light of the sky is. At night, the lamps are what gives shape to things. */
const SKY: Record<LightLevel, { sun: number; ambient: number; around: number }> = {
  bright: { sun: 2.2, ambient: 0.5, around: 0.45 },
  dim: { sun: 1.7, ambient: 0.5, around: 0.4 },
  dark: { sun: 1.1, ambient: 0.5, around: 0.35 },
};

/** Somewhere on the map where something changed, up to that many squares around. */
export interface Spread {
  x: number;
  y: number;
  reach: number;
}

/** The sky and the lamps of a map, the same seen from above and in perspective. */
export class Lights {
  private readonly sun = new DirectionalLight("#fff4e2", SKY.bright.sun);
  private readonly ambient = new AmbientLight("#f3ece4", SKY.bright.ambient);
  private readonly lamps = Array.from({ length: LAMPS }, (_, index) => {
    const lamp = new PointLight("#ffffff", 0, 1, 1.4);
    lamp.castShadow = index < SHADOWS;
    lamp.shadow.mapSize.set(512, 512);
    lamp.shadow.bias = -0.004;
    lamp.shadow.normalBias = 0.04;
    return lamp;
  });
  /** Where each lamp is and how it shines, to notice when it changes. */
  private readonly looks: string[] = [];
  private readonly surroundings: Texture;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly scene: Scene,
  ) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    this.surroundings = surroundingsOf(renderer);
    scene.environment = this.surroundings;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.03;
    // Each light draws every model again for its shadows, so it only does when they change.
    for (const { shadow } of [this.sun, ...this.lamps]) shadow.autoUpdate = false;
    scene.add(this.ambient, this.sun, this.sun.target, ...this.lamps);
    this.setSky("bright");
    this.cast();
  }

  /** The next picture draws again the shadows of what changed in some places, or all of them. */
  cast(places?: readonly Spread[]): void {
    if (places?.length === 0) return;
    this.castBy(this.sun);
    for (const lamp of this.lamps) {
      const { position, distance } = lamp;
      const isNear = ({ x, y, reach }: Spread) =>
        Math.hypot(x - position.x, y - position.z) < distance + reach;
      if (!places || (lamp.intensity > 0 && places.some(isNear))) this.castBy(lamp);
    }
  }

  private castBy(light: DirectionalLight | PointLight): void {
    if (!light.castShadow) return;
    light.shadow.needsUpdate = this.renderer.shadowMap.needsUpdate = true;
  }

  setSky(level: LightLevel): void {
    const { sun, ambient, around } = SKY[level];
    this.sun.intensity = sun;
    this.ambient.intensity = ambient;
    this.scene.environmentIntensity = around;
  }

  /** Aims the sun so that its shadows reach the whole scene. */
  frame(columns: number, rows: number): void {
    const size = Math.max(columns, rows);
    this.sun.target.position.set(columns / 2, 0, rows / 2);
    this.sun.position.set(columns / 2 - size * 0.5, size, rows / 2 + size * 0.35);
    const { camera } = this.sun.shadow;
    [camera.left, camera.right, camera.top, camera.bottom] = [-size, size, size, -size];
    [camera.near, camera.far] = [0.1, size * 3];
    camera.updateProjectionMatrix();
    this.castBy(this.sun);
  }

  /**
   * The lamps that reach farthest shine on the models; the floor has its own drawing of them all.
   * Tells whether any of them changed.
   */
  shine(tokens: readonly SeenToken[], standings: readonly Standing[]): boolean {
    let isChanged = false;
    const lit = tokens
      .flatMap((token) => glowsOf([token]).map((glow) => ({ glow, token })))
      .filter(({ glow }) => !glow.isDark)
      .sort((a, b) => b.glow.bright + b.glow.dim - (a.glow.bright + a.glow.dim));
    for (const [index, lamp] of this.lamps.entries()) {
      const { glow, token } = lit[index] ?? {};
      lamp.intensity = glow ? 6 : 0;
      if (!glow || !token) {
        if (this.looks[index]) isChanged = true;
        this.looks[index] = "";
        continue;
      }
      const own = standings.find((standing) => standing.token.id === token.id);
      const at = own?.model.glow
        ? standingAt(own, own.model.glow)
        : {
            x: glow.x,
            y: glow.y,
            z: token.position.elevation / FEET_PER_SQUARE + Math.max(0.6, glow.body * 1.4),
          };
      lamp.position.set(at.x, at.z, at.y);
      lamp.distance = glow.body + glow.bright + glow.dim;
      const [red, green, blue] = glow.color;
      lamp.color.setRGB(red / 255, green / 255, blue / 255, SRGBColorSpace);
      const look = [at.x, at.y, at.z, lamp.distance, ...glow.color].join();
      if (look === this.looks[index]) continue;
      this.looks[index] = look;
      isChanged = true;
      this.castBy(lamp);
    }
    return isChanged;
  }

  dispose(): void {
    for (const lamp of this.lamps) lamp.dispose();
    this.sun.dispose();
    this.surroundings.dispose();
  }
}

/** What metal and glass reflect. */
export function surroundingsOf(renderer: WebGLRenderer): Texture {
  const generator = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const { texture } = generator.fromScene(room, 0.04);
  room.dispose();
  generator.dispose();
  return texture;
}
