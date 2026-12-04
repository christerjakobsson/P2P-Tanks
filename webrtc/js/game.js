/**
 * P2P-Tanks game manager.
 * Runs the game loop and the round flow: countdown -> playing -> round over.
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad.
 */

var GameModeSinglePlayer 	= 0;	// hotseat: 2 players on one device
var GameModeMultiPlayer 	= 1;	// online

var GameStateWaiting	= 'waiting';	// MP: waiting for the first round to start
var GameStateCountdown	= 'countdown';
var GameStatePlaying	= 'playing';
var GameStateRoundOver	= 'roundover';

function GameClass(mode) {
	this._view 			= null;
	this._map 			= null;
	this._effects		= null;
	this._controls 		= [];
	this._playerManager = null;
	this._p2pComm		= null;
	this._mode 			= mode;

	this._state			= GameStateWaiting;
	this._started		= false;
	this._countdownEnd	= 0;
	this._lastCount		= null;
	this._goUntil		= 0;
	this._lastTs		= 0;
	this._roundOverTimer = null;
}

GameClass.prototype.isStarted = function() { return this._started; };
GameClass.prototype.isPlaying = function() { return this._state === GameStatePlaying; };
GameClass.prototype.isRoundOver = function() { return this._state === GameStateRoundOver; };

/**
 * Set up a new game.
 */
GameClass.prototype.setup = function(playerManagerRef, p2pCommRef) {
	this._view 		= new ViewClass();
	this._map 		= new MapClass();
	this._effects	= new EffectsClass();
	this._p2pComm 	= p2pCommRef;
	this._playerManager = playerManagerRef || new PlayerManagerClass();

	gameEffects = this._effects;

	this._view.setup(MapTilesX, MapTilesY);
	this._map.setup(this._view);
	this._effects.setup(this._view);

	if (this._mode === GameModeMultiPlayer) {
		this._map.setP2PComm(this._p2pComm);
	}

	this._playerManager.setup(this._map, this._p2pComm);
};

/**
 * Start the game.
 */
GameClass.prototype.startGame = function() {
	var touch = isTouchDevice();
	this._view.addEntity(this._map);

	if (this._mode === GameModeSinglePlayer) {
		var p1 = new PlayerClass(PlayerTypeLocalKeyboardArrows);
		p1.setup(this._view, this._playerManager, null);
		p1.setId(0).setName('Player 1').setColor(PlayerColors[0]);
		this._view.addEntity(p1);
		this._playerManager.addPlayer(p1);

		var c1 = new ControlsClass();
		c1.setup(p1, Conf.arrowKeyMapping);
		this._controls.push(c1);

		var p2 = new PlayerClass(PlayerTypeLocalKeyboardWSAD);
		p2.setup(this._view, this._playerManager, null);
		p2.setId(1).setName('Player 2').setColor(PlayerColors[1]);
		this._view.addEntity(p2);
		this._playerManager.addPlayer(p2);

		var c2 = new ControlsClass();
		c2.setup(p2, Conf.wsadKeyMapping);
		this._controls.push(c2);

		if (touch) {
			new TouchPadClass(c1, '#game', 'p1');
			new TouchPadClass(c2, '#game', 'p2');
			$('body').addClass('touch-hotseat');
		}
	} else {
		var localPlayer = this._playerManager.getLocalPlayer();
		var lc = new ControlsClass();
		lc.setup(localPlayer, Conf.arrowKeyMapping);
		this._controls.push(lc);

		if (touch) {
			new TouchPadClass(lc, '#game', 'solo');
		}

		this._playerManager.setupPlayers(this._view, this._p2pComm);

		var players = this._playerManager.getPlayers();
		for (var i = 0; i < players.length; i++) {
			this._view.addEntity(players[i]);
		}
	}

	this._view.addEntity(this._effects);

	$('body').addClass('in-game');
	if (touch) {
		$('body').addClass('touch-game');
		requestWakeLock();
	}

	this._bindOverlay();
	this._started = true;
	this._showCenter(this._mode === GameModeMultiPlayer ? 'Get ready…' : '', 'small');

	// canvas size changed with the layout
	this._view.resize();

	this.updateScoreboard();
	this._playerManager.spawnAllPlayers();

	requestAnimFrame(this.frame.bind(this));
};

