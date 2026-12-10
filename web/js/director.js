/*
 * Diretor: escolhe o preset atual, faz a transição (morph) entre presets e
 * cuida do modo Alquimia (troca sozinho, às vezes misturando dois presets).
 */
(function (AV) {
  'use strict';

  const NUM_KEYS = ['zoom', 'zoomBeat', 'rot', 'rotWobble', 'swirl', 'ripAmp', 'ripFreq', 'ripSpeed',
    'decay', 'hue', 'blur', 'hole', 'noise', 'fade', 'waveX', 'waveY', 'driftX', 'driftY', 'wander'];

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

    step(dir) {
      const n = this.list.length;
      this.index = (this.index + dir + n) % n;
      this.set(this.list[this.index]);
    }

    alchemy() {
      const pool = this.list.filter((p) => !this.cur || p.id !== this.cur.preset.id);
      const a = pool[Math.floor(Math.random() * pool.length)];
      if (Math.random() < 0.35) {
        // mistura: movimento de um, formas de outro
        const others = this.list.filter((p) => p !== a && p.warp.decay > 0.5);
        const b = others[Math.floor(Math.random() * others.length)];
        if (a.warp.decay > 0.5 && b) {
          this.set({
            id: 'alq-' + a.id + '-' + b.id,
            name: a.name + ' × ' + b.name,
            pack: 'alquimia',
            hybrid: true,
            warp: b.warp,
            layers: a.layers,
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
          if (cfg.shuffle) this.alchemy();
          else this.step(1);
        }
      }
    }

    get mix() {
      return smooth(this.mixT);
    }

    /* warp do frame, misturado e ajustado pro passo de tempo k (= dt*60) */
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
        driftX: w.driftX * k,
        driftY: w.driftY * k,
        cx: Math.sin(t * 0.23) * w.wander,
        cy: Math.cos(t * 0.17) * w.wander,
        tint: w.tint.map((v) => Math.pow(v, k)),
      };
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
