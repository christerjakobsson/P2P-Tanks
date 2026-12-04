/**
 * P2P-Tanks view.
 * Draws a set of entities on top of each other in a 2D canvas. The canvas
 * backing store is scaled to the device pixel ratio so everything stays
 * crisp on high-DPI phone screens; all drawing uses logical 640x640 units.
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad.
 */

function ViewClass() {
    this._canvas = document.getElementById('canvas');
    this._ctx = this._canvas.getContext('2d');

    this._entities = new Array();   // array of EntityClass objects

    this.w = MapDimensions.w;       // logical size
    this.h = MapDimensions.h;
    this.scale = 1;                 // backing store pixels per logical pixel

    this._shakeUntil = 0;
    this._shakeDuration = 1;
    this._shakeStrength = 0;

    this.rows = 0;
    this.cols = 0;
    this.cellW = 0;
    this.cellH = 0;

    this.resize();
    window.addEventListener('resize', this.resize.bind(this));
    window.addEventListener('orientationchange', function() {
        window.setTimeout(this.resize.bind(this), 250);
    }.bind(this));
}

/**
 * Sets up the cell grid.
 */
ViewClass.prototype.setup = function(rows, cols) {
    this.rows = rows;
    this.cols = cols;
    this.cellW   = this.w / this.cols;
    this.cellW_2 = this.cellW / 2;
    this.cellH   = this.h / this.rows;
    this.cellH_2 = this.cellH / 2;
};

/**
 * Match the canvas backing store to its displayed size.
 */
ViewClass.prototype.resize = function() {
    var cssW = this._canvas.getBoundingClientRect().width || this.w;
    var dpr = window.devicePixelRatio || 1;
    var scale = Math.max(1, Math.min(3, cssW * dpr / this.w));
    scale = Math.round(scale * 4) / 4;      // avoid re-allocating for tiny changes

    if (scale !== this.scale || this._canvas.width !== Math.round(this.w * scale)) {
        this.scale = scale;
        this._canvas.width = Math.round(this.w * scale);
        this._canvas.height = Math.round(this.h * scale);
    }
};

/**
 * Logical pixels per CSS pixel (> 1 when the canvas is shown smaller than 640px).
 */
ViewClass.prototype.cssFactor = function() {
    var cssW = this._canvas.clientWidth || this.w;
    return this.w / cssW;
};

/**
 * Shake the screen with <strength> logical pixels for <ms> milliseconds.
 */
ViewClass.prototype.shake = function(strength, ms) {
    var now = performance.now();
    if (now < this._shakeUntil && strength < this._shakeStrength) return;
    this._shakeStrength = strength;
    this._shakeDuration = ms;
    this._shakeUntil = now + ms;
};

ViewClass.prototype.addEntity = function(e) {
    for (var i = 0; i < this._entities.length; i++) {
        if (this._entities[i] === e) return;
    }
    this._entities.push(e);
};

ViewClass.prototype.addEntityBeforeEntity = function(e, o) {
    for (var i = 0; i < this._entities.length; i++) {
        if (this._entities[i] === o) {
            this._entities.splice(i, 0, e);
            return;
        }
    }
    this.addEntity(e);
};

ViewClass.prototype.removeEntity = function(e) {
    for (var i = 0; i < this._entities.length; i++) {
        if (this._entities[i] === e) {
            this._entities.splice(i, 1);
            return;
        }
    }
};

/**
 * Remove all entities for which <fn(entity)> returns true.
 */
ViewClass.prototype.removeWhere = function(fn) {
    this._entities = this._entities.filter(function(e) { return !fn(e); });
};

/**
 * Clear the canvas and draw all entities. <dt> is the frame time in seconds.
 */
ViewClass.prototype.update = function(dt) {
    var ctx = this._ctx;
    var s = this.scale;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1016';
    ctx.fillRect(0, 0, this._canvas.width, this._canvas.height);

    var ox = 0, oy = 0;
    var now = performance.now();
    if (now < this._shakeUntil) {
        var k = (this._shakeUntil - now) / this._shakeDuration;
        ox = (Math.random() * 2 - 1) * this._shakeStrength * k;
        oy = (Math.random() * 2 - 1) * this._shakeStrength * k;
    }
    ctx.setTransform(s, 0, 0, s, ox * s, oy * s);

    // copy: entities may remove themselves while drawing
    var list = this._entities.slice();
    for (var i = 0; i < list.length; i++) {
        list[i].draw(dt);
    }

    ctx.setTransform(s, 0, 0, s, 0, 0);
};

ViewClass.prototype.drawCell = function(x, y, style) {
    this.rect(x * this.cellW, y * this.cellH, this.cellW, this.cellH, style);
};

ViewClass.prototype.drawUpgradeItem = function(x, y, margin, style) {
    var ctx = this._ctx;
    var l  = this.cellW * x + margin;
    var r  = l + this.cellW - 2 * margin;
    var hM = l + this.cellW_2 - margin;
    var t  = this.cellH * y + margin;
    var b  = t + this.cellH - 2 * margin;
    var vM = t + this.cellH_2 - margin;

    ctx.lineWidth = 6.0;
    ctx.strokeStyle = style;
    ctx.beginPath();
    ctx.moveTo(hM, t);
    ctx.lineTo(hM, b);
    ctx.moveTo(l, vM);
    ctx.lineTo(r, vM);
    ctx.stroke();
};

