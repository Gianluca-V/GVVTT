import { type FileHandle, open } from "node:fs/promises";
import { crc32, inflateRawSync } from "node:zlib";

/** Without the extension for bigger ones, nothing in a zip can begin after this. */
const MOST = 0xffffffff;
const [LOCAL, CENTRAL, END] = [0x04034b50, 0x02014b50, 0x06054b50];
/** Names are written in UTF-8. */
const UTF8 = 0x0800;
const END_SIZE = 22;

/** A file that is not a zip, or that does not follow it. */
export class ZipError extends Error {
  override name = "ZipError";
}

/** Fields of a header, each with its size in bytes. */
function pack(fields: readonly (readonly [size: 2 | 4, value: number])[]): Buffer {
  const buffer = Buffer.alloc(fields.reduce((sum, [size]) => sum + size, 0));
  let at = 0;
  for (const [size, value] of fields) {
    if (size === 2) buffer.writeUInt16LE(value, at);
    else buffer.writeUInt32LE(value >>> 0, at);
    at += size;
  }
  return buffer;
}

/** Writes files one after another, as they are: almost all of them are already compressed. */
export class ZipWriter {
  private readonly directory: Buffer[] = [];
  private offset = 0;

  constructor(private readonly write: (part: Buffer) => Promise<void>) {}

  async add(name: string, content: Buffer): Promise<void> {
    const text = Buffer.from(name, "utf8");
    if (this.offset + content.length > MOST) throw new ZipError("Too big for a zip");
    const shared = [
      ...[[2, UTF8], [2, 0], [2, 0], [2, 0x21]],
      ...[[4, crc32(content)], [4, content.length], [4, content.length], [2, text.length], [2, 0]],
    ] as [2 | 4, number][];
    this.directory.push(
      pack([
        ...([[4, CENTRAL], [2, 20], [2, 20], ...shared] as [2 | 4, number][]),
        ...([[2, 0], [2, 0], [2, 0], [4, 0], [4, this.offset]] as [2 | 4, number][]),
      ]),
      text,
    );
    for (const part of [pack([[4, LOCAL], [2, 20], ...shared]), text, content]) {
      this.offset += part.length;
      await this.write(part);
    }
  }

  async end(): Promise<void> {
    const directory = Buffer.concat(this.directory);
    const count = this.directory.length / 2;
    if (count > 0xffff || this.offset > MOST) throw new ZipError("Too big for a zip");
    await this.write(directory);
    await this.write(
      pack([
        ...([[4, END], [2, 0], [2, 0], [2, count], [2, count]] as [2 | 4, number][]),
        ...([[4, directory.length], [4, this.offset], [2, 0]] as [2 | 4, number][]),
      ]),
    );
  }
}

interface Entry {
  method: number;
  packed: number;
  size: number;
  crc: number;
  offset: number;
}

/** Reads the files of a zip one by one, without loading the rest. */
export class ZipReader {
  private constructor(
    private readonly file: FileHandle,
    private readonly entries: ReadonlyMap<string, Entry>,
  ) {}

  static async open(path: string): Promise<ZipReader> {
    const file = await open(path, "r");
    try {
      return new ZipReader(file, await readDirectory(file));
    } catch (error) {
      await file.close();
      throw error;
    }
  }

  names(): string[] {
    return [...this.entries.keys()];
  }

  /** `most` protects from a small file that grows without end. */
  async read(name: string, most: number): Promise<Buffer | undefined> {
    const entry = this.entries.get(name);
    if (!entry) return undefined;
    if (entry.size > most) throw new ZipError(`"${name}" is too big`);
    const header = await readAt(this.file, entry.offset, 30);
    if (header.readUInt32LE(0) !== LOCAL) throw new ZipError("Damaged zip");
    const start = entry.offset + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
    const packed = await readAt(this.file, start, entry.packed);
    const content = unpack(packed, entry, most);
    if (content.length !== entry.size || crc32(content) !== entry.crc) {
      throw new ZipError(`"${name}" is damaged`);
    }
    return content;
  }

  close(): Promise<void> {
    return this.file.close();
  }
}

function unpack(packed: Buffer, { method }: Entry, most: number): Buffer {
  if (method === 0) return packed;
  if (method !== 8) throw new ZipError("Unknown compression");
  try {
    return inflateRawSync(packed, { maxOutputLength: most });
  } catch {
    throw new ZipError("Damaged zip");
  }
}

async function readAt(file: FileHandle, position: number, length: number): Promise<Buffer> {
  const { size } = await file.stat();
  if (position < 0 || position + length > size) throw new ZipError("Incomplete zip");
  const buffer = Buffer.alloc(length);
  await file.read(buffer, 0, length, position);
  return buffer;
}

async function readDirectory(file: FileHandle): Promise<Map<string, Entry>> {
  const { size } = await file.stat();
  // The end can have a comment after it.
  const tail = await readAt(file, Math.max(0, size - 0xffff - END_SIZE), Math.min(size, 0xffff + END_SIZE));
  let at = tail.length - END_SIZE;
  while (at >= 0 && tail.readUInt32LE(at) !== END) at--;
  if (at < 0) throw new ZipError("Not a zip");
  const [length, offset] = [tail.readUInt32LE(at + 12), tail.readUInt32LE(at + 16)];
  const directory = await readAt(file, offset, length);
  const entries = new Map<string, Entry>();
  for (let next = 0; next + 46 <= directory.length; ) {
    if (directory.readUInt32LE(next) !== CENTRAL) throw new ZipError("Damaged zip");
    const [name, extra, comment] = [28, 30, 32].map((field) => directory.readUInt16LE(next + field)) as [
      number,
      number,
      number,
    ];
    entries.set(directory.toString("utf8", next + 46, next + 46 + name), {
      method: directory.readUInt16LE(next + 10),
      crc: directory.readUInt32LE(next + 16),
      packed: directory.readUInt32LE(next + 20),
      size: directory.readUInt32LE(next + 24),
      offset: directory.readUInt32LE(next + 42),
    });
    next += 46 + name + extra + comment;
  }
  return entries;
}
