---
name: GVVTT
description: A printed game record form where print is the rules, pencil is yours and red is the GM's.
colors:
  ink: "#0f3d3a"
  ink-soft: "#3d625e"
  rule: "#7fa299"
  stock: "#dcebe2"
  stock-shade: "#c9ddd2"
  light: "#f7fbf8"
  pencil: "#2b2f33"
  red: "#d8343a"
  red-text: "#a91f27"
  red-on-dark: "#ff8a8d"
  fog-cover: "#0b302e"
  fog-hatch: "#245c57"
typography:
  display:
    fontFamily: "'Shantell Sans Variable', 'Segoe Print', cursive"
    fontSize: "5rem"
    fontWeight: 600
    lineHeight: 1.05
  headline:
    fontFamily: "'Shantell Sans Variable', 'Segoe Print', cursive"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.15
  value:
    fontFamily: "'Shantell Sans Variable', 'Segoe Print', cursive"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.1
  entry:
    fontFamily: "'Shantell Sans Variable', 'Segoe Print', cursive"
    fontSize: "1rem"
    fontWeight: 500
  title:
    fontFamily: "'Barlow Semi Condensed', 'Arial Narrow', sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.15
  subtitle:
    fontFamily: "'Barlow Semi Condensed', 'Arial Narrow', sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: "'Barlow Semi Condensed', 'Arial Narrow', sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "'Barlow Semi Condensed', 'Arial Narrow', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.1
rounded:
  none: "0"
  control: "2px"
  token: "50%"
spacing:
  2xs: "0.25rem"
  xs: "0.375rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  xl: "1.25rem"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.25rem 0.75rem"
    height: "2.25rem"
  button-hover:
    backgroundColor: "{colors.stock-shade}"
  button-active:
    backgroundColor: "{colors.rule}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.light}"
    rounded: "{rounded.control}"
    padding: "0.25rem 0.75rem"
    height: "2.25rem"
  button-primary-hover:
    backgroundColor: "#1b5550"
  button-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.light}"
  button-gm:
    backgroundColor: "transparent"
    textColor: "{colors.red-text}"
    rounded: "{rounded.control}"
    padding: "0.25rem 0.75rem"
    height: "2.25rem"
  button-gm-pressed:
    backgroundColor: "{colors.red-text}"
    textColor: "{colors.light}"
  icon-button:
    rounded: "{rounded.control}"
    padding: "0"
    size: "2.25rem"
  input:
    backgroundColor: "{colors.light}"
    textColor: "{colors.pencil}"
    typography: "{typography.entry}"
    rounded: "{rounded.control}"
    padding: "0.25rem 0.5rem"
    height: "2.25rem"
  box:
    backgroundColor: "{colors.light}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.3125rem 0.5rem 0.375rem"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    height: "3.75rem"
  tab-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.light}"
  roll-slip:
    backgroundColor: "{colors.light}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.75rem 1rem"
  distance-label:
    backgroundColor: "{colors.light}"
    textColor: "{colors.pencil}"
    rounded: "{rounded.none}"
    padding: "0.0625rem 0.5rem"
---

# Design System: GVVTT

## Overview

**Creative North Star: "La planilla"**

GVVTT looks like a game record form, printed in bottle green ink on pale mint stock and filled in by hand. The printed part is the rules: labels, rulings, tabs and boxes, set in a narrow, plain sans. The handwritten part is what belongs to this game: scores, totals, names on a sheet, anything typed into a field. The GM works on the same form in red.

It is a dense tool for live sessions. The map takes the room, the paper sits around it or on top of it, and nothing decorates. State is drawn the way a person marks a form: a solid line, a dotted one, a double one, a dashed one, a strike. Hue is never the only carrier.

This file records the table in its 2D and 3D views. Both use the rules here, above all those under **Table marks**.

**Key Characteristics:**
- Two voices: printed Barlow Semi Condensed, handwritten Shantell Sans.
- One ink, one paper family, one red with a single owner.
- State by stroke style and weight, backed by a word.
- Every computed value on a sheet can open the sum behind it.
- Square paper, round tokens, thin rulings, few shadows.

## Colors

A one-ink print job on mint stock, plus graphite for what is written and red for the GM.

### Primary
- **Bottle Green Ink** (`ink`): printed text, box outlines, filled primary and pressed controls, focus rings, and the table surface around the map.

