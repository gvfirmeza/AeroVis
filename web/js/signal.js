/*
 * Sinal sintético: gera uma "música falsa" (forma de onda + espectro) pra
 * alimentar os visuais. Não escuta nada de verdade; só dá ritmo e vida às
 * ondas, igual o WMP tocando sozinho.
 */
(function (AV) {
  'use strict';

  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // value noise 1D suave, 0..1
  function vnoise(x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return hash(i) * (1 - u) + hash(i + 1) * u;
  }

  class Signal {
    constructor(samples = 256, bands = 48) {
      this.n = samples;
      this.bands = bands;
      this.wave = new Float32Array(samples);
      this.spec = new Float32Array(bands);
      this.t = 0;
      this.phase = 0;
      this.frame = 0;
      this.bass = 0;
      this.mid = 0;
      this.treb = 0;
      this.beat = 0;
      this.energy = 0.7;
      this.seed = Math.random() * 1000;
    }

    update(dt, intensity = 1) {
      this.t += dt;
      this.frame++;
      const t = this.t + this.seed;

      // andamento passeia devagar entre ~96 e ~128 bpm
      const bpm = 96 + 32 * vnoise(t * 0.013);
      this.phase += dt * bpm / 60;
      const ph = this.phase;
      const beatIdx = Math.floor(ph);
      const f = ph - beatIdx;

      // "seções" da música: momentos calmos e momentos cheios
      const energy = (0.4 + 0.6 * vnoise(t * 0.045 + 7.3)) * intensity;
      this.energy = energy;

      const kick = Math.exp(-f * 7) * (0.65 + 0.35 * hash(beatIdx));
      const snare = (beatIdx % 2 === 1) ? Math.exp(-f * 9) : 0;
      const off = (ph + 0.5) % 1;
      const hat = Math.exp(-off * 14);
      this.beat = kick * energy;

      // ---- forma de onda (osciloscópio) ----
      const n = this.n;
      const w = this.wave;
      const o1 = 1.5 + 2.5 * vnoise(t * 0.21 + 1);
      const o2 = 3 + 5 * vnoise(t * 0.17 + 2);
      const o3 = 7 + 9 * vnoise(t * 0.13 + 3);
      const o4 = 17 + 20 * vnoise(t * 0.11 + 4);
      const a1 = 0.55 + 0.45 * kick;
      const a2 = 0.35 * (0.5 + vnoise(t * 0.3 + 5));
      const a3 = 0.22 * (0.4 + snare + vnoise(t * 0.4 + 6) * 0.6);
      const a4 = 0.12 * (0.3 + hat);
      const noiseAmp = 0.22 * (0.25 + hat * 0.8 + snare * 0.8);
      const fr = this.frame * 13.37;
      for (let i = 0; i < n; i++) {
        const x = i / n;
        let v = a1 * Math.sin(6.2832 * (o1 * x + t * 0.9))
          + a2 * Math.sin(6.2832 * (o2 * x - t * 1.7) + 1.3)
          + a3 * Math.sin(6.2832 * (o3 * x + t * 2.3) + 2.1)
          + a4 * Math.sin(6.2832 * (o4 * x - t * 3.1) + 0.7)
          + noiseAmp * (hash(i * 0.731 + fr) - 0.5) * 2;
        v *= energy * 0.75;
        w[i] = Math.tanh(v * 1.4);
      }

      // ---- espectro (barras) ----
      const b = this.bands;
      const s = this.spec;
      let bass = 0, mid = 0, treb = 0;
      for (let i = 0; i < b; i++) {
        const x = i / (b - 1);
        let v = (0.7 * Math.pow(1 - x, 0.9) + 0.12) * (0.3 + 0.7 * vnoise(t * 2.4 + i * 1.73));
        v += kick * Math.max(0, 1 - x * 4) * 0.75;
        v += snare * Math.exp(-((x - 0.45) * (x - 0.45)) / 0.02) * 0.45;
        v += hat * Math.max(0, (x - 0.6) * 2) * 0.45;
        v *= energy;
        v = Math.min(1, v);
        // ataque rápido, queda lenta
        s[i] = v > s[i] ? v : s[i] - (s[i] - v) * Math.min(1, dt * 6);
        if (x < 0.15) bass += s[i];
        else if (x < 0.55) mid += s[i];
        else treb += s[i];
      }
      this.bass = bass / Math.max(1, Math.round(b * 0.15));
      this.mid = mid / Math.max(1, Math.round(b * 0.4));
      this.treb = treb / Math.max(1, Math.round(b * 0.45));
    }
  }

  AV.Signal = Signal;
  AV.hash = hash;
  AV.vnoise = vnoise;
})(window.AV = window.AV || {});
