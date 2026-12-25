# Planar Wars: notes for Claude

A real-time strategy game in **Godot 4.3** (GDScript, GL Compatibility renderer), inspired by Age of
Empires and StarCraft, with the races Phyrexia, Dominaria, Ravnica and Avishkar. It is Petr's
project; he describes features in plain language and expects them built, tested and shown with
screenshots. `README.md` is the player-facing guide and must stay accurate when gameplay changes.
`docs/HISTORY.md` has every request Petr made and what was built. Sister projects:
`PJPT1989/aether-drift`, `PJPT1989/defense-of-the-planes` and `PJPT1989/ashen-depths` (same
tooling). The web build is published on Petr's shop (`PJPT1989/tomano-collection-shop`,
`hry-planar-wars.html`): since 2026-12-25 it is the three.js version in `three/`; the Godot build is retired there.

## Running and testing (cloud or Linux)
- `tools/setup_godot.sh` installs Godot 4.3 as `~/.local/bin/godot` and imports the project (the
  SessionStart hook in `.claude/settings.json` runs it in cloud sessions).
- Always run Godot with `timeout`: a script error can leave it hanging.
- `godot --headless --path . -- --simtest [--map=N --players=N --level=0..2 --minutes=N --seed=N]`
  plays AI-only matches on every map without drawing (about a minute per map) and prints the
  winner, the length, the worst step time and per-player numbers. Run it after any change to the
  rules, data or AI; every map should end with a winner well inside 40 game minutes.
- `tools/smoke_test.sh [dir]` runs `scripts/autotest.gd` under `xvfb-run` (a few minutes): menus,
  codex, a match on every map (selection, building, a fast-forwarded battle), pause, results.
  Look at the PNGs (default `/tmp/pw-shots`). A good run ends with `AUTOTEST done` and has no
  `SCRIPT ERROR`. ALSA errors, leaked RIDs and tween warnings are normal.
- `tools/net_test.sh [dir]` runs a host and a guest (ENet, headless) in one online match with bots;
  both `NETTEST t=...` lines must be identical.
- `tools/export_web.sh` builds `build/web/` (no-threads template). Test it in headless Chromium
  (Playwright is preinstalled; launch with `--use-gl=angle --use-angle=swiftshader
  --enable-unsafe-swiftshader`, plus `--disable-features=WebRtcHideLocalIpsWithMdns` for two-tab
  online tests on `index.html?pwnet=host=CODE,start=2,bot` and `?pwnet=join=CODE,bot`).
- In `--headless` runs the portraits are skipped (no frames are drawn there).

## Design
- Lore: the four planes as the sides of a war. Plane and place names are kept; unit names,
  characters, models and text are original. Never copy card art, card text, character names or
  Wizards assets.
- The template is the core idea Petr asked for: `Data.UNITS`, `Data.BUILDINGS`, `Data.TECHS` are
  shared; each race in `Data.RACES` has names for them, `missing` (what it lacks), `mods`, a bonus
  and a unique technology. Keep every race lacking a few things and keep the Codex in sync.
- `Sim` is the whole match without drawing, stepped at 10 Hz (`Sim.STEP`); everything changes it
  through `Sim.command(player, cmd)` (local player, AI and guests alike). `View` interpolates.
  Grid of 80x80 cells of 2 m, `AStarGrid2D` paths, buildings occupy cells.
