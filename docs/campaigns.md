# Campaigns, backups and modules

## Where things are

Everything is inside the folder of `GVVTT_DATA`, which is `data` by default.

| Path | What |
|---|---|
| `campaign.sqlite` | The first campaign |
| `campaigns/<id>.sqlite` | The others |
| `deleted/` | Campaigns that somebody deleted |
| `backups/<id>/` | Backups of each campaign |
| `assets/` | Images, models and sounds, shared by all of them |
| `modules/<id>/` | Modules |

## Home screen

It lists the campaigns of each person with their role and whether they are online.

| Key | Whose | Until when |
|---|---|---|
| Of the GM | All the campaigns of the server | The server stops: each start makes another |
| Of a player | One player in one campaign | The GM makes a new link for that player |

- A player gives their key only once, by opening the link or with **Join a campaign**. The browser keeps
  it, so another browser or device asks for it again.
- A campaign that is not hosted, or whose server is off, is **Offline**. **Wait and enter** goes in as
  soon as it opens.
- **Stop hosting** takes the players and assistants out. Nothing is deleted.
- The list belongs to one address: the campaigns joined at `localhost` are not listed at a tunnel.
- The browser of the server's computer keeps the key of the GM. Any other keeps it only in its tab.

## Backups

The server makes one each day and keeps the last 10. It makes another before something big, such as
an import or going back to a backup, and keeps the last 5. Those made by hand stay until somebody
deletes them. All of them are in Prepare, under the campaigns.

**A backup does not include the images.** To keep everything, copy the whole data folder, or export
the campaign.

## Taking things to another table

A character, an NPC, a scene, an entry or the whole campaign can be exported to a `.gvvtt` file. It
is a zip with a `manifest.json` and the images it needs in `assets/`:

```json
{
  "format": "gvvtt",
  "version": 1,
  "name": "The orc",
  "root": { "kind": "npc", "id": "orc" },
  "entities": [{ "kind": "npc", "data": { "id": "orc", "name": "Orc", "maxHp": 15, "ac": 13 } }]
}
```

Players only export what they see of their own characters.

## Modules

A module is a folder in `modules/`, whose name only has lowercase letters, numbers and dashes. The GM
turns it on for each campaign. Its script runs in the page of everybody with the permissions of each
person, so **only install modules that you trust**.

`modules/weather/module.json`, where only the name is required:

```json
{
  "name": "Weather",
  "version": "1.0",
  "description": "What the sky does.",
  "script": "main.js",
  "style": "main.css",
  "content": "content.json"
}
```

`content` has the format of the manifest above, and comes to the campaign when the GM asks for it.
The script exports a function, which can return how to stop:

```js
export default (api) => {
  let place;
  const show = () => {
    if (place) place.textContent = `${api.entries().size} things at the table`;
  };
  api.addPanel({
    title: "Weather",
    render(element) {
      place = element;
      show();
    },
  });
  api.addCommand("weather", (text) => api.run({ type: "chat.say", text: `The sky: ${text}` }));
  return api.onChange(show);
};
```

| Part of `api` | What |
|---|---|
| `id`, `language`, `isGm` | The module, the language of the page and who is looking |
| `entries()` | What this person sees, by `kind:id` |
| `onChange(listener)`, `onCue(listener)` | After a change, or when something is animated. Return how to stop |
| `run(command)` | Does something, with the permissions of this person |
| `addPanel({ title, render })` | A section in the tab of the group |
| `addCommand(name, act)` | What `/name` does in the chat |

The commands are in `packages/server/src/commands.ts`.

## HTTP

Everything is under `/api`, with `Authorization: Bearer <key>` and the key of a link of the table:
`/api/campaigns`, `/api/campaigns/<id>/export`, `/import` and `/backups`, and `/api/modules`.
