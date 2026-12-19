# PORTALTAB (2-Window Edition) — Cross-Window Physics Handoff

Pure Vanilla HTML5, CSS3, and ES6+ JavaScript cross-window physics sandbox built for **Script Wars (20 Dec 2026)** — **Task 03 (Moderate, 200 pts)**.

## Live Demo & Repository

- **Repository:** https://github.com/ayush-mg/portal-tab
- **Live Demo (Vercel):** https://portal-tab.vercel.app/

## Screenshots

### 1. Silk-Mesh Cloth Drape, Multi-Ball & 4 Bumper Varieties

![PortalTab Multi-Ball and Bumpers](screenshot-bumpers.png)

### 2. Slingshot Trajectory Vector & Earth-G Physics

![PortalTab Slingshot and Earth-G](screenshot-slingshot.png)

### 3. BroadcastChannel Peer Discovery (`Open Twin`)

![PortalTab Peer Discovery](screenshot-twin.png)

## Setup Instructions (Side-by-Side Windows)

1. Open the live URL (or `index.html`) in a desktop browser window and resize it to occupy the left half of your screen.
2. Click **Open Twin** (`O`) in the HUD — or open a second separate browser window at the same URL and place it directly to the right (or above/below) of the first window.
3. Both windows automatically discover each other over `BroadcastChannel("portaltab-sync")`, highlight their shared portal edge (`#edgeright` / `#edgeleft` / `#edgetop` / `#edgebottom`), and display `PORTAL [R] · 1 PEER` in the HUD.
4. Click-and-drag anywhere on the canvas to slingshot-launch balls across the glowing portal edge into the neighboring window.

## Features & Visual Design

- **Silk-Mesh Cloth Drape (`drawsilkmesh`, `warpnode`):** Inspired by the *Maison Lune* Silk Page pattern, a delicate woven grid of hairline threads across the Porcelain Stone canvas (`#eeece6`) physically ripples and drapes around every moving ball and the cursor.
- **Elastic Silk-Membrane Portals (`drawmembranes`):** Active connected portal edges stretch inward via quadratic Bezier curves as a ball approaches and snap back on handoff.
- **Editorial Serif Header & Ceramic Spheres:** Restrained charcoal, slate-blue, and terracotta palette with matte-shaded ceramic spheres and ink pond-ripple shockwaves.
- **Multi-Ball Mode & Mass-Weighted Elastic Collisions (`+ Ball` / `A`):** Spawn up to 6 balls with varied radii (`14px`–`22px`) and masses that collide elastically (`resolvecollisions`), cross independently between windows, and increment the live `XING` portal crossing counter.
- **Custom Bumper Studio (`Place Bumper` / `X`, `Type` / `B`, `Clear` / `C`):** Place up to 8 bumpers anywhere on the canvas (or click an existing circular bumper in Place mode to remove it) across 4 varieties that each warp the Silk-Mesh grid:
  - **Repulsor:** Terracotta concentric ring that deflects balls with a `1.08x` boost.
  - **Attractor:** Slate-blue orbital node that pulls nearby balls into curved gravitational trajectories and pulls the Silk-Mesh inward.
  - **Spinner:** Rotating 4-blade ochre/charcoal turnstile that imparts tangential spin kick (`1.14x` boost).
  - **Draw Wall:** Click-and-drag anywhere on the canvas to draw custom angled deflector walls with exact closest-point segment collision.
- **Delta-Time Physics, Gravity (`G`), Pause (`P`), Reset (`Space`), Open Twin (`O`):** Full keyboard-accessible controls with `1400ms` heartbeat timeout and `beforeunload` teardown.

---

## README Questions

### Question 01
> *What exact values are you sending over BroadcastChannel when the ball crosses over? If Window B is placed slightly lower than Window A on my screen, show me where you adjust the ball's y position so it lines up.*

In `sendhandoff(index, edge, peer)` (`script.js` lines 138–158), Window A converts the ball's local viewport coordinates into **global desktop screen coordinates** (`screenx`, `screeny`) using `getwindowbounds()` (`script.js` lines 63–73) and sends:

```js
{
  type: "handoff",
  handoffid,
  from: windowid,
  to: peer.id,
  edge,
  screenx: my.x + b.x,
  screeny: my.y + b.y,
  vx: b.vx,
  vy: b.vy,
  radius: b.radius,
  color: b.color
}
```

When Window B receives the `handoff` message (`script.js` lines 564–587), it subtracts its own viewport top offset (`my.y = window.screenY + chromeoffsety`) from `msg.screeny`:

```js
ly = Math.max(rad, Math.min(canvas.height - rad, msg.screeny - my.y));
```

If Window B is placed `60px` lower on the monitor than Window A (`my.y` is `60px` larger), `msg.screeny - my.y` automatically shifts `ly` `60px` higher inside Window B's local canvas so the crossing lines up seamlessly across the physical screen.

### Question 02
> *Walk me through the exact frame where the ball hits the portal edge. How do you stop the first window from sending multiple handoff messages and spawning duplicate balls?*

In `stepphysics(dt)` (`script.js` lines 268–326) and `sendhandoff(index, edge, peer)` (`script.js` lines 138–158):

1. On the exact frame where `b.x + b.radius >= canvas.width && b.vx > 0` (and `neighbors.right` is present), `stepphysics` calls `sendhandoff(i, "right", neighbors.right)` and `continue`s the loop.
2. Inside `sendhandoff`, **before** calling `channel.postMessage(...)`, the sender immediately removes the ball from its active array (`balls.splice(index, 1)`). Because the ball is no longer in `balls`, subsequent `requestAnimationFrame` ticks cannot emit a second handoff for it.
3. As an extra safeguard on the receiving window (`script.js` lines 565–570), each handoff carries a unique `handoffid = crypto.randomUUID()` and the receiver checks `if (seenids.has(msg.handoffid)) return;` before spawning the ball.

---

## Run Locally

Open `index.html` in two browser windows, or serve the folder statically:

```bash
python -m http.server 4175
```
