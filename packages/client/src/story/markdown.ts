/** The part of Markdown that a journal uses. It only describes: nothing here is ever HTML. */
export type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph" | "quote"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "rule" };

export type Inline =
  | string
  | { kind: "strong" | "em"; children: Inline[] }
  | { kind: "code"; text: string }
  | { kind: "link"; href: string; label: string }
  /** Something of the table, by its name. */
  | { kind: "wiki"; name: string; label: string }
  | { kind: "roll"; formula: string };

const HEADING = /^(#{1,4})\s+(.+)$/;
const RULE = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/;
const BULLET = /^\s*[-*+]\s+(.*)$/;
const NUMBER = /^\s*\d{1,4}[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_LINE = /^\s*\|[\s:|-]+\|\s*$/;

const cellsOf = (line: string) => line.trim().slice(1, -1).split("|").map((cell) => cell.trim());

export function parseText(text: string): Block[] {
  const lines = text.split(/\r?\n/);
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const finish = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join("\n") });
    paragraph = [];
  };
  /** The lines from here that look the same, already without their mark. */
  const run = (start: number, pattern: RegExp) => {
    const found: string[] = [];
    for (let at = start; at < lines.length; at++) {
      const line = RULE.test(lines[at] ?? "") ? undefined : pattern.exec(lines[at] ?? "")?.[1];
      if (line === undefined) break;
      found.push(line);
    }
    return found;
  };
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at] ?? "";
    const heading = HEADING.exec(line);
    if (!line.trim()) finish();
    else if (heading) {
      finish();
      blocks.push({ kind: "heading", level: heading[1]?.length ?? 1, text: heading[2] ?? "" });
    } else if (RULE.test(line)) {
      finish();
      blocks.push({ kind: "rule" });
    } else if (BULLET.test(line) || NUMBER.test(line)) {
      finish();
      const ordered = NUMBER.test(line);
      const items = run(at, ordered ? NUMBER : BULLET);
      blocks.push({ kind: "list", ordered, items });
      at += items.length - 1;
    } else if (QUOTE.test(line)) {
      finish();
      const quoted = run(at, QUOTE);
      blocks.push({ kind: "quote", text: quoted.join("\n") });
      at += quoted.length - 1;
    } else if (TABLE_ROW.test(line) && TABLE_LINE.test(lines[at + 1] ?? "")) {
      finish();
      const rows: string[][] = [];
      let next = at + 2;
      while (TABLE_ROW.test(lines[next] ?? "")) rows.push(cellsOf(lines[next++] ?? ""));
      blocks.push({ kind: "table", head: cellsOf(line), rows });
      at = next - 1;
    } else paragraph.push(line);
  }
  finish();
  return blocks;
}

// Each piece has a longest length, so that no text takes long to read.
const PIECES = new RegExp(
  [
    String.raw`\[\[([^[\]\n]{1,200})\]\]`,
    String.raw`\[([^[\]\n]{1,300})\]\((https?:\/\/[^\s()]{1,1000})\)`,
    "`([^`\\n]{1,500})`",
    String.raw`\*\*(?=\S)((?:[^*\n]|\*(?!\*)){1,2000}?\*?)\*\*`,
    String.raw`\*(?=[^\s*])([^*\n]{1,2000}?)(?<=\S)\*`,
    String.raw`(?<![\p{L}\p{N}_])_(?=[^\s_])([^_\n]{1,2000}?)(?<=\S)_(?![\p{L}\p{N}_])`,
  ].join("|"),
  "gu",
);
const LONGEST = 20_000;

export function parseInline(text: string): Inline[] {
  if (text.length > LONGEST) return [text];
  const found: Inline[] = [];
  let from = 0;
  for (const match of text.matchAll(PIECES)) {
    const [whole, inside, label, href, code, strong, star, underscore] = match;
    if (match.index > from) found.push(text.slice(from, match.index));
    from = match.index + whole.length;
    const em = star ?? underscore;
    if (inside !== undefined) found.push(bracketed(inside));
    else if (href !== undefined) found.push({ kind: "link", href, label: label ?? href });
    else if (code !== undefined) found.push({ kind: "code", text: code });
    else if (strong !== undefined) found.push({ kind: "strong", children: parseInline(strong) });
    else if (em !== undefined) found.push({ kind: "em", children: parseInline(em) });
  }
  if (from < text.length) found.push(text.slice(from));
  return found;
}

function bracketed(inside: string): Inline {
  const formula = /^\/(?:r|tirar)\s+(.+)$/.exec(inside)?.[1];
  if (formula) return { kind: "roll", formula: formula.trim() };
  const [name = "", label] = inside.split("|");
  return { kind: "wiki", name: name.trim(), label: (label ?? name).trim() };
}
