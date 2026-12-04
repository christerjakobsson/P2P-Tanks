/**
 * P2P-Bomberman game controls class.
 * Handles game controls input events for a specified PlayerClass object.
 * Requires the jquery.hotkeys.js Plugin.
 *
 * Author: Markus Konrad <post@mkonrad.net>
 */

/**
 * Game controls constructor.
 */
function ControlsClass() {
	this._player = null;		// referenced (controlled) PlayerClass object.
	this._lastBombKeyUsage = 0;	// ms of last bomb key usage
	this._lastMoveKeyUsage = 0;	// ms of last move key usage
	this._inputUpdateInterval = null;
	this._virtual = [false, false, false, false, false];	// touch input: left, right, forward, back, shoot
}

/**
 * Set a virtual (touch) control <index> (0=left,1=right,2=forward,3=back,4=shoot) to <pressed>.
 */
ControlsClass.prototype.setVirtual = function(index, pressed) {
	this._virtual[index] = !!pressed;
};

/**
 * Release all virtual (touch) controls.
 */
ControlsClass.prototype.releaseVirtual = function() {
	for (var i = 0; i < this._virtual.length; i++) this._virtual[i] = false;
};

/**
 * Set up the controls for player <playerRef> with key configuration array <keyConf>.
 */
ControlsClass.prototype.setup = function(playerRef, keyConf) {
	this._player = playerRef;

	var keyCodes = keyConf.map(function(k) {
		if (typeof k === 'number') return k;
		if (typeof k === 'string' && k.length > 0) return k.toUpperCase().charCodeAt(0);
		return k;
	});

	var map = [];
	var isControlKey = function(keyCode) {
		for (var i = 0; i < keyCodes.length; i++) {
			if (keyCodes[i] === keyCode) return true;
		}
		return false;
	};

	$(document).bind('keydown keyup', function (e) {

		e = e || event; // to deal with IE
		var keyCode = e.which || e.keyCode;
		map[keyCode] = e.type == 'keydown';

		if (isControlKey(keyCode)) {
			e.preventDefault();
		}

	}.bind(this));

	// avoid "stuck" keys/buttons when the page loses focus (e.g. phone notification)
	var releaseAll = function() {
		map.length = 0;
		this.releaseVirtual();
	}.bind(this);
	$(window).on('blur', releaseAll);
	$(document).on('visibilitychange', releaseAll);

	if (this._inputUpdateInterval) {
		window.clearInterval(this._inputUpdateInterval);
	}

	this._inputUpdateInterval = window.setInterval(function() {
		var v = this._virtual;
		var left  = map[keyCodes[0]] === true || v[0];
		var right = map[keyCodes[1]] === true || v[1];
		var fwd   = map[keyCodes[2]] === true || v[2];
		var back  = map[keyCodes[3]] === true || v[3];
		var fire  = map[keyCodes[4]] === true || v[4];

		this._player.setIsMoving(left || right || fwd || back);

		if (left)  this.moveLeft();
		if (right) this.moveRight();
		if (fwd)   this.moveForward();
		if (back)  this.moveBackwards();
		if (fire)  this.shoot();

		// send at most one position update per tick (MP only)
		this._player.flushPos();
	}.bind(this), 16);

	/*
	if(this._inputUpdateInterval) {
		window.clearInterval(this._inputUpdateInterval);
	}
	}.bind(this));
	*/

	/*
	 // do the key bindings
	 $(document).bind('keydown', keyConf[0], function() { this.moveLeft(); 	}.bind(this));
	 $(document).bind('keydown', keyConf[1],	function() { this.moveRight(); 	}.bind(this));
	 $(document).bind('keydown', keyConf[2], function() { this.moveForward(); 	}.bind(this));
	 $(document).bind('keydown', keyConf[3], function() { this.moveBackwards(); 	}.bind(this));
	 $(document).bind('keydown', keyConf[4], function() { this.shoot(); 	}.bind(this));
	 */
};

/**
 * Move player left.
 */
ControlsClass.prototype.moveLeft = function() {
	var newOrientation = this._player.getOrientation() - Conf.turnSpeed;
	this._player.setOrientation(newOrientation);
	this._player.moveBy(0, 0, this._player.getOrientation());
};



/**
 * Move player right.
 */
ControlsClass.prototype.moveRight = function() {
	var newOrientation = this._player.getOrientation() + Conf.turnSpeed;
	this._player.setOrientation(newOrientation);
	this._player.moveBy(0, 0, this._player.getOrientation());
};

/**
 * Move player up.
 */
ControlsClass.prototype.moveForward = function() {
	/*if (currentMs() - this._lastMoveKeyUsage < Conf.moveKeyRepeatTimeMs) return;
	this._lastMoveKeyUsage = currentMs();
*/
	var orientation = this._player.getOrientation();
	var x = Math.round(-Math.cos(orientation * Math.PI / 180) * Conf.playerSpeed);
	var y = Math.round(-Math.sin(orientation * Math.PI / 180) * Conf.playerSpeed);

	this._player.moveBy(x, y, orientation);
};

/**
 * Move player down.
 */
ControlsClass.prototype.moveBackwards = function() {
	/*if (currentMs() - this._lastMoveKeyUsage < Conf.moveKeyRepeatTimeMs) return;
	this._lastMoveKeyUsage = currentMs();
*/

	var orientation = this._player.getOrientation();
	var x = Math.round(Math.cos(orientation * Math.PI / 180) * Conf.playerSpeed);
	var y = Math.round(Math.sin(orientation * Math.PI / 180) * Conf.playerSpeed);

	this._player.moveBy(x, y, orientation);

//this._player.moveBy(0, Conf.playerSpeed);
};



/**
 * Let the player drop a bomb.
 */
/*
 ControlsClass.prototype.dropBomb = function() {
 if (currentMs() - this._lastBombKeyUsage < Conf.bombKeyRepeatTimeMs) return;
 this._lastBombKeyUsage = currentMs();

 this._player.dropBomb();
 };
 */

ControlsClass.prototype.shoot = function() {
	if (currentMs() - this._lastBombKeyUsage < Conf.bombKeyRepeatTimeMs) return;
	this._lastBombKeyUsage = currentMs();

	this._player.shoot();
};