ViewClass.prototype.rect = function(x, y, w, h, style) {
    this._ctx.fillStyle = style;
    this._ctx.fillRect(x, y, w, h);
};

ViewClass.prototype.circle = function(x, y, d, style) {
    var ctx = this._ctx;
    ctx.beginPath();
    ctx.arc(x, y, Math.abs(d) / 2, 0, 2 * Math.PI, false);
    ctx.fillStyle = style;
    ctx.fill();
};

/**
 * Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour.
 */
function shadeColor(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var f = function(c) {
        c = amt < 0 ? c * (1 + amt) : c + (255 - c) * amt;
        return Math.max(0, Math.min(255, Math.round(c)));
    };
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
}

function _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

/**
 * Draw a tank for <player> (vector graphics in the player's colour).
 */
ViewClass.prototype.drawPlayer = function(player) {
    var ctx = this._ctx;
    var cx = player.x + Conf.tankHalfSize;
    var cy = player.y + Conf.tankHalfSize;
    var alive = player.getAlive();
    var color = alive ? player.getColor() : '#3a3f46';
    var now = performance.now();
    var flash = alive && now < player._flashUntil;

    ctx.save();
    ctx.translate(cx, cy);
    // the tank moves along (-cos a, -sin a), so its nose points at a + 180 degrees
    ctx.rotate((player.getOrientation() + 180) * Math.PI / 180);

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    _roundRect(ctx, -14 + 3, -14 + 4, 30, 28, 5);
    ctx.fill();

    // tracks
    ctx.fillStyle = '#15191e';
    _roundRect(ctx, -15, -15, 30, 8, 3); ctx.fill();
    _roundRect(ctx, -15, 7, 30, 8, 3); ctx.fill();

    // track treads (animated while moving)
    ctx.fillStyle = alive ? '#3b434d' : '#2a2e33';
    var off = player._trackOffset % 6;
    for (var tx = -15 + off; tx < 15; tx += 6) {
        ctx.fillRect(tx, -14, 2, 6);
        ctx.fillRect(tx, 8, 2, 6);
    }

    // hull
    var g = ctx.createLinearGradient(0, -10, 0, 10);
    g.addColorStop(0, shadeColor(color, 0.25));
    g.addColorStop(1, shadeColor(color, -0.25));
    ctx.fillStyle = g;
    _roundRect(ctx, -12, -9, 24, 18, 4);
    ctx.fill();
    ctx.strokeStyle = shadeColor(color, -0.5);
    ctx.lineWidth = 1;
    ctx.stroke();

    // barrel (with recoil)
    var recoil = Math.max(0, (player._recoilUntil - now) / 120) * 4;
    ctx.fillStyle = shadeColor(color, -0.35);
    ctx.fillRect(2 - recoil, -2.5, 17, 5);
    ctx.fillStyle = shadeColor(color, -0.55);
    ctx.fillRect(17 - recoil, -3.5, 4, 7);

    // turret
    ctx.beginPath();
    ctx.arc(-1, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = shadeColor(color, -0.1);
    ctx.fill();
    ctx.strokeStyle = shadeColor(color, -0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, -2, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fill();

    if (flash) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        _roundRect(ctx, -15, -15, 30, 30, 5);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
    }

    ctx.restore();

    if (!alive) {
        // smoking wreck
        if (Math.random() < 0.15 && window.gameEffects) {
            gameEffects.smoke(cx + (Math.random() - 0.5) * 10, cy + (Math.random() - 0.5) * 10);
        }
        return;
    }

    this._drawPlayerLabel(player, cx, cy);
};

/**
 * Name tag and health bar above a tank.
 */
ViewClass.prototype._drawPlayerLabel = function(player, cx, cy) {
    var ctx = this._ctx;
    var f = Math.min(2.2, Math.max(1, this.cssFactor()));   // scale up on small screens

    // health bar
    var bw = 30 * Math.min(f, 1.5), bh = 4 * f;
    var fontPx = Math.round(10 * f);
    var bx = cx - bw / 2, by = cy - 22 - bh;
    var below = by - fontPx - 4 < 0;            // too close to the top edge: label below the tank
    if (below) by = cy + 22;
    var frac = player.getHP() / Conf.playerMaxHp;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = frac > 0.5 ? '#4ade80' : (frac > 0.25 ? '#facc15' : '#f87171');
    ctx.fillRect(bx, by, bw * frac, bh);

    // name
    var name = player.getName();
    if (!name) return;
    if (name.length > 14) name = name.slice(0, 13) + '…';
    ctx.font = '600 ' + fontPx + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = below ? 'top' : 'bottom';
    var ty = below ? by + bh + 3 : by - 3;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText(name, cx + 1, ty + 1);
    ctx.fillStyle = player.getColor();
    ctx.fillText(name, cx, ty);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
};
