# PORTALTAB (2-Window Edition) — Cross-Window Physics Handoff

Pure Vanilla HTML5, CSS3, and ES6+ JavaScript cross-window physics sandbox built for **Script Wars (20 Dec 2026)** — **Task 03 (Moderate, 200 pts)**.

## Live Demo & Repository

- **Repository:** https://github.com/ayush-mg/portal-tab
- **Live Demo (Vercel):** _TBD after Vercel deployment_

## Setup Instructions (Side-by-Side Windows)

1. Open the live URL (or `index.html`) in a desktop browser window and resize it to occupy the left half of your screen.
2. Click **Open Twin** (`O`) in the HUD — or open a second separate browser window at the same URL and place it directly to the right (or above/below) of the first window.
3. Both windows automatically discover each other over `BroadcastChannel("portaltab-sync")`, highlight their shared portal edge (`#edgeright` / `#edgeleft` / `#edgetop` / `#edgebottom`), and display `PORTAL [R] · 1 PEER` in the HUD.
4. Click-and-drag anywhere on the canvas to slingshot-launch the ball across the glowing portal edge into the neighboring window.

## Features

- **Delta-Time Physics & Slingshot Launch:** Smooth `requestAnimationFrame` simulation with click-and-drag trajectory vector and live speed/angle readout.
- **Cross-Window Coordinate Mapping:** Broadcasts `window.screenX`, `window.screenY + chromeoffsety`, `innerWidth`, and `innerHeight` every `300ms` and on `resize` via `BroadcastChannel`.
- **Horizontal & Vertical Portals (3+ Windows Supported):** Seamlessly transfers the ball across left/right **and** top/bottom shared edges while preserving velocity, angle, and global desktop alignment.
- **Heartbeat & Clean Teardown:** Prunes unresponsive peers after `1400ms` and sends `{ type: "bye" }` on `beforeunload`, reverting connected portal edges back to solid walls immediately.
- **Logical Bonus Features & Shortcuts:**
  - **Gravity Toggle (`G`):** Switch between `Zero-G` and `Earth-G` (`980 px/s^2`).
  - **Pause / Resume (`P`):** Freeze or resume physics at any moment.
  - **Spawn / Reset Ball (`Space`):** Re-center and launch a fresh ball if windows are separated.
  - **Open Twin Window (`O`):** Spawns a pre-positioned companion window beside the current window.
- **Visual Design:** Glacial slate overhead spotlight HUD with corner crosshair brackets, glowing aurora portal edges, and a cursor-reactive 110-particle constellation field with bounce/portal shockwaves.

---

## README Questions

### Question 01
> *What exact values are you sending over BroadcastChannel when the ball crosses over? If Window B is placed slightly lower than Window A on my screen, show me where you adjust the ball's y position so it lines up.*

In `sendhandoff(edge, peer)` (`script.js` lines 128–147), Window A converts the ball's local viewport coordinates into **global desktop screen coordinates** (`screenx`, `screeny`) using `getwindowbounds()` (`script.js` lines 56–66) and sends:

```js
{
  type: "handoff",
  handoffid,
  from: windowid,
  to: peer.id,
  edge,
  screenx: my.x + ball.x,
  screeny: my.y + ball.y,
  vx: ball.vx,
  vy: ball.vy,
  radius: ball.radius,
  color: ball.color
}
```

When Window B receives the `handoff` message (`script.js` lines 303–326), it subtracts its own viewport top offset (`my.y = window.screenY + chromeoffsety`) from `msg.screeny`:

```js
ball.y = Math.max(ball.radius, Math.min(canvas.height - ball.radius, msg.screeny - my.y));
```

If Window B is placed `60px` lower on the monitor than Window A (`my.y` is `60px` larger), `msg.screeny - my.y` automatically shifts `ball.y` `60px` higher inside Window B's local canvas so the crossing lines up seamlessly across the physical screen.

### Question 02
> *Walk me through the exact frame where the ball hits the portal edge. How do you stop the first window from sending multiple handoff messages and spawning duplicate balls?*

In `stepphysics(dt)` (`script.js` lines 148–194) and `sendhandoff(edge, peer)` (`script.js` lines 128–147):

1. On the exact frame where `ball.x + ball.radius >= canvas.width && ball.vx > 0` (and `neighbors.right` is present), `stepphysics` calls `sendhandoff("right", neighbors.right)` and immediately `return`s.
2. Inside `sendhandoff`, **before** calling `channel.postMessage(...)`, the sender sets `ball.active = false` and clears `ball.trail = []`. Because `stepphysics(dt)` starts with `if (!ball.active || paused) return;`, subsequent `requestAnimationFrame` ticks skip physics and cannot emit a second handoff.
3. As an extra safeguard on the receiving window (`script.js` lines 304–309), each handoff carries a unique `handoffid = crypto.randomUUID()` and the receiver checks `if (seenids.has(msg.handoffid)) return;` before spawning the ball.

---

## Run Locally

Open `index.html` in two browser windows, or serve the folder statically:

```bash
python -m http.server 4175
```