/**
 * Start a new round with spawn points <spawnMap> (id -> [x, y]).
 */
GameClass.prototype.resetRound = function(spawnMap) {
	window.clearTimeout(this._roundOverTimer);

	this._view.removeWhere(function(e) { return e instanceof BulletClass; });
	this._effects.clear();

	var players = this._playerManager.getPlayers();
	for (var i = 0; i < players.length; i++) {
		var sp = spawnMap[players[i].getId()];
		if (sp) {
			players[i].resetForRound(sp);
		} else {
			players[i].setAlive(false);
		}
	}

	$('#gameover').removeClass('show');
	this.updateScoreboard();
	this._beginCountdown();
};

GameClass.prototype._beginCountdown = function() {
	this._state = GameStateCountdown;
	this._countdownEnd = performance.now() + Conf.countdownMs;
	this._lastCount = null;
};

/**
 * Game loop.
 */
GameClass.prototype.frame = function(ts) {
	ts = ts || performance.now();
	var dt = this._lastTs ? Math.min((ts - this._lastTs) / 1000, 0.05) : 0.016;
	this._lastTs = ts;

	var now = performance.now();

	if (this._state === GameStateCountdown) {
		var remaining = this._countdownEnd - now;
		if (remaining <= 0) {
			this._state = GameStatePlaying;
			this._goUntil = now + 700;
			this._showCenter('GO!', 'go');
			Sound.play('go');
		} else {
			var n = Math.ceil(remaining / 1000);
			if (n !== this._lastCount) {
				this._lastCount = n;
				this._showCenter(String(n), 'count');
				Sound.play('beep');
			}
		}
	} else if (this._state === GameStatePlaying && this._goUntil && now > this._goUntil) {
		this._goUntil = 0;
		this._showCenter('');
	}

	for (var i = 0; i < this._controls.length; i++) {
		this._controls[i].update(dt, this._state === GameStatePlaying);
	}

	this._view.update(dt);

	requestAnimFrame(this.frame.bind(this));
};

/**
 * Show a big centred text over the arena ('' hides it).
 */
GameClass.prototype._showCenter = function(text, cls) {
	var el = $('#countdown');
	el.removeClass('count go small');
	if (!text) {
		el.removeClass('show');
		return;
	}
	el.text(text).addClass(cls || '');
	// restart the CSS animation
	el.removeClass('show');
	void el[0].offsetWidth;
	el.addClass('show');
};

/**
 * Round ended, <winner> is the surviving player or null for a draw.
 */
GameClass.prototype.roundEnded = function(winner) {
	if (this._state !== GameStatePlaying) return;
	this._state = GameStateRoundOver;

	if (winner) winner.addScore();
	this.updateScoreboard();

	this._roundOverTimer = window.setTimeout(function() {
		this._showRoundOver(winner);
	}.bind(this), 1300);
};

GameClass.prototype._showRoundOver = function(winner) {
	if (this._state !== GameStateRoundOver) return;

	var title, sub, color = '#e5e7eb';
	var local = this._playerManager.getLocalPlayer();

	if (this._mode === GameModeMultiPlayer) {
		if (this._playerManager.getPlayers().length < 2) {
			title = 'Opponents left';
			sub = 'Everybody else has left the game.';
		} else if (winner && local && winner === local) {
			title = 'Victory!';
			sub = 'You won the round.';
			color = local.getColor();
		} else {
			title = winner ? 'Defeated' : 'Draw!';
			sub = winner ? winner.getName() + ' won the round.' : 'Nobody survived.';
			if (winner) color = winner.getColor();
		}
	} else {
		title = winner ? winner.getName() + ' wins!' : 'Draw!';
		sub = winner ? 'Round won.' : 'Nobody survived.';
		if (winner) color = winner.getColor();
	}

	if (winner) Sound.play('win');

	var modal = $('#gameover');
	modal.find('.go-title').text(title).css('color', color);
	modal.find('.go-sub').text(sub);

	// scores
	var list = modal.find('.go-scores').empty();
	var players = this._playerManager.getPlayers().slice().sort(function(a, b) { return b.getScore() - a.getScore(); });
	for (var i = 0; i < players.length; i++) {
		var li = $('<li></li>');
		li.append($('<span class="dot"></span>').css('background', players[i].getColor()));
		li.append($('<span class="name"></span>').text(players[i].getName()));
		li.append($('<span class="score"></span>').text(players[i].getScore()));
		list.append(li);
	}

	var again = modal.find('#again_btn');
	if (this._mode === GameModeSinglePlayer) {
		again.text('Next round').prop('disabled', false).show();
	} else if (this._playerManager.getPlayers().length < 2) {
		again.hide();
	} else {
		again.text('Rematch').prop('disabled', false).show();
	}
	this.updateRematchStatus();

	modal.addClass('show');
	again.is(':visible') ? again.focus() : modal.find('#menu_btn').focus();
};

