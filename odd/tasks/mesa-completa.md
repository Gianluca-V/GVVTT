# Mesa completa (what other virtual tabletops have)
Objective: GVVTT does what Foundry and Roll20 do and it did not. Branch `feat/mesa-completa` (goes on from 6dd18d2).
Delivery: ask-on-risk; push and PR belong to the user. Test runner: `npx vitest run`; typecheck: `npm run typecheck`.

## Specs
The user accepted the list of missing features of the previous answer with "implemetalo todo." Its items, in the words of that list:

- S1 Pings: "Pings, incluido el que lleva la cámara de todos a un punto."
- S2 Ruler: "Regla compartida y con puntos intermedios."
- S3 Turns: "Editar o reordenar la iniciativa, y sumar o sacar combatientes ya empezado el combate. Volver al turno anterior. Saltear a los caídos. Que el jugador termine su propio turno."
- S4 Copies: "Copiar, pegar y duplicar tokens, NPCs y escenas."
- S5 Undo: "Ctrl+Z: el deshacer existe, pero está en un panel."
- S6 Groups: "Selección múltiple: mover, ocultar o borrar en grupo."
- S7 Table: "Barra rápida y macros"; "Barras de vida configurables sobre el token"; "Ver como jugador"; "Carpetas para escenas, NPCs y diario"; "Pausa y ventanas separables para un segundo monitor"; "Personalizar los dados 3D".
- S8 Templates: "conos, esferas, líneas y emanaciones que se puedan fijar a un token."
- S9 Requests: "el GM pide una salvación a varios y ve los resultados juntos."
- S10 Damage: "Aplicar daño con un botón: a uno o varios objetivos, con mitad y resistencias"; "Varios objetivos a la vez".
- S11 Effects: "Concentración"; "Efectos con duración: que venzan solos, y buffs como Bless aplicados a otro. 'En llamas' tampoco tira su daño."
- S12 Rules: "NPCs lanzadores"; "Invocaciones y transformaciones, como Forma salvaje"; "Consumo de munición y cobertura"; "Velocidad y terreno difícil"; "Dados avanzados: explosivos, repetir, contar éxitos"; "Tirada ciega".
- S13 Map: "Niveles"; "Regiones con disparadores: trampas, teletransporte, cambio de luz o mensajes al pisar"; "Paredes: ventanas, puertas secretas o con llave, y paredes que frenen el movimiento o el sonido"; "Visión verdadera, sentido sísmico y ver lo invisible"; "Luces: en cono, animadas o de oscuridad mágica"; "Dibujo y texto sobre el mapa"; "Imágenes en capas: techos que se desvanecen y mapas en video"; "Grilla: hexagonal, sin grilla o con otra escala"; "Pines en el mapa que abren una nota"; "Transiciones entre escenas"; "Importar mapas con sus paredes y luces (Universal VTT)".
- S14 Talk and sound: "Chat, susurros, emotes y hablar como personaje"; "Audio: listas de música, efectos y sonido ubicado en el mapa"; "Voz y video".
- S15 Story: "Diario: formato, imágenes, PDF, enlaces entre entradas, búsqueda y secretos revelables"; "Mostrar algo a todos en el momento"; "Permisos por jugador en cada entrada"; "Notas compartidas escritas por los jugadores"; "Tablas aleatorias y mazos de cartas"; "Hoja de grupo: pasivas, tesoro común y reparto de oro y XP"; "Botín, tiendas y contenedores"; "Encuentros preparados con cálculo de dificultad"; "Calendario y paso del tiempo".
- S16 Platform: "Exportar e importar personajes, escenas o la campaña entera, y copias de seguridad desde la página"; "Varias campañas por servidor"; "Roles intermedios, como asistente del GM"; "Módulos y otros sistemas de juego, además de una tienda de contenido oficial"; "Interfaz en otros idiomas"; "Buscador de grupos y app móvil".

The user then asked (L3): "seguí agregando más funciones que le faltan a gvvtt frente a Foundry". Chosen by comparing the code with Foundry and its most used modules, so the choice is an assumption:

- S17 Comfort and people: a quick search of everything (Ctrl+K); a list of the shortcuts (`?`); who is connected, raising a hand and a card to stop the game; a notice when it is somebody's turn; writing the result of real dice; statistics of the dice.
- S18 Combat: actions of creatures that recharge; one initiative for a group of equal creatures; creatures placed with a number and rolled hit points; auras on tokens; seeing through the eyes of a token; following a leader; rolling again with heroic inspiration.
- S19 The world: the light of a scene follows the hour of the calendar; music and first view of a scene; a party that shares what it sees; quests with their goals; progress clocks; a rest for the whole party.
- S20 Characters and items: standard array, point buy and rolled scores; charges of items; a sheet to print.

