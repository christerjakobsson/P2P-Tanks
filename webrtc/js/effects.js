/**
 * P2P-Tanks visual effects: a small particle system for muzzle flashes,
 * sparks, explosions and smoke. Drawn as an entity on top of everything.
 */

var gameEffects = null;     // global instance, set by GameClass

EffectsClass.prototype = new EntityClass();
EffectsClass.prototype.parent = EntityClass.prototype;
EffectsClass.constructor = EffectsClass;

function EffectsClass() {
    this._particles = [];
}

EffectsClass.prototype.clear = function() {
    this._particles.length = 0;
};

/**
 * Add a particle. <p> fields: x, y, vx, vy, life (s), size, grow, color, drag, kind ('dot'|'ring'|'spark').
 */
EffectsClass.prototype._add = function(p) {
    if (this._particles.length > 400) return;   // keep mobile GPUs happy
    p.age = 0;
    p.drag = p.drag || 0;
    p.grow = p.grow || 0;
    p.kind = p.kind || 'dot';
    this._particles.push(p);
};

/**
 * Muzzle flash at (x, y) in direction <angleRad>.
 */
EffectsClass.prototype.muzzle = function(x, y, angleRad, color) {
    this._add({x: x, y: y, vx: 0, vy: 0, life: 0.08, size: 9, grow: -40, color: '#fff6c8'});
    for (var i = 0; i < 5; i++) {
        var a = angleRad + (Math.random() - 0.5) * 0.7;
        var sp = 120 + Math.random() * 140;
        this._add({x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.12 + Math.random() * 0.08,
                   size: 2, color: color || '#ffd27a', drag: 6, kind: 'spark'});
    }
    this.smoke(x, y, 0.4);
};

/**
 * Sparks when a bullet hits a wall.
 */
EffectsClass.prototype.sparks = function(x, y, color) {
    for (var i = 0; i < 8; i++) {
        var a = Math.random() * Math.PI * 2;
        var sp = 60 + Math.random() * 160;
        this._add({x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.2 + Math.random() * 0.2,
                   size: 1.8, color: color || '#ffd27a', drag: 5, kind: 'spark'});
    }
    this._add({x: x, y: y, vx: 0, vy: 0, life: 0.15, size: 3, grow: 60, color: 'rgba(255,240,200,0.8)', kind: 'ring'});
};

/**
 * Explosion at (x, y). <big> for a destroyed tank.
 */
EffectsClass.prototype.explosion = function(x, y, color, big) {
    var n = big ? 34 : 12;
    var i, a, sp;
    this._add({x: x, y: y, vx: 0, vy: 0, life: big ? 0.25 : 0.12, size: big ? 30 : 14, grow: big ? 80 : 40, color: '#fff3c4'});
    this._add({x: x, y: y, vx: 0, vy: 0, life: big ? 0.5 : 0.25, size: 6, grow: big ? 220 : 120,
               color: 'rgba(255,190,90,0.9)', kind: 'ring'});
    for (i = 0; i < n; i++) {
        a = Math.random() * Math.PI * 2;
        sp = (big ? 80 : 50) + Math.random() * (big ? 260 : 150);
        this._add({x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3 + Math.random() * (big ? 0.6 : 0.3),
                   size: 2 + Math.random() * (big ? 3 : 2), color: Math.random() < 0.5 ? '#ffb347' : (color || '#ff6b3d'),
                   drag: 3, kind: 'spark'});
    }
    for (i = 0; i < (big ? 10 : 3); i++) {
        this.smoke(x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16, big ? 1.3 : 0.7);
    }
};

/**
 * A puff of smoke.
 */
EffectsClass.prototype.smoke = function(x, y, scale) {
    scale = scale || 1;
    this._add({x: x, y: y, vx: (Math.random() - 0.5) * 20, vy: -10 - Math.random() * 20,
               life: 0.8 + Math.random() * 0.6, size: 6 * scale, grow: 18 * scale,
               color: 'rgba(120,128,140,0.35)', drag: 1});
};

EffectsClass.prototype.draw = function(dt) {
    dt = dt || 0.016;
    var ctx = this._view._ctx;
    var alive = [];

    for (var i = 0; i < this._particles.length; i++) {
        var p = this._particles[i];
        p.age += dt;
        if (p.age >= p.life) continue;
        alive.push(p);

        var k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.size = Math.max(0.1, p.size + p.grow * dt);

        var t = 1 - p.age / p.life;
        ctx.globalAlpha = Math.max(0, Math.min(1, t * 1.2));

        if (p.kind === 'spark') {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.size;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
            ctx.stroke();
        } else if (p.kind === 'ring') {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.stroke();
        } else {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
    this._particles = alive;
};
