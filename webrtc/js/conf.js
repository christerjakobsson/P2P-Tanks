/**
 * P2P-Tanks configuration object.
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad <post@mkonrad.net>.
 */

var Conf = {
	turnSpeed: 220,					// tank turn speed in degrees per second
	playerSpeed: 165,				// tank movement speed in pixels per second
	bulletSpeed: 470,				// bullet speed in pixels per second
	fireCooldownMs: 320,			// minimum time between two shots
	maxNumPlayers: 4,				// max. number of players in a game
	playerMaxHp: 5,					// maximum hit points per player
	tankHalfSize: 16,				// player.x/y is the top-left corner of a 32x32 box
	tankCollisionRadius: 12,		// half size of the box used for wall collisions
	tankTankDistance: 26,			// minimum distance between two tank centres
	bulletHitRadius: 17,			// distance threshold for a bullet hitting a tank
	countdownMs: 3000,				// "3, 2, 1" before a round starts
	netSendIntervalMs: 33,			// max. rate of position updates sent to peers (~30/s)
	peerJsDebug: false,				// verbose network logging
	wsRelayUrl: 'wss://p2p-tanks-relay.jakobsson-christer.workers.dev/ws',	// multiplayer relay (Cloudflare Worker)
	arrowKeyMapping: new Array(		// key mapping for player 1: left, right, forward, back, fire
		37, 39,
		38, 40,
		66
	),
	wsadKeyMapping: new Array(		// key mapping for player 2: left, right, forward, back, fire
		'a', 'd',
		'w', 's',
		'x'
	)
};
