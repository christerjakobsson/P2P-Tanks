/**
 * P2P-Tanks bullet entity.
 * Moves in a straight line and damages tanks on collision. Hit detection
 * (damage) is done only by the shooter's peer; remote bullets are visual.
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad.
 */

BulletClass.prototype = new EntityClass();
BulletClass.prototype.parent = EntityClass.prototype;
BulletClass.constructor = BulletClass;

function BulletClass() {
    this._owner = null;
    this._angle = 0;
    this._active = true;
    this._playerManager = null;
    this._p2pComm = null;
    this._color = '#ffd27a';
    this._isLocal = true;
    this._vx = 0;
    this._vy = 0;
    this._trail = [];
}

BulletClass.prototype.setup = function(viewRef, playerManagerRef, p2pCommRef) {
    this.parent.setup.call(this, viewRef);
    this._playerManager = playerManagerRef;
    this._p2pComm = p2pCommRef;
};

/**
 * Mark this bullet as fired by a remote player (visual only).
 */
BulletClass.prototype.setRemote = function() {
    this._isLocal = false;
};

/**
 * Fire the bullet from the barrel of <player>.
 */
BulletClass.prototype.fireFrom = function(player) {
    this._owner = player;
    this._angle = player.getOrientation();
    this._color = player.getColor();

    var m = player.muzzlePos();
    var rad = this._angle * Math.PI / 180;
    this._vx = -Math.cos(rad) * Conf.bulletSpeed;
    this._vy = -Math.sin(rad) * Conf.bulletSpeed;

    // start at the tank centre and check the path to the muzzle, so you
    // can't shoot through a wall you are standing next to
    this.x = player.x + Conf.tankHalfSize;
    this.y = player.y + Conf.tankHalfSize;
    if (!mapCellIsFree(m[0], m[1])) {
        if (gameEffects) gameEffects.sparks(m[0], m[1], this._color);
        return;
    }
    this.x = m[0];
    this.y = m[1];

    this._view.addEntityBeforeEntity(this, gameEffects);
};

BulletClass.prototype.draw = function(dt) {
    if (!this._active) return;
    dt = Math.min(dt || 0.016, 0.05);

    // move in two half steps to avoid tunnelling through tanks
    for (var step = 0; step < 2; step++) {
        this._trail.push([this.x, this.y]);
        if (this._trail.length > 6) this._trail.shift();

        this.x += this._vx * dt / 2;
        this.y += this._vy * dt / 2;

        if (this.x < 0 || this.x >= MapDimensions.w || this.y < 0 || this.y >= MapDimensions.h
            || !mapCellIsFree(this.x, this.y)) {
            if (gameEffects) gameEffects.sparks(this.x - this._vx * 0.01, this.y - this._vy * 0.01, this._color);
            Sound.play('wall');
            this._destroy();
            return;
        }

        this._checkPlayerHits();
        if (!this._active) return;
    }

    var ctx = this._view._ctx;

    // trail
    for (var i = 0; i < this._trail.length; i++) {
        var t = (i + 1) / this._trail.length;
        ctx.globalAlpha = t * 0.35;
        ctx.fillStyle = this._color;
        ctx.beginPath();
        ctx.arc(this._trail[i][0], this._trail[i][1], 1.5 + t * 2, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // glow + core
    ctx.fillStyle = this._color;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 1.6, 0, Math.PI * 2);
    ctx.fill();
};

/**
 * Check whether the bullet has hit a living tank (other than its owner).
 */
BulletClass.prototype._checkPlayerHits = function() {
    var players = this._playerManager.getPlayers();
    for (var i = 0; i < players.length; i++) {
        var player = players[i];
        if (!player.getAlive() || player === this._owner) continue;

        var dx = this.x - (player.x + Conf.tankHalfSize);
        var dy = this.y - (player.y + Conf.tankHalfSize);
        if (dx * dx + dy * dy >= Conf.bulletHitRadius * Conf.bulletHitRadius) continue;

        if (!this._isLocal || (window.game && !game.isPlaying())) {
            // remote bullet (the shooter decides about damage) or round already over
            if (gameEffects) gameEffects.sparks(this.x, this.y, this._color);
            this._destroy();
            return;
        }

        player.hit();

        if (gameMode === GameModeMultiPlayer && player.getType() === PlayerTypeRemote && this._p2pComm) {
            this._p2pComm.sendAll({type: MsgTypePlayerHit, id: player.getId()});
        }

        this._destroy();
        return;
    }
};

BulletClass.prototype._destroy = function() {
    this._active = false;
    this._view.removeEntity(this);
};
