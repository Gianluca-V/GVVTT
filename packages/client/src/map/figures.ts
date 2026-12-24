import {
  AnimationMixer,
  Box3,
  BufferAttribute,
  BufferGeometry,
  type InterleavedBufferAttribute,
  type Material,
  Mesh,
  type Object3D,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Built, OwnPart } from "../models/kit";
import { assetUrl } from "../ui/controls";

/** A figure fills this part of the square of its token, unless it is tall and thin. */
const WIDE = 0.85;
const HIGH = 1.25;
/** The pose of whoever is not doing anything, among the animations of a file. */
const AT_REST = /idle|stand|rest|reposo/i;

const known = new Map<string, Built | "loading" | "failed">();
const loads = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

/** A model that somebody uploaded, once it is here. The first time, it starts to load. */
export function figureOf(assetId: string): Built | undefined {
  const figure = known.get(assetId);
  if (!figure) void loadFigure(assetId);
  return typeof figure === "object" ? figure : undefined;
}

/** Ends when the figure is ready, or when it is clear that it never will be. */
export function loadFigure(assetId: string): Promise<void> {
  const started = loads.get(assetId);
  if (started) return started;
  known.set(assetId, "loading");
  const load = new GLTFLoader()
    .loadAsync(assetUrl(assetId))
    .then(({ scene, animations }) => {
      const rest = animations.find(({ name }) => AT_REST.test(name)) ?? animations[0];
      if (rest) {
        // Without this, a figure with bones stands with its arms open.
        const mixer = new AnimationMixer(scene);
        mixer.clipAction(rest).play();
        mixer.update(0);
      }
      known.set(assetId, standUp(scene));
    })
    .catch((problem: unknown) => {
      console.warn("There is no figure in", assetId, problem);
      known.set(assetId, "failed");
    })
    .then(() => {
      for (const listener of listeners) listener();
    });
  loads.set(assetId, load);
  return load;
}

/** Tells when another figure is ready. */
export function onFigure(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Fixes a model in its pose, on the floor, in the middle of a square and as big as it can be. */
export function standUp(model: Object3D): Built {
  model.updateMatrixWorld(true);
  const own: OwnPart[] = [];
  const box = new Box3();
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const shape = frozen(part);
    if (!shape.getAttribute("position").count) return;
    shape.computeBoundingBox();
    if (shape.boundingBox) box.union(shape.boundingBox);
    own.push({ shape, material: ([part.material].flat() as Material[])[0] as Material });
  });
  if (box.isEmpty()) throw new Error("The model has no shapes");
  const size = box.getSize(new Vector3());
  const middle = box.getCenter(new Vector3());
  const scale = Math.min(
    WIDE / Math.max(size.x, size.z, 1e-6),
    HIGH / Math.max(size.y, 1e-6),
  );
  for (const { shape } of own) {
    shape.translate(-middle.x, -box.min.y, -middle.z).scale(scale, scale, scale);
    shape.computeBoundingBox();
  }
  return { parts: new Map(), own, glow: undefined, top: 0 };
}

/** The shape of a part as it looks now, without the bones or the parents that put it there. */
function frozen(part: Mesh): BufferGeometry {
  const { geometry, matrixWorld } = part;
  const count = geometry.getAttribute("position").count;
  const places = new Float32Array(count * 3);
  const place = new Vector3();
  for (let index = 0; index < count; index++) {
    part.getVertexPosition(index, place).applyMatrix4(matrixWorld).toArray(places, index * 3);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(places, 3));
  for (const name of ["uv", "uv1", "color"]) {
    const attribute = geometry.getAttribute(name);
    if (attribute) shape.setAttribute(name, plain(attribute));
  }
  const order = geometry.index
    ? Array.from({ length: geometry.index.count }, (_, at) => geometry.index?.getX(at) ?? 0)
    : Array.from({ length: count }, (_, at) => at);
  // A part that is a reflection of another has its faces the other way round.
  if (matrixWorld.determinant() < 0) {
    for (let at = 0; at + 2 < order.length; at += 3) {
      [order[at + 1], order[at + 2]] = [order[at + 2] as number, order[at + 1] as number];
    }
  }
  shape.setIndex(order);
  const normals = geometry.getAttribute("normal");
  const isStill = !("isSkinnedMesh" in part) && !part.morphTargetInfluences?.length;
  if (normals && isStill) {
    shape.setAttribute("normal", plain(normals));
    shape.getAttribute("normal").applyNormalMatrix(part.normalMatrix.getNormalMatrix(matrixWorld));
  } else shape.computeVertexNormals();
  return shape;
}

function plain(attribute: BufferAttribute | InterleavedBufferAttribute): BufferAttribute {
  const { count, itemSize } = attribute;
  const values = new Float32Array(count * itemSize);
  for (let index = 0; index < count; index++) {
    for (let part = 0; part < itemSize; part++) {
      values[index * itemSize + part] = attribute.getComponent(index, part);
    }
  }
  return new BufferAttribute(values, itemSize);
}
