# Aegis of Olympus

An original Greek mythology tower defense game with eight gods defending five maps against cursed spirits and animated armor. Build a defense of arrows, blades, tides, forge bombs, lightning, flying patrols, fire, and Hades's soul fire. Break curses and shatter armor to earn coins and Renown, then spend coins on gods and their five upgrade levels. Long, looping routes and compact defenders leave room for larger battles.

Waves continue endlessly with increasing health, speed, density, and layers of armor. Round 30 is a milestone you can play past. Enemy resistances and tougher curse layers demand a mix of gods and upgrades, with Frostfall Pass and Moonlit Garden offering a harder siege.

Everything runs in the browser using HTML, CSS, JavaScript modules, and Canvas. There are no package dependencies, API keys, remote assets, accounts, or backend services. The project includes a GitHub Pages deployment workflow.

## Play locally

Use Node.js 24 or newer. No `npm install` is needed.

```sh
npm run dev
```

Open the URL printed in the terminal, normally <http://127.0.0.1:5173/>. Keep the terminal running while playing. Use an HTTP server because browsers restrict JavaScript modules opened directly with `file://`.

## Controls

| Action | Control |
| --- | --- |
| Choose a god | Click its card or press **1–8** |
| Place a god or shrine | Click an open patch of ground |
| Choose or resume a map | Click **Choose map** above the board, then select a map card |
| Inspect, upgrade, or sell | Click a placed tower, then use its controls |
| Cancel placement or selection | **Escape** |
| Start a wave, pause, or resume | **Space** |
| Change game speed | **F** |
| Toggle sound | **M** |
| Open restart confirmation | **R** |
| Move the board crosshair | Focus the board, then use the **arrow keys** |
| Place or select at the crosshair | **Enter** |

Use **Keep them coming** to start subsequent waves automatically.

## The gods

| Key | God | Attack | Levels 4–5 |
| --- | --- | --- | --- |
| **1** | Apollo | Aimed golden arrows | Volleys strike several distinct targets |
| **2** | Ares | Blades that strike nearby crowds | Wider, faster blade storms |
| **3** | Poseidon | Tidal pulses that slow spirits | Wider tides and stronger slowing |
| **4** | Hephaestus | Forge bombs with splash damage | Larger blasts with bonus damage against Trojan Constructs and Obsidian Titans |
| **5** | Zeus | Rapid lightning attacks | Lightning strikes several targets |
| **6** | Hermes | Flying attacks from a patrol around his shrine | Volleys attack several targets from the air |
| **7** | Hestia | Flames that burn enemies over time | Wider flames and stronger burns |
| **8** | Hades | Wide soul-fire bursts that break bronze | Greater area damage and a stronger bonus against Trojan Constructs and Obsidian Titans |

Place Hermes's shrine on open ground. The winged messenger patrols overhead in a continuous orbit, and his shots and targeting range follow his actual flying position. Click the shrine to inspect, upgrade, or sell him.

Every god follows one sequential path of five upgrades. Levels 4 and 5 add major late powers through attacks on several targets, wider area damage, or stronger crowd control. The original seven gods retain their first three upgrades, so an established defense can keep advancing.

Hades costs **6,000 coins** to summon. His five upgrades cost **3,200 / 4,800 / 7,000 / 11,000 / 18,000 coins**. His soul fire deals three times its normal damage to Trojan Constructs and Obsidian Titans when first summoned, rising to six times at level 5. Save for him once your early defenders can hold the route, then combine his wide armor-breaking bursts with upgraded crowd control and attacks on several targets.

The emphasis on powerful late upgrades takes inspiration from Ninja Kiwi's official [Bloons TD 6 version 27.0 update notes](https://steamcommunity.com/ogg/960090/announcements/detail/2961664381367448642). Aegis of Olympus implements its own sequential upgrades for individual gods.

## Maps

Each map has a long looping route with marked crossings, its own scenery and obstacles, and independent saved progress. The map selector lets you start a new patrol or resume a saved one.

