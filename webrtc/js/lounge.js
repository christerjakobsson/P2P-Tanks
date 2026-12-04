/**
 * P2P-Tanks lounge (lobby).
 * Hotseat: shows the controls and a start button.
 * Online: connects to the relay, creates or joins a room, shows the players
 * and starts the game when everybody is ready.
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad.
 */

var postGameStartCallback = null;	// callback for game start

function LoungeClass(mode) {
	this._gameMode 		= mode;
	this._p2pComm 		= null;
	this._playerManager = null;
	this._ownPlayer		= null;
	this._gameStarted	= false;
	this._roomId		= '';
}

/**
 * Set up the lounge. In MP mode <joinId> is the room to join, or 0 to create a new room.
 */
LoungeClass.prototype.setup = function(joinId) {
	postGameStartCallback = {obj: this, fn: this._startGame};

	if (this._gameMode === GameModeSinglePlayer) {
		this._setupSP();
	} else {
		this._setupMP(joinId);
	}
};

LoungeClass.prototype._setupSP = function() {
	$('#singleplayer_conf').show();
	document.title = 'Local duel – P2P Tanks';

	var start = function() {
		if (this._gameStarted) return;
		this._gameStarted = true;
		$('#lounge').hide();
		init('game');
	}.bind(this);

	$('#singleplayer_start_btn').on('click', start).focus();
};

/**
 * A random, friendly default player name.
 */
function randomPlayerName() {
	var a = ['Iron', 'Steel', 'Rapid', 'Silent', 'Rusty', 'Turbo', 'Atomic', 'Shadow', 'Lucky', 'Mighty'];
	var b = ['Badger', 'Falcon', 'Rhino', 'Viper', 'Panther', 'Wolf', 'Hornet', 'Bison', 'Cobra', 'Lynx'];
	return a[Math.floor(Math.random() * a.length)] + ' ' + b[Math.floor(Math.random() * b.length)];
}

LoungeClass.prototype._setStatus = function(text, cls) {
	$('#player_conn_status').text(text)
		.removeClass('status_unknown ok not_ok')
		.addClass(cls || 'status_unknown');
};

LoungeClass.prototype._setupMP = function(joinId) {
	$('#multiplayer_conf').show();
	document.title = 'Online battle – P2P Tanks';

	if (joinId !== 0) {
		$('#mp_title').text('Join battle');
	}

	$('#name').on('change', function() {
		var v = $.trim($('#name').val()).slice(0, 20) || this._ownPlayer.getName();
		$('#name').val(v);
		try { window.localStorage.setItem('tanks_name', v); } catch (e) {}
		this._nameChanged(v);
	}.bind(this));
	$('#save_player_form').on('submit', function(e) {
		e.preventDefault();
		$('#name').blur();
	});
	$('#ready').on('change', function() {
		this._statusChanged($('#ready').is(':checked') ? 'ready' : '');
	}.bind(this));

	this._playerManager = new PlayerManagerClass();

	this._p2pComm = new P2PCommClass();
	this._p2pComm.setup();

	this._setStatus('Connecting…');

	this._p2pComm.createPeer(function(id) {
		this._roomId = (joinId !== 0) ? joinId : id;
		$('#player_id').text(this._roomId);

		this._setStatus(joinId !== 0 ? 'Joining room…' : 'Online – waiting for players', joinId !== 0 ? 'status_unknown' : 'ok');

		this._postConnectionSetup();

		if (joinId !== 0) {
			this._p2pComm.joinPeer(joinId);
		}

		this._setupInviteLink(this._roomId);
	}.bind(this), function(err) {
		this._setStatus('Could not connect to the game server', 'not_ok');
	}.bind(this));
};

/**
 * Invite link + copy room code. On phones the native share sheet is used.
 */
