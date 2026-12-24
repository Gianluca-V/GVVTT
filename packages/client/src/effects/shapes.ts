import { NOISE, PAINT, TABLE } from "./glsl";
import { GROUNDS, RIBBONS, type Shape, SIGNS, SOLIDS } from "./types";

const COMMON = /* glsl */ `
  uniform float time;
  uniform float part;
  uniform float seed;
  uniform vec2 radius;
  uniform float height;
  uniform float top;
  uniform float spin;
  uniform float detail;
  uniform float speed;
  uniform float width;
  uniform float unit;
  uniform float turn;
  uniform vec3 at;
  uniform vec3 origin;
  uniform vec3 goal;
  uniform float strength;
  varying vec2 spot;
  varying vec3 world;
  varying float rim;
  varying float measure;
`;

const TURNED = /* glsl */ `
  vec3 turnedBy(float angle, vec3 place) {
    place.xz = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * place.xz;
    return place;
  }
`;

const ON_GROUND = /* glsl */ `
  void main() {
    spot = position.xy;
    rim = 0.0;
    // Fast at first and slower at the end, like anything that spreads.
    measure = mix(radius.x, radius.y, 1.0 - (1.0 - part) * (1.0 - part)) * unit;
    world = origin + turnedBy(turn, at) * unit + turnedBy(turn + spin * time, vec3(position.x, 0.0, position.y) * measure);
    gl_Position = projectionMatrix * viewMatrix * vec4(leaning(world), 1.0);
  }
`;

const STANDING = /* glsl */ `
  void main() {
    spot = uv;
    float open = 1.0 - (1.0 - part) * (1.0 - part);
    measure = mix(radius.x, radius.y, open) * unit;
    vec3 place = position;
    vec3 out_ = normal;
    #if STANDS == 1
      place.xz *= measure * mix(1.0, top, position.y);
      place.y *= height * unit;
    #elif STANDS == 2
      place.x *= measure;
      place.y *= height * unit;
    #else
      place *= measure;
      if (height > 0.0) place.y *= height;
    #endif
    float angle = turn + spin * time;
    world = origin + turnedBy(turn, at) * unit + turnedBy(angle, place);
    vec4 seen = viewMatrix * vec4(leaning(world), 1.0);
    vec3 facing = normalize((viewMatrix * vec4(turnedBy(angle, out_), 0.0)).xyz);
    rim = abs(dot(facing, projectionMatrix[3][3] == 1.0 ? vec3(0.0, 0.0, 1.0) : normalize(-seen.xyz)));
    gl_Position = projectionMatrix * seen;
  }
`;

const BETWEEN = /* glsl */ `
  float jitter(float x, float salt) {
    float beat = floor(time * 18.0) + seed + salt;
    return noise(vec2(x * 7.0, beat * 3.7)) + 0.5 * noise(vec2(x * 19.0, beat * 5.1)) - 0.75;
  }
  vec3 wayAt(float x) {
    vec3 place = mix(origin, goal, x);
    #ifdef STRAYS
      float loose = sin(x * 3.14159) * height * unit;
      vec3 along = normalize(goal - origin + vec3(0.0001));
      vec3 across = normalize(cross(along, abs(along.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
      float salt = float(gl_InstanceID) * 11.0;
      place += across * jitter(x, salt) * loose + cross(across, along) * jitter(x + 5.0, salt + 3.0) * loose;
    #endif
    return place;
  }
  void main() {
    float reach = min(1.0, part * 5.0);
    spot = vec2(uv.x, position.y * 2.0);
    float x = uv.x * reach;
    world = wayAt(x);
    rim = float(gl_InstanceID);
    measure = distance(origin, goal);
    vec4 seen = viewMatrix * vec4(leaning(world), 1.0);
    vec4 next = viewMatrix * vec4(leaning(wayAt(x + 0.02)), 1.0);
    vec4 last = viewMatrix * vec4(leaning(wayAt(x - 0.02)), 1.0);
    vec2 along = next.xy - last.xy;
    along = length(along) > 0.0001 ? normalize(along) : vec2(0.0, 1.0);
    float thick = mix(radius.x, radius.y, part) * unit * (rim > 0.5 ? 0.5 : 1.0);
    seen.xy += vec2(-along.y, along.x) * spot.y * thick;
    gl_Position = projectionMatrix * seen;
  }
`;

