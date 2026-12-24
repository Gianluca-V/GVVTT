import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { checkModel, isGlb } from "./glb";

/** Formats are recognized by their content. SVG is left out because it can carry scripts. */
const IMAGES = [
  { extension: "png", type: "image/png", matches: (b: Buffer) => hex(b, 0, 8) === "89504e470d0a1a0a" },
  { extension: "jpg", type: "image/jpeg", matches: (b: Buffer) => hex(b, 0, 3) === "ffd8ff" },
  {
    extension: "webp",
    type: "image/webp",
    matches: (b: Buffer) =>
      b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
  },
];
/** Only the GM uploads them. */
const SOUNDS = [
  {
    extension: "mp3",
    type: "audio/mpeg",
    // With its title first, or straight into the sound.
    matches: (b: Buffer) =>
      b.toString("latin1", 0, 3) === "ID3" || (b[0] === 0xff && ((b[1] ?? 0) & 0xe6) === 0xe2),
  },
  { extension: "ogg", type: "audio/ogg", matches: (b: Buffer) => b.toString("latin1", 0, 4) === "OggS" },
  {
    extension: "wav",
    type: "audio/wav",
    matches: (b: Buffer) =>
      b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WAVE",
  },
  {
    extension: "m4a",
    type: "audio/mp4",
    matches: (b: Buffer) => b.toString("latin1", 4, 11) === "ftypM4A",
  },
];
/** Only the GM uploads them. An m4a is recognized before, since it begins like an mp4. */
const VIDEOS = [
  {
    extension: "mp4",
    type: "video/mp4",
    matches: (b: Buffer) => b.toString("latin1", 4, 8) === "ftyp",
  },
  { extension: "webm", type: "video/webm", matches: (b: Buffer) => hex(b, 0, 4) === "1a45dfa3" },
];
const hex = (buffer: Buffer, start: number, end: number) => buffer.toString("hex", start, end);
const MODEL = { extension: "glb", type: "model/gltf-binary" };
const PDF = {
  extension: "pdf",
  type: "application/pdf",
  matches: (b: Buffer) => b.toString("latin1", 0, 5) === "%PDF-",
};
export const ASSET_PATH = /^\/assets\/([0-9a-f]{64}\.(png|jpg|webp|pdf|glb|mp3|ogg|wav|m4a|mp4|webm))$/;

export type Format = "damaged" | "unknown" | "unsupported" | { extension: string; isFilm: boolean };

/** What a file is, by its content, if the table can use it. */
export function formatOf(content: Buffer): Format {
  if (isGlb(content)) {
    const verdict = checkModel(content);
    return verdict === "ok" ? { extension: MODEL.extension, isFilm: false } : verdict;
  }
  const film = [...SOUNDS, ...VIDEOS].find(({ matches }) => matches(content));
  const format = film ?? [...IMAGES, PDF].find(({ matches }) => matches(content));
  return format ? { extension: format.extension, isFilm: film !== undefined } : "unknown";
}

export const typeOf = (extension: string | undefined): string | undefined =>
  [...IMAGES, ...SOUNDS, ...VIDEOS, PDF, MODEL].find((one) => one.extension === extension)?.type;

/** The name of a file is the hash of its content, so it can never change. */
export const nameOf = (content: Buffer, extension: string): string =>
  `${createHash("sha256").update(content).digest("hex")}.${extension}`;

/** Files being written now. Windows refuses two renames to the same name at the same time. */
const writing = new Map<string, Promise<void>>();

export function storeAsset(folder: string, name: string, content: Buffer): Promise<void> {
  const file = join(folder, name);
  const current = writing.get(file);
  if (current) return current;
  const write = writeOnce(folder, name, content).finally(() => writing.delete(file));
  writing.set(file, write);
  return write;
}

async function writeOnce(folder: string, name: string, content: Buffer): Promise<void> {
  await mkdir(folder, { recursive: true });
  // A power cut can leave a file with its final name and without all its content.
  const current = await stat(join(folder, name)).catch(() => undefined);
  if (current?.size === content.length) return;
  // Written apart first, so an interruption never leaves half a file under its final name.
  const partial = join(folder, `${randomUUID()}.partial`);
  try {
    await writeFile(partial, content, { flush: true });
    await rename(partial, join(folder, name));
  } finally {
    await rm(partial, { force: true });
  }
}
