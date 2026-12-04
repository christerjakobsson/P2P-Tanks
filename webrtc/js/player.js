/**
 * P2P-Tanks player (tank) entity.
 * A player is either controlled locally (by ControlsClass) or remotely (by a peer).
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad.
 */

/**
 * Player status values (lobby).
 */
var PlayerStatusNotReady    = 1;
var PlayerStatusReady       = 2;

/**
 * Player types.
 */
var PlayerTypeLocalKeyboardArrows  = 0;
var PlayerTypeLocalKeyboardWSAD    = 1;
var PlayerTypeLocalAI              = 2;    // not supported yet
var PlayerTypeRemote               = 3;

/**
 * Player colours (index = join order).
 */
var PlayerColors = new Array(
    '#f5b83d',  // amber
    '#3d9df5',  // blue
    '#f0508c',  // pink
    '#4fd67a'   // green
);

/**
 * Inherit from EntityClass.
 */
PlayerClass.prototype = new EntityClass();
PlayerClass.constructor = PlayerClass;
PlayerClass.prototype.parent = EntityClass.prototype;

/**
 * Constructor with <type> being one of the PlayerType* values.
 */
function PlayerClass(type) {
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this._color = PlayerColors[0];

    this._id = 0;               // peer id
    this._name = '';            // user name
    this._alive = true;
    this._status = PlayerStatusNotReady;
    this._type = type;
    this._spawnPoint = null;
    this._playerManager = null;
    this._p2pComm = null;       // only MP

    this._hp = Conf.playerMaxHp;
    this._score = 0;            // rounds won

    // visuals
    this.isMoving = false;
    this._trackOffset = 0;
    this._flashUntil = 0;
    this._recoilUntil = 0;

    // networking
    this._posDirty = false;
    this._lastSentMs = 0;
    this._tx = 0;               // interpolation target for remote players
    this._ty = 0;
    this._ta = 0;
    this._hasTarget = false;
}

/**
 * Set up the view, player manager and p2p references.
 */
PlayerClass.prototype.setup = function(viewRef, playerManagerRef, p2pRef) {
    this.parent.setup.call(this, viewRef);
    this._playerManager = playerManagerRef;

    if (p2pRef) {
        this._p2pComm = p2pRef;
        this._p2pComm.setMsgHandler(MsgTypePlayerPos,   this, this.receivePos, true);
        this._p2pComm.setMsgHandler(MsgTypePlayerHit,   this, this.receiveHit, true);
        this._p2pComm.setMsgHandler(MsgTypePlayerShoot, this, this.receiveShoot, true);
    }
};

PlayerClass.prototype.getType = function() { return this._type; };
PlayerClass.prototype.setType = function(t) { this._type = t; return this; };
PlayerClass.prototype.isLocal = function() { return this._type !== PlayerTypeRemote; };

PlayerClass.prototype.setAlive = function(v) { this._alive = v; return this; };
PlayerClass.prototype.getAlive = function() { return this._alive; };

PlayerClass.prototype.getName = function() { return this._name; };
PlayerClass.prototype.setName = function(s) { this._name = s; return this; };

PlayerClass.prototype.getId = function() { return this._id; };
PlayerClass.prototype.setId = function(id) { this._id = id; return this; };

PlayerClass.prototype.getStatus = function() { return this._status; };
PlayerClass.prototype.setStatus = function(status) { this._status = status; return this; };

PlayerClass.prototype.getColor = function() { return this._color; };
PlayerClass.prototype.setColor = function(c) { this._color = c; return this; };

PlayerClass.prototype.getHP = function() { return this._hp; };
PlayerClass.prototype.getScore = function() { return this._score; };
PlayerClass.prototype.addScore = function() { this._score++; return this; };

/**
 * Set the spawn point and move the tank there, facing the centre of the arena.
 */
PlayerClass.prototype.setSpawnPoint = function(p) {
    this._spawnPoint = new Array(p[0], p[1]);
    this.set(p[0], p[1]);

    var dx = MapDimensions.w / 2 - (p[0] + Conf.tankHalfSize);
    var dy = MapDimensions.h / 2 - (p[1] + Conf.tankHalfSize);
    this.setOrientation(Math.atan2(-dy, -dx) * 180 / Math.PI);

    this._tx = this.x; this._ty = this.y; this._ta = this.angle;
    this._hasTarget = false;
    return this;
};