LoungeClass.prototype._setupInviteLink = function(hostId) {
	var url = location.origin + location.pathname.replace(/game(\.html)?$/, 'game.html')
		+ '?mode=' + GameModeMultiPlayer + '&join_id=' + encodeURIComponent(hostId);

	var flash = function(btn, text) {
		var old = btn.data('label') || btn.text();
		btn.data('label', old).text(text);
		window.setTimeout(function() { btn.text(old); }, 1800);
	};

	var copy = function(text, btn) {
		if (navigator.clipboard && window.isSecureContext) {
			navigator.clipboard.writeText(text).then(function() { flash(btn, 'Copied!'); },
				function() { window.prompt('Copy:', text); });
		} else {
			window.prompt('Copy:', text);
		}
	};

	$('#invite_btn').prop('disabled', false).off('click').on('click', function() {
		if (navigator.share && isTouchDevice()) {
			navigator.share({title: 'P2P Tanks', text: 'Join my tank battle!', url: url}).catch(function() {});
		} else {
			copy(url, $(this));
		}
	});
	$('#copy_code_btn').prop('disabled', false).off('click').on('click', function() {
		copy(hostId, $(this));
	});
};

/**
 * Start the game.
 */
LoungeClass.prototype._startGame = function() {
	game = new GameClass(this._gameMode);

	if (this._gameMode === GameModeSinglePlayer) {
		game.setup(null, null);
	} else {
		this._assignColors();
		game.setup(this._playerManager, this._p2pComm);
	}

	$('#game').show();
	game.startGame();
};

LoungeClass.prototype._joiningPeer = function(peerId) {
	this._setStatus('Joining room…');
};

LoungeClass.prototype._joinedPeer = function(peerId) {
	this._setStatus('Connected', 'ok');
	this._sendOwnStatus(peerId);
};

LoungeClass.prototype._errorJoiningPeer = function(err) {
	this._setStatus('Room not found – check the code', 'not_ok');
	$('#lobby_hint').html('').append(
		$('<span></span>').text('The room may have closed. '),
		$('<a href="game.html?mode=1">Create a new room</a>')
	);
};

/**
 * Called when we received a peer id: set up our player and the network handlers.
 */
LoungeClass.prototype._postConnectionSetup = function() {
	var playerId = this._p2pComm.getPeerId();
	var playerName = '';
	try { playerName = window.localStorage.getItem('tanks_name') || ''; } catch (e) {}
	if (!playerName) playerName = randomPlayerName();

	this._ownPlayer = new PlayerClass(PlayerTypeLocalKeyboardArrows);
	this._ownPlayer.setId(playerId).setName(playerName);
	this._playerManager.addPlayer(this._ownPlayer);
	this._playerManager.listenForRounds(this._p2pComm);

	$('#name').val(playerName).prop('disabled', false);
	$('#ready').prop('disabled', false);

	this._p2pComm.setConnEstablishingHandler(this, this._joiningPeer, this._joinedPeer, this._errorJoiningPeer);
	this._p2pComm.setConnOpenedHandler(this, this._playerConnected);
	this._p2pComm.setConnClosedHandler(this, this._playerDisconnected);
	this._p2pComm.setMsgHandler(MsgTypePlayerMetaData, this, this._receivedPlayerMetaData);

	this._addPlayerToList(playerId, playerName, this._ownPlayer.getColor());
};

/**
 * Give every player the same colour on all peers (by sorted id).
 */
LoungeClass.prototype._assignColors = function() {
	var ids = Object.keys(this._playerManager._players).sort();
	for (var i = 0; i < ids.length; i++) {
		var color = PlayerColors[i % PlayerColors.length];
		this._playerManager.getPlayer(ids[i]).setColor(color);
		$('#playerlist_id_' + ids[i] + ' .color_swatch').css('background-color', color);
	}
};

LoungeClass.prototype._updateLobbyInfo = function() {
	var players = this._playerManager.getPlayers();
	var n = players.length;
	var ready = 0;
	for (var i = 0; i < n; i++) if (players[i].getStatus() === PlayerStatusReady) ready++;

	$('#player_count').text(n + ' / ' + Conf.maxNumPlayers);

	var hint;
	if (n < 2) {
		hint = 'Waiting for an opponent. Share the invite link or the room code.';
	} else if (ready < n) {
		hint = ready + ' of ' + n + ' ready. The battle starts when everybody is ready.';
	} else {
		hint = 'Starting…';
	}
	$('#lobby_hint').text(hint);
};

/**
 * Add a player to the lobby list. If <playerColor> is null it is a remote
 * player, which is also created as PlayerClass and added to the manager.
 */
