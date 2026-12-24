import { isFormula, sectionsOf } from "@gvvtt/rules";
import { Eye, EyeOff } from "lucide-react";
import { Fragment, type ReactNode, useMemo } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button } from "../ui/controls";
import { type Target, targetOf } from "./links";
import { type Block, type Inline, parseInline, parseText } from "./markdown";

/** Takes somebody to what a text mentions. */
export function useVisit(): (target: Target) => void {
  const { openSheet, openScene, inspect, read, setTab } = useTable();
  return ({ kind, id }) => {
    if (kind === "journal") read(id);
    else if (kind === "character" || kind === "npc") openSheet({ kind, id });
    else if (kind === "scene") openScene(id);
    else if (kind === "item" || kind === "spell" || kind === "feat") inspect({ kind, id });
    else setTab("group");
    if (kind !== "item" && kind !== "spell" && kind !== "feat") inspect(undefined);
  };
}

/** A text with its format, its links and its dice. */
export function Prose({ text }: { text: string }) {
  const blocks = useMemo(() => parseText(text), [text]);
  return (
    <div className="prose text">
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </div>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "heading":
      return block.level < 3 ? (
        <h3>
          <Line text={block.text} />
        </h3>
      ) : (
        <h4>
          <Line text={block.text} />
        </h4>
      );
    case "rule":
      return <hr />;
    case "quote":
      return (
        <blockquote>
          <Line text={block.text} />
        </blockquote>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List>
          {block.items.map((item, index) => (
            <li key={index}>
              <Line text={item} />
            </li>
          ))}
        </List>
      );
    }
    case "table":
      return (
        <div className="text-table">
          <table>
            <thead>
              <tr>
                {block.head.map((cell, index) => (
                  <th key={index}>
                    <Line text={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, place) => (
                    <td key={place}>
                      <Line text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "paragraph":
      return (
        <p>
          <Line text={block.text} />
        </p>
      );
  }
}

const Line = ({ text }: { text: string }) => <Pieces pieces={parseInline(text)} />;

function Pieces({ pieces }: { pieces: readonly Inline[] }): ReactNode {
  return pieces.map((piece, index) => <Fragment key={index}>{<Piece piece={piece} />}</Fragment>);
}

function Piece({ piece }: { piece: Inline }): ReactNode {
  if (typeof piece === "string") return piece;
  switch (piece.kind) {
    case "strong":
      return (
        <strong>
          <Pieces pieces={piece.children} />
        </strong>
      );
    case "em":
      return (
        <em>
          <Pieces pieces={piece.children} />
        </em>
      );
    case "code":
      return <code>{piece.text}</code>;
    case "link":
      return (
        <a href={piece.href} target="_blank" rel="noreferrer noopener">
          {piece.label}
        </a>
      );
    case "wiki":
      return <Mention {...piece} />;
    case "roll":
      return <Dice formula={piece.formula} />;
  }
}

function Mention({ name, label }: { name: string; label: string }) {
  const { entries, content, isGm } = useTable();
  const visit = useVisit();
  const target = targetOf(name, entries, content);
  if (!target) {
    // A player must not learn from it that there is something that they do not see.
    return isGm ? <span className="link-lost" title={t.story.lost}>{label}</span> : label;
  }
  return (
    <button type="button" className="text-link" onClick={() => visit(target)}>
      {label}
    </button>
  );
}

function Dice({ formula }: { formula: string }) {
  const { run } = useTable();
  if (!isFormula(formula)) return formula;
  return (
    <button
      type="button"
      className="text-dice"
      title={t.story.rollThis}
      onClick={() => run({ type: "roll.formula", formula, label: "" })}
    >
      {formula}
    </button>
  );
}

/** A text with its secrets apart, for whoever can reveal them. */
export function SecretProse({
  text,
  onToggle,
}: {
  text: string;
  onToggle?: ((secret: number) => void) | undefined;
}) {
  return sectionsOf(text).map((section, index) => {
    if (section.kind === "text") return <Prose key={index} text={section.text} />;
    const isHidden = section.kind === "secret";
    return (
      <aside key={index} className={isHidden ? "secret" : "secret secret-out"}>
        <Prose text={section.text} />
        {onToggle ? (
          <Button kind="gm" onClick={() => onToggle(section.secret)}>
            {isHidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
            {isHidden ? t.story.reveal : t.story.hideAgain}
          </Button>
        ) : (
          <small>{t.story.secret}</small>
        )}
      </aside>
    );
  });
}