PlayerClass.prototype.getSpawnPoint = function() { return this._spawnPoint; };

/**
 * Reset the player for a new round at <spawnPoint>.
 */
PlayerClass.prototype.resetForRound = function(spawnPoint) {
    this._hp = Conf.playerMaxHp;
    this._alive = true;
    this._flashUntil = 0;
    this._recoilUntil = 0;
    this.isMoving = false;
    this.setSpawnPoint(spawnPoint);
};

/**
 * Draw the tank. Remote tanks are smoothly interpolated towards the last
 * received position.
 */
PlayerClass.prototype.draw = function(dt) {
    if (!this._spawnPoint) return;     // not spawned yet

    if (this._type === PlayerTypeRemote && this._hasTarget) {
        var k = Math.min(1, (dt || 0.016) * 18);
        var ox = this.x, oy = this.y;
        this.x += (this._tx - this.x) * k;
        this.y += (this._ty - this.y) * k;

        var da = ((this._ta - this.angle + 540) % 360) - 180;   // shortest way round
        this.setOrientation(this.angle + da * k);

        var moved = Math.abs(this.x - ox) + Math.abs(this.y - oy) > 0.05 || Math.abs(da) > 0.5;
        this.setIsMoving(moved, dt);
    }

    this._view.drawPlayer(this);
};

PlayerClass.prototype.setOrientation = function(a) {
    a = a % 360;
    if (a < 0) a += 360;
    this.angle = a;
};

PlayerClass.prototype.getOrientation = function() {
    return this.angle;
};

/**
 * Returns true if the tank centre may be at (cx, cy).
 */
PlayerClass.prototype._canBeAt = function(cx, cy) {
    if (!mapAreaIsFree(cx, cy, Conf.tankCollisionRadius)) return false;

    // don't drive through other tanks (but allow moving away from them)
    var players = this._playerManager ? this._playerManager.getPlayers() : [];
    var myCx = this.x + Conf.tankHalfSize, myCy = this.y + Conf.tankHalfSize;
    var min2 = Conf.tankTankDistance * Conf.tankTankDistance;
    for (var i = 0; i < players.length; i++) {
        var o = players[i];
        if (o === this || !o.getAlive()) continue;
        var ocx = o.x + Conf.tankHalfSize, ocy = o.y + Conf.tankHalfSize;
        var dNew = (cx - ocx) * (cx - ocx) + (cy - ocy) * (cy - ocy);
        var dOld = (myCx - ocx) * (myCx - ocx) + (myCy - ocy) * (myCy - ocy);
        if (dNew < min2 && dNew < dOld) return false;
    }
    return true;
};

/**
 * Move the player by <dX>, <dY>. Slides along walls when the full move is blocked.
 */
PlayerClass.prototype.moveBy = function(dX, dY) {
    if (!this._alive) return;

    var cx = this.x + Conf.tankHalfSize, cy = this.y + Conf.tankHalfSize;
    var nx = cx, ny = cy;

    if (this._canBeAt(cx + dX, cy + dY)) {
        nx = cx + dX; ny = cy + dY;
    } else if (dX !== 0 && this._canBeAt(cx + dX, cy)) {
        nx = cx + dX;
    } else if (dY !== 0 && this._canBeAt(cx, cy + dY)) {
        ny = cy + dY;
    }

    if (nx !== cx || ny !== cy) {
        this.set(nx - Conf.tankHalfSize, ny - Conf.tankHalfSize);
        this.markDirty();
        this._checkDestinationCell(nx, ny);
    }
};

/**
 * Mark the position/orientation as changed (sent by flushPos in MP).
 */
PlayerClass.prototype.markDirty = function() {
    if (gameMode === GameModeMultiPlayer) this._posDirty = true;
};

/**
 * Send the current position to the peers if it changed, at most every
 * Conf.netSendIntervalMs. Called every frame for local players.
 */
PlayerClass.prototype.flushPos = function() {
    if (!this._posDirty || !this._p2pComm) return;
    var now = performance.now();
    if (now - this._lastSentMs < Conf.netSendIntervalMs) return;

    this._posDirty = false;
    this._lastSentMs = now;
    this.sendPos(this.x, this.y, this.angle);
};

/**
 * Send our position <x>, <y> and <orientation> to the peers (MP only).
 */
