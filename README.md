# GVVTT

A self-hosted virtual tabletop for D&D 5e (2024 rules). The GM runs the server on their own
computer and players join from a browser.

## Packages

| Package | Purpose | Status |
|---|---|---|
| `packages/rules` | Pure rules engine: dice, characters, attacks, distances | Working |
| `packages/server` | Authoritative server, storage, permissions, undo history | Working |
| `packages/mcp` | MCP server so an AI agent can edit a campaign | Working |
| `packages/client` | The page: 2D and 3D maps, sheets, rolls and preparation, in Spanish and English | Working |
| `packages/host` | Starts everything on the GM's computer | Working |

## Running

Requires Node.js 22.13 or later.

```sh
npm install
npm start
```

It prints the link of the GM, which opens the home screen with every campaign. **Host** lets the players
of a campaign come in, and **Prepare** takes only the GM in. Nothing is hosted when the server starts.
Inside a campaign, the GM invites each player with a link of their own.

Everything is saved in the folder `data`: several campaigns, their images and a backup of each day.
Options, as environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `GVVTT_DATA` | `data` | Folder of the campaigns |
| `GVVTT_HOST` | `127.0.0.1` | Use `0.0.0.0` to accept players from the local network |
| `GVVTT_PORT` | `4000` | Port for players |
| `GVVTT_MCP_PORT` | `4001` | Port for AI agents; it only accepts connections from this computer |
| `GVVTT_STUN` | none | STUN servers for voice and video over the internet, separated by commas |

- [Playing at the table](docs/playing.md): chat, dice, fights, maps, journal, sound and voice.
- [Campaigns, backups and modules](docs/campaigns.md): folders, `.gvvtt` files and how to write a module.

The page can be installed as an app from the menu of the browser, also on a phone.

If you use a tunnel to play over the internet, expose only `GVVTT_PORT`. Never expose the MCP port:
whoever reaches it has the permissions of the GM.

### Maps and 3D models

A scene can have an image, a 3D model or both. Everybody can switch between the 2D and the 3D view,
which share tokens, distances, fog and turns.

Each scene chooses what players see: everything, what the GM reveals by hand, or automatic vision.
With automatic vision each player sees what their own tokens see. The GM draws walls and doors over
the map, sets the light of the scene and places lights. Darkvision comes from the sheet, and
whoever controls a token can light its torch. Anything
can give off light, with its own color: tokens, and items while somebody has them equipped. Terrain that was already seen stays drawn, without
the creatures that are there. Walls stop sight, light and players, unless the scene lets them through.

Characters and creatures walk to where they are moved, square by square, and their light, the fog and
what each player sees change with every step. With automatic vision they go around the walls. When
there is no way, or only a very long one, they go straight there and nobody sees what is in between.

Models are GLB files of up to 100 MB. In Blender: File, Export, glTF 2.0, with the glTF Binary
format and without compression. The page sizes the model to cover the columns of the scene, and the
scale, rotation and position can be corrected in the form of the scene. Lights and cameras of the
model are ignored. Players download the model from the computer of the GM, so a lighter file starts
sooner.

The fog is drawn as clouds, in 2D and in 3D. Each scene chooses dark clouds, white ones or any
color, how dense they are and how they move.

### Secrets

Anybody can press a token to read about it. Tokens, items, spells and feats have a description for
players and separate notes for the GM, which never leave the server for a player. The GM chooses
what players learn of the creatures, such as their hit points or armor class, for the whole
campaign and for each token.

The rarity of an item colors its name. The page does not tell players the rarity itself, but the
rarities of the manual are public and are part of what a browser downloads.

### Ready to use

- **Catalog**: spells, feats, traits, skills, states and items for everybody, and creatures for the
  GM. Editing an entry of the manual changes it only in that campaign.
- **Variants**: templates for items and creatures, such as "+2", "of flames", elite or boss. They
  can be combined, and the result can be edited.
- **Bestiary**: every creature of the manual has a model of its own. They are sorted by kind and
  filtered by challenge rating, and go to the map like the props.
- **Looks**: players choose or upload the image and the 3D model (GLB) of their character, and the
  GM those of the NPCs and of any token.
- **Effects**: each spell, feature, attack, skill, state and power of a creature has its own
  animation on both maps, seen only by whoever sees who does it. What some dice decide waits for
  them to land.
- **Particles**: fire, smoke, water, magic, dangers and weather for the whole scene, as props.
- **Props**: hundreds of pieces of furniture, lights, plants, traps, people, floors, walls and doors, by
  category and with a search. Each has a model that the 2D and the 3D map share, takes the light of
  the lamps around it and casts a shadow. They go to the map with one touch, or where they are
  dropped, and `R` turns the selected one. The color of a token dyes its wood, stone, cloth, fire or
  particles, and the light of a fire follows it.
- **Floors**: any rectangle, drawn from the square where it begins to the one where it ends, by
  dragging or with two touches. Its corners stretch it afterwards.
- **Whole places**: a tavern, shops, a camp, a crypt and more, with or without their floor and in
  any of four directions. Everything in them is a prop of its own, and their walls and doors also
  block what players see. Touching a door opens it.
- **Dragging**: characters, NPCs, items, creatures of the catalog and images of the
  computer can be dragged to the map too.
- **Log**: everything that happened, for the GM, by person, subject and text.
- **Legendary actions**: the turn order counts their uses between turns.

The sheet has a button to go up a level, which goes through each choice of the new level, and another
one to add, remove and prepare spells. Every roll drops its dice on the screen of whoever may see it.
Deleting always asks first, and `Delete` removes the selected token.

### Connecting an AI agent

With the server running, for example in Claude Code:

```sh
claude mcp add --transport http gvvtt http://127.0.0.1:4001/mcp
```

The agent can create, edit, delete and restore everything in the campaign, and furnish scenes with
props and whole places. Each change is recorded and can be undone.

## Development

```sh
npm test
npm run typecheck
```

## Content license

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of
the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the
Creative Commons Attribution 4.0 International License, available at
https://creativecommons.org/licenses/by/4.0/legalcode.

The texts come from the official Spanish edition of the same document and were adapted for the table:
measures are in feet, miles and pounds, and tables are plain text or separate entries.
