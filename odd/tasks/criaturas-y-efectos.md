# Criaturas y efectos (creatures and effects)
Objective: a bestiary with models like the props, models for characters and NPCs, and animated magic. Branch `feat/criaturas-y-efectos` (from `feat/mesa-comoda`, 4a2556d).
Delivery: ask-on-risk; push and PR belong to the user. Test runner: `npx vitest run`; typecheck: `npm run typecheck`. No native review: the user asked for none in this work (mesa-comoda, L2).

## Specs
- S1. "el bestiario tiene que tener el mismo estilo que la utileria, modelos 2d/3d con previsualizacion separados por categorias, filtrables por CR."
- S2. "tambien quiero que los jugadores puedan cargar el modelo 2d/3d de su personaje"
- S3. "el GM debe poder cargar modelos 2d/3d de NPCs"
- S4. "debe existir en la utileria una categoria de NPCs con modelos preexistentes."
- S5. "Quiero que las magias, efectos, trucos, hechizos, habilidades, etc tengan animacion y/o particulas al momento de activarse, diseña y desarrolla todas estas."
- S6. "Agrega a utileria una categoria de particulas con muchos y diversos efectos desde ambientacion a elementos puntuales como llamaradas."

## Tasks
- [x] T1 (S1-S4) looks: `model` and `figure` (GLB) on characters, NPCs and tokens; uploads by players · inline · 1c92639
- [x] T2 (S1) models of the 343 creatures · inline · e2a661d
- [x] T3 (S4) NPC figures and their categories · inline · 7c0f72d
- [x] T4 (S1-S4) creatures and uploaded figures on both maps; pictures; bestiary panel with categories and CR · inline · cbf63a9
- [x] T5 (S2, S3) fields to choose or upload the look of a character, an NPC and a token · inline · 8e45a75
- [x] T6 (S6) particle engine, and the categories of particles in the props · inline · 5d2385d
- [x] T7 (S5) cues from the server, only to whoever may see them · inline · 32b91ca, 5d2385d
- [x] T8 (S5) an animation for each spell, cantrip, feature, skill, state and action · inline · 5d2385d
- [x] T9 MCP, docs, browser check · inline · c985c80

## Log
- L1 (2026-12-23), request, verbatim:
  > el bestiario tiene que tener el mismo estilo que la utileria, modelos 2d/3d con previsualizacion separados por categorias, filtrables por CR.
  >
  > tambien quiero que los jugadores puedan cargar el modelo 2d/3d de su personaje, el GM debe poder cargar modelos 2d/3d de NPCs, debe existir en la utileria una categoria de NPCs con modelos preexistentes.
  >
  > Quiero que las magias, efectos, trucos, hechizos, habilidades, etc tengan animacion y/o particulas al momento de activarse, diseña y desarrolla todas estas.
  >
  > Agrega a utileria una categoria de particulas con muchos y diversos efectos desde ambientacion a elementos puntuales como llamaradas.
- Design: creatures are geometry made in code with `Kit`, like the props, with ids `creature-<id>`. A look (`image`, `model`, `figure`) is copied to the token, and changing the look of its owner changes the tokens that still wear the old one, in the same change: a disguised token stays disguised.
- Design: in 2D a creature is a round token with the picture of its model, since the ring, the health and the states live there; in 3D it is the model with a see-through mark. An uploaded image wins in 2D, an uploaded GLB wins in 3D.
- Design: particles have no state: a shader works out where each one is from the time. Effects are data (layers), shared by the props and by the magic. The server sends a cue, which nobody keeps, to those who see who acts; the page chooses the animation.
- Design: what some dice decide (a hit, a test) plays once they land, or the falling dice would cover it. The dice rest 1.3 s instead of 1.7 s.
- Found in the browser: two categories of particles repeated the ids `fires` and `waters` and opened the old ones; now `flames` and `liquids`, and a test keeps the ids unique. Previews keep each effect ready instead of preparing it on every drawing.
- Checks (2026-12-23): client 927, rules 240, server 182 and MCP 12 tests pass; typecheck and build pass. Seen in the browser as GM and as a player: categories and previews, weather, fire, portal, waterfall and tornado in 2D and 3D, an attack after its die, a breath, a condition, a skill and the use of a feature. All the animations were looked at in a contact sheet, which is not kept. Not done: independent verifier, native review (the user asked for none), a measure of the speed on a weak computer.
- Risk: item 1 (the look of characters, NPCs and tokens is stored; the fields are optional, in T1).
