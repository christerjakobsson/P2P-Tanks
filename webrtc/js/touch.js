/**
 * P2P-Tanks touch controls.
 * A virtual joystick (rotate / drive) and a fire button per local player.
 * Feeds the "virtual keys" of a ControlsClass object, so game logic and
 * networking are identical to keyboard play.
 */

/**
 * Returns true when the device has a touch screen as primary input (phones, tablets).
 */
function isTouchDevice() {
    // ?touch=1 / ?touch=0 forces touch controls on/off (handy for testing)
    var force = getURLParamByName('touch');
    if (force === '1') return true;
    if (force === '0') return false;
    return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
}

/**
 * Create a touch pad for <controls> (a ControlsClass object) and append it to
 * <container>. <cssClass> positions the pad (e.g. 'p1', 'p2', 'solo').
 */
function TouchPadClass(controls, container, cssClass) {
    this._controls = controls;

    this._el = $('<div class="touchpad"></div>').addClass(cssClass);
    this._stick = $('<div class="joystick"><div class="knob"></div></div>');
    this._fire = $('<div class="fire">FIRE</div>');
    this._el.append(this._stick, this._fire);
    $(container).append(this._el);

    this._knob = this._stick.find('.knob')[0];
    this._stickPointer = null;
    this._firePointer = null;

    this._bindJoystick(this._stick[0]);
    this._bindFire(this._fire[0]);
}

/**
 * Convert a screen-space vector to the pad's local coordinates. Needed for
 * the pad that is rotated 180° for the second hotseat player.
 */
TouchPadClass.prototype._toLocal = function(dx, dy) {
    var t = window.getComputedStyle(this._el[0]).transform;
    if (!t || t === 'none') return [dx, dy];

    var m = t.match(/matrix\(([^)]+)\)/);
    if (!m) return [dx, dy];
    var v = m[1].split(',').map(parseFloat);    // a, b, c, d, e, f
    var a = v[0], b = v[1], c = v[2], d = v[3];
    var det = a * d - b * c;
    if (Math.abs(det) < 1e-6) return [dx, dy];
    return [(d * dx - c * dy) / det, (-b * dx + a * dy) / det];
};

TouchPadClass.prototype._bindJoystick = function(el) {
    var self = this;

    var update = function(e) {
        var r = el.getBoundingClientRect();
        var radius = r.width / 2;
        var local = self._toLocal(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        var nx = local[0] / radius;
        var ny = local[1] / radius;

        // clamp to the joystick circle
        var len = Math.sqrt(nx * nx + ny * ny);
        if (len > 1) { nx /= len; ny /= len; }

        self._knob.style.transform = 'translate(' + (nx * radius * 0.6) + 'px,' + (ny * radius * 0.6) + 'px)';

        var dead = 0.35;
        self._controls.setVirtual(0, nx < -dead);    // rotate left
        self._controls.setVirtual(1, nx >  dead);    // rotate right
        self._controls.setVirtual(2, ny < -dead);    // forward
        self._controls.setVirtual(3, ny >  dead);    // backwards
    };

    var release = function(e) {
        if (e.pointerId !== self._stickPointer) return;
        self._stickPointer = null;
        self._knob.style.transform = '';
        for (var i = 0; i < 4; i++) self._controls.setVirtual(i, false);
    };

    el.addEventListener('pointerdown', function(e) {
        e.preventDefault();
        if (self._stickPointer !== null) return;
        self._stickPointer = e.pointerId;
        if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
        update(e);
    });
    el.addEventListener('pointermove', function(e) {
        if (e.pointerId !== self._stickPointer) return;
        e.preventDefault();
        update(e);
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
};

TouchPadClass.prototype._bindFire = function(el) {
    var self = this;

    var release = function(e) {
        if (e.pointerId !== self._firePointer) return;
        self._firePointer = null;
        el.classList.remove('pressed');
        self._controls.setVirtual(4, false);
    };

    el.addEventListener('pointerdown', function(e) {
        e.preventDefault();
        if (self._firePointer !== null) return;
        self._firePointer = e.pointerId;
        if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
        el.classList.add('pressed');
        self._controls.setVirtual(4, true);
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
};

/**
 * Keep the screen awake during a game (where supported).
 */
function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;

    var lock = function() {
        navigator.wakeLock.request('screen').catch(function() {});
    };
    lock();
    document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'visible') lock();
    });
}
