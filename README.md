# Subway Dash

A small 3D endless runner for the browser. It uses WebGL 2 with GPU instancing.
There are no dependencies and no build step.

## Run

```bash
npm start
```

Open <http://localhost:8080>. Use `PORT=3000 npm start` for a different port.

## Play

- **Left / Right** or **A / D**: switch lane.
- **Up / W / Space**: jump cars and red and white barriers.
- **Down / S**: roll under yellow gates with the blue down-arrow sign.
- On touch screens: swipe left, right, up or down.
- **P / Esc**: pause. **Enter**: start or restart.

Run down a city street. A bus blocks its lane, so change lanes. A car, a
barrier or a red sign can be jumped. A Super Jump goes high enough to clear
anything, even a bus or a gate. The run gets faster over time.

## Coins, runners and power-ups

- Gold coins go into your wallet. Your wallet, owned runners and best score are
  saved in the browser.
- Open **Characters** on the menu or the crash screen to buy or pick a runner.
- Power blocks give a timed effect. The HUD shows each active timer.
  - **Super Jump** (violet): higher and longer jumps for 8 seconds. While you
    are in the air, you pass over every obstacle, including buses and gates.
  - **Coin Magnet** (pink): pulls nearby coins to you for 7 seconds.
  - **Shield** (teal): you cannot crash for 6 seconds.

## Files

- `index.html`, `style.css`: page, HUD and menus.
- `src/game.js`: game rules, spawning, collisions, player and scene drawing.
- `src/renderer.js`: WebGL 2 shaders, instanced batches and sky.
- `src/audio.js`: small Web Audio sound effects.
- `src/main.js`: input, menus and wiring.
- `server.mjs`: tiny static file server.

## Need a GPU

The game asks for a WebGL 2 context with `powerPreference: 'high-performance'`.
All boxes and coins are drawn with instanced draw calls, so almost all per-frame
work stays on the GPU. If WebGL 2 is off, the page shows a clear message.
