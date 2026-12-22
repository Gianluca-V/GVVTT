import type { FogStyle } from "@gvvtt/rules";
import { cloudValues, CLOUDS } from "./clouds";
import { DETAIL } from "./fog";

const VERTEX = /* glsl */ `
  attribute vec2 corner;
  varying vec2 place;
  void main() {
    place = corner;
    gl_Position = vec4(corner.x * 2.0 - 1.0, 1.0 - corner.y * 2.0, 0.0, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 place;
  uniform sampler2D cover;
  uniform vec2 size;
  ${CLOUDS}
  void main() {
    float covered = texture2D(cover, place).r;
    if (covered <= 0.0) discard;
    float billow = fogClouds > 0.0 ? cloudAt(place * size) : 0.45;
    // Only the fading edge follows the billows: what is covered stays opaque.
    float ragged = covered * (1.0 - covered) * (billow - 0.5) * fogClouds * 1.6;
    float opacity = clamp(covered + ragged, 0.0, 1.0);
    gl_FragColor = vec4(cloudColor(billow, covered) * opacity, opacity);
  }
`;

interface Size {
  columns: number;
  rows: number;
}

/** Paints the fog of the 2D map over a canvas that covers the scene. */
export interface FogPainter {
  load(size: Size, cover: Uint8Array, style: FogStyle): void;
  draw(time: number): void;
  dispose(): void;
}

/** With clouds when the device can, and always at least as a plain cover. */
export function createFogPainter(canvas: HTMLCanvasElement): FogPainter {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return new PlainPainter(canvas);
  try {
    return new CloudPainter(gl);
  } catch (error) {
    // The canvas already belongs to the graphics card, so the caller has to bring another one.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    throw error;
  }
}

class CloudPainter implements FogPainter {
  private readonly program: WebGLProgram;
  private readonly places = new Map<string, WebGLUniformLocation | null>();

  constructor(private readonly gl: WebGLRenderingContext) {
    const program = gl.createProgram();
    const parts = [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const;
    for (const [type, source] of parts) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("The fog cannot be drawn");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? "The fog cannot be drawn");
    }
    this.program = program;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    }
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
      gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    }
    // Rows of any length: by default, each one has to measure a multiple of four.
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  load({ columns, rows }: Size, cover: Uint8Array, style: FogStyle): void {
    const { gl } = this;
    const { fogColor, ...values } = cloudValues(style);
    const [width, height] = [columns * DETAIL, rows * DETAIL];
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.LUMINANCE,
      width,
      height,
      0,
      gl.LUMINANCE,
      gl.UNSIGNED_BYTE,
      cover,
    );
    gl.uniform2f(this.at("size"), columns, rows);
    gl.uniform3f(this.at("fogColor"), ...fogColor);
    for (const [name, value] of Object.entries(values)) gl.uniform1f(this.at(name), value);
  }

  draw(time: number): void {
    const { gl } = this;
    gl.uniform1f(this.at("fogTime"), time);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose(): void {
    // React can mount the same canvas again, so only what was made here goes away.
    this.gl.deleteProgram(this.program);
  }

  private at(name: string): WebGLUniformLocation | null {
    if (!this.places.has(name)) {
      this.places.set(name, this.gl.getUniformLocation(this.program, name));
    }
    return this.places.get(name) ?? null;
  }
}

class PlainPainter implements FogPainter {
  constructor(private readonly canvas: HTMLCanvasElement) {}

  load({ columns, rows }: Size, cover: Uint8Array, style: FogStyle): void {
    const [width, height] = [columns * DETAIL, rows * DETAIL];
    const color = cloudValues(style).fogColor.map((channel) => channel * 255);
    const image = new ImageData(width, height);
    for (const [at, covered] of cover.entries()) image.data.set([...color, covered], at * 4);
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.getContext("2d")?.putImageData(image, 0, 0);
  }

  draw(): void {}

  dispose(): void {}
}