- Online (`scripts/net.gd`, autoload `Net`): the host runs the Sim and the AI; guests have a
  mirror Sim (`sim.mirror`) filled from compressed binary snapshots (`Net.pack/apply`, ten a
  second) and send commands by RPC. New fields that the view or HUD read on a guest must be added
  to the snapshot. Signalling in the browser: `tools/web/planar-net.js` (rooms "pw-CODE" on the
  shop's `window.AetherSignal`, else a BroadcastChannel). Desktop uses ENet on port 24690.
- Everything visual is generated from code: `MeshKit` with vertex colours; units and buildings use
  `Game.mat_unit`/`mat_unit_gloss`/`mat_unit_glow` (`shaders/unit.gdshader`, `unit_glow.gdshader`),
  where magenta marker colours become a colour slot (`slot_cols`: the four players, the races'
  trims for portraits, white) picked by the MultiMesh custom data. In the Compatibility renderer
  a MultiMesh with custom data must also use instance colours or COLOR comes out black; keep the
  custom values small in case they are stored at low precision (phases are wrapped).
- Animation is a vertex rig, not skeletons: `MeshKit.rig(part, pivot)` tags what follows as a
  moving part (`Models.P_*`: legs, weapon/shield/spear/aim/cast arms, wings, four-legged gait,
  wheels, recoil, head, tail, banners, gears, spinning rings) and `shaders/rig.gdshaderinc` turns
  it about its pivot from the instance data View writes: custom `.x` colour slot, `.y` flash
  (negative darkens), `.z` cycle phase (from the ground covered; buildings get the time), `.w`
  attack swing 0..1, and the instance colour's alpha = how much it walks. Weapons go inside
  `Models._hold` so they move with the arm. View keeps the fallen in `_corpses` (topple, sink).
- `xvfb-run -a godot --path . --rendering-driver opengl3 -- --lineup` renders every race's troops in
  four poses and its buildings (`/tmp/pw-lineup`); `godot --headless --path . -- --lineup --tris`
  prints triangle counts (troops are about 1,000-2,500 each).
- Music: `music/*.ogg` (three menu themes `title*`, three per race `<race>`, `<race>2`, `<race>3`) is
  generated by `python3 tools/gen_music.py [name]`
  (numpy and ffmpeg; `--wav` also writes `/tmp/pw-music/<name>.wav`). Rerun it after changing a
  track and commit the .ogg. `Game.play_music([tracks])` cross-fades to a playlist on the "Music"
  bus (`Game.music_on`, N key); `Game.match_playlist(race)` is what a match plays.
  The browser build plays audio as Web Audio samples (Godot 4.3 default), which ignore buses made
  in code and `volume_db` changes after `play()`: the Music bus lives in `default_bus_layout.tres`,
  fades tween the bus volume, and the next track starts by the clock. Check web audio by hooking an
  AnalyserNode in front of the AudioContext destination in headless Chromium.
- Voices: `voices/<race>_<role>_<event><n>.ogg` (events select/move/attack x3, ready x1) from
  `python3 tools/gen_voices.py [race]` (`pip install piper-tts`; it downloads the LibriTTS-R model
  to /tmp/piper). Lines, treatments and speaker ids are the data at the top of the script; check
  new lines are understandable by transcribing them (faster-whisper works). `Game.say(race,
  role, event)` plays one on the "Voice" bus (`Game.voices_on`); `Match._say_selected` calls it.
- Ground vertex colours are sRGB (the ground shader squares them).
- Quality (`Game.quality`, L key, `user://settings.cfg`): as in the sister games.

## The three.js version (`three/`), live in the shop
- To publish: `npm run build`, then copy `three/dist` over the shop's `games/planar-wars-3d/`.
- `npm install`, `npm run build` (makes `dist/`), then `node tools/playtest.mjs [dir]` plays it in
  headless Chromium with mouse and keyboard and finishes a match (about 20 s, ends `PLAYTEST ok`);
  `node tools/simtest.mjs map players level seed` runs the rules alone. `node tools/shots.mjs
  "race=dominaria&seed=7&q=2" 'play(3); draw(); await shot("x")'` takes pictures (`?hold` stops the
  draw loop: a HIGH frame takes seconds in software, so step with `play` and draw once).
- `src/sim.js`, `ai.js` and `map.js` are ports of the GDScript files; `src/data.json` comes from
  `tools/dump_data.gd`. Change rules in both until the Godot game is retired.
- `node tools/nettest.mjs [dir] [minutes] [map] [guests]` plays an online match in 2-4 pages and compares
  their copies (ends `NETTEST ok`). Do not rebuild `dist/` while a browser test runs.
- `menu.js` holds the screens, `net.js` the rooms (WebRTC, `pw3-CODE`), `snapshot.js` what guests receive:
  anything the view or HUD reads from the Sim on a guest must be added there. A guest never steps its Sim.
- Maps' looks are `THEMES` in `world.js`; per-race missiles, blows and sounds are the tables at the top of `view.js`.
- `view.js` turns the Sim into instances (`models.js` `Batch`: one draw call per model, bones baked
  by `anim.js`), `world.js` is ground, water, plants and the oil/wear "stain", `fx.js` particles and
  missiles, `match.js` controls, `hud.js` interface, `portraits.js` photographs the models.
- Models: `python3 tools/blender/<file>.py` (needs `bpy`), textures `tools/gen_textures.py`, sounds
  `tools/gen_audio.py` (needs the original recordings, which must never be committed).

## Code conventions
- GDScript with tabs, static types where the surrounding code has them, `##` doc comment at the top
  of each script. Data in `const` dictionaries near the top of the script that owns it. Nodes are
  built in code; `scenes/main.tscn` only holds `Main`.
- Web fonts have no fallback: use plain ASCII in titles and buttons.
