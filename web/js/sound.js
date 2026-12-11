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

  // pitch slide, for the deeper synth sounds of the Xbox skin
  function sweep(f0, f1, start, dur, vol, type = 'sine') {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  // one set of sounds per skin; skins without a set use 'aero'
  const SETS = {
    aero: {
      move() { tone(2400, 0, 0.04, 0.025); },
      select() {
        tone(880, 0, 0.12, 0.05);
        tone(1320, 0.03, 0.16, 0.04);
      },
      open() { [659, 880, 1175, 1568].forEach((f, i) => tone(f, i * 0.045, 0.25, 0.035)); },
      close() { [1175, 880, 659].forEach((f, i) => tone(f, i * 0.04, 0.18, 0.03)); },
    },
    xbox: {
      move() { sweep(620, 380, 0, 0.09, 0.05); },
      select() {
        sweep(220, 660, 0, 0.16, 0.06, 'triangle');
        sweep(440, 1320, 0.05, 0.18, 0.025);
      },
      open() {
        sweep(90, 420, 0, 0.55, 0.07, 'triangle');
        sweep(180, 840, 0.08, 0.5, 0.03);
      },
      close() { sweep(520, 110, 0, 0.4, 0.06, 'triangle'); },
    },
    // car stereo: short square-wave key beeps
    deck: {
      move() { tone(1900, 0, 0.035, 0.018, 'square'); },
      select() { tone(2350, 0, 0.07, 0.025, 'square'); },
      open() {
        tone(1560, 0, 0.06, 0.022, 'square');
        tone(2340, 0.08, 0.09, 0.022, 'square');
      },
      close() {
        tone(2340, 0, 0.06, 0.022, 'square');
        tone(1560, 0.08, 0.09, 0.022, 'square');
      },
    },
  };

  const play = (name) => {
    if (!AV.Settings.values.sounds) return;
    const id = AV.UI && AV.UI.skin && AV.UI.skin.sound;
    (SETS[id] || SETS.aero)[name]();
  };

  const Sound = {
    move() { play('move'); },
    select() { play('select'); },
    open() { play('open'); },
    close() { play('close'); },
  };

  AV.Sound = Sound;
})(window.AV = window.AV || {});
