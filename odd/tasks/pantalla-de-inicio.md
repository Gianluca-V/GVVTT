# Home screen

Objective: a first screen with the campaigns of each person, from which the GM hosts and the players join.
Branch: `feat/pantalla-de-inicio`, on top of `feat/mesa-agil`. Delivery: `ask-on-risk`. Tests: `npx vitest run` and `npm run typecheck`.

## Specs

- S1: "una pantalla de inicio que cuente con una seccion de campañas, donde se indique tu rol".
- S2: "la opcion de hostear la campaña". A campaign that is not hosted lets nobody in but the GM, who can prepare it alone. Assumption: nothing is hosted when the server starts.
- S3: "un menu de ayuda".
- S4: "un boton de unirse a una campaña nueva con la key [...] si es unica por campaña solo pedirla una vez y luego agrear la campaña al menu de campañas, si no se esta hosteando marcala como ofline". The key of a player is one for each player and campaign and stays until the GM makes another, so it is asked for once. The key of the GM is new on each start.
- S5: "El diseño de la pantalla de inicio debe ser llamativo". Inside the world of `DESIGN.md`: the lair of a dragon, with one brazier for each campaign, lit while it is hosted.
- S6: "que pasa si se tiene mas de 1? los jugadores nuevos que pantalla ven?" An invitation goes to its own campaign, or waits for it at the home screen.

## Tasks

- [ ] T1 (S1, S2, S4, S6) server: hosted campaigns, what a key opens, and who is there · inline
- [ ] T2 (S1, S2, S4, S6) page: list of campaigns, joining, hosting and waiting · inline
- [ ] T3 (S5) the lair · inline
- [ ] T4 (S3) help · inline
- [ ] T5 (S1-S6) browser and documents · inline

## Log

- L1 (2026-12-24), the user: "ahora mismo el gvvtt enciende directamente en la campaña creada, pero que pasa si se tiene mas de 1? los jugadores nuevos que pantalla ven? agrega una pantalla de inicio que cuente con una seccion de campañas, donde se indique tu rol, la opcion de hostear la campaña, un menu de ayuda, un boton de unirse a una campaña nueva con la key (la key es unica por campaña o cambia cada vez? si es unica por campaña solo pedirla una vez y luego agrear la campaña al menu de campañas, si no se esta hosteando marcala como ofline). El diseño de la pantalla de inicio debe ser llamativo."
- Found: the server opened every campaign at once; the link of the GM went to the first one, and that of a player to theirs. The page only remembered the last table of a player.
