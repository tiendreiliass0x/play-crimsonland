# Crimsonland-lite (Browser Remake)

This is a browser remake inspired by the decompiled `crimsonland.exe` and
`grim.dll` sources in this folder. It focuses on a production-ready, playable
slice with a full game loop and a cryptopunk visual style.

## Run It

From the repo root:

```bash
cd /Users/iliasstiendre/apps/Crimsonland
python3 -m http.server 8080
```

Then open:

```
http://localhost:8080/web/
```

## Controls

- Move: `WASD`
- Aim: mouse
- Shoot: left-click
- Restart after game over: `R`
- Pause: `P`
- Perk choice: `1`, `2`, `3` when prompted

## What I Learned

- The decompiled code clearly separates game logic from rendering/platform
  concerns (e.g. `grim.dll` handles platform/graphics setup, while gameplay
  functions live in the `crimsonland.exe` mapping).
- Gameplay logic is built around wave-based spawning, weapon switching, and
  pickup/bonus systems. Even without assets, those systems define the feel.
- A faithful port would need robust data tables (weapons, enemies, perks,
  quests), so this remake focuses on the loop first and keeps data small and
  declarative.

## What’s Included Here

- HTML5 canvas game loop with wave progression and boss waves.
- Multiple weapon archetypes (burst, rail, plasma, shotgun, etc.).
- Perk choices every few waves (movement, fire rate, shield, pickups).
- Power drops (overclock, shield, pulse bomb).
- Score, wave, high-score persistence, and health/shield UI.
- Cryptopunk UI styling with scanline overlay and neon visuals.

If you want me to push this into a public repo or extend toward full parity with
the original content tables (weapons, perks, quests, monster roster), I can do
that next.
