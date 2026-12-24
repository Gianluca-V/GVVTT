---
name: GVVTT
description: The inside of a dragon's lair. Blackened iron, obsidian and riveted metal, with embers only where something happens.
colors:
  obsidiana: "#14100E"
  carbon: "#241B17"
  hierro: "#3A2C25"
  hueso: "#F3E6D3"
  ceniza: "#B8A595"
  brasa: "#E8641C"
  brasa-txt: "#14100E"
  oro: "#D9A441"
  llama: "#FFB347"
  sangre: "#E5534B"
  niebla: "#0E0B0A"
  placa: "#33261F"
  placa-viva: "#433229"
  filo: "#846E60"
  losa: "#4A403A"
  sangre-txt: "#F0776F"
typography:
  display:
    fontFamily: "'Cinzel', Georgia, serif"
    fontSize: "4.75rem"
    fontWeight: 700
    lineHeight: 1.1
  headline:
    fontFamily: "'Cinzel', Georgia, serif"
    fontSize: "1.625rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "'Cinzel', Georgia, serif"
    fontSize: "1.3125rem"
    fontWeight: 700
    lineHeight: 1.2
  value:
    fontFamily: "'Cinzel', Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.1
  body:
    fontFamily: "'Alegreya Sans', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "'Alegreya Sans', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.1
rounded:
  control: "3px"
  panel: "4px"
  token: "50%"
components:
  button:
    backgroundColor: "{colors.placa}"
    textColor: "{colors.hueso}"
    rounded: "{rounded.control}"
    height: "2.375rem"
  button-hover:
    backgroundColor: "{colors.placa-viva}"
  button-primary:
    backgroundColor: "{colors.brasa}"
    textColor: "{colors.brasa-txt}"
    rounded: "{rounded.control}"
  button-gm:
    backgroundColor: "{colors.placa}"
    textColor: "{colors.oro}"
  input:
    backgroundColor: "{colors.obsidiana}"
    textColor: "{colors.hueso}"
    rounded: "{rounded.control}"
  box:
    backgroundColor: "{colors.obsidiana}"
    textColor: "{colors.hueso}"
    rounded: "{rounded.control}"
---

# Design System: GVVTT

## Overview

**Creative North Star: "Forja de dragón"**

The frame of the table is a forge: blackened iron, obsidian and riveted plates. It stays cold and dark until something happens, and then an ember lights exactly there. The map lies in the middle with its own colors; the frame goes around it and never tints it.

It is a dense tool for live sessions. Metal and fire live in edges, bevels and one breathing ring, not in the way of reading a number.

## Colors

The base variables (`--gv-*`) are at the top of `packages/client/src/styles.css`. `map/Stage.ts` repeats four of them, because the 3D drawing cannot read CSS: change both.

- **Obsidiana**: the background of the app, and the inside of anything that holds a value.
- **Carbón**: panels, at 90% over the map.
- **Hierro**: borders and dividers. **Filo** is the same iron under the light, for the edge of fields and buttons, which plain iron leaves under 3:1.
- **Hueso** and **ceniza**: main and secondary text.
- **Brasa**: the main button, the current turn, and the lower edge of whatever is chosen.
- **Oro**: titles, rivets, and what belongs to the GM (hidden, secret, authority).
- **Llama**: hover, links, focus, and errors.
- **Sangre**: damage, low hit points and enemies. As text on carbón, use `sangre-txt`.
- **Losa**: the floor of a scene without an image.

### Named Rules

**The Heat in the Frame Rule.** Warm glow and sparks belong to the frame. On the map, brasa is only a flat ring around whoever is acting, and a halo of at most 25% at the edge of the fog.

**The Lit Means Active Rule.** Glow marks what is happening now: the current turn, a roll that just landed, a critical. Nothing glows as decoration. Embers rise only in the initiative strip during a fight, in a critical roll and on the home screen, where a brazier burns for each campaign that is hosted.

**The Not Only Red Rule.** Hit points always come with an icon that changes shape (heart, broken heart, skull) and with a number, or a word when the number is private.

**The Side is the Color Rule.** The color of a token is its side. It draws the ring on the map and the medallion in the turn order. New characters start in old copper (`#4FA39A`) and new creatures in sangre; the GM can change it, for example for an ally. The page does not work out the side by itself, because players must not learn which tokens are creatures of the GM.

## Typography

**Cinzel** for titles and large numbers. **Alegreya Sans** for everything else, including numbers inside buttons, fields and labels on the map: small Cinzel reads as shouting. Alegreya Sans has no 600 weight: use 500 or 700. Figures are tabular and lining everywhere, since its default ones are old style.

## Layout

The map takes the room and goes on under the translucent frame. `.map-view` measures the free area, so a scene still fits and centers in what is really visible; the world only overflows it. For that reason `.screen` clips with `overflow: clip`: with `hidden`, the page could be scrolled sideways.

- **Panel**: 25rem on the right (21rem between 48rem and 62rem). Folded, it is a rail with its tabs, and choosing one opens it.
- **Initiative strip**: the same height as the tabs, 5.75rem.
- **Tools**: top left. Folded, only what is in use stays in sight.
- **Phone** (up to 48rem): map above and panel below, 45% and 55%; folded, only the tabs remain. For the GM the turns have a row of their own. The selected token shows its name above its actions.

