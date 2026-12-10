/* Interface sounds, synthesized on the fly (nothing copied from Windows). */
(function (AV) {
  'use strict';

  let ctx = null;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, vol, type = 'sine') {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  const Sound = {
    enabled: () => AV.Settings.values.sounds,
    move() { if (this.enabled()) tone(2400, 0, 0.04, 0.025); },
    select() {
      if (!this.enabled()) return;
      tone(880, 0, 0.12, 0.05);
      tone(1320, 0.03, 0.16, 0.04);
    },
    open() {
      if (!this.enabled()) return;
      [659, 880, 1175, 1568].forEach((f, i) => tone(f, i * 0.045, 0.25, 0.035));
    },
    close() {
      if (!this.enabled()) return;
      [1175, 880, 659].forEach((f, i) => tone(f, i * 0.04, 0.18, 0.03));
    },
  };

  AV.Sound = Sound;
})(window.AV = window.AV || {});