LoungeClass.prototype._addPlayerToList = function(id, playerName, playerColor) {
	if (playerColor === null) {
		if (this._playerManager.playerExists(id)) {
			this._playerManager.removePlayer(id);
			$('#playerlist_id_' + id).remove();
		}

		var remotePlayer = new PlayerClass(PlayerTypeRemote);
		remotePlayer.setId(id).setName(playerName);
		this._playerManager.addPlayer(remotePlayer);
		playerColor = remotePlayer.getColor();
	}

	var me = (this._ownPlayer && id === this._ownPlayer.getId());
	var elem = $('<li class="not_ok"></li>').attr('id', 'playerlist_id_' + id);
	elem.append($('<span class="color_swatch"></span>').css('background-color', playerColor));
	elem.append($('<span class="player_name"></span>').text(playerName));
	if (me) elem.append($('<span class="you_tag">you</span>'));
	elem.append($('<span class="ready_pill"></span>'));
	$('#playerlist > ul').append(elem);

	this._assignColors();
	this._updateLobbyInfo();
};

/**
 * Update the name and status of player <id>.
 */
LoungeClass.prototype._updatePlayerList = function(id, playerName, status) {
	var player = this._playerManager.getPlayer(id);
	if (!player) return;
	player.setName(playerName).setStatus(status);

	var elem = $('#playerlist_id_' + id);
	elem.find('.player_name').text(playerName);	// text, never HTML: the name comes from another peer
	elem.toggleClass('ok', status === PlayerStatusReady).toggleClass('not_ok', status !== PlayerStatusReady);

	this._updateLobbyInfo();

	var players = this._playerManager.getPlayers();
	var numReady = 0;
	for (var i = 0; i < players.length; i++) {
		if (players[i].getStatus() === PlayerStatusReady) numReady++;
	}

	if (!this._gameStarted && players.length >= 2 && numReady === players.length) {
		this._gameStarted = true;
		$('#lounge').hide();
		init('game');
	}
};

LoungeClass.prototype._nameChanged = function(v) {
	this._ownPlayer.setName(v);
	this._sendOwnStatus(0);
	this._updatePlayerList(this._ownPlayer.getId(), this._ownPlayer.getName(), this._ownPlayer.getStatus());
};

LoungeClass.prototype._statusChanged = function(v) {
	var status = (v === 'ready') ? PlayerStatusReady : PlayerStatusNotReady;
	this._ownPlayer.setStatus(status);
	$('#ready_label').text(status === PlayerStatusReady ? 'Ready!' : 'I’m ready');
	this._sendOwnStatus(0);
	this._updatePlayerList(this._ownPlayer.getId(), this._ownPlayer.getName(), this._ownPlayer.getStatus());
};

/**
 * P2P handler for MsgTypePlayerMetaData.
 */
LoungeClass.prototype._receivedPlayerMetaData = function(conn, msg) {
	var name = String(msg.name || '').slice(0, 20);

	if (this._playerManager.playerExists(msg.id)) {
		this._updatePlayerList(msg.id, name, msg.status);
	} else if (this._gameStarted) {
		this._p2pComm.disconnectFromPeer(msg.id);		// game already running
	} else if (this._playerManager.getPlayers().length >= Conf.maxNumPlayers) {
		this._p2pComm.disconnectFromPeer(msg.id);		// room is full
	} else {
		this._p2pComm.sendKnownPeers(msg.id);
		this._sendOwnStatus(msg.id);
		this._addPlayerToList(msg.id, name, null);
		this._updatePlayerList(msg.id, name, msg.status);
	}
};

LoungeClass.prototype._sendOwnStatus = function(receiverId) {
	this._p2pComm.sendPlayerMetaData(receiverId, this._ownPlayer.getId(), this._ownPlayer.getName(), this._ownPlayer.getStatus());
};

LoungeClass.prototype._playerConnected = function(peerId) {
	this._sendOwnStatus(peerId);
};

LoungeClass.prototype._playerDisconnected = function(peerId) {
	if (!this._playerManager.playerExists(peerId)) return;

	var player = this._playerManager.getPlayer(peerId);
	this._playerManager.removePlayer(peerId);
	$('#playerlist_id_' + peerId).remove();

	if (this._gameStarted && window.game && game.isStarted()) {
		game.playerLeft(player);
	} else {
		this._assignColors();
		this._updateLobbyInfo();
	}
};
