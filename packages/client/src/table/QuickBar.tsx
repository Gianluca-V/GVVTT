import { isFormula } from "@gvvtt/rules";
import { ArrowDown, ArrowUp, Pencil, Trash2, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { Button, IconButton, TextField } from "../ui/controls";
import { Dialog } from "../ui/Dialog";
import { newId } from "../ui/ids";
import { actorOfStep, commandOf, type Macro, profileOf, type Step } from "./profile";
import { useTable } from "./session";
import { isWriting } from "./shortcuts";

const MOST = 20;
const MOST_STEPS = 5;

/** Runs a button of the bar, one step after another, until something goes wrong. */
export function useMacro() {
  const { run, onMap, rollOptions, setRollOptions, target } = useTable();
  return async ({ steps }: Macro) => {
    for (const step of steps) {
      const actor = actorOfStep(step);
      const place = actor
        ? onMap(actor)
        : {
            ...(target ? { targetTokenId: target.id } : {}),
            ...(rollOptions.secret ? { secret: true as const } : {}),
          };
      if (!(await run(commandOf(step, place, rollOptions)))) return;
    }
    setRollOptions({ mode: "normal", bonus: "" });
  };
}

/** One button for each thing that somebody does all the time, also with the keys 1 to 0. */
export function QuickBar() {
  const { entries, isGm, isWatching } = useTable();
  const [arranging, setArranging] = useState(false);
  const { macros } = profileOf(entries, isGm);
  const play = useMacro();
  useEffect(() => {
    if (!macros.length || isWatching) return;
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (!/^Digit\d$/.test(event.code) || event.shiftKey) return;
      if (isWriting(event.target) || document.querySelector("dialog[open]")) return;
      const macro = macros[(Number(event.code.slice(5)) + 9) % 10];
      if (!macro) return;
      event.preventDefault();
      void play(macro);
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  });
  if (!macros.length) return null;
  return (
    <nav className="quick-bar plate" aria-label={t.macros.title}>
      <ol>
        {macros.map((macro, index) => (
          <li key={macro.id}>
            <button type="button" disabled={isWatching} onClick={() => play(macro)}>
              {index < 10 ? <kbd>{(index + 1) % 10}</kbd> : null}
              {macro.name}
            </button>
          </li>
        ))}
      </ol>
      <IconButton label={t.macros.arrange} onClick={() => setArranging(true)}>
        <Pencil aria-hidden />
      </IconButton>
      {arranging ? <MacroEditor onClose={() => setArranging(false)} /> : null}
    </nav>
  );
}

export function MacroEditor({ onClose }: { onClose(): void }) {
  const { entries, isGm, run, lastAction } = useTable();
  const { macros } = profileOf(entries, isGm);
  const [openId, setOpenId] = useState<string>();
  const [name, setName] = useState<string>();
  const [formula, setFormula] = useState<string>();
  const open = macros.find(({ id }) => id === openId);
  const save = (next: Macro[]) => run({ type: "profile.set", macros: next });
  const change = (id: string, part: Partial<Macro>) =>
    save(macros.map((macro) => (macro.id === id ? { ...macro, ...part } : macro)));
  const isRight = formula !== undefined && isFormula(formula.trim());

  /** Another step for the open one, or a new button. */
  const add = async (step: Step, called: string) => {
    if (open) return change(open.id, { steps: [...open.steps, step] });
    const text = name?.trim() || called;
    const macro = { id: newId(text), name: text.slice(0, 40), steps: [step] };
    if (await save([...macros, macro])) setName(undefined);
  };
  const move = (index: number, by: number) => {
    const next = [...macros];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(index + by, 0, moved);
    void save(next);
  };
  const isFull = open ? open.steps.length >= MOST_STEPS : macros.length >= MOST;

  return (
    <Dialog title={t.macros.title} onClose={onClose} narrow>
      <div className="form-body">
        <p className="field-hint">{t.macros.hint}</p>
        <ol className="rows">
          {macros.map((macro, index) => (
            <li key={macro.id}>
              <button
                type="button"
                className="row-name"
                aria-pressed={openId === macro.id}
                onClick={() => setOpenId(openId === macro.id ? undefined : macro.id)}
              >
                {macro.name} <small>{macro.steps.map((step) => describeStep(step)).join(" → ")}</small>
              </button>
              <IconButton
                label={t.macros.up(macro.name)}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp aria-hidden />
              </IconButton>
              <IconButton
                label={t.macros.down(macro.name)}
                disabled={index === macros.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown aria-hidden />
              </IconButton>
              <IconButton
                label={`${t.delete}: ${macro.name}`}
                onClick={() => save(macros.filter(({ id }) => id !== macro.id))}
              >
                <Trash2 aria-hidden />
              </IconButton>
            </li>
          ))}
        </ol>
        {open ? (
          <TextField
            key={open.id}
            label={t.name}
            value={open.name}
            onChange={(next) => next?.trim() && void change(open.id, { name: next })}
            maxLength={40}
          />
        ) : (
          <TextField label={t.macros.name} value={name} onChange={setName} maxLength={40} />
        )}
        <div className="inline-form">
          <TextField
            label={open ? t.macros.moreFormula : t.macros.formula}
            value={formula}
            onChange={setFormula}
            placeholder={t.rolls.formulaHint}
            maxLength={100}
          />
          <Button
            disabled={!isRight || isFull}
            onClick={async () => {
              const text = formula?.trim() ?? "";
              await add({ type: "roll.formula", formula: text, label: name?.trim() ?? open?.name ?? "" }, text);
              setFormula(undefined);
            }}
          >
            {t.macros.add}
          </Button>
        </div>
        <Button
          kind="primary"
          disabled={!lastAction || isFull}
          onClick={() => lastAction && add(lastAction.step, lastAction.name)}
        >
          <Zap aria-hidden />
          {lastAction ? t.macros.addLast(lastAction.name) : t.macros.noLast}
        </Button>
      </div>
    </Dialog>
  );
}

function describeStep({ type, formula }: Step): string {
  if (type === "roll.formula") return String(formula);
  return t.macros.steps[type as keyof typeof t.macros.steps] ?? String(type);
}
