# Rendimiento (performance)
Objective: a table that changes between 2D and 3D, moves tokens and updates its light without stopping, with the same picture as before. Branch `feat/criaturas-y-efectos` (goes on from 94b8eb9).
Delivery: ask-on-risk; push and PR belong to the user. Test runner: `npx vitest run`; typecheck: `npm run typecheck`. No native review: the user asked for none (mesa-comoda, L2).

## Specs
- S1. "se necesita mejorar mucho el rendimiento del sistema, especialmente al cambiar de escenario 2d a 3d o viceversa"
- S2. "mover un personaje"
- S3. "actualizaciones de luz"
- S4. "sin perder calidad de imagen"
- Assumption: S4 means the same picture, so no smaller shadows, textures or resolution. It is checked by comparing pictures of both versions.

## Tasks
- [x] T1 (S1, S4) one drawing of the models for 2D and 3D that outlives both views, with its shaders prepared without stopping the page · inline · c413765, c226d6e
- [x] T2 (S2, S3, S4) shadows, models and bases drawn again only where something changed · inline · c226d6e
- [x] T3 (S2, S3, S4) fog and light: faster pictures, and the same textures from one frame to the next · inline · a60add3, c413765
- [x] T4 (S2) the page works out again only what moves · inline · c226d6e
- [x] T5 (S4) measure both versions, compare their pictures, docs · inline · c226d6e and the commit of this file

## Log
- L1 (2026-12-23), request, verbatim:
  > se necesita mejorar mucho el rendimiento del sistema, especialmente al cambiar de escenario 2d a 3d o viceversa, mover un personaje, actualizaciones de luz, el rendimiento es bastante mediocre y necesita mejoras sin perder calidad de imagen.
- Measured on a copy of a real scene (30x20, dark, 180 models, 15 lamps) with a GTX 1650 SUPER, 1600x900, in a browser of its own (a hidden pane slows any page down to 1 fps, so its numbers are worth nothing):
  - The first change to 3D stops the page for 4.8 s, 97% of it waiting for shaders. The next ones, 200 to 300 ms, because leaving a view throws its drawing away.
  - Each update of the shadows draws every model 19 times (the sun and six sides of three lamps): 12 million triangles, also in 2D, where whoever walks casts no shadow at all.
  - Walking in 3D throws away and makes again the bases, the models and their shaders on every frame.
- Results, same machine and scene, before → after (time in frames of more than 34 ms):
  - First change to 3D: 3.5 to 4.8 s stopped → none. The next changes in either direction: 200 to 300 ms → none.
  - Walking: this card already kept 60 fps, so the frames look alike. The work of the page for 1.5 s of walking goes from 430 to 114 ms in 2D and from 712 to 391 ms in 3D.
  - First spell in 2D and in 3D: about 620 to 650 ms stopped → none.
  - First visit to a scene with 100 models: 1.9 s in slow frames → 0.75 to 1.2 s. Returning to one: about 250 ms → none.
  - Cost: getting everything ready adds 0.3 to 0.4 s of slow frames (200 ms at most in one go) just after the page loads, where there were none.
- Pictures of both builds, GM and player, 2D and 3D, near and far, with an uploaded GLB: the same but for a few hundred points out of 1.4 million (rounding at some edges). The forest is compared with its clock stopped, because its clouds move.
- Checks: 1990 tests and the typecheck pass; each commit typechecks by itself. New tests: `stage.test.ts` and two in `furnish.test.ts`. Old and new versions of the fog, the mixes and `arrange` gave the same on random inputs.
- Tried and dropped: a faster `models/kit.ts`, only 10% better and with other models as a result.
- Left: building the models of a scene for the first time still stops the page for a moment when it is opened right after loading.
- Risk: none. Only what the client draws; no data, contracts or permissions.
