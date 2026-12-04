# P2P-Tanks (Cloudflare Workers + Durable Objects)

A tank game for 2–4 players: hotseat on one device, or online multiplayer.
Works with keyboard on desktop and with touch controls on phones and tablets.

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
2. Enter `WebRTC version`, choose `Multiplayer (Online)`.
3. In window A, press **Invite a friend** and open the link in window B
   (or copy `Player ID` and paste it into `Join player ID`).
4. Tick "Are you ready?" in both windows. The game starts when at least two players are ready.

## Controls

- **Keyboard**: Player 1 arrow keys + `B` to shoot, Player 2 (hotseat) `WSAD` + `X`.
- **Touch** (phones/tablets): joystick up/down to drive, left/right to turn, hold **FIRE** to shoot.
  In hotseat mode on one phone, Player 2 gets a pad on the opposite side of the screen.
- Touch controls are enabled on devices whose primary pointer is coarse. Force them on/off with
  `?touch=1` / `?touch=0`, e.g. `webrtc/game.html?mode=0&touch=1` in Chrome DevTools device mode.

## Local development

### Frontend only

```bash
python3 -m http.server 8080
```

Open:

- `http://localhost:8080/`
- `http://localhost:8080/webrtc/webretc_tanks_index.html`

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

## Notes

- `websockets/` and `websockets/server/websocket_server.js` are legacy and not used by the Cloudflare deployment.
- The relay is authoritative for room membership and message relay. Hit detection is done by the shooting client.