PlayerClass.prototype.sendPos = function(x, y, orientation) {
    if (this._type === PlayerTypeRemote) return;

    this._p2pComm.sendAll({
        id:     this._id,
        type:   MsgTypePlayerPos,
        pos:    [Math.round(x * 10) / 10, Math.round(y * 10) / 10],
        angle:  Math.round(orientation * 10) / 10
    });
};

/**
 * P2P message handler for MsgTypePlayerPos.
 */
PlayerClass.prototype.receivePos = function(conn, msg) {
    if (this._type !== PlayerTypeRemote || msg.id !== this._id) return;

    this._tx = msg.pos[0];
    this._ty = msg.pos[1];
    this._ta = msg.angle;

    // first update or a big jump: don't interpolate
    if (!this._hasTarget || Math.abs(this._tx - this.x) + Math.abs(this._ty - this.y) > 96) {
        this.set(this._tx, this._ty);
        this.setOrientation(this._ta);
    }
    this._hasTarget = true;
};

/**
 * World position of the barrel tip.
 */
PlayerClass.prototype.muzzlePos = function() {
    var a = this.angle * Math.PI / 180;
    return [this.x + Conf.tankHalfSize - Math.cos(a) * 20, this.y + Conf.tankHalfSize - Math.sin(a) * 20];
};

/**
 * Fire a bullet in the direction the tank is facing.
 */
PlayerClass.prototype.shoot = function() {
    if (!this._alive) return;

    this._fireBullet(false);

    if (gameMode === GameModeMultiPlayer && this._p2pComm && this._type !== PlayerTypeRemote) {
        this._p2pComm.sendAll({
            id:    this._id,
            type:  MsgTypePlayerShoot,
            pos:   [this.x, this.y],
            angle: this.angle
        });
    }
};

PlayerClass.prototype._fireBullet = function(remote) {
    var bullet = new BulletClass();
    bullet.setup(this._view, this._playerManager, this._p2pComm);
    if (remote) bullet.setRemote();
    bullet.fireFrom(this);

    this._recoilUntil = performance.now() + 120;
    var m = this.muzzlePos();
    if (gameEffects) gameEffects.muzzle(m[0], m[1], (this.angle + 180) * Math.PI / 180, this._color);
    Sound.play('shoot');
};

/**
 * P2P message handler for MsgTypePlayerShoot: show a (visual only) bullet
 * fired by a remote player.
 */
PlayerClass.prototype.receiveShoot = function(conn, msg) {
    if (this._type !== PlayerTypeRemote || msg.id !== this._id || !this._alive) return;

    this.set(msg.pos[0], msg.pos[1]);
    this.setOrientation(msg.angle);
    this._tx = this.x; this._ty = this.y; this._ta = this.angle;

    this._fireBullet(true);
};

/**
 * Reduce this player's hit points by 1. Explode when HP reaches 0.
 */
PlayerClass.prototype.hit = function() {
    if (!this._alive) return;

    var cx = this.x + Conf.tankHalfSize, cy = this.y + Conf.tankHalfSize;
    this._hp--;
    this._flashUntil = performance.now() + 120;

    if (this.isLocal() && navigator.vibrate) {
        try { navigator.vibrate(this._hp <= 0 ? 250 : 50); } catch (e) {}
    }

    if (this._hp <= 0) {
        this._hp = 0;
        this.setAlive(false);
        if (gameEffects) gameEffects.explosion(cx, cy, this._color, true);
        if (this._view) this._view.shake(9, 450);
        Sound.play('explode');
        this._playerManager.checkGameStatus();
    } else {
        if (gameEffects) gameEffects.explosion(cx, cy, this._color, false);
        if (this._view) this._view.shake(3, 150);
        Sound.play('hit');
    }

    if (window.game) game.updateScoreboard();
};

/**
 * P2P message handler for MsgTypePlayerHit (a remote peer's bullet hit this player).
 */
PlayerClass.prototype.receiveHit = function(conn, msg) {
    if (msg.id !== this._id) return;
    if (window.game && !game.isPlaying()) return;
    this.hit();
};

/**
 * Check if it is special cell type on position <destX>, <destY>.
 */
PlayerClass.prototype._checkDestinationCell = function(destX, destY) {
    if (mapCellType(destX, destY) === 'U') {
        mapCellSet(destX, destY, ' ');
    }
};

/**
 * Set whether the tank is moving (animates the tracks).
 */
PlayerClass.prototype.setIsMoving = function(moving, dt) {
    this.isMoving = moving;
    if (moving) this._trackOffset += (dt || 0.016) * 30;
};
