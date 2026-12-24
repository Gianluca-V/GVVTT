import {
  BackSide,
  type Camera,
  DoubleSide,
  FrontSide,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  type Scene,
  Vector2,
  type WebGLProgram,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

/** The size of a drawing. Setting it again, even to the same one, would make its memory anew. */
export function fitTo(
  renderer: WebGLRenderer,
  { width, height }: { width: number; height: number },
): void {
  const ratio = Math.min(devicePixelRatio, 2);
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  const size = renderer.getSize(new Vector2());
  if (size.x !== width || size.y !== height) renderer.setSize(width, height, false);
}

/** The side that three.js draws in the shadows for each side of a material. */
const SHADOW_SIDE = { [FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide };

/**
 * Starts to prepare the shaders of the shadows, which three.js leaves for the first time that it
 * draws them. It asks for them in the same way as `WebGLShadowMap` does.
 */
function prepareShadows(
  renderer: WebGLRenderer,
  objects: Object3D,
  camera: Camera,
  scene: Scene,
): void {
  // Drawing on something that is not the page makes another shader.
  const target = new WebGLRenderTarget(1, 1);
  renderer.setRenderTarget(target);
  objects.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    for (const shadow of [part.customDepthMaterial, part.customDistanceMaterial]) {
      if (!shadow) continue;
      for (const material of [part.material].flat() as MeshStandardMaterial[]) {
        const { side, map, alphaMap, alphaTest } = material;
        Object.assign(shadow, { side: SHADOW_SIDE[side], map, alphaMap, alphaTest });
        const drawn = part.clone(false);
        drawn.material = shadow;
        renderer.compile(drawn, camera, scene);
      }
    }
  });
  renderer.setRenderTarget(null);
  target.dispose();
}

/** Milliseconds between two looks at whether the graphics card has finished. */
const A_WHILE = 10;

/**
 * Prepares the shaders of some objects for a scene while the page goes on. A shader that fails
 * does so again when it is drawn, where three.js tells why.
 */
export async function prepare(
  renderer: WebGLRenderer,
  objects: Object3D,
  camera: Camera,
  scene: Scene,
): Promise<void> {
  prepareShadows(renderer, objects, camera, scene);
  await renderer.compileAsync(objects, camera, scene).catch(() => undefined);
  // The types of three.js forget that a program tells whether it is ready.
  const programs = (renderer.info.programs ?? []) as (WebGLProgram & { isReady(): boolean })[];
  // One that nobody uses any more leaves the list, and cannot be asked.
  const isWaiting = (program: (typeof programs)[number]) =>
    programs.includes(program) && !program.isReady();
  for (const program of [...programs]) {
    while (isWaiting(program)) await new Promise((resolve) => setTimeout(resolve, A_WHILE));
    if (!programs.includes(program)) continue;
    // The first use of each one asks the graphics card about it and waits for all its work.
    program.getUniforms();
    program.getAttributes();
  }
}
