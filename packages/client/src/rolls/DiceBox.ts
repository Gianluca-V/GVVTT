import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { type Die, facesFor, shapeOf } from "./dice";
import { FALL } from "./falling";
import { type Face, solidOf } from "./solids";

const APART = 45;
const DIGITS = 128;

interface Thrown {
  body: Group;
  shadow: Mesh;
  materials: (MeshStandardMaterial | MeshBasicMaterial | LineBasicMaterial)[];
  from: Vector3;
  to: Vector3;
  rest: Quaternion;
  axis: Vector3;
  turns: number;
  delay: number;
}

const LOOKS = {
  d20: { body: "#c9500f", ink: "#fff1dc", edge: "#ffb347" },
  other: { body: "#2c211c", ink: "#ffb347", edge: "#d9a441" },
  dropped: { body: "#4a403a", ink: "#b8a595", edge: "#846e60" },
} as const;

/** Throws dice over the whole page. The server has already rolled: this only shows how they fell. */
export class DiceBox {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 10, 10_000);
  private readonly numbers = new Map<string, CanvasTexture>();
  private readonly tile = new PlaneGeometry(1, 1);
  private readonly shade = shadeTexture();
  private thrown: Thrown[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    const sun = new DirectionalLight("#fff4e2", 3);
    sun.position.set(-0.6, 1, 1.6);
    const fire = new DirectionalLight("#ff9a4a", 1.2);
    fire.position.set(1, -0.8, 0.6);
    this.scene.add(new AmbientLight("#ffffff", 1.1), sun, fire);
  }

  throw(dice: readonly Die[], width: number, height: number): void {
    this.clear();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    // One unit of the scene is one pixel of the page.
    this.camera.aspect = width / height;
    this.camera.position.set(0, 0, height / 2 / Math.tan((15 * Math.PI) / 180));
    this.camera.updateProjectionMatrix();

    const wanted = dice.length <= 3 ? 62 : dice.length <= 8 ? 50 : dice.length <= 16 ? 40 : 32;
    const size = Math.min(wanted, width / 9);
    const columns = Math.min(
      Math.ceil(Math.sqrt(dice.length * 1.8)),
      Math.max(1, Math.floor(width / (size * 2.6))),
    );
    const rows = Math.ceil(dice.length / columns);
    this.thrown = dice.map((die, index) => {
      const row = Math.floor(index / columns);
      const inRow = Math.min(columns, dice.length - row * columns);
      const to = new Vector3(
        ((index % columns) - (inRow - 1) / 2) * size * 2.5 + spread(size * 0.2),
        ((rows - 1) / 2 - row) * size * 2.4 + spread(size * 0.2),
        0,
      );
      return this.make(die, size, to, width, height, Math.min(index * APART, 350));
    });
  }

  /** Draws the dice so many milliseconds after they were thrown. */
  draw(time: number, opacity: number): void {
    for (const { body, shadow, from, to, rest, axis, turns, delay, materials } of this.thrown) {
      const at = Math.min(1, Math.max(0, (time - delay) / (FALL - 350)));
      const slowed = 1 - (1 - at) ** 3;
      const height = bounce(at) * 260;
      body.position.lerpVectors(from, to, slowed);
      body.position.z = height;
      const spin = new Quaternion().setFromAxisAngle(axis, turns * (1 - slowed));
      body.quaternion.copy(spin).multiply(rest);
      shadow.position.set(body.position.x + height * 0.12, body.position.y - height * 0.16 - 8, -1);
      for (const material of materials) material.opacity = opacity;
      (shadow.material as MeshBasicMaterial).opacity = opacity * (0.75 - Math.min(0.55, height / 400));
    }
    this.renderer.render(this.scene, this.camera);
  }

  clear(): void {
    for (const { body, shadow, materials } of this.thrown) {
      this.scene.remove(body, shadow);
      (shadow.material as MeshBasicMaterial).dispose();
      for (const material of materials) material.dispose();
      body.traverse((part) => {
        if (part instanceof LineSegments) part.geometry.dispose();
      });
    }
    this.thrown = [];
    this.renderer.clear();
  }

  dispose(): void {
    this.clear();
    for (const texture of this.numbers.values()) texture.dispose();
    this.shade.dispose();
    this.tile.dispose();
    this.renderer.dispose();
  }

  private make(
    die: Die,
    size: number,
    to: Vector3,
    width: number,
    height: number,
    delay: number,
  ): Thrown {
    const { geometry, faces } = solidOf(shapeOf(die.sides));
    const own = die.look && { ...die.look, edge: die.look.ink };
    const look = die.dropped
      ? LOOKS.dropped
      : (own ?? (die.sides === 20 ? LOOKS.d20 : LOOKS.other));
    const skin = new MeshStandardMaterial({
      color: look.body,
      roughness: 0.38,
      metalness: 0.15,
      flatShading: true,
      transparent: true,
    });
    const line = new LineBasicMaterial({ color: look.edge, transparent: true });
    const body = new Group();
    body.add(new Mesh(geometry, skin), new LineSegments(new EdgesGeometry(geometry, 10), line));
    const { labels, top } = facesFor(die, faces.length);
    const inks = faces.flatMap((face, index) => {
      const label = labels[index];
      if (!label) return [];
      const ink = new MeshBasicMaterial({
        map: this.numberOf(label),
        color: look.ink,
        transparent: true,
        depthWrite: false,
      });
      const number = new Mesh(this.tile, ink);
      number.position.copy(face.center).addScaledVector(face.normal, 0.012);
      number.quaternion.copy(facing(face));
      number.scale.setScalar(face.room * 1.7);
      body.add(number);
      return [ink];
    });
    body.scale.setScalar(size);

    const shadow = new Mesh(
      this.tile,
      new MeshBasicMaterial({ map: this.shade, color: "#000000", transparent: true, depthWrite: false }),
    );
    shadow.scale.setScalar(size * 3.1);
    shadow.renderOrder = -1;
    this.scene.add(shadow, body);

    // Its face looks at the page, a little turned aside so that it still looks solid.
    const chosen = faces[top] as Face;
    const tilt = new Quaternion().setFromAxisAngle(new Vector3(-1, spread(0.5), 0).normalize(), 0.2);
    const roll = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), spread(0.3));
    const side = Math.random() < 0.5 ? -1 : 1;
    return {
      body,
      shadow,
      materials: [skin, line, ...inks],
      from: new Vector3(side * (width / 2 + size * 2), to.y - height * 0.25 + spread(height * 0.2), 0),
      to,
      rest: tilt.multiply(roll).multiply(facing(chosen).invert()),
      axis: new Vector3(spread(0.8), side, spread(0.8)).normalize(),
      turns: 9 + Math.random() * 6,
      delay,
    };
  }

  private numberOf(label: string): CanvasTexture {
    const known = this.numbers.get(label);
    if (known) return known;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = DIGITS;
    const pen = canvas.getContext("2d");
    if (pen) {
      const size = DIGITS * ([0, 0.78, 0.62, 0.46][label.length] ?? 0.36);
      pen.font = `700 ${size}px Cinzel, Georgia, serif`;
      pen.textAlign = "center";
      pen.textBaseline = "alphabetic";
      pen.fillStyle = "#ffffff";
      const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } =
        pen.measureText(label);
      const base = DIGITS / 2 + (above - below) / 2;
      pen.fillText(label, DIGITS / 2, base);
      // Upside down they would be each other.
      if (label === "6" || label === "9") {
        pen.fillRect(DIGITS * 0.32, base + DIGITS * 0.07, DIGITS * 0.36, DIGITS * 0.06);
      }
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    this.numbers.set(label, texture);
    return texture;
  }
}

/** How to turn something that looks at the reader so that it lies on a face. */
function facing({ normal, up }: Face): Quaternion {
  const right = up.clone().cross(normal);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, normal));
}

/** From 1 to 0, falling and bouncing twice. */
function bounce(at: number): number {
  if (at < 0.5) return 1 - (at / 0.5) ** 2;
  if (at < 0.8) return 0.3 * (1 - ((at - 0.65) / 0.15) ** 2);
  return 0.08 * (1 - ((at - 0.9) / 0.1) ** 2);
}

const spread = (most: number) => (Math.random() * 2 - 1) * most;

function shadeTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext("2d");
  if (pen) {
    const shade = pen.createRadialGradient(32, 32, 8, 32, 32, 32);
    shade.addColorStop(0, "rgba(255,255,255,1)");
    shade.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(canvas);
}