const FACING = /* glsl */ `
  void main() {
    spot = position.xy;
    rim = 0.0;
    measure = mix(radius.x, radius.y, part) * unit;
    world = origin + turnedBy(turn, at) * unit;
    vec4 seen = viewMatrix * vec4(leaning(world), 1.0);
    // Only a cut goes any way: claws and teeth lean a little.
    float angle = spin == 0.0 ? sin(seed) * 0.4 : seed + spin * part;
    seen.xy += mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * position.xy * measure;
    if (projectionMatrix[3][3] == 0.0) seen.xyz *= 1.0 - min(0.3, measure / max(0.001, -seen.z));
    else seen.z += measure;
    gl_Position = projectionMatrix * seen;
  }
`;

const HELPERS = /* glsl */ `
  float line(vec2 p, vec2 a, vec2 b) {
    vec2 along = b - a;
    return length(p - a - along * clamp(dot(p - a, along) / dot(along, along), 0.0, 1.0));
  }
  float ink(float distance, float thick) {
    float soft = max(0.012, fwidth(distance) * 1.5);
    return 1.0 - smoothstep(thick, thick + soft, distance);
  }
  float ridges(vec2 p) {
    float first = 1.0 - abs(noise(p) * 2.0 - 1.0);
    float second = 1.0 - abs(noise(p * 2.1 + 9.0) * 2.0 - 1.0);
    return first * 0.7 + second * 0.3;
  }
  float edge(float r) { return 1.0 - smoothstep(0.55, 1.0, r); }
`;

