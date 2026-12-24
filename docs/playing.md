# Playing at the table

What the page can do, by moment of the game. `?` shows the shortcuts and `Ctrl+K` finds any scene,
sheet, spell, note or tab by its name.

## Talking and rolling

The chat takes messages and commands. The GM reads every whisper.

| Written | Does |
|---|---|
| `/me opens the door` | Tells what somebody does |
| `/w Ana look behind you` | Whispers to one person |
| `/gm I am lying` | Whispers to the GM |
| `/r 2d6 + 3` | Rolls for everybody |
| `/rs 1d20` | Rolls in secret: only the GM and whoever rolled see it |
| `/rc 1d20 + 5` | Rolls blind: only the GM reads the result |

| Dice | Means |
|---|---|
| `4d6kh3`, `2d20kl1` | Keeps the highest or the lowest |
| `4d6dl1` | Drops the lowest |
| `2d6r2` | Rolls the results of 2 or less again, once |
| `3d6!` | Explodes: the highest face rolls another die |
| `6d10>=8` | Counts successes |
| `d%` | One hundred sides |

- With **real dice** on, each person writes the result of the dice on their own table.
- **Heroic inspiration** rolls a test or an attack of a character again.
- The **quick bar** keeps formulas and macros under the keys `1` to `0`.
- The statistics of the dice are in the chat.

## Fighting

- The GM can edit and reorder the initiative, add and remove creatures, and go back a turn. Equal
  creatures can share one roll. Players end their own turn, and hear when it begins.
- Areas of spells (cones, spheres, cubes, lines, emanations) can follow a token, as an aura does.
- The GM asks several characters for a roll and reads the results together. Damage is proposed for
  each target, with half and resistances already counted; somebody always confirms it.
- Effects end on their own, and concentration is checked when somebody takes damage.
- Actions that recharge roll their die when the turn of the creature begins, for the GM only.
- Looking through the eyes of a token shows the GM exactly what it sees.
- Tokens can follow a leader. They wait while there is a fight.

## The map

- Grids of squares, hexagons or nothing, with any scale. Scenes of the same building are its floors.
- **Walls**: doors with a lock, secret doors, windows and walls that only stop sound or movement.
  Players do not walk through them unless the scene lets them. The GM opens locked and secret doors;
  players open the others when they stand next to them.
- **Regions** act on whoever steps on them: traps, teleports, messages, light, difficult ground.
- **Layers** are images or videos over the map, such as a roof that fades. **Pins** open a note.
- **Outdoors**, the light of a scene can follow the hour of the campaign: bright from 7 to 18, dim
  from 5 and until 20, dark at night.
- **Bringing everybody** to a scene shows it, starts its music and looks at its first square.
- Maps of Universal VTT (`.dd2vtt`, `.uvtt`, `.df2vtt`) come with their walls, doors and lights.

## The story

Entries of the journal are written with this format:

```text
# Title    ## Subtitle    **bold**    *italics*    - list    > quote
| Table | With columns |
|-------|--------------|
[[The Inn]] links to another entry, character, scene or item
[[The Inn|another text]]    [[/r 2d6+3]] rolls dice
:::secreto
Only the GM reads this until they reveal it.
:::
```

- An entry can be a **quest**, with goals that the GM ticks or keeps hidden. It can have readers,
  writers, images, PDF files and a day of the calendar.
- **Clocks** fill step by step, for what comes closer.
- **Resting** together spends the hours of the campaign. Items get their charges back at dawn, as
  many as their dice say. If nobody counts the days, a long rest counts as a dawn.
- Random tables, decks of cards, loot, shops, a shared stash and encounters with their difficulty.

## Characters

- Scores come from the standard array, 27 points or dice, with the increase of the background.
- Wild Shape, polymorph and summoned creatures bring their own actions and hit points.
- The printer button of the sheet makes a version for paper, without the notes of the GM.
- Free sheets, with fields of any kind, serve other games.

## Sound and voice

Music, ambience and effects sound for everybody, and each person sets their own volume. Sounds can
have a place on the map, and walls can stop them. Voice and video go straight between the browsers:

- A browser only gives the microphone to a page with `https`, or opened on the same computer.
- Over the internet, most connections also need `GVVTT_STUN`, such as
  `stun:stun.example.org:3478`. That server learns the addresses of whoever talks, so none is used
  unless you choose one.

## People

The GM can make somebody an **assistant**, who prepares and runs the table like the GM, but does not
decide who comes in. Anybody can raise a hand, or stop the game for a moment without anybody learning
who asked.
