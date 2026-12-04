/**
 * P2P-Tanks map class.
 * Tile-based 20x20 arena. The static parts (floor and walls) are rendered
 * once into an offscreen canvas and blitted every frame.
 *
 * Based on the original P2P-Bomberman framework by Markus Konrad.
 */

/** Tile dimensions */
var MapTileSize = 32;   // pixels per tile
var MapTilesX   = 20;   // number of tile columns
var MapTilesY   = 20;   // number of tile rows

/** Logical pixel dimensions of the arena */
var MapDimensions = {
    w: MapTilesX * MapTileSize,   // 640
    h: MapTilesY * MapTileSize    // 640
};

/**
 * Arena layout:
 *   'X' = wall, '.' = floor, 'P' = spawn point (floor)
 */
var MapLayout = [
    'XXXXXXXXXXXXXXXXXXXX',
    'XP................PX',
    'X..................X',
    'X..XXX........XXX..X',
    'X..X............X..X',
    'X.......XXXX.......X',
    'X..................X',
    'X...X..........X...X',
    'X...X...X..X...X...X',
    'X.......X..X.......X',
    'X.......X..X.......X',
    'X...X...X..X...X...X',
    'X...X..........X...X',
    'X..................X',
    'X.......XXXX.......X',
    'X..X............X..X',
    'X..XXX........XXX..X',
    'X..................X',
    'XP................PX',
    'XXXXXXXXXXXXXXXXXXXX'
];

var MapData = new Array(MapTilesX * MapTilesY);
(function() {
    for (var y = 0; y < MapTilesY; y++) {
        for (var x = 0; x < MapTilesX; x++) {
            var c = MapLayout[y].charAt(x);
            MapData[y * MapTilesX + x] = (c === '.') ? ' ' : c;
        }
    }
})();

/**
 * Return the tile type at PIXEL position (pixelX, pixelY).
 */
function mapCellType(pixelX, pixelY) {
    var tx = Math.floor(pixelX / MapTileSize);
    var ty = Math.floor(pixelY / MapTileSize);
    if (tx < 0 || tx >= MapTilesX || ty < 0 || ty >= MapTilesY) return 'X';
    return MapData[ty * MapTilesX + tx];
}

/**
 * Return true when the tile under PIXEL position (pixelX, pixelY) is traversable.
 */
function mapCellIsFree(pixelX, pixelY) {
    var t = mapCellType(pixelX, pixelY);
    return (t === ' ' || t === 'P' || t === 'U');
}

/**
 * Return true when a square of half size <r> around (cx, cy) is free of walls.
 */
function mapAreaIsFree(cx, cy, r) {
    return mapCellIsFree(cx - r, cy - r) && mapCellIsFree(cx + r, cy - r)
        && mapCellIsFree(cx - r, cy + r) && mapCellIsFree(cx + r, cy + r);
}

/**
 * Set the tile under PIXEL position (pixelX, pixelY) to type <t>.
 */
function mapCellSet(pixelX, pixelY, t) {
    var tx = Math.floor(pixelX / MapTileSize);
    var ty = Math.floor(pixelY / MapTileSize);
    if (tx >= 0 && tx < MapTilesX && ty >= 0 && ty < MapTilesY) {
        MapData[ty * MapTilesX + tx] = t;
    }
}

function _isWall(x, y) {
    if (x < 0 || y < 0 || x >= MapTilesX || y >= MapTilesY) return true;
    return MapData[y * MapTilesX + x] === 'X';
}

/**
 * Inherit from EntityClass.
 */
MapClass.prototype = new EntityClass();
MapClass.constructor = MapClass;

/**
 * MapClass constructor.
 */
function MapClass() {
    this._p2pComm = null;
    this._cache = null;         // offscreen canvas with floor + walls
    this._cacheScale = 0;

    // Collect spawn points (pixel top-left coordinates of the tile)
    this._spawnPoints = [];
    for (var my = 0; my < MapTilesY; my++) {
        for (var mx = 0; mx < MapTilesX; mx++) {
            if (MapData[my * MapTilesX + mx] === 'P') {
                this._spawnPoints.push([mx * MapTileSize, my * MapTileSize]);
            }
        }
    }
}

/**
 * Set the P2PCommClass reference and register the upgrade-message handler.
 */
MapClass.prototype.setP2PComm = function(p2pCommRef) {
    this._p2pComm = p2pCommRef;
    this._p2pComm.setMsgHandler(MsgTypePlayerUpgrade, this, this.receivedUpgradeMsg);
};

/**
 * Return the array of spawn points.
 */
MapClass.prototype.getSpawnPoints = function() {
    return this._spawnPoints;
};

