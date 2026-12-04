/**
 * P2P-Bomberman configuration object.
 *
 * Author: Markus Konrad <post@mkonrad.net>
 */

var Conf = {
	turnSpeed: 4.5,				// Player turn speed
	playerSpeed: 8.5,			// Player movement speed
	maxNumPlayers: 4,				// max. number of players in a game
	maxBombStrength: 5,				// max. bomb strength by upgrades
	upgradePossibility: 0.10,		// possibility rate of wheather an upgrade occurs or not
	bombTimerMs: 2000,				// bomb ticking time
	moveKeyRepeatTimeMs: 16,		// max. move key repeat time
	bombKeyRepeatTimeMs: 50,		// max. bomb key repeat time
	peerJsKey: 'peerjs',			// peer.js server key
	peerJsHost: location.hostname || 'localhost',	// peer.js server host
	peerJsPort: 9000,				// peer.js server host port
	peerJsPath: '/peerjs',		// peer.js server path
	peerJsDebug: false,				// peer.js debug mode
	wsRelayUrl: 'wss://p2p-tanks-relay.jakobsson-christer.workers.dev/ws',					// e.g. wss://<worker-subdomain>.workers.dev/ws
	playerMaxHp: 3,					// maximum hit points per player
	tankHalfSize: 16,				// half the tank sprite width/height in pixels (32/2)
	bulletHitRadius: 18,			// distance threshold for a bullet hitting a tank
	arrowKeyMapping: new Array(		// key mapping for arrow keys configuration
		37, 39,
		38, 40,
		66
	),
	wsadKeyMapping: new Array(		// key mapping for WSAD keys configuration
		'a', 'd',
		'w', 's',
		'x'
	)
};
