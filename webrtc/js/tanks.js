/**
 * P2P-Tanks main file.
 * Handles game start and stuff.

 * Author: Markus Konrad <post@mkonrad.net>
 */


// Main variables
var lounge;             // LoungeClass instance
var game;               // GameClass instance
var gameMode;           // game mode is GameModeSinglePlayer or GameModeMultiPlayer
var joinId;             // the peer id that we join to or "0"
var framerate = 60.0;   // the animation frame rate

/**
 * Bomberman initialization. Call this in <body onload=...>.
 * Can load different modules with <module>: 'lounge' or 'game'.
 */
function init(module) {
    // load special modules
    if (module === 'lounge') {
        loadLounge();
    } else if (module === 'game') {
        loadGame();
    }
}

/**
 *  Load the lounge.
 */
function loadLounge() {
    setupMuteButton();

    gameMode = parseInt(getURLParamByName('mode'), 10);

    var joinIdStr = $.trim(getURLParamByName('join_id') || '');
    if (joinIdStr === '') {
        joinId = 0;
    } else {
        joinId = joinIdStr;
        gameMode = GameModeMultiPlayer; // must be MP!
    }

    if (gameMode !== GameModeSinglePlayer && gameMode !== GameModeMultiPlayer) {
        location.replace('../#play');   // no mode chosen: back to the start page
        return;
    }

    $('body').addClass(gameMode === GameModeMultiPlayer ? 'mode-mp' : 'mode-hotseat');

    lounge = new LoungeClass(gameMode);
    lounge.setup(joinId);
}

/**
 * Sound on/off button in the top bar.
 */
function setupMuteButton() {
    var btn = $('#mute_btn');
    var render = function() {
        btn.toggleClass('muted', Sound.muted)
           .attr('aria-pressed', Sound.muted ? 'true' : 'false')
           .attr('title', Sound.muted ? 'Sound off' : 'Sound on');
    };
    btn.on('click', function() {
        Sound.setMuted(!Sound.muted);
        render();
        btn.blur();
    });
    render();
}

/**
 *  Load the game itself.
 */
function loadGame() {
    postGameStartCallback.fn.call(postGameStartCallback.obj);
}

