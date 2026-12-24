import { FOG_PRESETS, type FogStyle, fogStyleOf } from "@gvvtt/rules";
import type { EntityOf } from "@gvvtt/server";
import { useMemo } from "react";
import { t } from "../i18n";
import { coverOf } from "../map/fog";
import { FogLayer } from "../map/FogLayer";
import { CheckField, choicesOf, ColorField, RangeField, SelectField } from "../ui/controls";
import type { Draft } from "../ui/draft";
import { type FogKind, kindOfFog } from "./fogKind";

type Scene = Draft<EntityOf<"scene">>;

/** Which fog a scene has, how it is uncovered and how it looks. */
export function FogFields({ draft, set }: { draft: Scene; set(change: Scene): void }) {
  const kind = kindOfFog(draft);
  const style = fogStyleOf(draft);
  const change = (next: Partial<FogStyle>) => set({ fogStyle: { ...style, ...next } });
  const choose = (next: FogKind | undefined) => {
    if (next === undefined || next === "custom") return;
    if (next === "none") set({ fog: false, autoVision: false });
    else set({ fog: true, autoVision: next === "light", fogStyle: FOG_PRESETS[next] });
  };
  // Nobody chooses "custom": it is what a fog becomes once something in it changes.
  const kinds = choicesOf(t.fog.kinds).filter(([id]) => id !== "custom" || kind === "custom");
  return (
    <>
      <div className="fields">
        <SelectField
          label={t.fog.title}
          value={kind}
          onChange={choose}
          choices={kinds}
        />
        {draft.fog ? (
          <SelectField
            label={t.fog.uncover}
            value={draft.autoVision ? "auto" : "manual"}
            // The look stays as it was, even if it was only the one of that way of uncovering.
            onChange={(way) => set({ autoVision: way === "auto", fogStyle: style })}
            choices={choicesOf(t.fog.ways)}
          />
        ) : null}
        {draft.fog && draft.autoVision ? (
          <SelectField
            label={t.scene.light}
            value={draft.light ?? "bright"}
            onChange={(light) => set({ light })}
            choices={choicesOf(t.scene.lights)}
          />
        ) : null}
      </div>
      {draft.fog && draft.autoVision ? (
        <CheckField
          label={t.scene.daylight}
          checked={draft.daylight ?? false}
          onChange={(daylight) => set({ daylight })}
        />
      ) : null}
      {draft.fog ? (
        <>
          <p className="field-hint">{draft.autoVision ? t.fog.autoHint : t.fog.manualHint}</p>
          <details>
            <summary>{t.fog.adjust}</summary>
            <Preview style={style} />
            <div className="fields">
              <ColorField
                label={t.fog.color}
                value={style.color}
                onChange={(color) => change({ color })}
              />
              <RangeField
                label={t.fog.clouds}
                hint={t.fog.cloudsHint}
                value={style.clouds}
                onChange={(clouds) => change({ clouds })}
              />
              <RangeField
                label={t.fog.scale}
                value={style.scale}
                onChange={(scale) => change({ scale })}
                min={1}
                max={20}
                step={0.5}
              />
              <RangeField
                label={t.fog.speed}
                value={style.speed}
                onChange={(speed) => change({ speed })}
              />
              <RangeField
                label={t.fog.softness}
                value={style.softness}
                onChange={(softness) => change({ softness })}
              />
              <RangeField
                label={t.fog.glow}
                value={style.glow}
                onChange={(glow) => change({ glow })}
              />
              <RangeField
                label={t.fog.height}
                hint={t.fog.heightHint}
                value={style.height}
                onChange={(height) => change({ height })}
                max={6}
                step={0.25}
              />
              {draft.autoVision ? (
                <RangeField
                  label={t.fog.memory}
                  hint={t.fog.memoryHint}
                  value={style.memory}
                  onChange={(memory) => change({ memory })}
                />
              ) : null}
              <RangeField
                label={t.fog.gmOpacity}
                value={style.gmOpacity}
                onChange={(gmOpacity) => change({ gmOpacity })}
                min={10}
                max={90}
              />
            </div>
          </details>
        </>
      ) : null}
    </>
  );
}

const SAMPLE = { columns: 12, rows: 3 };

/** Covered on the left, remembered in the middle and clear on the right, as players see it. */
function Preview({ style }: { style: FogStyle }) {
  const cover = useMemo(() => {
    const shades = Uint8Array.from({ length: SAMPLE.columns * SAMPLE.rows }, (_, square) => {
      const column = square % SAMPLE.columns;
      return column < 4 ? 0 : column < 5 ? 1 : 3;
    });
    return coverOf(SAMPLE, shades, undefined, style);
  }, [style]);
  return (
    <div className="fog-preview" role="img" aria-label={t.fog.preview}>
      <FogLayer {...SAMPLE} cover={cover} style={style} seeThrough={false} />
    </div>
  );
}
