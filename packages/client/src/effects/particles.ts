import { NOISE, PAINT, TABLE } from "./glsl";

/**
 * Particles without memory: where each one is comes from the time and from its number, so there is
 * nothing to move from the processor, and any moment can be drawn at once.
 */
export const PARTICLE_VERTEX = /* glsl */ `
  ${TABLE}
  uniform float time;
  uniform float seed;
  uniform vec2 life;
  uniform float start;
  uniform float lasts;
  uniform int emitter;
  uniform int route;
  uniform vec3 area;
  uniform vec3 at;
  uniform vec3 velocity;
  uniform vec3 spread;
  uniform float outward;
  uniform float above;
  uniform float gravity;
  uniform float drag;
  uniform float swirl;
  uniform float pull;
  uniform vec2 wobble;
  uniform vec2 size;
  uniform float uneven;
  uniform vec2 fade;
  uniform float spin;
  uniform float upright;
  uniform float stretch;
  uniform float flatten;
  uniform float twinkle;
  uniform vec3 origin;
  uniform vec3 goal;
  uniform float arc;
  uniform float bow;
  uniform float turn;
  uniform float unit;
  varying vec2 spot;
  varying float age;
  varying float shown;
  varying vec4 lamp;
  varying float own;

  const float TAU = 6.2831853;

  vec4 random(float n) {
    vec4 p = fract(vec4(n) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
    p += dot(p, p.wzxy + 33.33);
    return fract((p.xxyz + p.yzzw) * p.zywx);
  }
  vec3 ballOf(vec2 r) {
    float up = r.x * 2.0 - 1.0;
    float around = r.y * TAU;
    return vec3(vec2(cos(around), sin(around)) * sqrt(max(0.0, 1.0 - up * up)), up).xzy;
  }
  vec3 wayAt(float part) {
    vec3 place = mix(origin, goal, part);
    place.y += arc * 4.0 * part * (1.0 - part);
    return place;
  }

  vec3 born;
  vec3 away;
  vec3 speed;
  vec4 r;
  vec3 localAt(float seconds) {
    float reach = drag > 0.0 ? (1.0 - exp(-drag * seconds)) / drag : seconds;
    vec3 place = born + speed * reach;
    place.y += 0.5 * gravity * seconds * seconds;
    float angle = swirl * seconds;
    place.xz = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * place.xz;
    place += wobble.x * sin(vec3(1.0, 0.7, 1.3) * wobble.y * seconds + r.xyz * TAU);
    return place;
  }

  void main() {
    float number = float(gl_InstanceID) + seed;
    vec4 first = random(number + 0.5);
    float whole = mix(life.x, life.y, first.x);
    float birth;
    bool alive = true;
    float turnOf = 0.0;
    if (lasts < 0.0 || route == 2) {
      float laps = time / whole + first.y;
      turnOf = floor(laps);
      age = laps - turnOf;
      birth = time - age * whole;
      if (route == 2) alive = time >= start && time <= start + lasts;
      else alive = time >= start;
    } else {
      birth = start + first.y * lasts;
      age = (time - birth) / whole;
      alive = age >= 0.0 && age <= 1.0;
    }
    r = random(number * 1.7 + turnOf * 13.7 + 3.1);
    vec4 s = random(number * 2.3 + turnOf * 7.9 + 91.7);
    own = r.w;

    float around = r.x * TAU;
    vec3 side = vec3(cos(around), 0.0, sin(around));
    vec3 ball = ballOf(r.xy);
    if (emitter == 1) born = side * sqrt(r.y) * area;
    else if (emitter == 2) born = side * area;
    else if (emitter == 3) born = ball * pow(r.z, 0.333) * area;
    else if (emitter == 4) born = (r.xyz * 2.0 - 1.0) * area;
    else if (emitter == 5) born = ball * area;
    else born = vec3(0.0);
    if (emitter == 1 || emitter == 2) born.y = (r.z * 2.0 - 1.0) * area.y;
    away = emitter == 1 || emitter == 2 ? side : ball;
    if (above > 0.5) {
      away.y = abs(away.y);
      if (emitter == 3 || emitter == 5) born.y = abs(born.y);
    }
    speed = velocity + (s.xyz * 2.0 - 1.0) * spread + away * outward * mix(0.45, 1.0, s.w);

    float seconds = max(0.0, age) * whole;
    vec3 place = localAt(seconds);
    vec3 before = localAt(max(0.0, seconds - 0.02));
    float left = 1.0 - pull * smoothstep(0.0, 1.0, age);
    place = place * left + at;
    before = before * (1.0 - pull * smoothstep(0.0, 1.0, max(0.0, age - 0.02 / whole))) + at;

    mat2 facing = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
    place.xz = facing * place.xz;
    before.xz = facing * before.xz;
    vec3 center = origin;
    vec3 centerBefore = origin;
    if (route == 1) center = centerBefore = wayAt(clamp((birth - start) / max(0.001, lasts), 0.0, 1.0));
    else if (route == 2) {
      center = wayAt(clamp((time - start) / lasts, 0.0, 1.0));
      centerBefore = wayAt(clamp((time - start - 0.02) / lasts, 0.0, 1.0));
    } else if (route == 3) {
      vec3 stray = ballOf(s.xy) * bow;
      center = wayAt(age) + stray * sin(age * 3.14159);
      float past = max(0.0, age - 0.02 / whole);
      centerBefore = wayAt(past) + stray * sin(past * 3.14159);
    } else if (route == 4) center = centerBefore = wayAt(s.w);
    vec3 world = center + place * unit;
    vec3 earlier = centerBefore + before * unit;

    shown = alive ? smoothstep(0.0, max(0.001, fade.x), age) * smoothstep(0.0, max(0.001, fade.y), 1.0 - age) : 0.0;
    if (twinkle > 0.0) shown *= 0.55 + 0.45 * sin(time * twinkle + own * TAU);
    shown *= shownAt(world);
    lamp = lampAt(world);

    vec2 corner = position.xy;
    spot = corner;
    float measure = mix(size.x, size.y, age) * mix(1.0 - uneven, 1.0, s.z) * unit;
    float angle = upright > 0.5 ? spin * seconds : own * TAU + spin * seconds * (r.z > 0.5 ? 1.0 : -1.0);
    vec2 turned = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * corner;
    vec4 seen;
    if (flatten > 0.5) {
      world.xz += turned * measure;
      seen = viewMatrix * vec4(leaning(world), 1.0);
    } else {
      seen = viewMatrix * vec4(leaning(world), 1.0);
      if (stretch > 0.0) {
        vec2 way = (seen.xy - (viewMatrix * vec4(leaning(earlier), 1.0)).xy) / 0.02;
        float quick = length(way);
        vec2 along = quick > 0.001 ? way / quick : vec2(0.0, 1.0);
        float longer = measure + quick * stretch * 0.5;
        seen.xy += along * corner.y * longer + vec2(along.y, -along.x) * corner.x * measure;
      } else seen.xy += turned * measure;
      // Towards whoever looks, so that the ground does not cut its lower half.
      if (projectionMatrix[3][3] == 0.0) seen.xyz *= 1.0 - min(0.3, measure * 0.8 / max(0.001, -seen.z));
      else seen.z += measure * 0.8;
    }
    gl_Position = shown > 0.001 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

/** Each sprite is a formula on a square from -1 to 1, so it is sharp at any size. */
export const PARTICLE_FRAGMENT = /* glsl */ `
  ${NOISE}
  ${PAINT}
  uniform int sprite;
  uniform float time;
  varying vec2 spot;
  varying float age;
  varying float shown;
  varying vec4 lamp;
  varying float own;

  float line(vec2 p, vec2 a, vec2 b) {
    vec2 along = b - a;
    return length(p - a - along * clamp(dot(p - a, along) / dot(along, along), 0.0, 1.0));
  }
  float ink(float distance, float width) {
    return 1.0 - smoothstep(width, width + 0.08, distance);
  }
  // Letters of nobody's alphabet: some of the strokes between nine points.
  float glyph(vec2 p, float which) {
    p *= vec2(1.5, 1.15);
    float best = 9.0;
    vec2 pen = vec2(0.0, -0.8);
    for (int stroke = 0; stroke < 5; stroke++) {
      float n = float(stroke) + floor(which * 97.0) * 7.0;
      vec2 next = vec2(floor(hash(vec2(n, 1.7)) * 3.0) - 1.0, floor(hash(vec2(n, 5.3)) * 3.0) - 1.0) * vec2(0.6, 0.8);
      best = min(best, line(p, pen, next + 0.001));
      pen = next;
    }
    return ink(best, 0.07);
  }

  void main() {
    vec2 p = spot;
    float r = length(p);
    float a = 0.0;
    float white = 0.0;
    if (sprite == 0) a = pow(max(0.0, 1.0 - r), 1.6);
    else if (sprite == 1) {
      float body = max(0.0, 1.0 - length(p * vec2(1.0, 0.95)));
      a = body * body * 1.8;
      white = smoothstep(0.55, 0.95, body);
    } else if (sprite == 2) {
      float puff = billows(p * 1.6 + own * 40.0 + vec2(0.0, -age * 0.8));
      a = smoothstep(0.0, 0.75, (1.0 - r) * 1.25 - (1.0 - puff) * (0.35 + age * 0.55));
    } else if (sprite == 3) {
      vec2 q = abs(p);
      float rays = 0.045 / (q.x * q.y * 9.0 + 0.045);
      a = rays * max(0.0, 1.0 - r) * 1.4 + max(0.0, 1.0 - r * 4.0);
      white = max(0.0, 1.0 - r * 3.0);
    } else if (sprite == 4) {
      a = smoothstep(0.62, 0.86, r) * (1.0 - smoothstep(0.88, 0.98, r)) * 0.9 + (1.0 - smoothstep(0.9, 0.95, r)) * 0.1;
      float shine = 1.0 - smoothstep(0.1, 0.22, length(p - vec2(-0.35, 0.4)));
      a = max(a, shine * 0.9);
      white = shine;
    } else if (sprite == 5) {
      float tilt = 0.35 + 0.65 * abs(cos(age * 9.0 + own * 6.0));
      vec2 q = vec2(p.x / tilt, p.y);
      float wide = 0.55 * (1.0 - q.y * q.y) * (0.75 + 0.35 * q.y);
      a = 1.0 - smoothstep(wide - 0.08, wide + 0.04, abs(q.x));
      white = 0.25 * (1.0 - tilt);
    } else if (sprite == 6) {
      float around = mod(atan(p.y, p.x), 1.0471976) - 0.5235988;
      vec2 q = r * vec2(cos(around), abs(sin(around)));
      a = ink(q.y, 0.05) * step(q.x, 0.9);
      a = max(a, ink(line(q, vec2(0.5, 0.0), vec2(0.74, 0.26)), 0.04));
      a = max(a, 0.35 * max(0.0, 1.0 - r * 1.6));
    } else if (sprite == 7) a = glyph(p, own);
    else if (sprite == 8) {
      vec2 q = p - vec2(-0.25, -0.55);
      q = mat2(0.9, 0.43, -0.43, 0.9) * q;
      a = 1.0 - smoothstep(0.9, 1.05, length(q / vec2(0.36, 0.25)));
      a = max(a, ink(line(p, vec2(0.07, -0.5), vec2(0.07, 0.8)), 0.04));
      a = max(a, ink(line(p, vec2(0.07, 0.78), vec2(0.55, 0.4)), 0.07));
      if (own > 0.5) a = max(a, ink(line(p, vec2(0.07, 0.5), vec2(0.55, 0.12)), 0.07));
    } else if (sprite == 9) {
      float along = p.y * 0.5 + 0.5;
      a = (1.0 - smoothstep(0.2, 0.9, abs(p.x) / max(0.05, sin(along * 3.14159)))) * (0.35 + 0.65 * along);
      white = 0.3 * along;
    } else if (sprite == 10) {
      vec2 q = p;
      q.x += (noise(vec2(p.y * 2.2 - time * 3.4 + own * 30.0, own * 9.0)) - 0.5) * 0.7 * (p.y + 1.0) * 0.5;
      float up = q.y * 0.5 + 0.5;
      float wide = 0.62 * sqrt(max(0.0, up)) * pow(max(0.0, 1.0 - up), 0.8) * 1.9;
      float body = wide - abs(q.x);
      a = smoothstep(0.0, 0.3, body);
      white = 0.35 * smoothstep(0.3, 0.6, body) * (1.0 - up);
    } else if (sprite == 11) {
      vec2 q = vec2(p.x + p.y * 0.2, p.y);
      float wide = q.y > 0.2 ? (1.0 - q.y) * 0.45 : (q.y + 1.0) * 0.3;
      a = 1.0 - smoothstep(wide - 0.05, wide + 0.03, abs(q.x));
      white = step(q.x, 0.0) * 0.35;
    } else if (sprite == 12) {
      vec2 q = vec2(abs(p.x), p.y * 1.05 + 0.1);
      float edge = length(q - vec2(0.36, 0.28)) - 0.4;
      float tip = max(q.x * 0.72 + abs(min(0.0, q.y - 0.12)) * 0.72 - 0.56, q.y - 0.3);
      a = 1.0 - smoothstep(-0.03, 0.05, min(edge, tip));
      white = 0.5 * (1.0 - smoothstep(0.0, 0.3, length(p - vec2(-0.35, 0.35))));
    } else if (sprite == 13) {
      float head = length((p - vec2(0.0, 0.2)) / vec2(0.72, 0.68)) - 1.0;
      float jaw = max(abs(p.x) - 0.4, abs(p.y + 0.55) - 0.32);
      a = 1.0 - smoothstep(-0.02, 0.05, min(head * 0.7, jaw));
      a *= smoothstep(0.17, 0.23, length((vec2(abs(p.x), p.y) - vec2(0.29, 0.1)) * vec2(1.0, 0.9)));
      a *= smoothstep(0.05, 0.1, length((p - vec2(0.0, -0.18)) * vec2(1.0, 0.6)));
      if (p.y < -0.45) a *= smoothstep(0.02, 0.05, abs(mod(p.x + 0.1, 0.2) - 0.1));
    } else if (sprite == 14) {
      float flap = 0.35 + 0.65 * abs(sin(time * (9.0 + own * 6.0) + own * 20.0));
      vec2 q = vec2(abs(p.x) / flap, p.y);
      float wing = length((q - vec2(0.45, 0.12)) / vec2(0.46, 0.42)) - 1.0;
      float tail = length((q - vec2(0.32, -0.38)) / vec2(0.3, 0.3)) - 1.0;
      a = 1.0 - smoothstep(-0.1, 0.05, min(wing, tail));
      a = max(a, ink(line(p, vec2(0.0, -0.45), vec2(0.0, 0.4)), 0.06));
      white = 0.3 * (1.0 - smoothstep(0.1, 0.3, length(q - vec2(0.5, 0.15))));
    } else if (sprite == 15) a = 1.0 - smoothstep(0.55, 0.8, r);
    else if (sprite == 16) a = smoothstep(0.7, 0.82, r) * (1.0 - smoothstep(0.86, 0.98, r));
    else if (sprite == 17) {
      float open = smoothstep(0.0, 0.25, age) * smoothstep(0.0, 0.15, 1.0 - age);
      float lid = (0.62 * open + 0.02) * (1.0 - p.x * p.x);
      float inside = 1.0 - smoothstep(lid - 0.03, lid + 0.03, abs(p.y));
      float rim = 1.0 - smoothstep(0.04, 0.12, abs(abs(p.y) - lid));
      a = max(rim * step(abs(p.x), 1.0), inside * 0.25);
      a = max(a, inside * (1.0 - smoothstep(0.32, 0.38, r)));
      a *= mix(1.0, smoothstep(0.1, 0.16, length(p * vec2(1.8, 0.7))), inside);
    } else if (sprite == 18) {
      vec2 q = abs(p);
      a = 1.0 - smoothstep(0.0, 0.08, min(max(q.x - 0.24, q.y - 0.8), max(q.y - 0.24, q.x - 0.8)));
      white = 0.4 * max(0.0, 1.0 - r * 1.5);
    } else if (sprite == 19 || sprite == 20) {
      float y = sprite == 19 ? p.y : -p.y;
      float first = ink(line(vec2(abs(p.x), y), vec2(0.0, 0.8), vec2(0.62, 0.2)), 0.11);
      float second = ink(line(vec2(abs(p.x), y), vec2(0.0, 0.2), vec2(0.62, -0.4)), 0.11);
      a = max(first, second * 0.7);
    } else if (sprite == 21) {
      float bars = min(line(p, vec2(-0.5, 0.6), vec2(0.5, 0.6)), line(p, vec2(-0.5, -0.6), vec2(0.5, -0.6)));
      a = ink(min(bars, line(p, vec2(0.5, 0.6), vec2(-0.5, -0.6))), 0.1);
    } else if (sprite == 22) {
      float wide = p.y > 0.0 ? 0.7 : 0.7 * sqrt(max(0.0, 1.0 - p.y * p.y * 1.25));
      float edge = max(abs(p.x) - wide, abs(p.y) - 0.88);
      float body = 1.0 - smoothstep(-0.02, 0.04, edge);
      a = body * (0.35 + 0.65 * smoothstep(-0.18, -0.1, edge));
      a = max(a, body * ink(min(abs(p.x), abs(p.y - 0.15)), 0.04));
    } else if (sprite == 23) {
      float body = max(abs(p.x) - 0.6, abs(p.y + 0.3) - 0.5);
      float bow = abs(length(p - vec2(0.0, 0.25)) - 0.4) - 0.08;
      if (p.y < 0.2) bow = 9.0;
      a = 1.0 - smoothstep(0.0, 0.06, min(body, bow));
      a *= smoothstep(0.1, 0.16, min(length(p - vec2(0.0, -0.2)), line(p, vec2(0.0, -0.2), vec2(0.0, -0.5)) + 0.04));
    } else if (sprite == 24) {
      float tilt = 0.45 + 0.55 * abs(cos(age * 7.0 + own * 6.0));
      vec2 q = vec2(p.x / tilt, p.y);
      float wide = 0.5 * pow(max(0.0, 1.0 - q.y * q.y), 0.8);
      a = 1.0 - smoothstep(wide - 0.06, wide + 0.04, abs(q.x));
      a *= 0.65 + 0.35 * smoothstep(0.02, 0.07, abs(q.x));
      a = max(a, ink(line(p, vec2(0.0, -1.0), vec2(0.0, 0.7)), 0.02) * 0.7);
    } else if (sprite == 25) {
      vec2 q = vec2(p.x + p.y * p.y * 0.25 - 0.1, p.y);
      float wide = 0.3 * pow(max(0.0, 1.0 - q.y * q.y), 0.6);
      a = 1.0 - smoothstep(wide - 0.05, wide + 0.04, abs(q.x));
      a *= 0.6 + 0.4 * smoothstep(0.1, 0.5, fract((q.y - abs(q.x)) * 6.0));
      a = max(a, ink(abs(q.x), 0.02) * step(abs(p.y), 0.95));
    } else if (sprite == 26) {
      float palm = max(abs(p.x) - 0.36, abs(p.y + 0.4) - 0.36);
      float best = palm;
      for (int finger = 0; finger < 4; finger++) {
        float x = -0.3 + float(finger) * 0.2;
        best = min(best, line(p, vec2(x, -0.2), vec2(x * 1.25, 0.72 - abs(x + 0.02) * 0.6)) - 0.085);
      }
      best = min(best, line(p, vec2(0.3, -0.5), vec2(0.72, 0.0)) - 0.09);
      a = 1.0 - smoothstep(-0.02, 0.05, best);
    } else if (sprite == 27) {
      float hook = abs(length(p - vec2(0.0, 0.4)) - 0.36) - 0.1;
      if (p.x < 0.0 && p.y < 0.4) hook = 9.0;
      a = 1.0 - smoothstep(0.0, 0.06, min(hook, line(p, vec2(0.0, 0.05), vec2(0.0, -0.3)) - 0.1));
      a = max(a, 1.0 - smoothstep(0.1, 0.17, length(p - vec2(0.0, -0.7))));
    } else if (sprite == 28) {
      a = 1.0 - smoothstep(0.0, 0.06, line(p, vec2(0.0, 0.75), vec2(0.0, -0.15)) - mix(0.07, 0.17, p.y * 0.5 + 0.5));
      a = max(a, 1.0 - smoothstep(0.12, 0.19, length(p - vec2(0.0, -0.65))));
    } else if (sprite == 29) {
      float wide = 0.13 * (1.0 - smoothstep(0.55, 1.0, p.y));
      a = p.y > -0.5 ? 1.0 - smoothstep(wide - 0.02, wide + 0.04, abs(p.x)) : 0.0;
      a = max(a, ink(line(p, vec2(-0.3, -0.5), vec2(0.3, -0.5)), 0.06));
      a = max(a, ink(line(p, vec2(0.0, -0.5), vec2(0.0, -0.9)), 0.05));
      white = 0.6 * step(0.0, p.x) * step(-0.5, p.y);
    } else if (sprite == 30) {
      a = ink(line(p, vec2(0.0, -0.9), vec2(0.0, 0.6)), 0.04);
      float head = p.y > 0.45 ? (0.98 - p.y) * 0.4 : 0.0;
      a = max(a, 1.0 - smoothstep(head - 0.03, head + 0.03, abs(p.x)));
      if (p.y < -0.5) a = max(a, ink(abs(abs(p.x) - (-0.5 - p.y) * 0.5), 0.05) * step(-0.92, p.y));
    } else if (sprite == 31) {
      float around = atan(p.y, p.x);
      float edge = 0.7 + 0.18 * noise(vec2(around * 1.6 + own * 20.0, own * 8.0));
      a = 1.0 - smoothstep(edge - 0.05, edge + 0.02, r);
      white = 0.25 * smoothstep(-0.2, 0.7, p.y - p.x * 0.6);
    } else if (sprite == 32) {
      a = 1.0 - smoothstep(0.0, 0.06, abs(length(p - vec2(0.0, 0.52)) - 0.28) - 0.09);
      a = max(a, ink(line(p, vec2(0.0, 0.2), vec2(0.0, -0.85)), 0.08));
      a = max(a, ink(min(line(p, vec2(0.0, -0.8), vec2(0.32, -0.8)), line(p, vec2(0.0, -0.5), vec2(0.26, -0.5))), 0.07));
    } else if (sprite == 33) {
      float face = length(p / vec2(0.66, 0.85)) - 1.0;
      a = 1.0 - smoothstep(-0.03, 0.05, face);
      vec2 q = vec2(abs(p.x), p.y);
      a *= smoothstep(0.0, 0.06, length((q - vec2(0.28, 0.18)) / vec2(1.0, 0.55)) - 0.17);
      float smile = abs(length(p - vec2(0.0, 0.0)) - 0.42) - 0.06;
      if (p.y < -0.12) a *= smoothstep(0.0, 0.05, smile);
    } else if (sprite == 34) {
      a = ink(line(p, vec2(0.0, -0.8), vec2(0.0, 0.7)), 0.05);
      a = max(a, ink(min(line(p, vec2(-0.7, 0.5), vec2(0.7, 0.5)), line(p, vec2(-0.35, -0.8), vec2(0.35, -0.8))), 0.05));
      vec2 q = vec2(abs(p.x) - 0.7, p.y);
      a = max(a, q.y < -0.05 && length(q - vec2(0.0, -0.05)) < 0.28 ? 1.0 : 0.0);
      a = max(a, ink(line(vec2(abs(q.x), q.y), vec2(0.0, 0.5), vec2(0.27, -0.05)), 0.015));
    } else {
      vec2 q = vec2(abs(p.x), p.y - 0.12 * sin(abs(p.x) * 3.2));
      float page = max(q.x - 0.85, abs(q.y) - 0.5);
      a = (1.0 - smoothstep(-0.02, 0.04, page)) * (0.35 + 0.65 * smoothstep(-0.12, -0.05, page));
      a = max(a, ink(q.x, 0.03) * step(abs(q.y), 0.5));
      if (page < -0.15) a = max(a, 0.8 * ink(abs(mod(q.y + 0.09, 0.18) - 0.09), 0.015) * step(0.15, q.x));
    }
    a *= shown;
    if (a < 0.004) discard;
    gl_FragColor = painted(mix(colorAt(age), vec3(1.0), white * 0.75), a, lamp);
  }
`;
