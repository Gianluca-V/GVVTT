# GVVTT first version

Objective: self-hosted D&D 5e 2024 VTT with 2D and 3D maps, server-side rolls and an MCP server.
Branch: `feat/first-version`. Delivery strategy: `ask-on-risk`. Test runner: `npm test` (vitest), `npm run typecheck`.

## Specs

- S1 Characters: "crear Personajes jugables con nombre, raza, clase, subclase, historia, competencias, y todo el resto de las caracteristicas de un personaje de DnD".
- S2 "crear NPCs".
- S3 "crear campañas con su historia".
- S4 "escenarios 2D y 3D, battlemaps en 2d y 3d (se importaran modelos threeJS y Blender)". Blender models are imported as GLB/glTF. An invalid or oversized model is rejected with a clear message and the scene keeps working in 2D.
- S5 "items, habilidades de cada personaje".
- S6 "llevar el manejo de cosas como inventario, vida, iniciativa, calcular distancias". 5 ft grid with per-token elevation; 2D and 3D share one logical scene.
- S7 "permitir a los jugadores ejecutar ataques, tiradas, etc y debe tirar los dados teniendo en cuenta todas las variables que afecten a la tirada (arma, competencia, bonus, etc)". Rolls only: the system computes and rolls; the GM decides whether it hits and adjusts HP. Every roll shows where each number comes from.
- S8 "el juego debe ser online donde el GM hostea y el resto se une a la campaña". Server on the GM's PC, players join by browser link. A disconnected player returns with the same link; every change is saved; the server orders concurrent changes.
- S9 "debe contar con un MCP para que un agente de IA pueda cargar y modificar contenido de una campaña". GM permissions, direct changes with history and undo, deletions go to a trash.
- S10 Manual fog. Hidden tokens and data are never sent to player browsers. Later: "luego implementamos la automatica como una opcion por escenario".
- S11 D&D 5e 2024 (SRD 5.2). UI in Spanish with strings separated from code.

Assumptions (stated to the user, who said to start): TypeScript, React, Three.js, WebSockets, SQLite; one table per server, about 8 players; no accounts, invite link plus per-player key; tunnel for internet access; MCP only accepts local connections; non-SRD content is entered as custom content. Out of scope: voice/video, mobile app, 3D model editor.

## Tasks

- [x] T1 (S11) Project scaffold and rules engine core: dice, modifiers, roll breakdown. Route: inline. Commits 74a0f25, ddbc2ad.
- [x] T2 (S1, S2, S5, S11) Content definitions and character/NPC schemas and derivation. Route: inline. Commits 3a2eb52, 19855d5.
- [x] T3 (S6, S7) Attacks, damage, spells, initiative and distances. Route: inline. Commit 19855d5.
- [ ] T4 (S3, S8) Server: storage, commands, roles, join link, history and undo. Route: inline.
- [ ] T5 (S9) MCP server over the same commands. Route: inline.
- [ ] T6 (S4, S6, S7, S10) 2D table client. Route: inline.
- [ ] T7 (S4, S6) 3D table client with GLB import. Route: inline.
- [ ] T9 (S5, S11) Complete the SRD content: remaining spells, monsters, magic items and descriptive class features. Needs the SRD download. Route: inline.
- [ ] T8 (S10) Automatic vision as a per-scene option (after the first version). Route: inline.

## Log

- L1 (2026-12-22) Original request, verbatim: "Se necesita crear un virtual table top para DnD, el VTT debe permitir crear Personajes jugables con nombre, raza, clase, subclase, historia, competencias, y todo el resto de las caracteristicas de un personaje de DnD, crear NPCs, crear campañas con su historia, escenarios 2D y 3D, battlemaps en 2d y 3d (se importaran modelos threeJS y Blender), items, habilidades de cada personaje, llevar el manejo de cosas como inventario, vida, iniciativa, calcular distancias, debe permitir a los jugadores ejecutar ataques, tiradas, etc y debe tirar los dados teniendo en cuenta todas las variables que afecten a la tirada (arma, competencia, bonus, etc), el juego debe ser online donde el GM hostea y el resto se une a la campaña, debe contar con un MCP para que un agente de IA pueda cargar y modificar contenido de una campaña. dame una propuesta y clarifica mi peticion"
- L2 (2026-12-22) Clarification answers: 5e 2024; server on the GM's PC; "Solo tiradas"; "2D y 3D desde el inicio"; grid with height; "empezemos con niebla manual luego implementamos la automatica como una opcion por escenario."; MCP direct and reversible; Spanish, ready to translate.
- L3 (2026-12-22) User: "Arrancá", in reply to starting with the project and the rules engine.
- L4 (2026-12-22) T1-T3 evidence: RED observed before each unit (missing modules or failing assertions); GREEN 91 tests, typecheck clean. Native assess over `main..HEAD`: medium, `review_due: false` (`under_budget`). Risk: none. Known limits: the SRD content holds 15 spells and only the class features that change rolls (T9); "frightened" and "grappled" cannot know the line of sight or the grappler, so a roll can ignore a condition.
