# lentera-pos-01

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/dikafebrianyanto-a11y/lentera-pos-01/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/dikafebrianyanto-a11y/lentera-pos-01/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Lentera Pos — Night Mail Rescue Campaign.** A 12-night flight campaign over a lantern-lit archipelago. You fly LP-07, a twin-float mail plane: choose a contract each night (lantern mail, medicine drops, storm rescue, heavy cargo), thread glowing beacon rings, drop crates on flare-lit targets, and land on island strips with PAPI glide-path lights. Between nights, spend credits and reputation on six upgrade systems — engine, long-range tank, albatross wings, beacon radar, teak hull and rescue winch — refuel, repair, and chase an S grade and the season goal.

Flight model: throttle, pitch and bank with stall behaviour, wind gusts and storm turbulence, fuel burn, hull damage from birds and hard landings, a live HUD (altitude, speed, heading, vertical speed), mission checklist and archipelago minimap. Keyboard, mouse and touch controls; synthesized engine, chime and rain audio with no audio files. Everything is drawn in canvas — no image assets, no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

Hand-in (writes `out/` with the game, screenshots and `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: ← → bank · ↑ ↓ pitch · W/S throttle · Space drop crate · mouse steer · P pause · M sound.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