### Secondary
- **GM Red, readable** (`red-text`): all red text, GM button outlines and fills, secret rolls, hidden names, GM-only journal entries. It is the default red on paper (5.85:1 on Stock).
- **GM Red Pencil** (`red`): thick marks without text, such as the outline of a fog area being drawn. Too light for body text on Stock (3.81:1).
- **GM Red on dark** (`red-on-dark`): the dotted ring of a hidden token, which has to read over dark maps and fog.

### Neutral
- **Mint Stock** (`stock`): paper. Panels, strips, toolbars, dialogs, name tags, blank scenes.
- **Shaded Stock** (`stock-shade`): hover on Stock, and the tray of the next roll.
- **Light** (`light`): the inside of anything that holds a value: boxes, fields, slips. Also text on Ink and light strokes on the map.
- **Graphite Pencil** (`pencil`): handwritten values, always with the handwritten family.
- **Soft Ink** (`ink-soft`): secondary printed text and dotted separators.
- **Ruling** (`rule`): internal hairlines and the blank grid. A divider color, not a text color (2.26:1 on Stock).
- **Fog Cover** and **Fog Hatch** (`fog-cover`, `fog-hatch`): the covered map, dark ink with a diagonal hatch.

Token colors and map images are content chosen by people. They are not part of the palette and carry no state.

### Named Rules

**The Three Hands Rule.** Print is the rules, pencil is the value, red is the GM. Decide who is speaking before choosing a color or a typeface.

**The Red Has One Owner Rule.** Red only marks what belongs to the GM: an intervention on the table, something hidden, something secret, a private note. It never means error, danger, damage, a miss or low hit points. The reverse does not hold: routine preparation controls that only the GM sees may stay in ink.

## Typography

**Display Font:** Shantell Sans Variable (with Segoe Print, cursive)
**Body Font:** Barlow Semi Condensed (with Arial Narrow, sans-serif)

**Character:** A narrow form-printer's sans that fits long Spanish labels in small boxes, against a legible marker hand. The contrast between them is information: it separates the rule from the value.

### Hierarchy
- **Display** (handwritten, 600, 5rem, 1.05): the total of the latest roll, meant to be read across a room. It drops to 2.75rem on a phone. Current hit points use the same voice at 2.5rem.
- **Headline** (handwritten, 700, 1.75rem, 1.15): the name on an open sheet. Red on an NPC sheet.
- **Value** (handwritten, 600, 1.5rem, 1.1): numbers in boxes and turn totals. Rows use 1.125rem.
- **Entry** (handwritten, 500, 1rem): what a person types or selects in a field.
- **Title** (printed, 700, 1.375rem, 1.15): panel and dialog headings.
- **Subtitle** (printed, 700, 1.125rem, 1.15): folding sections such as "Ataques".
- **Body** (printed, 500, 1rem, 1.4): interface text. Long prose uses 1.5 line height and a 68ch limit.
- **Label** (printed, 600, 0.875rem, 1.1): the label in a box. Field labels and secondary facts use 0.9375rem.

Figures are tabular and lining everywhere. Labels are in sentence case.

### Named Rules

**The Written Value Rule.** A value is handwritten, its label is printed. Inside a button the split holds: "Atacar" is print, "+5" is pencil.

## Layout

The screen is fixed to the viewport. The map stage takes all free width and the panel is a 25rem column on the right (21rem between 48rem and 62rem). The initiative strip and the tabs share a height of 3.75rem, so one ruling crosses the page. Only the panel content, the turn list and the body of a dialog scroll.

Spacing is tight and steps through 0.25, 0.375, 0.5, 0.75, 1 and 1.25rem. Paper areas are padded by 1rem and boxes sit 0.5rem apart. The main statistics form three equal columns, abilities two; an opened box takes the whole row to show its sum.

Floating paper stays at the edges of the map: tools top left, the selected token bottom center, the latest roll bottom right. When the stage is narrow, the roll moves above the selected-token bar instead of covering it.

### On a phone (up to 48rem)
- Map and panel are stacked, 45% and 55% of the height. Both stay visible; neither becomes a drawer.
- The strip and the tabs drop to 3rem. The turn list scrolls sideways and keeps the current turn in the center.
- Tools become a horizontal bar. The selected-token bar spans the width and drops "Abrir hoja", since the sheet is already below.
- The latest roll becomes a low strip: total on the left, who, warning and sum on the right. The title and notes are left out, except that a secret roll keeps its title and the word "secreta". The full roll stays in "Tiradas".
- Buttons, dice and roll rows on the sheet are at least 2.5rem high, and sum arrows 2.5rem wide; tally boxes are 2.25rem.
- A scene whose squares would be under 24px opens closer, at 36px for each square, around the token that matters to that person.

