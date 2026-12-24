import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { TableError } from "./errors";
import { type Parcel, readParcel } from "./parcel";

/** Letters, numbers and dashes, with an extension. Never a way out of its folder. */
const FILE = /^[\w-]+(?:\.[\w-]+)+$/;
const PATH = /^\/modules\/([a-z0-9-]+)\/((?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)+)$/;

/** `module.json`, in the folder of each module. */
export const ModuleSchema = z.object({
  name: z.string().min(1).max(120),
  version: z.string().max(40).optional(),
  description: z.string().max(2000).optional(),
  /** A script of the page, whose default export receives the table. */
  script: z.string().regex(FILE).optional(),
  style: z.string().regex(FILE).optional(),
  /** Things to bring to the campaign, with the format of the `manifest.json` of an export. */
  content: z.string().regex(FILE).optional(),
});
export type ModuleInfo = z.infer<typeof ModuleSchema> & { id: string };

/** What whoever keeps the server added to it, each in its own folder. */
export class Modules {
  constructor(private readonly folder: string) {}

  list(): ModuleInfo[] {
    if (!existsSync(this.folder)) return [];
    return readdirSync(this.folder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^[a-z0-9-]+$/.test(entry.name))
      .flatMap(({ name: id }) => {
        try {
          const text = readFileSync(join(this.folder, id, "module.json"), "utf8");
          return [{ id, ...ModuleSchema.parse(JSON.parse(text)) }];
        } catch (error) {
          console.error(`The module "${id}" cannot be read`, error);
          return [];
        }
      });
  }

  file(path: string): string | undefined {
    const [, id, name] = PATH.exec(path) ?? [];
    if (!id || !name) return undefined;
    const file = join(this.folder, id, name);
    return existsSync(file) && statSync(file).isFile() ? file : undefined;
  }

  contentOf(id: string): Parcel {
    const content = this.list().find((one) => one.id === id)?.content;
    if (!content) throw new TableError("not-found", `The module "${id}" has no content`);
    try {
      return readParcel(readFileSync(join(this.folder, id, content), "utf8"));
    } catch (error) {
      if (error instanceof TableError) throw error;
      throw new TableError("not-found", `The module "${id}" has no content`);
    }
  }
}
