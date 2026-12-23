# Mesa cómoda (comfortable table)
Objective: make deleting, placing, levelling, rolling and lighting comfortable. Branch `feat/mesa-comoda` (from `feat/mesa-viva`, 26a7da2).
Delivery: ask-on-risk; push and PR belong to the user. Test runner: `npx vitest run`; typecheck: `npm run typecheck`.

## Specs
- S1. "Al eliminar algo de un jugador o entidad debe salir un mensaje de confirmacion". Every deletion that takes effect at once asks first.
- S2. "Como se pueden agregar hechizos o trucos para un jugador mago?" Answer it, and make it reachable from the sheet itself.
- S3. "Se necesita un boton de Subir de nivel que te guie en cada decision o modificacion que se debe hacer en cada nivel."
- S4. "Al momento de realizar cualquier tirada de dados debe aparecer una animacion con los dados correspondientes en pantalla."
- S5. "se necesita poder eliminar objetos del mapa usando suprimir."
- S6. "Se debe poder agregar objetos. assets y entidades al mapa arrastrandolo"
- S7. "Al eliminar una entidad sigue apareciendo en el menu de Darselo A de los objetos, corregir."
- S8. "En el menu de preparar, Utileria, se necesita que cada opcion actual sea una categoria y dentro se encuentren muchos modelos 2d/3d de cada uno. Agregar una categoria Escenarios Prefab donde se encuentren ciertos escenarios comunes (tiendas, bares, tavernas, etc) ya prefabricados, estos tendran elementos internos que deben ser su propio objeto editable (ejemplo barriles, arboles, rocas, etc). Deben tener buen diseño y responder bien a la luz."
- S9. "Los objetos que emitan luz (agregar esa caracteristica opcional a los objetos) deben tener ese efecto reflejado en el entorno."
- S10. "explicame como se elimina la niebla."
- S11. "deja la generacion de modelos para el final, quiero cambiar el modelo para eso." The models of S8 are not made here: stop before them.

## Tasks
- [x] T1 (S1, S7) confirmations and creatures left behind · inline · 60db4ca
- [x] T2 (S5) delete with Supr · inline · 60db4ca
- [x] T3 (S6) drag to the map · inline · 09c2a59
- [x] T4 (S9) light on objects, seen around them in 2D and 3D · inline · 09c2a59
- [x] T5 (S2, S3) spells from the sheet and guided level up · inline · the commit that checks this
- [x] T6 (S4) dice on the screen · inline · the commit that checks this
- [x] T7 browser check, build, restart, docs · inline
- [x] T8 (S2, S10) answers to the user · inline
- [x] T9 (S8) tokens with a model, a rotation and a fixed place; walls of a prefab in one change · inline · b228544
- [x] T10 (S8) kit, materials and models of every category, 2D and 3D from the same geometry · inline · 291fee6, 9735eca
- [x] T11 (S8) the props on the 2D and 3D maps, lit by the lamps · inline · ebd01f7, f4d7366, 9aa76b1
- [x] T12 (S8) panel of categories with pictures, and the prefab scenes · inline · a68d4b0, d748029
- [x] T13 (S8) MCP, docs, browser check · inline · 8bb6672, e8b0116 and the commit of the docs

## Log
- L1 (2026-12-23), request, verbatim:
  > Al eliminar algo de un jugador o entidad debe salir un mensaje de confirmacion
  > Como se pueden agregar hechizos o trucos para un jugador mago?
  > Se necesita un boton de Subir de nivel que te guie en cada decision o modificacion que se debe hacer en cada nivel.
  > Al momento de realizar cualquier tirada de dados debe aparecer una animacion con los dados correspondientes en pantalla.
  > se necesita poder eliminar objetos del mapa usando suprimir.
  > Se debe poder agregar objetos. assets y entidades al mapa arrastrandolo
  > Al eliminar una entidad sigue apareciendo en el menu de Darselo A de los objetos, corregir.
  > En el menu de preparar, Utileria, se necesita que cada opcion actual sea una categoria y dentro se encuentren muchos modelos 2d/3d de cada uno. Agregar una categoria Escenarios Prefab donde se encuentren ciertos escenarios comunes (tiendas, bares, tavernas, etc) ya prefabricados, estos tendran elementos internos que deben ser su propio objeto editable (ejemplo barriles, arboles, rocas, etc). Deben tener buen diseño y responder bien a la luz.
  > Los objetos que emitan luz (agregar esa caracteristica opcional a los objetos) deben tener ese efecto reflejado en el entorno.
  >
  > explicame como se elimina la niebla.
  >
  > deja la generacion de modelos para el final, quiero cambiar el modelo para eso.
- T1, cause of "Darselo a": deleting a token left behind the creature that was copied for it. The confirmation now offers to delete it too.
- T4: only squares that a player sees carry light (`packages/server/test/light.test.ts`); hidden lamps are never named.
- T5: the guide warns about what is missing but lets the table decide. Rules in `packages/rules/src/level-up.ts`, 20 levels of every class tested.
- T6: the server rolls, the page only shows it. A roll whose dice are not public throws a blank d20. 430 tests pass; dragging, Supr, light, dice and a level up checked in the browser.
- Verification by an independent reader (item 2): `lit` told of lamps out of sight, and the sheet told the light of an item with hidden effects. Both fixed, with masteries and spells of multiclass characters and the dice that a formula does not keep. 434 tests pass. NPCs give light with their token, not with their inventory.
- Native review of the server, rules and MCP slice (26a7da2..031007e): approved and acknowledged. The whole range did not fit in one review, so the pages were not reviewed. Its two remarks, expertise in the first level of a rogue and a weak test of light, are fixed.
- L2 (2026-12-23), the user changed the model, verbatim: "continua con el desarrollo de la utileria en 2d y 3d. no pares hasta terminar todos los modelos. no pidas revision de cambios de gentle AI." S11 is over, T9 is split into T9 to T13, and no native review runs.
- Decision: models are geometry made in code, with no files to download. The 2D map draws the same model from above, so both views always agree and light works in the two. A piece that is "fixed" (floors, walls) is part of the place: a drag never moves it and players remember it where they explored.
- L3 (2026-12-23), the user, verbatim: "cuando termines apaga el equipo luego de 15 minutos".
- T9 to T13: 371 props in 38 categories, each with its model, and 26 whole places. 860 tests pass, types and build are clean, and the panel, the maps, the doors, dragging and turning were checked in the browser as GM and as player. Drawing the busiest place takes from 3 to 4 ms.
- Found while checking as a player: the fog of the squares outside hid the walls of a room, and whoever was outside never received them. The cover now reaches the far side of a wall, and a wall is known from the squares behind it too. A door also opens in scenes without automatic vision.
- No native review and no independent verifier ran for T9 to T13: the user asked for no review.
