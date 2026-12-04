/**
 * P2P-Tanks sound effects, synthesized with the Web Audio API
 * (no audio files needed). Browsers only allow audio after a user gesture,
 * so the audio context is created/resumed on the first tap or key press.
 */

var Sound = {
    _ctx: null,
    _master: null,
    _noise: null,
    muted: false,

    init: function() {
        try {
            this.muted = window.localStorage.getItem('tanks_muted') === '1';
        } catch (e) {}

        var unlock = function() { Sound._ensure(); };
        ['pointerdown', 'keydown', 'touchend'].forEach(function(ev) {
            document.addEventListener(ev, unlock, {capture: true, passive: true});
        });
    },

    _ensure: function() {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!this._ctx) {
            this._ctx = new AC();
            this._master = this._ctx.createGain();
            this._master.gain.value = this.muted ? 0 : 0.5;
            this._master.connect(this._ctx.destination);

            // one second of white noise, reused by all noisy sounds
            var len = this._ctx.sampleRate;
            this._noise = this._ctx.createBuffer(1, len, this._ctx.sampleRate);
            var d = this._noise.getChannelData(0);
            for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        }
        if (this._ctx.state === 'suspended') this._ctx.resume();
        return this._ctx;
    },

    setMuted: function(m) {
        this.muted = m;
        try { window.localStorage.setItem('tanks_muted', m ? '1' : '0'); } catch (e) {}
        if (this._master) this._master.gain.value = m ? 0 : 0.5;
    },

    _osc: function(type, f0, f1, dur, vol, delay) {
        var c = this._ctx, t = c.currentTime + (delay || 0);
        var o = c.createOscillator(), g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this._master);
        o.start(t); o.stop(t + dur + 0.02);
    },

    _noiseBurst: function(filterType, f0, f1, dur, vol) {
        var c = this._ctx, t = c.currentTime;
        var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = this._noise;
        f.type = filterType;
        f.frequency.setValueAtTime(f0, t);
        if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(this._master);
        s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    },

    /**
     * Play the sound <name>: shoot, hit, explode, wall, beep, go, win.
     */
    play: function(name) {
        if (this.muted || !this._ctx || this._ctx.state !== 'running') return;
        try {
            switch (name) {
                case 'shoot':
                    this._noiseBurst('bandpass', 1800, 400, 0.12, 0.5);
                    this._osc('square', 180, 60, 0.1, 0.12);
                    break;
                case 'hit':
                    this._noiseBurst('lowpass', 2500, 300, 0.18, 0.6);
                    this._osc('sine', 150, 50, 0.2, 0.5);
                    break;
                case 'explode':
                    this._noiseBurst('lowpass', 1600, 60, 0.9, 0.9);
                    this._osc('sine', 90, 30, 0.6, 0.6);
                    break;
                case 'wall':
                    this._noiseBurst('highpass', 3000, 3000, 0.04, 0.15);
                    break;
                case 'beep':
                    this._osc('sine', 660, 660, 0.15, 0.25);
                    break;
                case 'go':
                    this._osc('sine', 990, 990, 0.35, 0.3);
                    this._osc('sine', 1320, 1320, 0.35, 0.15);
                    break;
                case 'win':
                    this._osc('triangle', 523, 523, 0.18, 0.3, 0);
                    this._osc('triangle', 659, 659, 0.18, 0.3, 0.16);
                    this._osc('triangle', 784, 784, 0.4, 0.3, 0.32);
                    break;
            }
        } catch (e) {}
    }
};

Sound.init();
