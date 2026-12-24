# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React and TypeScript in `packages/client`, with Three.js for the 3D view. Stated as an assumption before the user authorized the implementation.

## Users

- The game master (GM) hosts the campaign on their own PC, prepares scenes and NPCs before the session and runs the table during it.
- Players join from a browser with an invite link, move their token, roll, and manage their own character.
- About 8 players for each table (assumption).

## Product Purpose

A self-hosted virtual tabletop for D&D 5e 2024. It takes care of characters, NPCs, campaign story, 2D and 3D battlemaps, inventory, hit points, initiative and distances. It succeeds when a roll already includes everything that affects it and shows where each number comes from.

## Positioning

- The table lives on the GM's PC, without accounts or a third-party service.
- An AI agent can load and edit the campaign through a local MCP server, and every change can be undone.
- One logical scene is shared by the 2D and 3D views.

## Operating Context

Live sessions with several people, together with preparation by the GM alone. Players usually look at the map, the turn order and their own sheet at the same time.

## Capabilities and Constraints

- The system computes and rolls; the GM decides whether an attack hits and adjusts hit points.
- Grid of squares (5 ft unless the scene says otherwise), of hexagons or none, with elevation for each token. Diagonals cost the same as a side.
- Each scene chooses manual fog or automatic vision, and the look of its clouds.
- Players never receive hidden tokens, GM notes or the breakdown of GM rolls.
- Players never read the rarity of an item: they only see the color of its name.
- Creatures, people, props and whole places have their own models, made in code and lit by the lamps of the scene.
- Players choose the look of their own character; the GM, that of everything else.
- What happens at the table is animated on both maps, only for those who may see who does it.
- Rules content comes from the SRD 5.2 and original creatures, items and props; anything else is entered as custom content.
- Several campaigns in one server, with backups, export and import, assistants of the GM and modules.
- Chat, sound, voice and video between the browsers. There is no server in the middle.
- Other games can use free sheets; the rules engine is only for D&D 5e 2024.
- Out of scope: a store of official content and a public finder of groups, which need licences and a service; a mobile app beyond the installable page; a 3D model editor.
- The page adapts to phones. The user did not ask for it and has not confirmed it as a commitment.

## Brand Commitments

- Name: GVVTT.
- Interface in Spanish and English, chosen by each person. The content of the manual is only in Spanish.

## Evidence on Hand

No artwork, maps, models or logo exist yet. Any map or character shown before the user provides content is demonstration material and must be labeled as such.

## Product Principles

- The map is the place where the game happens; panels serve it.
- Every number can explain itself.
- The GM always has the last word over an automatic result.
- What a player must not know is never sent, not merely hidden.
- Any change can be undone.
