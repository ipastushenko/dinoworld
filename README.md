# DinoWorld

A browser game. Client only: React + Vite + TypeScript.

**Play:** https://ipastushenko.github.io/dinoworld/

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

To run them in the background while you keep working, test a frozen copy of a commit (its own
dev server on port 5175, 10 CPU cores; the report goes to `notes/e2e/`):

```sh
scripts/e2e-bg.sh                          # HEAD, the tests not tagged @critical
scripts/e2e-bg.sh main e2e/farm.spec.ts    # any commit, any tests
```

The tests open the game with `?hq` so the screenshots show the best graphics. Normally the game
switches itself to simpler graphics if the first seconds are not smooth; `?lite` starts with them.

The game is saved in `localStorage` (`dinoworld:save:v8`; v4–v7 saves from older versions are moved over); the "New game" button starts over.

## Languages

English (the default), Russian and Serbian (Latin script); the flags in the top bar switch, and
the choice is kept in `localStorage` (`dinoworld:lang`). All texts live in `src/i18n/` (`en.ts`,
`ru.ts`, `sr.ts`): the game code and the save keep only message keys with parameters (`Msg`), and
`useText()` turns them into words when they are shown. A test fails if Cyrillic appears outside
`src/i18n/` or if the dictionaries differ in keys or placeholders.

The port defaults to 5174 (so it can run next to battleship on 5173); set `WEB_PORT` to change it.

## Controls

WASD to walk, Shift to run, Space for a sleep dart (auto-aim), E to act (open, search, take a sleeping
dinosaur home), F for the sleep cloud and T for a net trap (both come from golden crates).

B opens build mode on the farm next to home: 1…0 pick a building, Z/C flip through the list, Q turns
it, E builds, X picks "remove" (everything comes back), B or Esc closes it.

Poachers' camps have collared guard predators: put them to sleep with darts, then E at the cage
opens a code lock; solve it and the captives go to the farm. Golden crates sit in safes without
power: E opens "Fix the power" (turn the wires from the battery to the door). Nobody shoots at
people: poachers only run away.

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
- `src/game/poachers.ts`: the camps and their captives, freeing a camp, the safes' power, night
  raids on the farm and its guards (🗼 tower, ankylosaurus, T-rex), the Dark Town and the finale
- `src/game/puzzles/`: the puzzles (slide, pairs, volcanoes, the "Fix the power" wires, the code lock)
- `src/game/quests.ts`: the quest board in town (counted from what the player does)
- `src/i18n/`: the dictionaries, the message formatter (names, word forms, key hints) and the
  chosen language
- `src/components/three/`: React Three Fiber scene
- `src/hooks/`: React state around the game
- `src/components/`: presentational pieces
- `src/pages/`: screens

## Credits

`src/assets/fonts/dino-emoji.woff2` holds eleven emoji (🪙 🪵 🪤 🪺 🪖 🦤 🦫 🪏 🪨 🪶 🪰) and three flags (🇬🇧 🇷🇺 🇷🇸) cut out of
[Noto Color Emoji](https://github.com/google/fonts/tree/main/ofl/notocoloremoji) by Google, under the
SIL Open Font License (`src/assets/fonts/OFL.txt`). Older computers lack these emoji, and Windows shows flags as letters, so the game brings them (`scripts/emoji-font.sh` rebuilds it).

The interface letters are [Nunito](https://github.com/googlefonts/nunito) by The Nunito Project Authors, under the
SIL Open Font License (`src/assets/fonts/OFL-Nunito.txt`): `src/assets/fonts/nunito-*.woff2`, one file per alphabet
(Latin, Latin Extended for Serbian, Cyrillic), from Google Fonts.
