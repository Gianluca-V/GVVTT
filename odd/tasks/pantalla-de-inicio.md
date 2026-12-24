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

- [x] T1 (S1, S2, S4, S6) server: hosted campaigns, what a key opens, and who is there · inline · edb456b
- [x] T2 (S1, S2, S4, S6) page: list of campaigns, joining, hosting and waiting · inline · 13b1a83
- [x] T3 (S5) the lair · inline · 13b1a83
- [x] T4 (S3) help · inline · 13b1a83
- [x] T5 (S1-S6) browser and documents · inline · 13b1a83

## Log

- L1 (2026-12-24), the user: "ahora mismo el gvvtt enciende directamente en la campaña creada, pero que pasa si se tiene mas de 1? los jugadores nuevos que pantalla ven? agrega una pantalla de inicio que cuente con una seccion de campañas, donde se indique tu rol, la opcion de hostear la campaña, un menu de ayuda, un boton de unirse a una campaña nueva con la key (la key es unica por campaña o cambia cada vez? si es unica por campaña solo pedirla una vez y luego agrear la campaña al menu de campañas, si no se esta hosteando marcala como ofline). El diseño de la pantalla de inicio debe ser llamativo."
- Found: the server opened every campaign at once; the link of the GM went to the first one, and that of a player to theirs. The page only remembered the last table of a player.
- Decided: hosting is explicit for each campaign and off at each start; Host stays on the home screen so that the GM sees the brazier light and can open several. The key of the GM stays in the browser only on the computer of the server.
- Checked: server 415, client 1660 and mcp 14 tests. In the browser: a new player with a closed campaign goes in alone when it opens and comes back when it closes; joining with a bad, unknown, unreachable and good link, also of another address; hosting two at once; old key of the GM; help; removing; phone, desktop and English.
- Review (2026-12-24, granted by the user, lenses risk and reliability): approved after one correction, 308448e: the page discarded a new key of the GM pasted after the old one stopped working. Its two smaller notices were fixed after it: the campaigns of the GM stay in the list, offline, when the server stops answering, and a test covers waiting for a closed campaign.
