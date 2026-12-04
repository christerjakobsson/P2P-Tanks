/**
 * P2P-Tanks player manager.
 * Holds all players, spawns them and keeps rounds in sync between peers.
 *
 * In multiplayer the peer with the lowest id is the "leader": it picks the
 * spawn points for every round and broadcasts them, so all peers agree.
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad.
 */

function PlayerManagerClass() {
    this._localPlayer = null;       // the local player (MP) / last added local player (SP)
    this._players = new Object();   // id -> PlayerClass

    this._map = null;
    this._p2pComm = null;
    this._round = 0;                // last round that was started
    this._pendingSpawn = null;      // spawn message received before the game was ready
    this._rematch = {};             // id -> true for players that want a rematch (MP)
    this._leaderTimeout = null;
}

PlayerManagerClass.prototype.setup = function(mapRef, p2pCommRef) {
    this._map = mapRef;
    this._p2pComm = p2pCommRef;
};

/**
 * Register the round-sync message handlers. Called by the lounge as soon as
 * the connection exists, so no message is lost while the game is starting.
 */
PlayerManagerClass.prototype.listenForRounds = function(p2pCommRef) {
    this._p2pComm = p2pCommRef;
    p2pCommRef.setMsgHandler(MsgTypePlayerSpawnPoint, this, this._spawnPointMsgReceived);
    p2pCommRef.setMsgHandler(MsgTypeRematch, this, this._rematchMsgReceived);
};

PlayerManagerClass.prototype.getPlayers = function() {
    return $.map(this._players, function(v) { return v; });
};

PlayerManagerClass.prototype.getPlayer = function(playerId) {
    return this._players[playerId];
};

PlayerManagerClass.prototype.getLocalPlayer = function() {
    return this._localPlayer;
};

PlayerManagerClass.prototype.playerExists = function(playerId) {
    return this._players.hasOwnProperty(playerId);
};

PlayerManagerClass.prototype.setupPlayers = function(viewRef, p2pCommRef) {
    for (var id in this._players) {
        this._players[id].setup(viewRef, this, p2pCommRef);
    }
};

PlayerManagerClass.prototype.addPlayer = function(p) {
    this._players[p.getId()] = p;

    if (p.getType() === PlayerTypeLocalKeyboardArrows
     || p.getType() === PlayerTypeLocalKeyboardWSAD) {
        this._localPlayer = p;
    }
};

PlayerManagerClass.prototype.removePlayer = function(playerId) {
    if (this._players.hasOwnProperty(playerId)) {
        delete this._players[playerId];
    }
    delete this._rematch[playerId];
    this._checkRematch();
};

/**
 * The id of the peer that decides about spawn points (MP).
 */
PlayerManagerClass.prototype.leaderId = function() {
    var ids = Object.keys(this._players).sort();
    return ids.length ? ids[0] : null;
};

PlayerManagerClass.prototype.isLeader = function() {
    return this._localPlayer && this.leaderId() === String(this._localPlayer.getId());
};

/**
 * Check if the round is over (one or no tank left).
 */
PlayerManagerClass.prototype.checkGameStatus = function() {
    if (!window.game || !game.isPlaying()) return;

    var numAlive = 0;
    var lastAlive = null;
    for (var i in this._players) {
        if (this._players[i].getAlive() === true) {
            numAlive++;
            lastAlive = this._players[i];
        }
    }

    if (numAlive <= 1) {
        game.roundEnded(numAlive === 1 ? lastAlive : null);
    }
};

/**
 * Start a new round: spawn all players.
 */
PlayerManagerClass.prototype.spawnAllPlayers = function() {
    if (gameMode === GameModeSinglePlayer) {
        this._round++;
        game.resetRound(this._createSpawnMap());
        return;
    }

    // MP: a spawn message may already have arrived
    if (this._pendingSpawn) {
        var msg = this._pendingSpawn;
        this._pendingSpawn = null;
        this._applySpawn(msg);
    }

    // the leader starts the first round after a short delay, so that all
    // peers have had time to switch from the lounge to the game
    if (this.isLeader() && this._round === 0) {
        window.clearTimeout(this._leaderTimeout);
        this._leaderTimeout = window.setTimeout(this._leaderStartRound.bind(this), 800);
    }
};