## Elevation & Depth

Paper inside the page is flat and divided by rulings. A soft green-black shadow appears only when a piece of paper or a token lies on top of the map or the page, and it grows with the distance. There is no tonal elevation: Light means "a value goes here", not "higher".

### Shadow Vocabulary
- **Token** (`box-shadow: 0 2px 5px rgb(10 30 28 / 45%)`): a token resting on the map.
- **Floating paper** (`box-shadow: 0 3px 10px rgb(6 26 25 / 40%)`): the tools and the selected-token bar.
- **Slip** (`box-shadow: 0 6px 18px rgb(6 26 25 / 45%)`): the latest roll.
- **Dialog** (`box-shadow: 0 18px 50px rgb(6 26 25 / 55%)`): a form over a 60% green-black backdrop.

### Named Rules

**The Paper on the Table Rule.** Only what lies over something else has a shadow. Boxes, sections and buttons do not.

## Shapes

Paper is square. Controls have barely softened corners (2px). Only tokens and the marks for skill training are round, so a circle on the map is a creature.

Outlines are 1.5px Ink, internal rulings 1px Ruling, and separators inside a value's explanation 1px dotted Soft Ink. Stroke style is reserved vocabulary; the meanings are listed under **Table marks**.

Icons are thin line drawings (Lucide, 2px stroke, 1.125rem in buttons) that take the color of their text. An icon-only button always has a Spanish name, also shown as its tooltip.

## Components

### Table marks

The shared vocabulary of state. The 3D view shows the same marks: the page draws them over the scene, so they never hide behind a wall, and each token stands on a disc of its color.

In 3D the grid is drawn on every surface that looks upwards, in Ink over light materials and in Stock over dark ones. A token above or below the floor has a Light post down to its squares. What the fog covers is cut out of the model for players and darkened for the GM.

| State | On the map | Elsewhere |
| --- | --- | --- |
| Rest | Solid Ink ring, 4px | Solid 1.5px Ink outline |
| Selected | Thin square frame, Light inside and Ink outside, 2px each | The selected-token bar |
| Target ("objetivo") | Four Ink corner brackets with a Light halo, 4px | "Objetivo:" and the name in the next-roll tray |
| Acting | Double Light ring, 6px | Turn box on Light with a 5px double Ink outline |
| Hidden ("oculto") | Separate dotted ring in `red-on-dark`, 3.5px; face at 75%; name in `red-text` | Turn name in `red-text`, dotted underline |
| Bloodied ("maltrecho") | Ring turns dashed and Light | Hit point box with a dashed outline |
| Down ("caído") | Hand-drawn Light cross over a gray, darker face | Name struck through; hit point box with a 5px double outline |
| Secret roll ("secreta") | | Dotted `red-text` outline and the word |
| Critical ("Crítico") | | Double Ink outline and the word |
| Miss ("Pifia") | | Dashed Ink outline and the word |

States add up. Selected, target, acting and hidden each have a mark of their own outside the token's ring, so a creature can be hidden, bloodied and acting at once. Double, dashed and dotted are reused across contexts, so the object and the word complete the meaning. Every token also states its facts in its accessible name.

**The State by Stroke Rule.** State is a change in the line: solid, dotted, dashed, double or struck out. Color may reinforce it and never replaces it. In grayscale the states must still be told apart.

**The Constant Stroke Rule.** Marks compensate for zoom, so they do not vanish when the map is far away. Token strokes are multiplied by the inverse of the zoom, held between 1 and 2.5: a constant width on screen from 100% down to 40%, growing with the token when closer. Grid lines, focus rings and the distance label are compensated without a limit.

**The Two-Tone Rule.** A mark over the map pairs Ink with Light, as a second line or a halo, because the image below can be any color.

### Distance and fog
- **Distance:** a dashed Ink line over a wider Light line, from edge to edge of the tokens, with the feet handwritten on a Light label in the middle ("25 pies"). One distance at a time: a drag, then the ruler, then the target.
- **Token names:** printed on a small Stock tag under the token, with elevation in pencil ("↑10"). When squares are under 26px on screen, only the selected, target and acting names remain.
- **Fog:** opaque and hatched for players; the same cover at 55% for the GM. While drawing, a solid red outline covers and a dashed one reveals.

