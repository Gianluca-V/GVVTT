import type { LightRadius } from "@gvvtt/rules";
import { t } from "../i18n";
import { FLAME } from "../map/lighting";
import { CheckField, ColorField, NumberField } from "../ui/controls";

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
        </div>
      ) : null}
      {hint && light ? <p className="field-hint">{hint}</p> : null}
    </>
  );
}