/**
 * Assign a random spawn point to every player: id -> [x, y].
 */
PlayerManagerClass.prototype._createSpawnMap = function() {
    var spawnPoints = this._map.getSpawnPoints().slice();
    spawnPoints.shuffle();

    var map = {};

    // hotseat on a touch screen: each player starts on the side of their own pad
    if (gameMode === GameModeSinglePlayer && isTouchDevice() && this._players[0] && this._players[1]) {
        var portrait = window.innerHeight >= window.innerWidth;
        var mine = function(sp, p1) {
            var v = portrait ? sp[1] : sp[0];
            var far = portrait ? MapDimensions.h / 2 : MapDimensions.w / 2;
            // portrait: P1 pad at the bottom, landscape: P1 pad on the left
            return portrait ? (p1 ? v > far : v < far) : (p1 ? v < far : v > far);
        };
        map[0] = spawnPoints.filter(function(sp) { return mine(sp, true); })[0];
        map[1] = spawnPoints.filter(function(sp) { return mine(sp, false); })[0];
        if (map[0] && map[1]) return map;
        map = {};
    }

    var i = 0;
    for (var id in this._players) {
        map[id] = spawnPoints[i++ % spawnPoints.length];
    }
    return map;
};

/**
 * Leader only: start the next round and tell everybody.
 */
PlayerManagerClass.prototype._leaderStartRound = function() {
    var msg = {
        id:       this._localPlayer.getId(),
        type:     MsgTypePlayerSpawnPoint,
        round:    this._round + 1,
        spawnPts: this._createSpawnMap()
    };
    this._p2pComm.sendAll(msg);
    this._applySpawn(msg);
};

PlayerManagerClass.prototype._applySpawn = function(msg) {
    var round = msg.round || (this._round + 1);
    if (round <= this._round) return;   // old message
    this._round = round;
    this._rematch = {};
    game.resetRound(msg.spawnPts);
};

/**
 * P2P handler for MsgTypePlayerSpawnPoint (sent by the leader).
 */
PlayerManagerClass.prototype._spawnPointMsgReceived = function(conn, msg) {
    if (!window.game || !game.isStarted()) {
        this._pendingSpawn = msg;       // apply when the game has started
        return;
    }
    this._applySpawn(msg);
};

/**
 * The local player wants a rematch (MP).
 */
PlayerManagerClass.prototype.requestRematch = function() {
    var id = this._localPlayer.getId();
    this._rematch[id] = true;
    this._p2pComm.sendAll({type: MsgTypeRematch, id: id});
    this._checkRematch();
};

PlayerManagerClass.prototype._rematchMsgReceived = function(conn, msg) {
    if (!this.playerExists(msg.id)) return;
    this._rematch[msg.id] = true;
    if (window.game) game.updateRematchStatus();
    this._checkRematch();
};

/**
 * Number of players that asked for a rematch / total number of players.
 */
PlayerManagerClass.prototype.rematchCount = function() {
    var n = 0;
    for (var id in this._players) if (this._rematch[id]) n++;
    return [n, Object.keys(this._players).length];
};

PlayerManagerClass.prototype._checkRematch = function() {
    if (gameMode !== GameModeMultiPlayer || !this._localPlayer || !this.isLeader()) return;
    if (!window.game || !game.isRoundOver()) return;

    var c = this.rematchCount();
    if (c[1] >= 2 && c[0] === c[1]) {
        this._leaderStartRound();
    }
};

/**
 * Spawn a player <p> on <spawnPoint>.
 */
PlayerManagerClass.prototype.spawnPlayer = function(p, spawnPoint) {
    p.resetForRound(spawnPoint);
};