Assumptions, for the whole feature:
- "usaría botones que proponen y el GM confirma" (the same answer): nothing changes hit points or decides a hit by itself.
- What a player must not know is never sent. The ruler of the GM is only shared when the GM asks for it.
- An official content store and a public group finder need licences and a service that this project does not have. They are not code of this repository, and are reported as not done.

## Tasks
- [x] T1 (S1, S2, S3, S4, S5) signals, turns, copies and undo · inline · 6dbff9b, 7e14d87
- [x] T2 (S6) groups of tokens · inline · 6dbff9b, 7e14d87
- [x] T3 (S7) quick bar, bars, view as player, folders, pause, windows, dice · inline · d815601
- [x] T4 (S8, S9, S10, S11) templates, requests, damage and effects · inline · b128a81, 5e9ee6d
- [x] T5 (S14) chat, sound, voice · inline · 550caf6, a8b94e5
- [x] T6 (S15) journal, show, tables, decks, party, loot, encounters, calendar · inline · b0d4c1d, f3ef3f0
- [x] T7 (S13) walls, sight, lights, regions, levels, grids, drawings, pins, import · inline · 63ac994, dee66d6, fdb0122
- [x] T8 (S12) rules · inline · 2e78d55, c4f8aef, e8d89db
- [x] T9 (S16) export, backups, campaigns, roles, languages, modules · inline · 9677edc, 5cad303
- [x] T11 (S17) comfort and people · inline · 1f1579f
- [x] T12 (S18) combat: recharge, shared initiative, rolled hit points, following, eyes of a token. Auras already existed: an area with `tokenId` follows its token · inline · f93feed
- [x] T13 (S19) the world, and the charges of items of S20 · inline · b0bd4ef
- [x] T14 (S20) characters and items: scores and print (charges went with T13) · inline · 63ed12c, 0491b1d
- [x] T10 full suite, browser check, docs · inline · 0491b1d, 582c9ea, 99a8b36

## Log
- L1 (2026-12-23), request, verbatim:
  > que funciones tienen VTTs preexistentes en el mercado como Roll20 o especialmente Foundry que no tenga GVVTT? analiza estos sistemas y lista las funciones, caracteristicas, QoL, etc que no esten implementadas.
- L2 (2026-12-23), after the list, verbatim:
  > implemetalo todo.
