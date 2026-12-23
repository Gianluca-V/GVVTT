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
- [ ] T9 (S8, S11) categories, prefab scenes and their models · waits for the user to change the AI model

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
- Next: T9, when the user has changed the AI model.
