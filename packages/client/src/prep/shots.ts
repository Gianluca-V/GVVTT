import { type Figure, tokenOfProp } from "@gvvtt/rules";
import type { Prop } from "@gvvtt/rules/workshop";
import type { Shot } from "../map/photo";
import type { SeenToken } from "../table/model";
import type { Placeable } from "./carry";

const ORIGIN = { x: 0, y: 0 };

/** What a list shows of something that is still nowhere, so nothing in it is hidden. */
const shown = (data: Omit<ReturnType<typeof tokenOfProp>, "hidden">, id: string): SeenToken => ({
  ...{ id, sceneId: "", conditions: [], position: { ...ORIGIN, elevation: 0 } },
  ...data,
  hidden: false,
});

export const shotOfProp = (prop: Prop): Shot => ({
  key: prop.id,
  tokens: () => [shown(tokenOfProp(prop), prop.id)],
  ...{ width: 176, height: 176 },
});

export const shotOfPlace = (place: Placeable, look: string): Shot => ({
  key: look,
  tokens: () => place.build("", ORIGIN).tokens.map((token, index) => shown(token, String(index))),
  ...{ width: 352, height: 264, isPlace: true },
});

/** What somebody looks like on the map. */
export interface Look {
  model?: string | undefined;
  figure?: Figure | undefined;
}

/** The face of somebody, for the round tokens. */
export function portraitOf(look: Look): Shot | undefined {
  const shot = shotOfLook(look);
  return shot && { ...shot, key: `${shot.key} face`, isPortrait: true };
}

/** The picture of somebody, whatever their size: it always fills the frame. */
export function shotOfLook({ model, figure }: Look, side = 176): Shot | undefined {
  if (!model && !figure) return undefined;
  const token: SeenToken = {
    ...{ id: "look", sceneId: "", name: "", size: "medium", color: "#888888", hidden: false },
    ...{ conditions: [], position: { ...ORIGIN, elevation: 0 } },
    ...(model ? { model } : {}),
    ...(figure ? { figure: { ...figure, scale: 1 } } : {}),
  };
  const key = figure ? `${figure.assetId} ${figure.turn} ${model}` : (model ?? "");
  return { key: side === 176 ? key : `${key} ${side}`, tokens: () => [token], width: side, height: side };
}
