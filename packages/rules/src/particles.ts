/** The models of the props that are only particles. */
const PARTICLES = /^fx-/;
/** Those that cover their whole scene, wherever their token is. */
const WEATHER = /^fx-sky-/;

export const isParticles = (model: string | undefined): boolean =>
  model !== undefined && PARTICLES.test(model);

export const isWeather = (model: string | undefined): boolean =>
  model !== undefined && WEATHER.test(model);