/** What each shape draws: how much of it there is, `a`, and which of its colors, `tone`. */
const DRAWN: Record<Shape["kind"], string> = {
  ring: /* glsl */ `
    float inner = 1.0 - width;
    a = smoothstep(inner - 0.1, 0.92, r) * (1.0 - smoothstep(0.93, 1.0, r));
    a *= 0.75 + 0.25 * noise(vec2(atan(p.y, p.x) * 5.0, time * 3.0));
    tone = part;`,
  rune: /* glsl */ `
    float around = atan(p.y, p.x);
    a = ink(abs(r - 0.95), 0.012) + ink(abs(r - 0.74), 0.008) + ink(abs(r - 0.7), 0.004);
    float star = 9.0;
    float skip = detail > 6.5 ? 3.0 : detail > 4.5 ? 2.0 : 1.0;
    for (float n = 0.0; n < 9.0; n++) {
      if (n >= detail) break;
      float angle = n * 6.2831853 / detail;
      star = min(star, abs(dot(p, vec2(cos(angle), sin(angle))) - 0.7 * cos(3.14159 * skip / detail)));
    }
    if (r < 0.7) a += ink(star, 0.01);
    a += ink(abs(r - 0.25), 0.008);
    float cells = 26.0;
    float cell = floor((around + 3.14159) / 6.2831853 * cells);
    vec2 q = vec2(fract((around + 3.14159) / 6.2831853 * cells) * 2.0 - 1.0, (r - 0.845) / 0.075) * 1.35;
    float letter = 9.0;
    vec2 pen = vec2(0.0, -0.8);
    for (float n = 0.0; n < 4.0; n++) {
      vec2 next = vec2(floor(hash(vec2(cell, n)) * 3.0) - 1.0, floor(hash(vec2(n + 7.0, cell)) * 3.0) - 1.0) * vec2(0.6, 0.8);
      letter = min(letter, line(q, pen, next + 0.001));
      pen = next;
    }
    a += (1.0 - smoothstep(0.1, 0.3, letter)) * 0.9;
    // It is written around, as if somebody was drawing it.
    float written = smoothstep(0.0, 0.08, part * 4.0 - (around + 3.14159) / 6.2831853);
    a = min(1.0, a) * written + 0.1 * edge(r) * written;
    tone = r;`,
  mist: /* glsl */ `
    vec2 q = p * measure;
    float cloud = billows(q * 0.75 + vec2(time * 0.09, time * 0.05) * speed + billows(q * 0.5 - time * 0.06 * speed) * 1.2);
    a = smoothstep(0.25, 0.8, cloud) * edge(r);
    tone = cloud;`,
  water: /* glsl */ `
    vec2 q = p * measure * 5.0 + seed;
    float wave = noise(q + vec2(time * 0.5, 0.0) * speed) + noise(q * 1.7 - vec2(0.0, time * 0.6) * speed);
    float shine = smoothstep(0.86, 1.0, 1.0 - abs(wave - 1.0) * 1.6);
    float shore = r + (noise(p * 4.0 + seed) - 0.5) * 0.25;
    float body = 1.0 - smoothstep(0.82, 0.88, shore);
    a = body * (0.55 + shine * 0.45);
    tone = 0.2 + shine * 0.8;`,
  lava: /* glsl */ `
    vec2 q = p * measure * 3.5 + seed;
    float crust = ridges(q + vec2(time * 0.08, billows(q + time * 0.1) * 0.6) * speed);
    float shore = r + (noise(p * 4.0 + seed) - 0.5) * 0.25;
    a = 1.0 - smoothstep(0.8, 0.9, shore);
    tone = smoothstep(0.55, 0.95, crust);`,
  ice: /* glsl */ `
    vec2 q = p * measure * 4.0;
    float crack = ridges(q + seed);
    float shore = r + (noise(p * 5.0 + seed) - 0.5) * 0.35;
    a = (1.0 - smoothstep(0.8, 0.88, shore)) * (0.5 + 0.2 * noise(q * 3.0));
    float veins = smoothstep(0.84, 0.92, crack);
    a = max(a, a * 1.7 * veins);
    tone = 0.3 + veins * 0.7;`,
  web: /* glsl */ `
    float around = atan(p.y, p.x) + 0.1 * noise(p * 3.0 + seed);
    float spokes = 11.0;
    float cell = (around / 6.2831853) * spokes;
    float aside = abs(fract(cell) - 0.5);
    a = ink((0.5 - aside) * r * 0.55, 0.008);
    // Each thread hangs between two spokes.
    float hang = r + 0.09 * (0.25 - aside * aside) * 4.0 * r;
    a = max(a, ink(abs(fract(hang * 6.5) - 0.5) / 6.5, 0.006) * step(0.12, r));
    a = a * (1.0 - smoothstep(0.85, 1.0, r)) + 0.1 * edge(r) * noise(p * 9.0);
    a *= smoothstep(0.0, 0.1, part * 4.0 - r);
    tone = 0.5;`,
  shade: /* glsl */ `
    float around = atan(p.y, p.x);
    float reach = 0.78 + 0.2 * noise(vec2(around * 2.5, time * 0.7 * speed)) ;
    a = 1.0 - smoothstep(reach - 0.35, reach, r);
    tone = billows(p * 2.5 + time * 0.15 * speed);`,
  cracks: /* glsl */ `
    vec2 q = p * measure * 3.2 + seed;
    float crack = ridges(q);
    float open = smoothstep(0.0, 0.25, min(1.0, part * 4.0) - r * 0.95);
    float core = smoothstep(0.84, 0.92, crack + (1.0 - r) * 0.05);
    a = (core + 0.3 * smoothstep(0.62, 0.9, crack)) * edge(r) * open;
    tone = core;`,
  light: /* glsl */ `
    float around = atan(p.y, p.x);
    a = pow(max(0.0, 1.0 - r), 1.5) * (0.8 + 0.2 * noise(vec2(around * 4.0, time * 0.8 * speed)));
    tone = r;`,
  whirl: /* glsl */ `
    float around = atan(p.y, p.x);
    float arms = max(2.0, detail);
    float swirl = sin(around * arms + 5.5 * log(r + 0.08) + time * 3.0 * speed);
    a = smoothstep(-0.2, 1.0, swirl) * edge(r) * (0.6 + 0.4 * noise(p * 5.0 - time));
    a = max(a, pow(max(0.0, 1.0 - r * 1.8), 2.0));
    tone = r;`,
  growth: /* glsl */ `
    float around = atan(p.y, p.x) + 0.7 * (noise(p * 3.0 + seed) - 0.5) + r * 0.6;
    float cell = fract(around / 6.2831853 * 13.0) - 0.5;
    float shut = smoothstep(0.0, 0.2, min(1.0, part * 3.0) - r);
    float stem = ink(abs(cell) * r, 0.022 * (1.2 - r));
    float leaf = 1.0 - smoothstep(0.1, 0.16, length(vec2(abs(cell) * r * 2.6 - 0.12, fract(r * 7.0) * 0.32 - 0.16)));
    a = max(stem, leaf * step(0.12, r)) * shut * (1.0 - smoothstep(0.85, 1.0, r));
    tone = leaf > 0.3 ? 0.4 + 0.6 * noise(p * 8.0) : 0.0;`,
  dome: /* glsl */ `
    float edgeOf = pow(1.0 - rim, 2.2);
    vec2 q = vec2(spot.x * detail * 2.0, spot.y * detail);
    float net = 0.0;
    if (detail > 0.0) {
      vec2 cell = abs(fract(q + vec2(0.5 * step(1.0, mod(q.y, 2.0)), 0.0)) - 0.5);
      net = smoothstep(0.44, 0.5, max(cell.x, cell.y)) * 0.35;
    }
    float flow = billows(spot * vec2(8.0, 5.0) + vec2(0.0, time * 0.5 * speed));
    a = edgeOf + net * (0.4 + flow) + 0.16 * flow;
    tone = edgeOf;`,
  column: /* glsl */ `
    float flow = noise(vec2(spot.x * 18.0, spot.y * 2.5 - time * 2.2 * speed)) * 0.6
      + noise(vec2(spot.x * 40.0, spot.y * 5.0 - time * 3.6 * speed)) * 0.4;
    // The seam of the noise is hidden by mixing it with its other end.
    float other = noise(vec2((spot.x - 1.0) * 18.0, spot.y * 2.5 - time * 2.2 * speed));
    flow = mix(flow, other, smoothstep(0.85, 1.0, spot.x));
    a = pow(1.0 - spot.y, 1.3) * (0.35 + 0.65 * flow) * smoothstep(0.0, 0.04, spot.y);
    tone = spot.y;`,
  wall: /* glsl */ `
    float x = spot.x * measure;
    if (detail > 0.5) {
      float net = noise(vec2(x * 3.0, spot.y * 6.0 - time * 0.4 * speed));
      vec2 border = min(spot, 1.0 - spot) * vec2(measure * 2.0, max(0.2, height * unit));
      float frame = 1.0 - smoothstep(0.0, 0.12, min(border.x, border.y));
      a = 0.32 + 0.25 * net + frame * 0.6;
      tone = max(frame, net * 0.6);
    } else {
      float tongue = billows(vec2(x * 2.4, spot.y * 2.2 - time * 1.8 * speed));
      float reach = 0.45 + 0.55 * noise(vec2(x * 1.6, time * 1.3 * speed));
      a = smoothstep(0.0, 0.5, reach * 1.25 - spot.y - (1.0 - tongue) * 0.55);
      a *= smoothstep(0.0, 0.06, min(spot.x, 1.0 - spot.x));
      tone = clamp(spot.y / max(0.1, reach) + (1.0 - tongue) * 0.3, 0.0, 1.0);
    }`,
  beam: /* glsl */ `
    float flow = noise(vec2(spot.x * measure * 3.0 - time * 14.0 * speed, spot.y * 2.0));
    float thick = 0.55 + 0.35 * flow;
    float y = abs(spot.y);
    a = pow(max(0.0, 1.0 - y / thick), 1.5);
    white = smoothstep(0.55, 0.95, 1.0 - y);
    a *= smoothstep(0.0, 0.03, spot.x) * (1.0 - smoothstep(0.97, 1.0, spot.x));
    tone = y;`,
  bolt: /* glsl */ `
    float y = abs(spot.y);
    a = pow(max(0.0, 1.0 - y), 3.0) * 0.7;
    white = smoothstep(0.75, 0.9, 1.0 - y);
    a = max(a, white);
    a *= 0.65 + 0.35 * hash(vec2(floor(time * 18.0), rim));
    if (rim > 0.5) a *= 0.6;
    tone = y;`,
  slash: /* glsl */ `
    vec2 q = p + vec2(0.55, 0.0);
    float around = atan(q.y, q.x);
    float far = length(q);
    float sweep = (part * 2.6 - 1.0) * 1.1;
    float behind = clamp((sweep - around) / 1.5, 0.0, 1.0);
    float thick = 0.3 * cos(clamp(around * 1.35, -1.57, 1.57));
    a = smoothstep(0.0, 0.05, far - 1.2 + thick) * (1.0 - smoothstep(1.2, 1.25, far));
    a *= step(around, sweep) * (1.0 - behind) * step(abs(around), 1.16);
    white = smoothstep(1.02, 1.2, far) * 0.8;
    tone = behind;`,
  claws: /* glsl */ `
    for (float n = -1.0; n <= 1.0; n++) {
      vec2 q = vec2(p.x - n * 0.42 + p.y * p.y * 0.2, p.y + n * 0.08);
      float along = 0.85 - q.y;
      float shown_ = step(along, part * 4.5);
      float thick = 0.1 * max(0.0, 1.0 - q.y * q.y * 1.4);
      a = max(a, (1.0 - smoothstep(thick * 0.6, thick + 0.02, abs(q.x))) * shown_ * step(0.001, thick));
      white = max(white, (1.0 - smoothstep(0.0, thick * 0.6 + 0.001, abs(q.x))) * 0.6);
    }
    tone = part;`,
  bite: /* glsl */ `
    float shut = smoothstep(0.0, 0.4, part);
    float gap = mix(0.75, 0.0, shut) + 0.12 * p.x * p.x;
    float tooth = abs(fract(p.x * 3.0) - 0.5) * 2.0;
    float y = abs(p.y) - gap;
    float tip = 0.42 * (1.0 - tooth) ;
    float jaw = smoothstep(0.0, 0.03, y - 0.42 + tip + 0.0) * (1.0 - smoothstep(0.42, 0.5, y));
    a = jaw * (1.0 - smoothstep(0.8, 0.86, abs(p.x)));
    white = 0.5;
    tone = part;`,
};

