/** What every effect needs to know about the table: its fog, its light and how it is seen. */
export const TABLE = /* glsl */ `
  uniform sampler2D fogMap;
  uniform vec2 fogSize;
  uniform float fogStrength;
  uniform sampler2D lightMap;
  uniform float lean;
  uniform float middle;

  // Nobody learns about a covered square from the sparks that fly over it.
  float shownAt(vec3 place) {
    vec2 at = place.xz / fogSize;
    if (any(lessThan(at, vec2(-0.02))) || any(greaterThan(at, vec2(1.02)))) return fogStrength > 0.0 ? 0.0 : 1.0;
    return 1.0 - fogStrength * texture2D(fogMap, clamp(at, 0.0, 1.0)).r;
  }
  vec4 lampAt(vec3 place) {
    return texture2D(lightMap, clamp(place.xz / fogSize, 0.0, 1.0));
  }
  // From right above nothing would rise, so what is high is drawn further up.
  vec3 leaning(vec3 place) {
    place.z -= lean * max(0.0, place.y - middle);
    return place;
  }
`;

export const NOISE = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 at = fract(p);
    at = at * at * (3.0 - 2.0 * at);
    return mix(
      mix(hash(cell), hash(cell + vec2(1.0, 0.0)), at.x),
      mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), at.x),
      at.y);
  }
  float billows(vec2 p) {
    float sum = 0.0;
    float weight = 0.5;
    for (int layer = 0; layer < 3; layer++) {
      sum += weight * noise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
      weight *= 0.5;
    }
    return sum / 0.875;
  }
`;

/** The color along a life, and what goes to the screen: light is added, matter covers. */
export const PAINT = /* glsl */ `
  uniform vec3 colorA;
  uniform vec3 colorB;
  uniform vec3 colorC;
  uniform float glow;
  uniform float opacity;
  vec3 colorAt(float part) {
    return part < 0.5 ? mix(colorA, colorB, part * 2.0) : mix(colorB, colorC, part * 2.0 - 1.0);
  }
  vec4 painted(vec3 color, float alpha, vec4 lamp) {
    color = mix(color * (1.0 - lamp.a) + lamp.rgb, color, glow);
    alpha = clamp(alpha * opacity, 0.0, 1.0);
    return vec4(color * alpha, alpha * (1.0 - glow));
  }
`;
