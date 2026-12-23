# Mesa viva: fog, details, log, conditions, legendary actions and catalog

Objective: configurable fog, details with secrets, a complete log, quick states, legendary actions and a catalog ready to use.
Branch: `feat/mesa-viva`, from `main` at d052076. Delivery strategy: `ask-on-risk`.
Test runner: `npm test` (vitest), `npm run typecheck`, `npm run build`.

## Specs

- S1 Fog, "seleccionables por escenario": "Niebla oscura, nubes oscuras que tapan la vision, como esta ahora"; "Niebla blanca, como nubes que tapan la vision"; "Luz, los personajes no ven teniendo en cuenta los angulos de obstruccion de vision, es dinamica"; "esto debe funcionar tanto en 3d como en 2d"; "altamente configurable, quizas incluso podriamos usar un solo arquetipo de niebla nube con color modificable".
- S2 Details: "Los jugadores pueden hacer click sobre un elemento o entidad y se le muestra su detalle, el GM debe poder configurar que se muestra y que se oculta, debe haber una descripcion para jugador y otra para GM para guardar secretos."
- S3 Editing: "el GM debe poder editar caracteristicas de los jugadores en todo momento, los jugadores solo pueden editar las suyas".
- S4 Log: "el GM debe tener un log filtrable sobre todo lo que pasa en la partida, se debe poder filtrar por Jugadores, jugador particular, campaña, etc."
- S5 Catalog: "el catalogo completo de habilidades, rasgos y hechizos de DnD, con descripcion, imagen, caracteristicas etc."
- S6 Items: "varios arquetipos y variantes de armas, armaduras, items (magicos y no magicos) y diversos assets ya prefabricados, estos deben poder ser editables para usar rapidamente en la partida."
- S7 States: "cambiar el estado/s de jugadores y entidades en la partida, como Prone, Paralizado, Envenenado, Atrapado, Quemado, etc. se pueden tener varios a la vez".
- S8 Turns: "el sistema de turnos debe tener en cuenta la posibilidad de acciones legendarias."
- S9 Creatures: "arquetipos y variantes de monstruos y NPCs basandose en el Monster Manual, Se pueden agregar algunos propios, estos tambien deben poder ser modificados en el momento para usarse en la partida."
- S10 Rarity: "cambiar el color al nombre de un item en base a su rareza (una lista de comun [blanco o gris] a Mitico [rojo brillante]), esto no afecta en nada y es puramente estetico, no se le debe informar al jugador la rareza, solo ve el color."

Assumptions: only the SRD 5.2.1 is free to include, so the catalog and the creatures are those of the SRD plus original ones; anything else is entered by the GM. The SRD has no pictures: each entry gets an emblem, and the GM can upload an image. Changing a manual entry makes a copy in the campaign.

## Tasks

- [x] T1 (S1) Fog style of a scene and fine edges of the sight: rules, server. Inline. Risk: item 2. eb1a6cc.
- [x] T2 (S1) Fog drawn as clouds in 2D and 3D, with its settings. Inline. eee3852.
- [x] T3 (S2, S3, S10) Details, secrets and rarity: rules, server. Inline. Risk: item 2.
- [x] T4 (S4) Log: storage and query. Inline. Risk: items 1 and 2.
- [x] T5 (S7, S8) States and legendary actions: rules, server. Inline.
- [x] T6 (S6, S9) Variants, original creatures and props. Inline. beccbbf.
- [x] T7 (S2-S10) Client: detail card, states, legendary actions, log, catalog and editors. Inline. b9db3b8.
- [x] T8 (S1-S10) Documents, check in a browser, independent verification. Verifier: items 1 and 2. 42e2288.
- [x] T9 (S2, S4, S5, S6, S8) Everything left open in L6 and in the verification. Inline. Verifier: items 1 and 2. f972f03, 420d774.

## Log

- L1 (2026-12-22), original request:

