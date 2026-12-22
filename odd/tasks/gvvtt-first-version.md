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
- [x] T4 (S3, S8, S10) Server: storage, commands, roles, join link, history and undo. Route: inline. Commits d5f35a1, 941560c, 21aafcb, 9eb58b0, 4732efa, 7d8a2d3, 508380d, ca240b0. Independently verified and native review approved. The browser page behind the join link is part of T6.
- [x] T5 (S9) MCP server over the same commands. Route: inline. Commits 91038bc, 21aafcb, ca240b0. Independently verified and native review approved.
- [ ] T6 (S4, S6, S7, S10) 2D table client. Route: inline. In progress: connection 7404879.
- [ ] T7 (S4, S6) 3D table client with GLB import. Route: inline.
- [ ] T9 (S5, S11) Complete the SRD content: remaining spells, monsters, magic items and descriptive class features. Needs the SRD download. Route: inline.
- [ ] T8 (S10) Automatic vision as a per-scene option (after the first version). Route: inline.

## Log

- L1 (2026-12-22) Original request, verbatim: "Se necesita crear un virtual table top para DnD, el VTT debe permitir crear Personajes jugables con nombre, raza, clase, subclase, historia, competencias, y todo el resto de las caracteristicas de un personaje de DnD, crear NPCs, crear campañas con su historia, escenarios 2D y 3D, battlemaps en 2d y 3d (se importaran modelos threeJS y Blender), items, habilidades de cada personaje, llevar el manejo de cosas como inventario, vida, iniciativa, calcular distancias, debe permitir a los jugadores ejecutar ataques, tiradas, etc y debe tirar los dados teniendo en cuenta todas las variables que afecten a la tirada (arma, competencia, bonus, etc), el juego debe ser online donde el GM hostea y el resto se une a la campaña, debe contar con un MCP para que un agente de IA pueda cargar y modificar contenido de una campaña. dame una propuesta y clarifica mi peticion"
- L2 (2026-12-22) Clarification answers: 5e 2024; server on the GM's PC; "Solo tiradas"; "2D y 3D desde el inicio"; grid with height; "empezemos con niebla manual luego implementamos la automatica como una opcion por escenario."; MCP direct and reversible; Spanish, ready to translate.
- L3 (2026-12-22) User: "Arrancá", in reply to starting with the project and the rules engine.
- L4 (2026-12-22) T1-T3 evidence: RED observed before each unit (missing modules or failing assertions); GREEN 91 tests, typecheck clean. Native assess over `main..HEAD`: medium, `review_due: false` (`under_budget`). Risk: none. Known limits: the SRD content holds 15 spells and only the class features that change rolls (T9); "frightened" and "grappled" cannot know the line of sight or the grappler, so a roll can ignore a condition.
- L5 (2026-12-22) T4-T5 evidence: RED observed first (missing exports, then two failing tests for the item-id leak and the content cache); GREEN 134 tests, typecheck clean in the four packages. Ran the real process with 9 WebSocket clients, 60 NPCs and 60 tokens: token move round trip median 18.7 ms, p95 31.5 ms; MCP over HTTP created the content and read the history. Risk: item 2 (player keys, permissions and hidden data). Native assess over `19855d5..HEAD`: high, `review_due: true`.
- L6 (2026-12-22) Decisions: MCP runs inside the server process on a separate loopback-only port, so a tunnel for players cannot expose it; the GM key changes on every start and is never stored; player keys are stored hashed; players receive an allowlist of fields. Known limit: with fog on, hidden tokens are never sent, but the map image or model is complete, so a technical player could look at the covered terrain.
- L7 (2026-12-22) Independent verification of T4-T5 found 6 blockers: a bonus such as `1d@prof` was saved and then stopped the server for everybody, even after a restart; deleting an NPC broke attacks near its tokens and revealed its id; undo after redo reverted the wrong change; and hidden tokens, GM rolls and invisible scenes leaked through errors and the roll log. Correction batch: RED 14 failing tests; GREEN 151 tests, typecheck clean. The crash was replayed against the real process with a reconnection, a restart, a database damaged by the previous version and one with the previous format: it stays up. Advisories fixed in the same batch: characters can be assigned to players and players removed (also an MCP tool to assign), editing tokens of deleted NPCs, custom items that replace SRD ids, save-only NPC damage, port in use, and maximum HP below 1.
- L8 (2026-12-22) Open advisories: on the turn of a hidden creature players see that nobody visible is acting (A3); `activate` is ignored for NPC rolls (A7); messages with a malformed envelope get no reply after joining (A9). Decision: rolls the GM makes for a character reach players as a total without breakdown, because they use what only the GM knows.
- L9 (2026-12-22) Recheck of the six blockers: all fixed (400 random undo and redo sequences and 56,412 random bonuses without failures). It found two regressions of the fixes, corrected in 9eb58b0 with RED first: outdated custom content locked the table, and player rolls left the log when a scene was hidden. GREEN 153 tests, typecheck clean. These two corrections were checked by their own tests, not by the verifier.
- L10 (2026-12-22) Native review. The whole range 19855d5..b7fbd48 exceeded the context budget of the tool, so it was reviewed as four slices with the consent of the user for each one: storage, commands and views, live connection, MCP and host. All four approved and acknowledged. Blocking findings: damage and healing ignored the manual bonus (fixed in 4732efa), pact slots ignored the requested level (7d8a2d3), and a test that could not run alone, caused only by the split. Suggestions confirmed and fixed: `ws` was not declared and resolved from a folder outside the repository (508380d); malformed messages got no reply, tokens outside a shrunk scene could not be edited, ids could end in a hyphen, and startup and shutdown failures (ca240b0). GREEN 167 tests, typecheck clean.
- L11 (2026-12-22) Not fixed, by choice: any program on the GM's computer can use the MCP port without a key; the heartbeat and hello timers have no test; `undo_change` without an id undoes the latest change of anyone. The reviewed boundary is b7fbd48; the commits after it have not been reviewed on the branch, although the two blocking fixes were validated in their slices.
