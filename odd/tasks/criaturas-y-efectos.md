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
- [ ] T1 (S1-S4) looks: `model` and `figure` (GLB) on characters, NPCs and tokens; uploads by players · inline
- [ ] T2 (S1) models of the 372 creatures · inline
- [ ] T3 (S4) NPC figures and their categories · inline
- [ ] T4 (S1-S4) creatures and uploaded figures on both maps; pictures; bestiary panel with categories and CR · inline
- [ ] T5 (S2, S3) fields to choose or upload the look of a character, an NPC and a token · inline
- [ ] T6 (S6) particle engine, and the categories of particles in the props · inline
- [ ] T7 (S5) cues from the server, only to whoever may see them · inline
- [ ] T8 (S5) an animation for each spell, cantrip, feature, skill, state and action · inline
- [ ] T9 MCP, docs, browser check · inline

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