> agrega diferentes tipos de niebla, seleccionables por escenario:
> Niebla oscura, nubes oscuras que tapan la vision, como esta ahora
> Niebla blanca, como nubes que tapan la vision
> Luz, los personajes no ven teniendo en cuenta los angulos de obstruccion de vision, es dinamica.
> esto debe funcionar tanto en 3d como en 2d. implementa esto de la mejor forma posible para que sea altamente configurable, quizas incluso podriamos usar un solo arquetipo de niebla nube con color modificable.
>
> otras funcionalidades a agregar (en caso de no estar):
> Los jugadores pueden hacer click sobre un elemento o entidad y se le muestra su detalle, el GM debe poder configurar que se muestra y que se oculta, debe haber una descripcion para jugador y otra para GM para guardar secretos.
>
> el GM debe poder editar caracteristicas de los jugadores en todo momento, los jugadores solo pueden editar las suyas, el GM debe tener un log filtrable sobre todo lo que pasa en la partida, se debe poder filtrar por Jugadores, jugador particular, campaña, etc.
>
> se debe tener el catalogo completo de habilidades, rasgos y hechizos de DnD, con descripcion, imagen, caracteristicas etc.
>
> Se debe contar con varios arquetipos y variantes de armas, armaduras, items (magicos y no magicos) y diversos assets ya prefabricados, estos deben poder ser editables para usar rapidamente en la partida.
>
> Se debe poder cambiar el estado/s de jugadores y entidades en la partida, como Prone, Paralizado, Envenenado, Atrapado, Quemado, etc. se pueden tener varios a la vez
>
> el sistema de turnos debe tener en cuenta la posibilidad de acciones legendarias.
>
> se debe contar con arquetipos y variantes de monstruos y NPCs basandose en el Monster Manual, Se pueden agregar algunos propios, estos tambien deben poder ser modificados en el momento para usarse en la partida.
>
> se le debe poder cambiar el color al nombre de un item en base a su rareza (una lista de comun [blanco o gris] a Mitico [rojo brillante]), esto no afecta en nada y es puramente estetico, no se le debe informar al jugador la rareza, solo ve el color.
>
> Agregaremos mas detalles a futuro.

- L2 (2026-12-22), evidence. T1 and T2: 4 tests RED, then 303 passed; the three fogs checked in a browser in 2D and 3D. T3, T4 and T5: 23 of 24 new tests RED, then the whole suite GREEN; rules in 266b3a4, server in 2e6a970. They share `table.ts` and `view.ts`, so they went in together.
- L3 (2026-12-22), decision. The rarity never leaves the server for players, but the SRD is public and travels inside the client, so the client must not display it either.
- L4 (2026-12-22), evidence. T6 and T7: 342 tests, typecheck and build passed. Checked in a browser as GM and as player: details, secrets, states, legendary actions, log, catalog, variants, props and the narrow layout. The MCP offers originals and variants (cf55836).
- L5 (2026-12-22), independent verification of cf55836. The migration has no defects. Four blockers, all fixed with 7 tests RED, then 349 passed: the notes of a spell reached who knew it (S2), hidden effects left the magic bonus and extra damage visible (S2, S6), new spells, feats, items and NPCs were rejected with the values the form starts with (S5), and copies of a creature inherited states and legendary uses (S7-S9).
- L6 (2026-12-22), known limits. An equipped item with hidden effects still adds them to the rolls, whose breakdown names them; the form says so. Changes made before the migration by a player who was later renamed count as those of the GM in the log. Editing again an entry of the manual whose copy is in the trash keeps the old secret notes and colors.
- L7 (2026-12-22), user: "corregi todo, aun no probe el sistema." T9 added for it.
- L8 (2026-12-22), decisions for T9. A number that comes from an item with hidden effects carries a mark, which the server turns into "unknown" for players in sheets, rolls and results; the GM still reads its name. Campaigns from before the log whose creatures have descriptions keep them hidden: the migration sets what the campaign shows (as corrected in L10). A token whose name does not include the one of its creature does not show the text of the creature. A legendary action can name the scene it happens in. Creating an entry can replace the deleted one with the same id, in a single change, only for the GM. The times of the log always grow.
- L9 (2026-12-22), evidence for T9. 11 tests RED, then 362 passed and the types are clean. It closes the limits of L6. See L10 for what the verification found.
- L10 (2026-12-22), independent verification of f972f03. Two blockers: a shield with hidden effects told its bonus next to its name, and the migration stopped older changes of the campaign from being undone directly. Fixed with 5 tests RED first, together with the minor points: undoing right after the upgrade showed the descriptions, swapped names counted as the GM, undoing a replacement did not bring back what the trash had, and the filter of a hidden effect told its item. The migration now writes the choice of the campaign also in its history, and follows the names of the players from the beginning of it.
- L11 (2026-12-22), known limits. A total includes what is hidden, so a player can still deduce that something adds to it. Rolls made before the GM hides the effects of an item keep the names that players had already read. The log can disorder what happened if the clock of the computer goes back between two sessions.
- L12 (2026-12-22), recheck of 420d774. Everything fixed, but the attacks of the sheet had lost what hidden effects add. Fixed with a test RED first: they keep those effects, which name only the weapons in hand. The bonus of a hidden magic weapon itself is still missing from its attack and appears when rolling.