- Baseline: 58 files, 1990 tests passed; typecheck clean.
- T1 and T2 (2026-12-23): server tests first in `server/test/table-comfort.test.ts` and `live.test.ts`; client logic in `client/test/comfort.test.ts`. 2020 tests passed, typecheck clean. Checked in the browser against a table in memory: box, moving together, Ctrl+D, Ctrl+Z, ruler with turns, ping, order of turns, pause. Also done there, from S7: pause and looking as a player.
- Incident: `npm run build` replaced the page that the table of the user on port 4000 was serving. Restored with the identical files, built from 6dd18d2. Since then, builds for tests go to another folder.
- T3 (2026-12-23): `server/test/profile.test.ts` and `client/test/comfort.test.ts`. 2035 tests passed. Browser: quick bar and its keys, bars, folders and separate windows.
- T4 (2026-12-23): rules in `areas.ts`, `damage.ts` and `buffs.ts` (`rules/test/combat.test.ts`); server in `server/test/fight.test.ts`; client in `client/test/fight.test.ts`. 2073 tests passed, typecheck clean. Browser, as the GM: the area of a fireball aims at who is inside, asks both for the saving throw, rolls the damage and proposes half of it, and half again for the one that resists fire.
- Decision: asked rolls live only in memory, since they are worth nothing after the session. Players give others only what the manual says of a spell that they know; everything on an NPC is applied by the GM.
- T5 (2026-12-23): `server/test/talk.test.ts`, `live.test.ts` (voice) and `web.test.ts` (sounds and parts of files), `client/test/talk.test.ts`. 2096 tests passed. Browser with the GM and a player: the same second of a song in both, a voice and a camera (made by the page, not a real microphone) from one to the other, whispers, bubbles and an unknown command.
- Decision: voices go straight from page to page. Over the internet they need `GVVTT_STUN` and https; without them they work within the same network or computer. The GM reads every whisper, and the page says so.
- T6 (2026-12-23): `rules/test/story.test.ts`, `server/test/story.test.ts` and `client/test/story.test.ts`. 2143 tests passed, typecheck clean. Browser with the GM and a player: an entry with links, a table, a roll and a secret that only arrives once revealed, "Mostrar ahora", taking from a chest, a shop that refuses who has no coins, drawing and playing cards, a table, an encounter on the map with its experience, the calendar. Not checked there: a PDF inside an entry (its upload is tested).
- Decision: secrets are `:::secreto` ... `:::` inside the text, `:::revelado` once told. Players write entries of their own, which the GM reads. Shops pay half. Passing time ends the effects that last less. Players see the passives and languages of their companions, not the rest of the sheet.
- T7 (2026-12-23): `rules/test/map.test.ts` and `route.test.ts`, `server/test/map.test.ts`, `client/test/places.test.ts` and `new-entries.test.ts`. 2194 tests passed, typecheck clean. Browser with the GM and a player: a video and a roof that opens over whoever is under it, a pin, a drawing and a text erased by its author, a region that stops somebody and asks for a saving throw, a stair to another floor with its transition, a door opened by the player next to it, a locked and a secret door, hexagons, magical darkness, the 3D view and a Universal VTT map with its door and its lamp.
- Decision: players open the doors that they know and are next to, unless they are locked. Walls stop players only in scenes that work out what everybody sees. Regions roll damage and the GM applies it. Floors are scenes of the same building. A row of hexagons is one square high, so they are a little flatter than regular ones.
- Found on the way: ways through hexagons went along squares, and the distance of a move did not count going around a wall. Both fixed in dee66d6.
- T8 (2026-12-23): `rules/test/advanced.test.ts`, `server/test/advanced.test.ts` and `client/test/bodies.test.ts`. 2254 tests passed, typecheck clean. Browser with the GM and a player: the distance of a move with difficult ground, a character as a wolf, an arrow spent, a blind roll that its player does not read, a mage that spends what it casts, and creatures that somebody summons.
- Decision: only characters take a form. The uses of wild shape and the limits of its beasts are not enforced: the page shows them and the table decides.
- Decision for T9: every campaign is a file of the folder and all share the images; a `.gvvtt` file is a zip with `manifest.json` and `assets/`; an assistant is a player whose key opens the page of the GM without who plays, the campaigns or their copies. Modules are folders of `data/modules`, which only whoever keeps the server can add. Other games use free sheets ("record").
- T9 (2026-12-23), page: `packages/client/src/platform/` (campaigns, backups, files, modules, language), free sheets in `story/Record*`, roles in "Jugadores", English in `i18n/en.ts` and a web manifest; `client/test/platform.test.ts`. Not yet opened in the browser, so T9 stays unchecked.
- Next: look at T9 in the browser (free sheet on a token, campaigns, a backup restored, a real module, English, assistant), then T10: the browser items never checked from T3 to T8, README and PRODUCT (campaigns, backups and modules folders, `.gvvtt`, the script of a module, chat commands, dice, voice and `GVVTT_STUN`), MCP instructions, mirror.
- T9 in the browser (2026-12-23), as the GM, a player and an assistant: a free sheet from its token, on a phone and with its rolls; a module with a panel, a command and content; a new campaign and back; a backup restored; the whole campaign saved; the page in English. Fixed on the way: the list of backups after going back, the name of the scene and the tools on small screens.
- L3 (2026-12-23), request, verbatim:
  > Continuá con el desarrollo donde quedaste (te habías frenado por el límite de uso, faltaba probar en el navegador y documentar) y después seguí agregando más funciones que le faltan a gvvtt frente a Foundry.
- T11 to T14 (2026-12-23): 1f1579f, f93feed, b0bd4ef, 63ed12c, each with its tests. `gentle-ai review assess`: medium, `review_due: false` (`under_budget`) for the whole range.
- T10 (2026-12-23): documents in README, PRODUCT, `docs/playing.md`, `docs/campaigns.md` and the instructions of the MCP server. Full suite: 85 files, 2353 tests passed; typecheck clean.
- Browser check: seen working in the pages of the GM and of a player: search, clocks, rest, quests, scenes, light of the hour, charges, print, scores, raised hand, recharge, turns, rolled hit points, following, eyes of a token, shared sight, real dice, statistics, inspiration, requests, concentration, 3D.
- Bugs that only the browser showed, all fixed: the focus of the dialogs; the name of a test of the GM; two parts of the page with the class `faces`; zod set up after its schemas, which the security policy reported.
- Not seen in the browser, only covered by tests: importing a file from the page (needs an approval of the user in the app), voice between two computers, touch, PDF in an entry, videos as maps, polymorph while concentrating.
