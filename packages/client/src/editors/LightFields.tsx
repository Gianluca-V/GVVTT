import type { LightRadius } from "@gvvtt/rules";
import { t } from "../i18n";
import { FLAME } from "../map/lighting";
import { CheckField, choicesOf, ColorField, NumberField, SelectField } from "../ui/controls";

const TORCH: LightRadius = { bright: 20, dim: 20 };

/** The light that something gives off, if any. */
export function LightFields({
  light,
  onChange,
  hint,
}: {
  light: LightRadius | undefined;
  onChange(light: LightRadius | undefined): void;
  hint?: string;
}) {
  return (
    <>
      <CheckField
        label={t.light.shines}
        checked={light !== undefined}
        onChange={(on) => onChange(on ? TORCH : undefined)}
      />
      {light ? (
        <div className="fields">
          <NumberField
            label={t.token.bright}
            hint={t.token.lightHint}
            value={light.bright}
            onChange={(bright = 0) => onChange({ ...light, bright })}
            min={0}
            max={1000}
          />
          <NumberField
            label={t.token.dim}
            value={light.dim}
            onChange={(dim = 0) => onChange({ ...light, dim })}
            min={0}
            max={1000}
          />
          <ColorField
            label={t.light.color}
            value={light.color ?? FLAME}
            onChange={(color) => onChange({ ...light, color })}
          />
          <NumberField
            label={t.light.angle}
            hint={t.light.angleHint}
            value={light.angle}
            onChange={(angle) => {
              const { angle: _, ...rest } = light;
              onChange(angle === undefined ? rest : { ...rest, angle });
            }}
            min={10}
            max={360}
          />
          <SelectField
            label={t.light.animation}
            value={light.animation}
            empty={t.light.still}
            choices={choicesOf(t.light.animations)}
            onChange={(animation) => {
              const { animation: _, ...rest } = light;
              onChange(animation ? { ...rest, animation } : rest);
            }}
          />
          <CheckField
            label={t.light.darkness}
            checked={light.darkness ?? false}
            onChange={(on) => {
              const { darkness: _, ...rest } = light;
              onChange(on ? { ...rest, darkness: true } : rest);
            }}
          />
        </div>
      ) : null}
      {hint && light ? <p className="field-hint">{hint}</p> : null}
    </>
  );
}