/**
 * Render floor and walls into an offscreen canvas at the view's scale.
 */
MapClass.prototype._renderCache = function(scale) {
    var c = document.createElement('canvas');
    c.width = Math.round(MapDimensions.w * scale);
    c.height = Math.round(MapDimensions.h * scale);
    var ctx = c.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    var T = MapTileSize;
    var x, y;

    // floor: subtle checker pattern
    for (y = 0; y < MapTilesY; y++) {
        for (x = 0; x < MapTilesX; x++) {
            ctx.fillStyle = ((x + y) % 2 === 0) ? '#16202b' : '#18232f';
            ctx.fillRect(x * T, y * T, T, T);
        }
    }

    // floor: grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (x = 0; x <= MapTilesX; x++) { ctx.moveTo(x * T + 0.5, 0); ctx.lineTo(x * T + 0.5, MapDimensions.h); }
    for (y = 0; y <= MapTilesY; y++) { ctx.moveTo(0, y * T + 0.5); ctx.lineTo(MapDimensions.w, y * T + 0.5); }
    ctx.stroke();

    // spawn pads
    for (var i = 0; i < this._spawnPoints.length; i++) {
        var sp = this._spawnPoints[i];
        ctx.strokeStyle = 'rgba(120, 200, 255, 0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sp[0] + T / 2, sp[1] + T / 2, 12, 0, Math.PI * 2);
        ctx.stroke();
    }

    // wall shadows (cast to the bottom right)
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (y = 0; y < MapTilesY; y++) {
        for (x = 0; x < MapTilesX; x++) {
            if (_isWall(x, y)) ctx.fillRect(x * T + 5, y * T + 5, T, T);
        }
    }

    // walls
    for (y = 0; y < MapTilesY; y++) {
        for (x = 0; x < MapTilesX; x++) {
            if (!_isWall(x, y)) continue;

            var border = (x === 0 || y === 0 || x === MapTilesX - 1 || y === MapTilesY - 1);
            var px = x * T, py = y * T;

            // body
            var g = ctx.createLinearGradient(px, py, px, py + T);
            if (border) {
                g.addColorStop(0, '#2c3644');
                g.addColorStop(1, '#222a35');
            } else {
                g.addColorStop(0, '#4a5a6e');
                g.addColorStop(1, '#3a4757');
            }
            ctx.fillStyle = g;
            ctx.fillRect(px, py, T, T);

            // bevel: light on exposed top/left edges, dark on bottom/right edges
            ctx.fillStyle = border ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.16)';
            if (!_isWall(x, y - 1)) ctx.fillRect(px, py, T, 3);
            if (!_isWall(x - 1, y)) ctx.fillRect(px, py, 3, T);
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            if (!_isWall(x, y + 1)) ctx.fillRect(px, py + T - 3, T, 3);
            if (!_isWall(x + 1, y)) ctx.fillRect(px + T - 3, py, 3, T);

            // rivets on inner walls
            if (!border) {
                ctx.fillStyle = 'rgba(0,0,0,0.25)';
                ctx.fillRect(px + 7, py + 7, 3, 3);
                ctx.fillRect(px + T - 10, py + 7, 3, 3);
                ctx.fillRect(px + 7, py + T - 10, 3, 3);
                ctx.fillRect(px + T - 10, py + T - 10, 3, 3);
            }
        }
    }

    // vignette
    var v = ctx.createRadialGradient(MapDimensions.w / 2, MapDimensions.h / 2, MapDimensions.w * 0.3,
                                     MapDimensions.w / 2, MapDimensions.h / 2, MapDimensions.w * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, MapDimensions.w, MapDimensions.h);

    this._cache = c;
    this._cacheScale = scale;
};

/**
 * Draw the arena.
 */
MapClass.prototype.draw = function() {
    var view = this._view;
    if (!this._cache || this._cacheScale !== view.scale) {
        this._renderCache(view.scale);
    }

    view._ctx.drawImage(this._cache, 0, 0, MapDimensions.w, MapDimensions.h);

    // dynamic tiles (upgrades)
    for (var my = 0; my < MapTilesY; my++) {
        for (var mx = 0; mx < MapTilesX; mx++) {
            if (MapData[my * MapTilesX + mx] === 'U') {
                view.drawUpgradeItem(mx, my, 6, '#ffd84a');
            }
        }
    }
};

/**
 * P2P handler for MsgTypePlayerUpgrade - mark a tile as an upgrade item.
 */
MapClass.prototype.receivedUpgradeMsg = function(conn, msg) {
    mapCellSet(msg.pos[0], msg.pos[1], 'U');
};