| Map | Difficulty | Terrain |
| --- | --- | --- |
| Meadow Loop | Balanced | Three connected garden circuits |
| Willow Creek | Balanced | A figure-eight around two water gardens |
| Sunbaked Switchbacks | Balanced | Sandstone circuits that spiral inward before a southern escape |
| Frostfall Pass | Tactical | Two interlocking fortress loops |
| Moonlit Garden | Challenging | A star-shaped circuit and an outer moonlit escape |

Compared with the Balanced maps, Frostfall Pass adds 12% to armor health scaling and 6% to enemy speed and wave density. Moonlit Garden adds 22% to armor health scaling and 12% to speed and density. Both also increase the rate at which curse health grows in later waves.

## Cursed spirits and animated armor

Each enemy can hide multiple curses or armor stages. Later waves strengthen individual layers as well as the creatures carrying them:

- **Shades** are cursed spirits whose layers must be purified before they disappear.
- **Bronze Sentinels** wear armor that only Hephaestus's forge bombs, Hestia's fire, or Hades's soul fire can break.
- **Northwind Wraiths** are immune to Poseidon's damage and slowing tides.
- **Amphora Knights** wear tough clay armor that any god can damage. Later variants hide resistant bronze beneath the pottery.
- **Trojan Constructs** release two Amphora Knights only after every armor stage is destroyed, so keep coverage ready for the survivors.
- **Ashwing Harpies**, arriving at wave 65, are fast raiders with clay over bronze armor. They retain at least 55% of their normal movement speed under slowing effects. Keep a bronze counter covering the later stretches of the route; from wave 95 they carry a third clay stage.
- **Obsidian Titans**, arriving at wave 75, carry three massive clay/bronze/clay armor stages and retain at least 80% of their normal speed under slowing effects. Breaking their final plate releases two Trojan Constructs, each with its usual Knight reinforcements. Hades and Hephaestus apply their giant-damage bonuses to Titans.

Armor breaks one stage at a time. Shattering an outer clay layer can reveal a bronze stage with different resistances; keep Hephaestus, Hestia, or Hades covering the route to finish it. Ordinary curse layers also gain health in later waves, so a single hit may no longer lift a curse. Renown records progress against curses and armor, while coins remain the currency for purchases and upgrades.

| Wave | New threat |
| --- | --- |
| **6** | Bronze Sentinels |
| **9** | Northwind Wraiths |
| **12** | Sentinels with two armor stages |
| **14** | Amphora Knights |
| **18** | Clay armor concealing a resistant bronze stage |
| **24** | Trojan Constructs with two armor stages |
| **30** | A third armor stage for Sentinels and Knights |
| **36** | A third armor stage for Trojan Constructs |
| **61** | Additional growth in enemy numbers, armor health, curse health, and speed |
| **65** | Ashwing Harpies |
| **75** | Obsidian Titans |
| **95** | A third armor stage for Harpies |

Balanced maps begin with 32 Shades. Armor health grows from wave 10 and rises more quickly after wave 18; ordinary curse layers become tougher from wave 11. Rewards remain fixed for completing a curse or breaking an armor stage, making efficient damage and the right counter more important as the siege continues.

## Beyond wave 60

The additional escalation begins at **wave 61**. Enemy numbers, armor health, curse health, and speed grow independently. With `L = wave − 60`, the extra multiplier for armor and curse health is `1 + 0.045L + 0.0008L²`, applied on top of the existing wave and map scaling.

| Wave | Incoming enemies | Extra armor / curse HP | Extra speed |
| --- | --- | --- | --- |
| **60** | 420 | 1.00× | 1.00× |
| **61** | 426 | ≈1.05× | ≈1.01× |
| **75** | 505 | ≈1.86× | ≈1.19× |
| **90** | 606 | ≈3.07× | ≈1.39× |
| **120** | 859 | ≈6.58× | ≈1.85× |

