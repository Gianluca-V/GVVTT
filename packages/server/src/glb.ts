import { z } from "zod";

/** What the page needs to know to show a model. Everything else is left to its loader. */
const DocumentSchema = z.object({
  asset: z.object({ version: z.string().startsWith("2.") }),
  extensionsRequired: z.array(z.string()).default([]),
  buffers: z.array(z.object({ uri: z.string().optional() })).default([]),
  accessors: z.array(z.object({ count: z.number() })).default([]),
  images: z.array(z.object({ uri: z.string().optional() })).default([]),
});

/** Compressions that need decoders which the page does not include. */
const COMPRESSED = [
  "KHR_draco_mesh_compression",
  "EXT_meshopt_compression",
  "KHR_meshopt_compression",
  "KHR_texture_basisu",
];

const HEADER = 12;
const CHUNK_HEADER = 8;

export const isGlb = (file: Buffer) => file.toString("latin1", 0, 4) === "glTF";

/**
 * Checks a binary glTF file, the format that Blender exports. "unsupported" is a correct file that
 * the page could not show: it is compressed, or it needs other files.
 */
export function checkModel(file: Buffer): "ok" | "damaged" | "unsupported" {
  const start = HEADER + CHUNK_HEADER;
  if (file.length < start || file.readUInt32LE(4) !== 2) return "damaged";
  if (file.readUInt32LE(8) !== file.length) return "damaged";
  const end = start + file.readUInt32LE(HEADER);
  if (file.toString("latin1", HEADER + 4, start) !== "JSON" || end > file.length) return "damaged";

  let content: unknown;
  try {
    content = JSON.parse(file.toString("utf8", start, end));
  } catch {
    return "damaged";
  }
  const { success, data } = DocumentSchema.safeParse(content);
  if (!success) return "damaged";
  // Numbers that the file does not hold would only fill the memory of whoever opens it.
  if (data.accessors.some(({ count }) => count > file.length)) return "damaged";
  const needsFiles = [...data.buffers, ...data.images].some(({ uri }) => uri !== undefined);
  const compressed = data.extensionsRequired.some((name) => COMPRESSED.includes(name));
  return needsFiles || compressed ? "unsupported" : "ok";
}
