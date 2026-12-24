import { type Material, ShadowMaterial } from "three";

/** Keeps the place on the map of each point that is drawn, as `vTable`. */
export const ON_TABLE = /* glsl */ `
  vec4 onTable = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    onTable = instanceMatrix * onTable;
  #endif
  vTable = (modelMatrix * onTable).xyz;
`;

/**
 * The lines of the grid over whatever looks upwards. They keep their width on the screen, and fade
 * where the squares are too small to count. Up to `height`, or everywhere without it. The lines are
 * dark over what is light; on wood and earth, whose veins are close to that limit, they are dark too.
 */
export const gridUpTo = (height?: number) => /* glsl */ `
  vec2 squareStep = max(fwidth(vTable.xz), vec2(0.00001));
  float gridLine = 0.0;
  if (gridShape < 0.5) {
    vec2 toLine = abs(fract(vTable.xz - 0.5) - 0.5) / squareStep;
    gridLine = 1.0 - smoothstep(0.6, 1.6, min(toLine.x, toLine.y));
  } else if (gridShape < 1.5) {
    float row = floor(vTable.z);
    vec2 inRow = vec2(fract(vTable.x - mod(row, 2.0) * 0.5), vTable.z - row);
    float peak = (1.0 - abs(2.0 * inRow.x - 1.0)) / 3.0;
    // The slanted sides are two units down for every three to the side.
    float slanted = min(abs(inRow.y - 5.0 / 6.0 - peak), abs(inRow.y - 1.0 / 6.0 + peak)) * 0.83;
    float upright = abs(inRow.y - 0.5) < 1.0 / 3.0 ? min(inRow.x, 1.0 - inRow.x) : 1.0;
    gridLine = 1.0 - smoothstep(0.6, 1.6, min(slanted, upright) / max(squareStep.x, squareStep.y));
  }
  gridLine *= 1.0 - smoothstep(0.08, 0.2, max(squareStep.x, squareStep.y));
  vec3 surface = normalize(cross(dFdx(vTable), dFdy(vTable)));
  if (outside || abs(surface.y) < 0.7) gridLine = 0.0;
  ${height === undefined ? "" : `if (vTable.y > ${height.toFixed(3)}) gridLine = 0.0;`}
  float brightness = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 gridColor = brightness > ${height === undefined ? "0.3" : "0.2"} ? vec3(0.078, 0.063, 0.055) : vec3(0.953, 0.902, 0.827);
  if (gridInk.a >= 0.0) gridColor = gridInk.rgb;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, gridColor, gridLine * abs(gridInk.a));
`;

/** What `gridUpTo` needs: 0 for squares, 1 for hexagons and 2 for none, and the color of its lines. */
export const GRID_INPUTS = /* glsl */ `
  uniform float gridShape;
  uniform vec4 gridInk;
`;

/** How much the lines show. With a sign below zero, their color depends on what is under them. */
export const GRID_INK = -0.35;

/** Floors and rugs show the grid; what stands on them does not. */
export const FLOOR_HEIGHT = 0.05;

/** Adds code to a material: before it starts to draw a point, and after its color is known. */
export function extend(
  material: Material,
  name: string,
  uniforms: Record<string, { value: unknown }>,
  parts: { inputs: string; before?: string; after?: string },
  change: (fragment: string) => string = (fragment) => fragment,
): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTable;")
      .replace("#include <project_vertex>", `#include <project_vertex>\n${ON_TABLE}`);
    shader.fragmentShader = change(shader.fragmentShader)
      .replace("#include <common>", `#include <common>\nvarying vec3 vTable;\n${parts.inputs}`)
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>\n${parts.before ?? ""}`,
      )
      .replace(
        "#include <colorspace_fragment>",
        `#include <colorspace_fragment>\n${parts.after ?? ""}`,
      );
  };
  material.customProgramCacheKey = () => name;
}

/** How dark the floor is where no light at all reaches it. */
const DARKEST = 0.62;

/**
 * A clear sheet with only the shadows on the floor. Each light takes from the floor as much as it
 * gives it, so by day the shadow of a lamp does not show, and by night it does.
 */
export function shadowSheet(
  name: string,
  uniforms: Record<string, { value: unknown }> = {},
  parts: { inputs: string; before?: string; after?: string } = { inputs: "" },
): ShadowMaterial {
  const material = new ShadowMaterial({ opacity: DARKEST, depthWrite: false });
  extend(material, name, uniforms, parts, (fragment) =>
    fragment.replace("#include <shadowmask_pars_fragment>", SHADOW_ON_FLOOR),
  );
  return material;
}

const SHADOW_ON_FLOOR = /* glsl */ `
  float getShadowMask() {
    vec3 place = (viewMatrix * vec4(vTable, 1.0)).xyz;
    vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    // What comes from everywhere, which nothing blocks.
    float given = ambientLightColor.g + 0.4;
    float lost = 0.0;
    float part;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow sky;
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
        sky = directionalLightShadows[ i ];
        part = directionalLights[ i ].color.g * max(0.0, dot(directionalLights[ i ].direction, up));
        given += part;
        lost += part * (1.0 - getShadow(directionalShadowMap[ i ], sky.shadowMapSize, sky.shadowIntensity, sky.shadowBias, sky.shadowRadius, vDirectionalShadowCoord[ i ]));
      }
      #pragma unroll_loop_end
    #endif
    #if defined(USE_SHADOWMAP) && NUM_POINT_LIGHT_SHADOWS > 0
      PointLightShadow lamp;
      IncidentLight shine;
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
        lamp = pointLightShadows[ i ];
        getPointLightInfo(pointLights[ i ], place, shine);
        part = max(shine.color.r, max(shine.color.g, shine.color.b)) * max(0.0, dot(shine.direction, up));
        given += part;
        lost += part * (1.0 - getPointShadow(pointShadowMap[ i ], lamp.shadowMapSize, lamp.shadowIntensity, lamp.shadowBias, lamp.shadowRadius, vPointShadowCoord[ i ], lamp.shadowCameraNear, lamp.shadowCameraFar));
      }
      #pragma unroll_loop_end
    #endif
    return 1.0 - lost / given;
  }
`;
