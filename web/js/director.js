/*
 * Director: picks the current preset, morphs between presets and runs
 * Alchemy mode (switches by itself, sometimes blending two presets).
 */
(function (AV) {
  'use strict';

  const NUM_KEYS = ['zoom', 'zoomBeat', 'rot', 'rotWobble', 'swirl', 'ripAmp', 'ripFreq', 'ripSpeed',
    'decay', 'hue', 'blur', 'hole', 'noise', 'fade', 'waveX', 'waveY', 'driftX', 'driftY', 'wander',
    'flow', 'flowScale', 'flowSpeed', 'soft', 'edgeGlow', 'edgeWidth', 'fog', 'fogScale', 'fogSpeed',
    'core', 'coreSize', 'coreRays'];

  function fullWarp(w) {
    return Object.assign({}, AV.WARP_DEFAULT, w);
  }

  function smooth(x) {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  }

  class Director {
    constructor() {
      this.list = AV.PRESETS;
      this.cur = null;
      this.prev = null;
      this.mixT = 1;
      this.transDur = 3.5;
      this.timer = 0;
      this.index = 0;
      this.onChange = null;
      this.palA = new Uint8Array(256 * 4);
      this.palB = new Uint8Array(256 * 4);
    }

    _instance(p) {
      return { preset: p, warp: fullWarp(p.warp), states: p.layers.map(() => ({})) };
    }

    set(p, instant = false) {
      if (typeof p === 'string') p = this.list.find((x) => x.id === p) || this.list[0];
      const idx = this.list.indexOf(p);
      if (idx >= 0) this.index = idx;
      this.prev = (instant || !this.cur) ? null : this.cur;
      this.cur = this._instance(p);
      this.mixT = (instant || !this.prev) ? 1 : 0;
      this.timer = 0;
      if (this.onChange) this.onChange(p);
    }

    // filter: limits next/previous and Alchemy to some visuals (set by the skin)
    // autoPack: while switching by itself, only visuals of that pack (set by the skin)
    _ok(p) { return (!this.filter || this.filter(p)) && (!this._auto || !this.autoPack || p.pack === this.autoPack); }

    step(dir) {
      const n = this.list.length;
      let i = this.index;
      for (let k = 0; k < n; k++) {
        i = (i + dir + n) % n;
        if (this._ok(this.list[i])) break;
      }
      this.index = i;
      this.set(this.list[i]);
    }

    alchemy() {
      const pool = this.list.filter((p) => this._ok(p) && (!this.cur || p.id !== this.cur.preset.id));
      const a = pool[Math.floor(Math.random() * pool.length)];
      if (!a) return;
      if (Math.random() < 0.35 && !a.scene && !this.filter) {
        // blend: motion from one, shapes from another
        const others = this.list.filter((p) => p !== a && !p.scene);
        const b = others[Math.floor(Math.random() * others.length)];
        if (b) {
          this.set({
            id: 'alq-' + a.id + '-' + b.id,
            name: a.name + ' × ' + b.name,
            pack: 'alchemy',
            hybrid: true,
            warp: b.warp,
            layers: a.layers,
            pal: b.pal || a.pal,
          });
          return;
        }
      }
      this.set(a);
    }

    update(dt, cfg) {
      if (this.mixT < 1) this.mixT = Math.min(1, this.mixT + dt / this.transDur);
      if (this.mixT >= 1) this.prev = null;
      if (cfg.auto) {
        this.timer += dt;
        if (this.timer >= cfg.interval) {
          this._auto = true;
          if (cfg.shuffle) this.alchemy();
          else this.step(1);
          this._auto = false;
          this.timer = 0;
        }
      }
    }

    get mix() {
      return smooth(this.mixT);
    }

    /* this frame's warp, blended and scaled for the time step k (= dt*60) */
    warp(t, sig, k) {
      const m = this.mix;
      const A = this.prev ? this.prev.warp : null;
      const B = this.cur.warp;
      const w = {};
      for (const key of NUM_KEYS) w[key] = A ? A[key] + (B[key] - A[key]) * m : B[key];
      w.tint = A ? A.tint.map((v, i) => v + (B.tint[i] - v) * m) : B.tint.slice();
      w.mirror = A && m < 0.5 ? A.mirror : B.mirror;
      w.edge = A && m < 0.5 ? A.edge : B.edge;

      const zoom = w.zoom + w.zoomBeat * sig.beat;
      const rot = w.rot + w.rotWobble * Math.sin(t * 0.31);
      return {
        zoom: Math.pow(zoom, k),
        rot: rot * k,
        swirl: w.swirl * k,
        ripAmp: w.ripAmp * k,
        ripFreq: w.ripFreq,
        ripSpeed: w.ripSpeed,
        decay: Math.pow(w.decay, k),
        hue: w.hue * k,
        blur: w.blur * k,
        mirror: w.mirror,
        hole: w.hole,
        noise: w.noise * k,
        edge: w.edge,
        fade: w.fade * k,
        waveX: w.waveX * k,
        waveY: w.waveY * k,
        flow: w.flow * k,
        flowScale: w.flowScale,
        flowSpeed: w.flowSpeed,
        soft: 1 - Math.pow(1 - Math.min(0.95, w.soft), k),
        edgeGlow: w.edgeGlow * k,
        edgeWidth: w.edgeWidth,
        fog: w.fog * k,
        fogScale: w.fogScale,
        fogSpeed: w.fogSpeed,
        core: w.core * k,
        coreSize: w.coreSize,
        coreRays: w.coreRays,
        driftX: w.driftX * k,
        driftY: w.driftY * k,
        cx: Math.sin(t * 0.23) * w.wander,
        cy: Math.cos(t * 0.17) * w.wander,
        tint: w.tint.map((v) => Math.pow(v, k)),
      };
    }

    /* palette at time t, blended with the previous preset's during a transition.
       Returns how much the palette should tint the image (0 = original colors). */
    palette(t) {
      const m = this.mix;
      const A = this.prev ? this.prev.preset.pal : null;
      const B = this.cur.preset.pal;
      if (B) AV.buildPal(B, t, this.palB);
      if (A) AV.buildPal(A, t, this.palA);
      if (A && !B) this.palB.set(this.palA);
      if (A && B && m < 1) {
        const a = this.palA, b = this.palB;
        for (let i = 0; i < b.length; i++) b[i] = a[i] + (b[i] - a[i]) * m;
      }
      if (!this.prev) return B ? 1 : 0;
      return (A ? 1 - m : 0) + (B ? m : 0);
    }

    /* Head Unit scenes of this frame: [{canvas, w}] for the engine */
    scenes(t, dt) {
      const out = [];
      const m = this.mix;
      const add = (inst, w) => {
        if (!inst || !inst.preset.scene || w <= 0.001 || !AV.Scenes) return;
        const canvas = AV.Scenes.render(inst, t, dt);
        if (canvas) out.push({ canvas, w });
      };
      if (this.prev && m < 1) add(this.prev, 1 - m);
      add(this.cur, this.prev ? m : 1);
      return out;
    }

    draw(g, asp, sig, t, intensity) {
      const m = this.mix;
      if (this.prev && m < 1) this._drawInst(this.prev, g, asp, sig, t, (1 - m) * intensity);
      this._drawInst(this.cur, g, asp, sig, t, m * intensity);
    }

    _drawInst(inst, g, asp, sig, t, w) {
      if (w <= 0.001) return;
      const layers = inst.preset.layers;
      for (let i = 0; i < layers.length; i++) {
        const L = layers[i];
        const fn = AV.LAYERS[L.type];
        if (fn) fn(g, asp, sig, t, L, w, inst.states[i]);
      }
    }
  }

  AV.Director = Director;
})(window.AV = window.AV || {});
