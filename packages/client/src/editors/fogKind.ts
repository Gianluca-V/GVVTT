import { FOG_PRESETS, type FogStyle, fogStyleOf } from "@gvvtt/rules";

export type FogKind = "none" | keyof typeof FOG_PRESETS | "custom";

/** The kind of fog that a scene has, or "custom" once somebody changed any of its settings. */
export function kindOfFog(scene: {
  fog?: boolean | undefined;
  autoVision?: boolean | undefined;
  fogStyle?: FogStyle | undefined;
}): FogKind {
  if (!scene.fog) return "none";
  const style = fogStyleOf(scene);
  const kinds = scene.autoVision ? (["light"] as const) : (["dark", "white"] as const);
  const same = (preset: FogStyle) =>
    (Object.keys(preset) as (keyof FogStyle)[]).every((field) => preset[field] === style[field]);
  return kinds.find((kind) => same(FOG_PRESETS[kind])) ?? "custom";
}
