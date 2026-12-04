# P2P-Tanks (Cloudflare Workers + Durable Objects)

A top-down tank game for 2–4 players: local duel on one device, or online multiplayer.
Works with keyboard on desktop and with touch controls on phones and tablets.

Features: vector graphics rendered at device resolution, particle effects and screen shake,
synthesized sound effects (Web Audio, no audio files), countdown, rounds with score and
online rematch, smooth (interpolated) remote movement.

Live: https://p2p-tanks.jakobsson-christer.workers.dev/

The project runs as two Cloudflare Workers:

- **Frontend (static files)**: Worker `p2p-tanks` with static assets, deployed by **Workers Builds** on every push to `master`
- **Multiplayer relay/signaling**: Worker `p2p-tanks-relay` with a Durable Object, deployed manually

The game frontend lives in this repository root (`index.html`, `webrtc/`, `websockets/`).
The relay Worker lives in `cloudflare-worker/`.

## Architecture

- `wrangler.jsonc` (repo root) serves the repository as static assets. `.assetsignore` keeps server files,
  `node_modules`, configs etc. from being published.
- `webrtc/js/p2p_comm.js` uses a WebSocket relay endpoint (`Conf.wsRelayUrl`) instead of PeerJS.
- The relay's Durable Object (`GameLobby`) tracks peers/rooms and relays game messages.

## 1) Deploy the relay Worker (Durable Object)

The relay is **not** deployed automatically. Deploy it when `cloudflare-worker/` changes:

```bash
cd cloudflare-worker
npm install
npx wrangler login
npx wrangler deploy
```

Relay URL: `https://p2p-tanks-relay.<your-subdomain>.workers.dev` (health check: `/health`).

## 2) Configure frontend relay URL

Open `webrtc/js/conf.js` and set:

```js
wsRelayUrl: 'wss://p2p-tanks-relay.<your-subdomain>.workers.dev/ws'
```

Commit and push this change.

## 3) Deploy the frontend (Workers Builds)

In Cloudflare Dashboard → **Workers & Pages** → **p2p-tanks** → **Settings** → **Build**:

- **Git repository**: this repo
- **Production branch**: `master`
- **Build command**: empty
- **Deploy command**: `npx wrangler deploy`
- **Root directory**: `/`

Every push to `master` then deploys the frontend. If the production branch is not `master`,
pushes are only uploaded as preview versions and the live site does not change.

To deploy manually from your machine instead:

```bash
npx wrangler deploy
```

## 4) Verify multiplayer

1. Open the site in two browser windows (or on two phones).
2. In window A choose **Create room**, press **Invite a friend** and open the link in window B
   (or type the room code into **Join a room** on the start page).
3. Switch on **I'm ready** in both windows. The battle starts when all players (at least two) are ready.
4. After a round, everybody presses **Rematch** to play again.

## Controls

- **Keyboard**: Player 1 arrow keys + `B` to shoot, Player 2 (local duel) `WSAD` + `X`.
- **Touch** (phones/tablets): joystick up/down to drive, left/right to turn, hold **FIRE** to shoot.
  In a local duel on one phone, Player 2 gets a pad on the opposite side of the screen.
- Touch controls are enabled on devices whose primary pointer is coarse. Force them on/off with
  `?touch=1` / `?touch=0`, e.g. `webrtc/game.html?mode=0&touch=1` in Chrome DevTools device mode.

## Local development

### Frontend only

```bash
python3 -m http.server 8080
```

Open:

- `http://localhost:8080/`
- `http://localhost:8080/webrtc/game.html?mode=0` (local duel)

### Relay locally

In another terminal:

```bash
cd cloudflare-worker
npm install
npx wrangler dev
```

Then set in `webrtc/js/conf.js`:

```js
wsRelayUrl: 'ws://127.0.0.1:8787/ws'
```

## Code overview (`webrtc/`)

| File | Purpose |
|---|---|
| `game.html`, `css/tanks.css` | Lobby + game page, shared design system (also used by `/index.html`) |
| `js/conf.js` | Game tuning (speeds, HP, fire rate) and relay URL |
| `js/game.js` | Game loop and round flow (countdown → playing → round over), scoreboard |
| `js/lounge.js` | Lobby: room code, invite link, names, ready state |
| `js/player_manager.js` | Players, spawn points, round sync and rematch (lowest peer id leads) |
| `js/player.js`, `js/bullet.js` | Tank and bullet logic, networking of moves/shots/hits |
| `js/view.js`, `js/map.js`, `js/effects.js` | Rendering: tanks, arena, particles |
| `js/controls.js`, `js/touch.js` | Keyboard and touch input |
| `js/sound.js` | Synthesized sound effects |
| `js/p2p_comm.js` | WebSocket relay client |

## Notes

- `webrtc/webretc_tanks_index.html` only redirects to the start page (kept for old links).
- `websockets/` and `websockets/server/websocket_server.js` are legacy and not used by the Cloudflare deployment.
- The relay is authoritative for room membership and message relay. Hit detection is done by the shooting client.