## Components

### Plates (panels)
Carbón at 90%, 1px of hierro, and a 4px gold rivet in each corner. Dialogs and roll slips are opaque.

### Buttons
An iron plate with a dark bevel below. Hover lights the edge in llama; pressing sinks the plate. The primary is solid brasa with obsidian text. A chosen toggle is obsidian with a brasa lower edge and llama text, so that only the primary is a solid ember.

### Initiative
Round medallions with the total on a small plate. The current turn has a brasa ring that breathes with opacity alone (2.8s).

### Tokens
A thick ring in the color of the side over an obsidian edge, and the name on a dark plate below. States add up:

| State | On the map |
| --- | --- |
| Selected | Square frame, llama inside and obsidian outside |
| Target | Four bone corners with an obsidian halo |
| Acting | Second ring in brasa |
| Hidden | Dotted gold ring, face at 75%, name in gold |
| Bloodied | Dashed ring and a broken heart on it |
| Down | Bone cross over a gray face |

**The Constant Stroke Rule.** Marks compensate for zoom. Token strokes are multiplied by the inverse of the zoom, held between 1 and 2.5.

**The Two-Tone Rule.** A mark over the map pairs hueso with obsidiana, because the image below can be any color. The grid does it too: a bone line at 18% beside an obsidian one.

### Fog
A warm near-black. Covered squares are opaque for players and at 50% for the GM; remembered ones are dimmed at 62% and poor light at 28%. The soft edge is a shadow of the cover, so it only falls outwards: it must never be replaced with a blur, which would uncover the squares at the edge. In 3D the edge is hard. A wall that stands between two squares shows up to its far side, and the edge starts behind it.

### Props
A model is geometry made in code, never a downloaded file, and the 2D map draws the same one from above: both views always agree. Wood, stone, cloth and metal come from one palette in `packages/client/src/models`, and only what burns or is magic glows. Colors stay a little dull, so tokens are the brightest thing on the table. Floors, rugs, walls and doors are part of the place: a drag moves the map, not them.

The color of the token is the color of what its model shows the most: cloth where there is some, then wood, stone, water or fire. Dyeing keeps the light and dark of each board, so a blue table is still made of boards, and the usual color looks exactly as it was painted. Iron, bones and smoke keep theirs.

A floor is one rectangle, drawn from corner to corner with its size in the middle. It never shows a seam between its tiles, and turning it turns its boards, not its shape. A smaller floor goes over a bigger one.

### Creatures and people
A creature is a model in code too. In 3D it stands on the map; in 2D it is a round token with the picture of that model, because the ring, the health and the states live there. An uploaded image wins in 2D and an uploaded GLB in 3D.

The 2D and the 3D map share one drawing (`map/Stage.ts`), which stays alive for as long as the page is open: a view only takes its canvas on and off the page. Every shader is prepared ahead, without stopping the page, from the samples of `Stage.prepare` and `Effects.samples`. A new material needs a sample there too, or the table stops the first time that it is seen. Shadows are drawn again only for the lights that reach what changed.

### Effects
Effects are data: layers of particles and shapes in `packages/client/src/effects`, played the same on both maps. The color says the kind of magic or damage and the shape says what it does. One lasts under four seconds, leaves nothing behind and never hides the result of the dice: it starts when they have landed. Particles placed as props go on for as long as they are there; only the GM sees the handle that moves them. With reduced motion each one is a still picture that shows for a moment, and placed particles do not move.

### States and emblems
A state is a llama icon on a small obsidian disc at the corner of the token, four at most. An entry without an image has a gold line emblem in an iron box, never an invented picture.

### Rarity
The name of an item takes the color of its rarity, from ceniza to a bright red. For players it is only a color: no label, tooltip or accessible text may name the rarity.

### Secrets of the GM
A dashed gold box, the same language as hidden tokens and secret rolls.

### Rolls
The total lands white-hot and cools down to bone in 900ms. A critical has a brasa edge, sparks and the word; a miss, a dashed iron edge and the word; a secret roll, a dotted gold outline and the word.

### Boxes
A label over a value. If it can be rolled, pressing it rolls and it has a dotted underline; the arrow opens the sum behind it.

### Errors
Llama with a dashed edge and an explanation. Never sangre, which means damage.

### Motion
One decelerating curve: 140ms for color, 200ms for arrows. Whoever walks goes at a steady pace, about 100ms for each square, and the fog and the light follow them without a jump; while they are dragged they stay in their place and a ghost shows where they will go. Things follow the pointer instead. With reduced motion all of it stops and the embers are not drawn.

## Do's and Don'ts

- **Do** back each state with a shape and a Spanish word, visible or in the accessible name.
- **Do** keep selection, target, distance and turn order the same in the 2D and 3D views.
- **Don't** put loose text on the map; it goes on a plate.
- **Don't** use a dotted or dashed edge as decoration; each one says something.
- **Don't** hint to a player that something is hidden. The turn of a hidden creature reads "Turno del GM".
- **Don't** tint, warm or shade the image of a map.