const isOf = (kinds: readonly string[], kind: string) => kinds.includes(kind);

/** Every kind of shape, each with a shader of its own. */
export const KINDS: readonly Shape["kind"][] = [...GROUNDS, ...SOLIDS, ...RIBBONS, ...SIGNS];

export function vertexOf(kind: Shape["kind"]): string {
  const head = `${TABLE}\n${COMMON}\n${NOISE}\n${TURNED}`;
  if (isOf(GROUNDS, kind)) return `${head}\n${ON_GROUND}`;
  if (isOf(SOLIDS, kind)) {
    return `#define STANDS ${SOLIDS.indexOf(kind as (typeof SOLIDS)[number])}\n${head}\n${STANDING}`;
  }
  if (isOf(RIBBONS, kind)) return `${kind === "bolt" ? "#define STRAYS" : ""}\n${head}\n${BETWEEN}`;
  return `${head}\n${FACING}`;
}

export const fragmentOf = (kind: Shape["kind"]): string => /* glsl */ `
  ${TABLE}
  ${COMMON}
  ${NOISE}
  ${PAINT}
  ${HELPERS}
  void main() {
    vec2 p = spot;
    float r = length(p);
    float a = 0.0;
    float tone = 0.0;
    float white = 0.0;
    ${isOf(GROUNDS, kind) ? "if (r > 1.0) discard;" : ""}
    ${DRAWN[kind]}
    a *= strength * shownAt(world);
    if (a < 0.004) discard;
    gl_FragColor = painted(mix(colorAt(clamp(tone, 0.0, 1.0)), vec3(1.0), white * 0.8), a, lampAt(world));
  }
`;
