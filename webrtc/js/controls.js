/**
 * P2P-Tanks game controls.
 * Collects keyboard and touch input for one local PlayerClass object and
 * applies it every frame from the game loop (time based, so the tank speed
 * does not depend on the display refresh rate).
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad.
 */

function ControlsClass() {
	this._player = null;		// controlled PlayerClass object
	this._keyCodes = [];		// key codes: left, right, forward, back, fire
	this._keys = {};			// key code -> pressed
	this._virtual = [false, false, false, false, false];	// touch input: left, right, forward, back, fire
	this._lastShotMs = 0;
}

/**
 * Set up the controls for player <playerRef> with key configuration array <keyConf>.
 */
ControlsClass.prototype.setup = function(playerRef, keyConf) {
	this._player = playerRef;

	this._keyCodes = keyConf.map(function(k) {
		if (typeof k === 'string' && k.length > 0) return k.toUpperCase().charCodeAt(0);
		return k;
	});

	var self = this;
	$(document).on('keydown keyup', function(e) {
		var keyCode = e.which || e.keyCode;
		if (self._keyCodes.indexOf(keyCode) < 0) return;

		// don't steal keys from text fields
		var tag = (e.target && e.target.tagName) || '';
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

		self._keys[keyCode] = (e.type === 'keydown');
		e.preventDefault();
	});

	// avoid "stuck" keys/buttons when the page loses focus (e.g. phone notification)
	var releaseAll = function() {
		self._keys = {};
		self.releaseVirtual();
	};
	$(window).on('blur', releaseAll);
	$(document).on('visibilitychange', releaseAll);
};

/**
 * Set a virtual (touch) control <index> (0=left,1=right,2=forward,3=back,4=fire) to <pressed>.
 */
ControlsClass.prototype.setVirtual = function(index, pressed) {
	this._virtual[index] = !!pressed;
};

ControlsClass.prototype.releaseVirtual = function() {
	for (var i = 0; i < this._virtual.length; i++) this._virtual[i] = false;
};

ControlsClass.prototype._pressed = function(i) {
	return this._keys[this._keyCodes[i]] === true || this._virtual[i];
};

/**
 * Apply the input for a frame of <dt> seconds. When <enabled> is false
 * (countdown, round over) the tank does not move.
 */
ControlsClass.prototype.update = function(dt, enabled) {
	var p = this._player;
	if (!p) return;

	if (!enabled || !p.getAlive()) {
		p.setIsMoving(false);
		p.flushPos();
		return;
	}

	var left = this._pressed(0), right = this._pressed(1);
	var fwd = this._pressed(2), back = this._pressed(3);

	var angle = p.getOrientation();
	if (left)  angle -= Conf.turnSpeed * dt;
	if (right) angle += Conf.turnSpeed * dt;
	if (left !== right) p.setOrientation(angle);

	var dist = 0;
	if (fwd)  dist -= Conf.playerSpeed * dt;
	if (back) dist += Conf.playerSpeed * dt * 0.75;	// reversing is a bit slower

	var a = p.getOrientation() * Math.PI / 180;
	if (dist !== 0) {
		p.moveBy(Math.cos(a) * dist, Math.sin(a) * dist);
	} else if (left !== right) {
		p.markDirty();
	}

	p.setIsMoving(left || right || fwd || back, dt);

	if (this._pressed(4)) {
		var now = performance.now();
		if (now - this._lastShotMs >= Conf.fireCooldownMs) {
			this._lastShotMs = now;
			p.shoot();
		}
	}

	// send at most one position update per frame (rate limited in flushPos)
	p.flushPos();
};