### Boxes
The basic unit of the form: a printed label over a handwritten value.
- **Shape:** square, 1.5px Ink outline, Light background, no shadow.
- **Behavior:** if the value can be rolled, pressing it rolls and it carries a dotted underline; a separate arrow opens the sum. If it cannot be rolled, the whole box opens the sum.
- **Hover:** the background turns Stock.

**The Open Sum Rule.** Every computed number opens its sum: a printed source and a handwritten amount on each line, then the reasons for advantage or disadvantage. When someone may see only a total, as players do with the GM's creature rolls, the arrow is absent instead of opening something empty.

### Roll slip and log
The slip is the signature moment: the total is written by hand, left to right (520ms), over its sum in one line. It stays 12 seconds and can be closed. The log repeats each roll as a row with the total in a box, and opens its lines. "Fuera de alcance" appears as a bold note with a dashed Ink outline; it informs and never blocks the roll.

### Buttons
- **Shape:** 2px corners, 1.5px outline, 2.25rem high (2.5rem on a phone).
- **Default:** transparent with an Ink outline. Hover is Shaded Stock, press is Ruling.
- **Primary:** Ink fill with Light text, for the main action of a form, a card or an empty panel.
- **GM:** `red-text` outline and text, for acts of authority: "Siguiente turno", "Tirar iniciativa", "Deshacer", "Borrar", hiding a token.
- **Quiet:** no outline, mostly for icons.
- **Pressed:** filled with its own color, Ink or `red-text`.
- **Disabled:** 50% opacity.

### Chips
Toggles for short sets such as conditions: dotted Soft Ink outline when off, solid Ink fill when on. "Secreta" follows the same grammar in red.

### Inputs / Fields
- **Style:** Light background, 1.5px Ruling outline, 2px corners. The label is printed above; what is typed is handwritten.
- **Hover / Focus:** the outline turns Ink; focus adds the global ring.
- **Focus ring everywhere:** 3px solid Ink with a Light gap, moved inside where paper would clip it. On the map it is Light against Ink.

**The Error in Ink Rule.** Errors use Ink, never red. An invalid field turns its outline dashed and explains the fix in bold below ("Escribí algo como 1d4 + 2."). A failed command is a notice on Light with a thicker dashed outline (2.5px), an icon and a close button; a passing connection notice uses 1.5px.

### Navigation
Four tabs, "Hoja", "Tiradas", "Diario" and "Preparar" (GM only), divided by rulings. The selected tab is filled with Ink. The initiative strip follows the same pattern of ruled cells.

### Tallies
Things that are spent are small square boxes crossed out in pencil. Pressing the last mark erases it. Above 12 the tally becomes a number field.

### Dialogs
Square Stock sheet, 1.5px Ink outline, up to 48rem wide (28rem when narrow), with a ruled head and foot. "Borrar" sits alone on the left in red and saving is on the right.

### Motion
Short and functional, on one decelerating curve: 140ms for color, 200ms for arrows, 220ms for a token that moves. A token being dragged follows without a transition. With reduced motion, all of it stops.

## Do's and Don'ts

### Do:
- **Do** set labels in Barlow Semi Condensed and values in Shantell Sans with Graphite Pencil.
- **Do** use the same marks for selected, target, acting, hidden, bloodied and down in the 2D and 3D views.
- **Do** keep selection, target, distance and turn order shared between the 2D and 3D views.
- **Do** keep strokes, names and distance readable on screen when the camera moves away.
- **Do** pair Ink with Light for any mark drawn over a map or a model.
- **Do** back each state with a Spanish word, visible or in the accessible name.
- **Do** give every computed number a way to open its sum.
- **Do** keep the map and the panel both visible on a phone, with the latest roll as a low strip.

### Don't:
- **Don't** use red for errors, damage, misses or low hit points; it belongs to the GM.
- **Don't** set text in `red` or `red-on-dark` on paper; use `red-text`.
- **Don't** tell a state by hue alone.
- **Don't** use a dotted, dashed or double outline as decoration; each one says something.
- **Don't** hint to a player that something is hidden. The GM's marks have no player version; the turn of a hidden creature reads "Turno del GM".
- **Don't** put shadows on paper that is part of the page.
