# Forja de dragón

Objective: replace the visual world of the client with "Forja de dragón".
Branch: `feat/forja-dragon`, in its own worktree, from `feat/first-version` at bb4ee2f. Delivery strategy: `ask-on-risk`.
Test runner: `npm test` (vitest), `npm run typecheck`, `npm run build`.

## Specs

- S1 Base variables, exactly as given in L1 ("Variables base").
- S2 Buttons: "placa de hierro con biselado oscuro abajo; el principal en brasa sólida con texto obsidiana. Hover: el borde se enciende en llama."
- S3 Panels: "carbón con borde de hierro de 1px y esquinas con un remache dorado de 4px, translúcidos al 90% sobre el mapa, colapsables."
- S4 Initiative: "medallones redondos en fila arriba. El turno activo lleva un anillo de brasa que respira; enemigos con borde sangre."
- S5 Tokens: "anillo grueso del color del bando y placa oscura con el nombre debajo, nunca texto suelto sobre el mapa."
- S6 Fog: "casi negro cálido, no negro puro. Oculta (opaca para jugadores), explorada (atenuada) y visible; el DM la ve al 50%. Borde de visión difuminado de 20 a 30px con un halo de brasa al 25% como mucho."
- S7 Rules: "el calor va en el marco, no en el mapa; brillo solo para lo activo; la vida no depende solo del rojo (número e ícono); grilla neutra; animaciones sutiles (brasas o chispas solo en el marco) y todo apagado con prefers-reduced-motion."
- S8 Limits: "Trabajá en una rama propia y no toques la lógica de niebla ni de combate, porque otra sesión está haciendo la revisión final en la misma carpeta."

Assumption: there is no field for the side of a token. Its color is the side; new creatures start in blood red and the GM can change it.

## Tasks

- [x] T1 Fonts, tokens, stylesheet, components, 3D colors and DESIGN.md (S1-S8). Inline.
- [x] T2 Check in a browser as GM and player, desktop and phone (S1-S8). Inline.

## Log

- L1 (2026-12-22), original request:

> Hacé el rediseño de la interfaz de gvvtt usando Forja del dragón, que cambie colores, elementos, animaciones etc. Trabajá en una rama propia y no toques la lógica de niebla ni de combate, porque otra sesión está haciendo la revisión final en la misma carpeta.
>
> Referencia de la dirección Forja de dragón (del tablero de inspiración):
> Idea: la guarida del dragón por dentro. Hierro ennegrecido, obsidiana, metal forjado con remaches y brasas que se encienden solo donde hay acción. El marco es oscuro y el mapa conserva sus propios colores.
>
> Variables base:
> --gv-obsidiana: #14100E (fondo de la app); --gv-carbon: #241B17 (paneles); --gv-hierro: #3A2C25 (bordes); --gv-hueso: #F3E6D3 (texto principal); --gv-ceniza: #B8A595 (texto secundario); --gv-brasa: #E8641C (botón principal y turno activo); --gv-brasa-txt: #14100E (texto sobre brasa); --gv-oro: #D9A441 (títulos y adornos); --gv-llama: #FFB347 (hover, links, foco); --gv-sangre: #E5534B (daño, vida baja, enemigos); --gv-niebla: #0E0B0A; --gv-niebla-jug: 0.96; --gv-niebla-dm: 0.5; --gv-grilla: rgba(243, 230, 211, 0.18); --gv-panel-alpha: 0.9; --gv-font-titulo: "Cinzel", Georgia, serif; --gv-font-texto: "Alegreya Sans", system-ui, sans-serif
>
> Componentes and Reglas: quoted in full in S2 to S7.

- L2 (2026-12-22), evidence: `npm test` 294 passed (same as the base), `npm run typecheck` and the build pass, the design detector reports nothing. Looked at in a browser with a demo table: GM and player, 1440x900 and 375x812, 2D and 3D, folded panels, a critical, a form and the welcome page. No diff in `FogLayer.tsx`, `fog.ts`, `packages/server` or `packages/rules`.
- L3 Found while checking and fixed: `overflow: hidden` let the page be scrolled sideways on phones once the map went on under the frame; the turns of the GM had no room on phones.
- L4 Not checked: reduced motion was read in the stylesheet, not emulated; real devices; Firefox and Safari. In 3D the edge of the fog stays hard, because softening it means changing how it is computed.
- L5 Tokens placed before this change keep their old colors.
