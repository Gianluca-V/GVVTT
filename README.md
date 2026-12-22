# GVVTT

A self-hosted virtual tabletop for D&D 5e (2024 rules). The GM runs the server on their own
computer and players join from a browser.

## Packages

| Package | Purpose | Status |
|---|---|---|
| `packages/rules` | Pure rules engine: dice, characters, attacks, distances | In progress |
| `packages/server` | Authoritative server, storage, undo history | Planned |
| `packages/mcp` | MCP server so an AI agent can edit a campaign | Planned |
| `packages/web` | Browser client with 2D and 3D maps | Planned |

## Development

Requires Node.js 22 or later.

```sh
npm install
npm test
npm run typecheck
```

## Content license

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of
the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the
Creative Commons Attribution 4.0 International License, available at
https://creativecommons.org/licenses/by/4.0/legalcode.
