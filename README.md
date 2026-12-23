# DinoWorld

A browser game. Client only: React + Vite + TypeScript.

## Development

Everything runs in Docker; Node is not needed on the host.

```sh
docker compose up --build        # http://localhost:5174
docker compose exec web npm run check   # typecheck, lint, format, tests
```

Browser tests (Playwright, software WebGL) walk through the 3D world and save screenshots to `e2e/screenshots/`:

```sh
docker compose run --rm e2e
```

The tests open the game with `?hq` so the screenshots show the best graphics. Normally the game
switches itself to simpler graphics if the first seconds are not smooth; `?lite` starts with them.

The game is saved in `localStorage` (`dinoworld:save:v6`; v4 and v5 saves from the hunting and farm versions are moved over); the "Новая игра" button starts over.

The port defaults to 5174 (so it can run next to battleship on 5173); set `WEB_PORT` to change it.

## Controls

WASD to walk, Shift to run, Space for a sleep dart (auto-aim), E to act (open, search, take a sleeping
dinosaur home), F for the sleep cloud and T for a net trap (both come from golden crates).

B opens build mode on the farm next to home: 1…0 pick a building, Z/C flip through the list, Q turns
it, E builds, X picks "remove" (everything comes back), B or Esc closes it.

R climbs on a grown-up raptor (fast) or longneck (high, walks through water) from the farm, and
off again. Wild predators leave a rider alone.

## Layout

- `src/game/`: pure game logic (no React)
- `src/game/world3d/`: the endless 3D world: terrain noise and biomes, 64 m chunks generated from
  the seed, landmarks and roads, chunk streaming, collisions, camera, day and night, simulation;
  `hunt.ts` holds the wild dinosaurs (spawning, fleeing and chasing, darts, sleep, cloud, nets, courage)
- `src/game/farm/`: the farm: catalogue of buildings, the 2 m grid and placement rules, pens,
  feeding, happiness, gardens, ponds, the incubator and farm stars; `jobs.ts` (what happy grown-ups
  bring), breeding, visitors and the ticket booth in `farm.ts`, the visitors' walk in `visitors.ts`
- `src/game/quests.ts`: the quest board in town (counted from what the player does)
- `src/components/three/`: React Three Fiber scene
- `src/hooks/`: React state around the game
- `src/components/`: presentational pieces
- `src/pages/`: screens

## Credits

`src/assets/fonts/dino-emoji.woff2` holds four emoji (🪙 🪵 🪤 🪺) cut out of
[Noto Color Emoji](https://github.com/google/fonts/tree/main/ofl/notocoloremoji) by Google, under the
SIL Open Font License (`src/assets/fonts/OFL.txt`). Older computers lack these emoji, so the game brings them.
