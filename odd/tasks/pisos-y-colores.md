# Pisos y colores (floors and colors)
Objective: floors drawn from one square to another, and token colors that really show on every prop. Branch `feat/criaturas-y-efectos` (goes on from f16c39e; it depends on its particles).
Delivery: ask-on-risk; push and PR belong to the user. Test runner: `npx vitest run`; typecheck: `npm run typecheck`. No native review: the user asked for none (mesa-comoda, L2).

## Specs
- S1. "quiero modificar como funcionan los pisos, quiero poder seleccionar donde empieza y donde termina con formas cuadradas o rectangulares."
- S2. "muchos modelos 3d tienen problemas al cambiar de color, no se refleja el cambio, pasa en varias particulas, mesas, portales, objetos de madera en general, etc."
- S3. "Si es muy complicado aplicar el cambio de color en el modelo mismo se puede implementar una capa de multiplicacion o un shader para facilitar la edicion, aunque no seria lo ideal en varios casos."
- Assumptions: floors and tokens that already exist look the same as before; creatures, people and uploaded models keep their own colors, because the color of their token is their ring; the light of a token has its own color.

## Tasks
- [x] T1 (S2, S3) dye in the model itself: every prop and every particle effect takes the color of its token · inline · df335bd
- [x] T2 (S1) `area` of a floor: schema, visibility, geometry and models of any rectangle · inline · d9a3ec9
- [x] T3 (S1) draw a floor on the map from one square to another, and stretch it afterwards · inline · a9073fc
- [x] T4 MCP, docs, browser check · inline · 653757a

## Log
- L1 (2026-12-23), request, verbatim:
  > quiero modificar como funcionan los pisos, quiero poder seleccionar donde empieza y donde termina con formas cuadradas o rectangulares.
  >
  > muchos modelos 3d tienen problemas al cambiar de color, no se refleja el cambio, pasa en varias particulas, mesas, portales, objetos de madera en general, etc. Si es muy complicado aplicar el cambio de color en el modelo mismo se puede implementar una capa de multiplicacion o un shader para facilitar la edicion, aunque no seria lo ideal en varios casos.
- Cause of S2, measured on the 371 solid props: 201 do not change at all with another color and 30 change less than a fifth. Models are painted with fixed colors, and only what reads the color of the token (cloth, crystals, floors) changes. Particle props never read it.
- Accepted: dye the vertex colors of the main surface by their light, against its average. No shader: the usual color keeps the exact look, and the light and dark of each board stay.
- Accepted: a floor is one token with an optional `area` (columns and rows); without it, it is a square of its size, as before. The five big floors of the catalog are no longer offered, but those on the maps stay.
- Accepted while checking: the light of what burns or is magic follows its color, unless somebody chose another one for it; the lines of the grid are dark on every floor, because on wood they changed from light to dark at each vein.
- RED: 318 tests of colors failed before the change. The models with their usual color are the same as in f16c39e, except the seamless `floor-sand` and `floor-water-2`.
- Checked in the browser with a server and data of its own, in 2D and 3D: drawing by dragging and with two touches, covering the map, stretching, turning, dyeing from the editor, a phone, and a player.
- GREEN: rules 243, server 183, client 1520, mcp 12; typecheck and build clean. No independent verifier ran.
