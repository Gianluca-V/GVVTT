# GVVTT

A self-hosted virtual tabletop for D&D 5e (2024 rules). The GM runs the server on their own
computer and players join from a browser.

## Packages

| Package | Purpose | Status |
|---|---|---|
| `packages/rules` | Pure rules engine: dice, characters, attacks, distances | Working |
| `packages/server` | Authoritative server, storage, permissions, undo history | In progress |
| `packages/mcp` | MCP server so an AI agent can edit a campaign | Working |
| `packages/host` | Starts everything on the GM's computer | In progress |
| `packages/web` | Browser client with 2D and 3D maps | Planned |

## Running

Requires Node.js 22.13 or later.

```sh
npm install
npm start
```

The campaign is saved in `data/campaign.sqlite`. Options, as environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `GVVTT_DATA` | `data` | Folder of the campaign |
| `GVVTT_HOST` | `127.0.0.1` | Use `0.0.0.0` to accept players from the local network |
| `GVVTT_PORT` | `4000` | Port for players |
| `GVVTT_MCP_PORT` | `4001` | Port for AI agents; it only accepts connections from this computer |

If you use a tunnel to play over the internet, expose only `GVVTT_PORT`. Never expose the MCP port:
whoever reaches it has the permissions of the GM.

### Connecting an AI agent

With the server running, for example in Claude Code:

```sh
claude mcp add --transport http gvvtt http://127.0.0.1:4001/mcp
```

The agent can create, edit, delete and restore everything in the campaign. Each change is recorded
and can be undone.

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