Enemy counts above are for Meadow Loop before reinforcements. The multipliers describe the extra growth after wave 60, on top of the existing scaling for that same wave. Wave 75 brings two Titans; their quota then rises by two per wave, up to one tenth of the initial enemy count.

Build coverage along the later route and near the exit. Harpies can slip past a concentrated defense, while a Titan can release several armored descendants after crossing your strongest firing position. Use Hades and upgraded Hephaestus to break giant armor, and place Poseidon where his tides can control the released Constructs and Knights.

Separating enemy numbers from health and speed draws inspiration from Ninja Kiwi's official [Bloons TD 6 version 37.0 notes](https://store.steampowered.com/news/posts/?appgroupname=Bloons+TD+6&appids=960090&enddate=1701822357&feed=steam_community_announcements). The progression formulas and enemy mechanics here are original tuning for Aegis of Olympus.

## Saved progress

Each map has an independent checkpoint stored locally in your browser, and the game remembers your last selected map. Checkpoints preserve your coins, lives, towers, upgrades, and completed waves. Purchases made while preparing the next wave are saved. Reloading or switching maps during a wave returns that map to the wave's starting checkpoint when you resume, so you can retry it.

Version 3 saves use the current routes. When loading a valid version 2 save, towers that still fit remain in place; any tower that conflicts with a changed route or obstacle is refunded in full, including its upgrades. Valid saves from the original single-map version migrate to Meadow Loop with a full tower and upgrade refund so you can rebuild. Completed waves, lives, and Renown are preserved, and a notice explains any refunds. A saved round-30 victory can continue into the endless waves.

Progress belongs to that browser and web origin; it does not sync between devices. Renaming the repository path on the same GitHub Pages host preserves that storage. The existing `pop-patrol:*` browser storage keys are intentionally retained so the new name and theme preserve earlier saves and preferences.

## Test and build

```sh
npm test
npm run build
npm run preview
```

The build copies the static game files into `dist/`. Preview serves that directory at `/aegis-of-olympus/`, matching the repository path used by GitHub Pages. To preview on a separate port:

```sh
npm run preview -- --port 5174
```

Then open <http://127.0.0.1:5174/aegis-of-olympus/>. Asset and module links are relative, so the same files work at the site root or under a repository path. Use `--base /` to preview at the root, or `--base /another-repository/` to check a different path.

## Publish on GitHub Pages

1. Commit and push the project to the [`AnjaneyaTripathi/aegis-of-olympus`](https://github.com/AnjaneyaTripathi/aegis-of-olympus) repository's `main` branch.
2. In the repository's **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source.
3. In **Actions**, run **Deploy Aegis of Olympus to GitHub Pages** if the push workflow ran before Pages was enabled. Future pushes to `main` test, build, and deploy automatically.
4. Open the URL shown by the deployment. For this repository, the default address is <https://anjaneyatripathi.github.io/aegis-of-olympus/> once published.

The workflow uploads only `dist/` and uses the built-in GitHub token; no custom secret is required. See [GitHub's custom Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) for repository setup.

The source is also directly hostable: as an alternative to the workflow, select **Deploy from a branch**, `main`, and `/(root)` in Pages settings. The included `.nojekyll` bypasses Jekyll processing.

## Project files

- `index.html` and `styles.css` — responsive interface and controls.
- `src/engine.js` — simulation, waves, placement, combat, and progression.
- `src/maps.js` — five map definitions, routes, terrain themes, and board geometry.
- `src/map-history.js` — previous map layouts used to validate and migrate saved games.
- `src/renderer.js` — original Canvas scenery, gods, spirits, animated armor, and effects.
- `src/app.js` — input, interface state, browser saves, and audio.
- `scripts/` — dependency-free local server and static build.
- `.github/workflows/pages.yml` — test, build, and deploy workflow.

Aegis of Olympus uses original code and Canvas artwork. This project's code is available under the [Apache 2.0 license](LICENSE).
