# মাটির গন্ধ, The Smell of Childhood

A browser adventure about growing up in a Bangladeshi village in 1996. See [PLAN.md](PLAN.md) for the roadmap.

## Play

Open `dist/index.html` in a browser. No server or internet needed.

| | Keyboard and mouse | Phone |
|---|---|---|
| Walk | WASD or arrows | Left stick |
| Run | Hold Shift | দৌড় |
| Talk, act | E, Enter or Space | করো |
| Turn camera | Drag, or Q / R | Drag |
| Zoom | Wheel | |
| Notebook, map | J, M | Top right |

## Develop

Needs Node 22 or newer.

```bash
npm install
npm run dev      # live reload
npm test         # mission engine, map and path finding
npm run build    # writes dist/index.html
```

## Where things are

| Folder | Holds |
|---|---|
| `src/content` | Missions, villagers' timetables and lines. **Most new work happens here** |
| `src/systems` | Mission engine, camera, sound |
| `src/world` | Map data, terrain, water, weather, village layout, path finding |
| `src/entities` | Player, villagers, animals, football |
| `src/assets` | Every model, texture and animation, plus `registry.ts`, the full list |
| `src/content/folk.ts`, `secrets.ts` | Villagers outside the missions, and the twelve hidden surprises |
| `src/content/bazar.ts`, `src/world/hat.ts`, `src/assets/bazar.ts` | The হাট: its people, its layout, its stalls and goods |
| `src/content/people.ts`, `neighbours.ts`, `life.ts` | Everyone's daily jobs, the neighbours, the children's games, and what moves with them (swing, net, kites, boats) |
| `src/world/land.ts` | The outer village: lotus lake, western houses, southern hamlet, jute fields |
| `src/audio` | The azaan, cows, narrator, market crowd and sellers' calls, with their licences in `CREDITS.md` |
| `src/ui` | Menus, dialogue, asset gallery |
| `tools` | Contact sheet of all assets (`/tools/sheet.html?cat=people` while the dev server runs) and scripted play tests |

## Writing a mission

Give an entry in `src/content/missions.ts` some `steps`; it then becomes playable in the notebook.

```ts
steps: [
  { text: { bn: 'দড়ি খুঁজে আনো', en: 'Find the rope' }, at: () => [-58, 13],
    enter: (g) => { /* place the rope */ }, done: (g) => g.save.items.rope > 0 },
],
cleanup: (g) => { /* put the world back */ },
```

`g` is the `Game`: `g.talk()`, `g.npc()`, `g.add()` for things to interact with, `g.toast()`, `g.wait()`, `g.player`, `g.atmo`, `g.sound`.
