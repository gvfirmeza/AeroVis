/*
 * The OEL display of the Car Stereo skin: draws the car stereo clips (clips.js) on a
 * 256×144 canvas, with the head unit's read-out (track, clock, level, channel) in a
 * 5×7 dot-matrix font around them. The engine adds this canvas to the picture, and the
 * Car Stereo skin shows every pixel as one round dot.
 */
(function (AV) {
  'use strict';

  const W = 256, H = 144;

  const gray = (v) => {
    const c = Math.round(Math.max(0, Math.min(1, v)) * 255);
    return `rgb(${c},${c},${c})`;
  };

  // ---------------- 5×7 dot-matrix font, like the character displays of the era ----------------
  const GLYPHS = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
    D: [28, 18, 17, 17, 17, 18, 28], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
    G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
    J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
    P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
    S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
    3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
    6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
    9: [14, 17, 17, 15, 1, 2, 12],
    ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12], ',': [0, 0, 0, 0, 12, 4, 8],
    ':': [0, 12, 12, 0, 12, 12, 0], '-': [0, 0, 0, 14, 0, 0, 0], "'": [12, 4, 8, 0, 0, 0, 0],
    '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4], '/': [0, 1, 2, 4, 8, 16, 0],
    '&': [12, 18, 20, 8, 21, 18, 13], '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8],
    '+': [0, 4, 4, 31, 4, 4, 0], '#': [10, 10, 31, 10, 31, 10, 10], '"': [10, 10, 10, 0, 0, 0, 0],
    '_': [0, 0, 0, 0, 0, 0, 31], '=': [0, 0, 31, 0, 31, 0, 0], '>': [8, 4, 2, 1, 2, 4, 8],
    '<': [2, 4, 8, 16, 8, 4, 2], '*': [0, 4, 21, 14, 21, 4, 0], '%': [24, 25, 2, 4, 8, 19, 3],
    '▶': [16, 24, 28, 30, 28, 24, 16], '‖': [0, 27, 27, 27, 27, 27, 0],
  };

  function clean(txt) {
    return String(txt || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  }

  function textWidth(txt, sc = 1) { return clean(txt).length * 6 * sc; }

  // draws text in dots; x0..x1 clips it (for scrolling text)
  function dotText(g, txt, x, y, sc = 1, v = 1, x0 = 0, x1 = W) {
    g.fillStyle = gray(v);
    for (const ch of clean(txt)) {
      const gl = GLYPHS[ch] || GLYPHS['?'];
      if (x + 5 * sc >= x0 && x <= x1) {
        for (let r = 0; r < 7; r++) {
          const bits = gl[r];
          if (!bits) continue;
          for (let c = 0; c < 5; c++) {
            if (!(bits & (16 >> c))) continue;
            const px = x + c * sc;
            if (px < x0 || px + sc > x1) continue;
            g.fillRect(px, y + r * sc, sc, sc);
          }
        }
      }
      x += 6 * sc;
    }
    return x;
  }

  // text that scrolls when it doesn't fit
  function marquee(g, txt, x0, x1, y, sc, v, t) {
    const w = textWidth(txt, sc);
    if (w <= x1 - x0) { dotText(g, txt, x0, y, sc, v, x0, x1); return; }
    const gap = 40;
    const off = (t * 22) % (w + gap);
    dotText(g, txt, x0 - off, y, sc, v, x0, x1);
    dotText(g, txt, x0 - off + w + gap, y, sc, v, x0, x1);
  }

  // a fake stereo level, smooth and bouncy
  function level(t, ch) {
    const b = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.02 + ch * 0.4)), 6);
    return Math.min(1, 0.35 + 0.25 * Math.sin(t * 2.3 + ch) + 0.12 * Math.sin(t * 7.1 + ch * 2) + 0.35 * b);
  }

  /*
   * The original OEL clips (clips.js), shown big in the middle of the display. On the
   * Car Stereo skin, the strips above and below become the head unit's own read-out:
   * track, clock, level meters and channel.
   */
  function drawClip(g, t, inst) {
    const p = inst.preset;
    const c = AV.Clips && AV.Clips.get(p.clip);
    if (!c && AV.Clips) AV.Clips.load(p.clip);
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    const deck = !!(AV.UI && AV.UI.skin && AV.UI.skin.dots);
    const meter = p.meter;
    if (c && c.strip && Scenes.thumb) {
      // menu thumbnail: the picture alone, filling the card
      const f = Math.floor(c.frames / 3);
      const k = H / c.h;
      const sw = Math.min(c.w, W / k);
      g.drawImage(c.strip, (c.w - sw) / 2, f * c.h, sw, c.h, (W - sw * k) / 2, 0, sw * k, H);
      return;
    }
    if (c && c.strip) {
      const f = Math.floor(t * (p.fps || 16)) % c.frames;
      // the 256-wide clips fill the display's width; smaller ones are scaled up by whole steps
      const sc = meter ? Math.max(1, Math.floor(Math.min(W / c.w, (H - 8) / c.h))) : (c.w <= 128 ? 2 : 1);
      const w = c.w * sc, h = c.h * sc;
      const x = Math.round((W - w) / 2);
      const y = meter ? Math.round((H - h) / 2) : 40 + Math.round((64 - h) / 2);
      g.drawImage(c.strip, 0, f * c.h, c.w, c.h, x, y, w, h);
      if (p.still) {
        // a still picture: a slow glint sweeps across it, like light on the glass
        const gx = ((t * 40) % (W + 120)) - 60;
        g.save();
        g.globalCompositeOperation = 'lighter';
        const gr = g.createLinearGradient(gx - 30, 0, gx + 30, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.5, 'rgba(255,255,255,0.22)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, w, h);
        g.restore();
      }
    } else {
      const msg = c && c.error ? 'NO SIGNAL' : 'LOADING';
      const blink = c && c.error ? 1 : 0.5 + 0.5 * Math.sin(t * 6);
      dotText(g, msg, Math.round((W - textWidth(msg, 2)) / 2), 65, 2, blink);
      if (!c || c.loading) {
        for (let k = 0; k < 12; k++) {
          g.fillStyle = gray(((Math.floor(t * 12) - k) % 12 + 12) % 12 < 4 ? 1 : 0.15);
          g.fillRect(80 + k * 8, 86, 5, 2);
        }
      }
    }
    if (!deck || meter) return;

    // ---- the read-out around the picture ----
    const NP = AV.NowPlaying && AV.NowPlaying.state;
    const V = (AV.Settings && AV.Settings.values) || {};
    const clips = AV.PRESETS.filter((x) => x.clip);
    const ch = clips.indexOf(p) + 1;
    // top: track (or the name of the app), clock on the right
    let right = W - 6;
    if (V.clock) {
      const d = new Date();
      const hm = String(d.getHours()).padStart(2, '0') + (d.getSeconds() % 2 ? ' ' : ':') + String(d.getMinutes()).padStart(2, '0');
      right = W - 6 - textWidth(hm, 2);
      dotText(g, hm, right, 8, 2, 1);
      right -= 10;
    }
    if (NP && NP.title) {
      dotText(g, (NP.playing ? '▶' : '‖') + ' TRK', 6, 4, 1, 0.66);
      marquee(g, NP.title, 6, right, 14, 2, 1, t);
      marquee(g, NP.artist || '', 54, right, 4, 1, 0.66, t * 0.8);
    } else {
      dotText(g, 'AEROVIS', 6, 8, 2, 1);
      dotText(g, 'NO DISC', 6 + textWidth('AEROVIS', 2) + 10, 15, 1, 0.66);
    }
    // thin rules around the picture
    g.fillStyle = gray(0.34);
    for (let x = 6; x < W - 6; x += 2) { g.fillRect(x, 34, 1, 1); g.fillRect(x, 109, 1, 1); }
    // bottom: stereo level meters, channel and clip name
    for (let k = 0; k < 2; k++) {
      const y = 116 + k * 8;
      dotText(g, k ? 'R' : 'L', 6, y, 1, 0.66);
      const lv = Math.round(level(t, k) * 24);
      for (let s2 = 0; s2 < 24; s2++) {
        g.fillStyle = gray(s2 < lv ? (s2 > 19 ? 1 : 0.66) : 0.14);
        g.fillRect(14 + s2 * 4, y + 1, 3, 5);
      }
    }
    const label = 'CH ' + String(ch).padStart(2, '0');
    dotText(g, label, W - 6 - textWidth(label, 2), 116, 2, 1);
    const nx = W - 6 - textWidth(label, 2) - 8;
    const nw = textWidth(p.name);
    if (nw <= nx - 116) dotText(g, p.name, nx - nw, 123, 1, 0.66);
    else marquee(g, p.name, 116, nx, 123, 1, 0.66, t * 0.7);
  }

  /* Draws the display for one preset instance and returns its canvas. */
  const Scenes = {
    W, H,
    thumb: false,
    render(inst, t) {
      if (!inst.preset.clip) return null;
      let st = inst.scene;
      if (!st) {
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        st = inst.scene = { canvas: c, g: c.getContext('2d') };
        st.g.imageSmoothingEnabled = false;
      }
      drawClip(st.g, t, inst);
      return st.canvas;
    },
  };

  AV.Scenes = Scenes;
})(window.AV = window.AV || {});
