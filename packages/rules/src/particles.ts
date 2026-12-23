/** The models of the props that are only particles. */
const PARTICLES = /^fx-/;
/** Those that cover their whole scene, wherever their token is. */
const WEATHER = /^fx-sky-/;

export const isParticles = (model: string | undefined): boolean =>
  model !== undefined && PARTICLES.test(model);

/** Creatures and people stand on their token, instead of being the token like a table is. */
export const isFigure = ({
  model,
  figure,
}: {
  model?: string | undefined;
  figure?: object | undefined;
}): boolean => figure !== undefined || /^(creature|npc)-/.test(model ?? "");

/** Who moves by walking. Things and what is part of the place are only put somewhere else. */
export const walks = (token: Parameters<typeof isFigure>[0] & { fixed?: boolean | undefined }): boolean =>
  !token.fixed && (!token.model || isFigure(token));

export const isWeather = (model: string | undefined): boolean =>
  model !== undefined && WEATHER.test(model);
