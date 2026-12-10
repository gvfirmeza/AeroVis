/*
 * Synthetic signal: slowly changing waves, no beat. It doesn't listen to anything,
 * it just brings the shapes to life with a wave-like rhythm instead of a thumping one.
 */
(function (AV) {
  'use strict';

  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // smooth 1D value noise, 0..1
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
      this.dt = 1 / 60;
      this.bass = 0.5;
      this.mid = 0.5;
      this.treb = 0.5;
      this.beat = 0.5;
      this.energy = 0.7;
      this.seed = Math.random() * 500;
      this.ph = [0, 1.3, 2.1, 4.4, 0.7];
    }

    update(dt, intensity = 1) {
      this.t += dt;
      this.dt = dt;
      const t = this.t + this.seed;

      // slow "breathing" instead of a beat
      const swell = vnoise(t * 0.16);
      this.beat = swell;
      const energy = (0.55 + 0.45 * vnoise(t * 0.045 + 7.3)) * intensity;
      this.energy = energy;

      // oscillators whose frequency and strength drift slowly
      const f = [
        1.2 + 1.3 * vnoise(t * 0.05 + 1),
        2.5 + 2.5 * vnoise(t * 0.04 + 2),
        5 + 5 * vnoise(t * 0.035 + 3),
        11 + 8 * vnoise(t * 0.03 + 4),
      ];
      const a = [
        0.6 * (0.5 + 0.5 * vnoise(t * 0.09 + 11)),
        0.4 * (0.3 + 0.7 * vnoise(t * 0.08 + 12)),
        0.22 * (0.2 + 0.8 * vnoise(t * 0.07 + 13)),
        0.1 * (0.2 + 0.8 * vnoise(t * 0.06 + 14)),
      ];
      const sp = [0.35, -0.55, 0.8, -1.1];
      for (let k = 0; k < 4; k++) this.ph[k] += dt * sp[k] * (0.7 + 0.6 * vnoise(t * 0.03 + k * 7));

      const n = this.n;
      const w = this.wave;
      for (let i = 0; i < n; i++) {
        const x = i / n;
        let v = 0;
        for (let k = 0; k < 4; k++) v += a[k] * Math.sin(6.2832 * f[k] * x + this.ph[k]);
        // fine texture that drifts slowly (nothing random per frame)
        v += 0.12 * (vnoise(x * 14 + t * 0.6) - 0.5);
        w[i] = Math.tanh(v * energy * 1.3);
      }

      // spectrum: soft hills that change slowly
      const b = this.bands;
      const s = this.spec;
      let bass = 0, mid = 0, treb = 0;
      for (let i = 0; i < b; i++) {
        const x = i / (b - 1);
        let v = (0.65 * Math.pow(1 - x, 0.8) + 0.18) * (0.35 + 0.65 * vnoise(t * 0.35 + i * 0.33));
        v *= energy * (0.8 + 0.4 * swell);
        v = Math.min(1, v);
        s[i] += (v - s[i]) * Math.min(1, dt * 3);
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
