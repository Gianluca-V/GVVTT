import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ZipError, ZipReader, ZipWriter } from "../src/zip";

describe("zip files", () => {
  let folder: string;
  let path: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "gvvtt-zip-"));
    path = join(folder, "one.zip");
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  async function write(files: Record<string, Buffer>): Promise<Buffer> {
    const parts: Buffer[] = [];
    const zip = new ZipWriter(async (part) => void parts.push(part));
    for (const [name, content] of Object.entries(files)) await zip.add(name, content);
    await zip.end();
    return Buffer.concat(parts);
  }

  it("reads what it writes, one file at a time", async () => {
    writeFileSync(path, await write({ "año.json": Buffer.from("{}"), "b/vacío": Buffer.alloc(0) }));
    const zip = await ZipReader.open(path);
    expect(zip.names()).toEqual(["año.json", "b/vacío"]);
    expect((await zip.read("año.json", 100))?.toString()).toBe("{}");
    expect(await zip.read("b/vacío", 100)).toHaveLength(0);
    expect(await zip.read("other", 100)).toBeUndefined();
    await expect(zip.read("año.json", 1)).rejects.toThrow(ZipError);
    await zip.close();
  });

  it("reads files that another program compressed, and not further than it should", async () => {
    const content = Buffer.alloc(5000, "a");
    const packed = deflateRawSync(content);
    // The same zip that it writes, saying that its content is compressed.
    const zipped = await write({ a: packed });
    const central = zipped.indexOf(Buffer.from([0x50, 0x4b, 1, 2]));
    zipped.writeUInt16LE(8, central + 10);
    zipped.writeUInt32LE(crc32(content), central + 16);
    zipped.writeUInt32LE(5000, central + 24);
    writeFileSync(path, zipped);
    const zip = await ZipReader.open(path);
    expect(await zip.read("a", 5000)).toEqual(content);
    await zip.close();

    // It says that it is small, and it is not.
    zipped.writeUInt32LE(10, central + 24);
    writeFileSync(path, zipped);
    const liar = await ZipReader.open(path);
    await expect(liar.read("a", 100)).rejects.toThrow(ZipError);
    await liar.close();
  });

  it("refuses what is not a zip, or is damaged", async () => {
    writeFileSync(path, "not a zip");
    await expect(ZipReader.open(path)).rejects.toThrow(ZipError);
    writeFileSync(path, "");
    await expect(ZipReader.open(path)).rejects.toThrow(ZipError);
    const good = await write({ a: Buffer.from("hello") });
    good.write("H", good.indexOf("hello"));
    writeFileSync(path, good);
    const zip = await ZipReader.open(path);
    await expect(zip.read("a", 100)).rejects.toThrow("damaged");
    await zip.close();
  });
});