GameClass.prototype._bindOverlay = function() {
	var self = this;

	$('#again_btn').on('click', function() {
		if (self._state !== GameStateRoundOver) return;
		if (self._mode === GameModeSinglePlayer) {
			self._playerManager.spawnAllPlayers();
		} else {
			$(this).prop('disabled', true).text('Waiting…');
			self._playerManager.requestRematch();
			self.updateRematchStatus();
		}
	});

	$('#menu_btn').on('click', function() {
		location.href = '../';
	});
};

/**
 * Update the "x of y players want a rematch" line (MP).
 */
GameClass.prototype.updateRematchStatus = function() {
	var el = $('#gameover .go-status');
	if (this._mode !== GameModeMultiPlayer || this._state !== GameStateRoundOver) {
		el.text('');
		return;
	}
	var c = this._playerManager.rematchCount();
	el.text(c[0] > 0 ? (c[0] + ' of ' + c[1] + ' players ready for a rematch') : '');
};

/**
 * A player left during the game (MP).
 */
GameClass.prototype.playerLeft = function(player) {
	this._view.removeEntity(player);
	this.toast((player.getName() || 'A player') + ' left the game');
	this.updateScoreboard();

	if (this._mode === GameModeMultiPlayer && this._playerManager.getPlayers().length < 2) {
		// nobody left to play against
		window.clearTimeout(this._roundOverTimer);
		this._state = GameStateRoundOver;
		this._showCenter('');
		this._showRoundOver(null);
	} else if (this._state === GameStatePlaying) {
		this._playerManager.checkGameStatus();
	} else if (this._state === GameStateRoundOver && $('#gameover').hasClass('show')) {
		this._showRoundOver(null);
	}
};

/**
 * Show a short notification.
 */
GameClass.prototype.toast = function(text) {
	var t = $('#toast');
	t.text(text).addClass('show');
	window.clearTimeout(this._toastTimer);
	this._toastTimer = window.setTimeout(function() { t.removeClass('show'); }, 3000);
};

/**
 * Rebuild the scoreboard (names, health, rounds won).
 */
GameClass.prototype.updateScoreboard = function() {
	var board = $('#scoreboard').empty();
	if (!this._playerManager) return;

	var local = this._playerManager.getLocalPlayer();
	var players = this._playerManager.getPlayers();
	for (var i = 0; i < players.length; i++) {
		var p = players[i];
		var card = $('<div class="sb-player"></div>');
		card[0].style.setProperty('--pc', p.getColor());	// jQuery 2 can't set CSS variables
		if (!p.getAlive()) card.addClass('dead');
		if (this._mode === GameModeMultiPlayer && p === local) card.addClass('me');

		var hp = $('<span class="sb-hp"></span>');
		for (var j = 0; j < Conf.playerMaxHp; j++) {
			hp.append($('<i></i>').toggleClass('on', j < p.getHP()));
		}

		card.append($('<span class="sb-name"></span>').text(p.getName()));
		card.append(hp);
		card.append($('<span class="sb-score" title="Rounds won"></span>').text(p.getScore()));
		board.append(card);
	}
};
