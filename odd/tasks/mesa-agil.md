# Mesa ágil: what goes with a token, reactions, a bar of actions and editing many

Branch `feat/mesa-agil`, on top of `feat/mesa-completa` (pull request 2). Delivery: `ask-on-risk`, chain `feature-branch-chain`, asked only to publish. Tests: `npx vitest run packages/<name>` and `tsc --noEmit` in each package.

## Specs
- S1 Attach: "pegar cosas a un token es indispensable". Offered as: "**Pegar cosas a un token** (Token Attacher, 25 %): un barco o carro que lleve todo encima."
- S2 Reactions: "quiero el aviso de reacciones pero que solo lo vea el GM". Offered as: "Avisar de un ataque de oportunidad, *Escudo* o *Contrahechizo*. El jugador decide."
- S3 Bar: "la barra de acciones". Offered as: "Atacar o lanzar conjuros desde el mapa. Hoy abrís la hoja o armás macros."
- S4 Many at once: "edicion masiva puede ser util". Offered as: "cambiar muchos tokens, luces o paredes juntos."

Assumptions:
- S1: tokens (also lamps, sounds and furniture), layers, drawings, pins, regions and walls go with a token, and turn with it. Only the GM attaches. Somebody aboard still walks on their own. What a token carries does not set off regions nor walk.
- S2: only in a fight, as the manual counts reactions by turns. Nothing about it reaches a player, not even about their own character. Nothing is decided: a card tells the GM who could react, to what and with what.
- S3: for whoever controls the token, players included.
- "usaría botones que proponen y el GM confirma", from the feature before, still holds.

## Tasks
- [x] T1 (S1) attach to a token · inline
- [x] T2 (S2) reactions for the GM · inline
- [x] T3 (S3) bar of actions · inline
- [x] T4 (S4) edit many at once · inline
- [x] T5 (S1, S2, S3, S4) browser and documents · inline

## Log
- L1 (2026-12-23), request, verbatim:
  > quiero el aviso de reacciones pero que solo lo vea el GM, la barra de acciones, pegar cosas a un token es indispensable, edicion masiva puede ser util.
- Of the list offered before, auras with effects, items that cast spells and languages in the chat were not chosen.
- T1: 19 new tests in `server/test/cargo.test.ts` (RED seen on turning and on the quay before the fixes) and 3 in the client; server 398, client 1643, rules 320, mcp 14 green, typecheck clean. Decisions: `attachedTo` on tokens, layers, drawings, pins, regions and walls; `carry` runs once per change, so any way of moving a token takes its cargo; a creature that walks off the deck is let go; what would leave the map stops the move with the code `carried`. A test of blind rolls that failed when the clock had an 87 was fixed.
- T2: 11 new tests in `server/test/reactions.test.ts`; server 409, client 1643, rules 320, mcp 14 green, typecheck clean. Decisions: the notices are not saved and are sent only to the page of the GM; what a creature can answer is read from the trigger that its stat block writes ("Detonante: …"), so it also works with creatures made at the table; an answer that would not help, such as a shield against a critical hit, is not told; a reaction is spent on its own when it is used from the card or its spell is cast, and is back when the turn of its owner begins; the campaign can turn the notices off.
- T3: 3 new tests in `rules/test/ways.test.ts` and 2 in `client/test/actions.test.ts`; client 1645, server 409, rules 323 green, typecheck clean. Decisions: the bar reuses the cards of the sheet (weapons, actions, features) and one hook for casting, so both spend the same slot: the cheapest that is left. On a phone it shows with the panel folded. Seen in a browser: a wizard casting, a goblin attacking, Shield used from the notice of the GM, and no notice in the page of the player. A rule that hid every plain button of the plate on phones, also those to attach, now only hides those of its last row.
- T4: 4 new tests in `server/test/many.test.ts` and 4 in `client/test/many.test.ts`; client 1649, server 413, rules 323, mcp 14 green, typecheck clean. Decisions: many tokens use `entity.update-many`, with only what was touched; many walls use the new `wall.edit`, for whatever is wholly inside a box; both are one undo.
- Seen in a browser, as the GM and as a player: three barrels edited together, attached to a ship with a box, moved and turned with it, in 2D and in 3D; an opportunity attack made from its notice; a wall with a door turned into a window with the door open.
- T5: documents in `docs/playing.md` and in the instructions of the MCP. Seen in a browser: attaching to the target and letting go; the bar on a phone, with an attack that aims; a raw connection as a player receives nothing about reactions, and as the GM it does. Fixed on the way: the last roll covered the bar and the notices (`+ .latest` failed while dice fall), a strike without a weapon read "unarmed", and "Attach to X" was offered to what X already carries. Client 1650, server 413, rules 323, mcp 14 green, typecheck clean.
