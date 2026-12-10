/*
 * Camadas (formas desenhadas a cada frame) + presets (combinação de warp e camadas).
 * Visuais originais, feitos no espírito dos visualizers do WMP da era XP/Vista.
 */
(function (AV) {
  'use strict';

  const TAU = Math.PI * 2;

  function hsv(h, s, v) {
    h = ((h % 1) + 1) % 1;
    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    switch (i % 6) {
      case 0: return [v, t, p];
      case 1: return [q, v, p];
      case 2: return [p, v, t];
      case 3: return [p, q, v];
      case 4: return [t, p, v];
      default: return [v, p, q];
    }
  }

  function colorOf(L, t, f = 0) {
    if (L.h !== undefined) {
      return hsv(L.h + t * (L.cyc || 0) + f * (L.hspan || 0), L.s === undefined ? 0.8 : L.s, L.v === undefined ? 1 : L.v);
    }
    return L.color || [1, 1, 1];
  }

  function alphaOf(L, s, w) {
    let a = (L.i === undefined ? 1 : L.i) * w;
    if (L.beatI) a *= (1 - L.beatI) + L.beatI * Math.min(1, s.beat * 1.6);
    if (L.pulse) a *= Math.pow(Math.min(1, s.beat * 1.5), L.pulse);
    return a;
  }

  function perPointColors(L, t, n) {
    if (!L.rainbow) return null;
    const c = new Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = L.rainbow === 'mirror' ? 1 - Math.abs(1 - 2 * i / n) : i / n;
      const rgb = hsv(L.h + t * (L.cyc || 0) + k * (L.hspan || 1), L.s === undefined ? 0.8 : L.s, L.v === undefined ? 1 : L.v);
      c[i * 3] = rgb[0]; c[i * 3 + 1] = rgb[1]; c[i * 3 + 2] = rgb[2];
    }
    return c;
  }

  function sampleWave(s, k) {
    const n = s.wave.length;
    return s.wave[Math.min(n - 1, Math.floor(k * n))];
  }

  function sampleSpec(s, k) {
    const b = s.spec.length;
    const x = Math.max(0, Math.min(1, k)) * (b - 1);
    const i = Math.floor(x);
    const f = x - i;
    return s.spec[i] * (1 - f) + s.spec[Math.min(b - 1, i + 1)] * f;
  }

  const LAYERS = {
    // osciloscópio circular
    ring(g, asp, s, t, L, w) {
      const N = L.pts || 128;
      const pts = new Array(N * 2);
      const w0 = sampleWave(s, 0), w1 = sampleWave(s, (N - 1) / N);
      const r0 = L.r * (1 + (L.beat || 0) * s.beat);
      const spin = t * (L.spin || 0);
      for (let i = 0; i < N; i++) {
        const k = i / N;
        const v = sampleWave(s, k) - (w1 - w0) * (i / (N - 1));
        const r = r0 + L.amp * v;
        const a = k * TAU + spin;
        pts[i * 2] = (L.x || 0) + Math.cos(a) * r * (L.sx || 1);
        pts[i * 2 + 1] = (L.y || 0) + Math.sin(a) * r * (L.sy || 1);
      }
      g.line(pts, L.width || 1.2, colorOf(L, t), alphaOf(L, s, w), L.hard || 0.7, true, perPointColors(L, t, N));
    },

    // osciloscópio XY (a "minhoca" nervosa no meio)
    lissajous(g, asp, s, t, L, w) {
      const N = L.pts || 200;
      const n = s.wave.length;
      const off = L.offset || 37;
      const pts = new Array(N * 2);
      const a = t * (L.spin || 0) + (L.angle || 0);
      const ca = Math.cos(a), sa = Math.sin(a);
      const sc = L.amp * (1 + (L.beat || 0) * s.beat);
      for (let i = 0; i < N; i++) {
        const idx = Math.floor(i / N * n);
        const x = s.wave[idx] * sc * (L.sx || 1);
        const y = s.wave[(idx + off) % n] * sc * (L.sy || 1);
        pts[i * 2] = (L.x || 0) + x * ca - y * sa;
        pts[i * 2 + 1] = (L.y || 0) + x * sa + y * ca;
      }
      g.line(pts, L.width || 1, colorOf(L, t), alphaOf(L, s, w), L.hard || 0.7, false, perPointColors(L, t, N));
    },

    // osciloscópio horizontal
    scope(g, asp, s, t, L, w) {
      const N = L.pts || 160;
      const pts = new Array(N * 2);
      const span = (L.span || 0.95) * asp;
      const phase = L.phase || 0;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1);
        let v = sampleWave(s, (k + phase) % 1) * L.amp;
        if (L.taper) v *= Math.pow(Math.sin(k * Math.PI), L.taper);
        const yy = (L.y || 0) + v + (L.bend ? Math.sin(k * TAU + t * L.bend) * 0.05 : 0);
        pts[i * 2] = -span + 2 * span * k;
        pts[i * 2 + 1] = yy;
      }
      g.line(pts, L.width || 1.2, colorOf(L, t), alphaOf(L, s, w), L.hard || 0.7, false, perPointColors(L, t, N));
    },

    // barras de espectro com tampinha de pico
    bars(g, asp, s, t, L, w, st) {
      const n = L.count || 32;
      const span = (L.span || 0.9) * asp;
      const base = L.y === undefined ? -0.85 : L.y;
      const maxH = L.h || 1.5;
      const slot = (2 * span) / n;
      const gap = slot * (L.gap === undefined ? 0.22 : L.gap);
      if (!st.peaks || st.peaks.length !== n) st.peaks = new Float32Array(n);
      const a = alphaOf(L, s, w);
      const cb = L.cBot || [0.1, 0.3, 1];
      const ct = L.cTop || [0.6, 0.9, 1];
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const v = Math.min(1, sampleSpec(s, k * 0.92) * (L.gain || 1.15));
        const hgt = Math.max(0.01, v * maxH);
        const x0 = -span + i * slot + gap * 0.5;
        const x1 = x0 + slot - gap;
        let top = ct;
        if (L.hueBars) top = hsv(L.hueBars + k * 0.5 + t * 0.03, 0.7, 1);
        const mixTop = [cb[0] + (top[0] - cb[0]) * v, cb[1] + (top[1] - cb[1]) * v, cb[2] + (top[2] - cb[2]) * v];
        g.rect(x0, base, x1, base + hgt, cb, mixTop, a);
        if (L.mirror) g.rect(x0, base - hgt * L.mirror, x1, base, mixTop, cb, a * 0.6);
        if (L.peaks !== false) {
          const p = st.peaks[i] = Math.max(st.peaks[i] - s.dt * 0.55, hgt);
          const ph = g.px * 2;
          const pc = L.cPeak || [1, 1, 1];
          g.rect(x0, base + p + ph, x1, base + p + ph * 2.5, pc, pc, a);
        }
      }
    },

    // raios saindo do centro
    spikes(g, asp, s, t, L, w) {
      const n = L.count || 48;
      const a = alphaOf(L, s, w);
      const spin = t * (L.spin || 0);
      const r0 = L.r || 0.1;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const sk = L.mirror === false ? k : 1 - Math.abs(1 - 2 * k);
        const v = sampleSpec(s, sk * 0.6);
        const ang = k * TAU + spin;
        const len = r0 + v * L.len;
        const c = L.rainbow ? hsv(L.h + k * (L.hspan || 1) + t * (L.cyc || 0), L.s || 0.8, 1) : colorOf(L, t);
        g.line([
          Math.cos(ang) * r0, Math.sin(ang) * r0,
          Math.cos(ang) * len, Math.sin(ang) * len,
        ], L.width || 1.2, c, a, L.hard || 0.7);
      }
    },

    // forma orgânica fechada (ameba)
    amoeba(g, asp, s, t, L, w) {
      const N = L.pts || 120;
      const pts = new Array(N * 2);
      const spin = t * (L.spin || 0);
      for (let i = 0; i < N; i++) {
        const k = i / N;
        const sk = 1 - Math.abs(1 - 2 * k);
        const v = sampleSpec(s, sk * 0.8);
        const wob = Math.sin(k * TAU * 3 + t * 1.3) * 0.03 + Math.sin(k * TAU * 5 - t * 0.9) * 0.02;
        const r = L.r * (1 + (L.beat || 0) * s.beat) + v * L.amp + wob;
        const ang = k * TAU + spin;
        pts[i * 2] = Math.cos(ang) * r;
        pts[i * 2 + 1] = Math.sin(ang) * r;
      }
      g.line(pts, L.width || 1.5, colorOf(L, t), alphaOf(L, s, w), L.hard || 0.7, true, perPointColors(L, t, N));
    },

    // bolhas de luz passeando
    blobs(g, asp, s, t, L, w) {
      const n = L.count || 5;
      const a = alphaOf(L, s, w);
      for (let j = 0; j < n; j++) {
        const f1 = 0.21 + j * 0.073, f2 = 0.17 + j * 0.051;
        const x = Math.sin(t * f1 * (L.speed || 1) + j * 1.7) * (L.rx || 0.6) * asp;
        const y = Math.cos(t * f2 * (L.speed || 1) + j * 2.3) * (L.ry || 0.6);
        const rad = L.size * (0.7 + 0.6 * s.bass) * (0.8 + 0.4 * Math.sin(t + j));
        g.blob(x, y, rad, colorOf(L, t, j / n), a, L.hard || 2.2);
      }
    },

    // brilho no centro
    glow(g, asp, s, t, L, w) {
      const rad = L.size * (1 + (L.beat || 0.5) * s.beat);
      g.blob(L.x || 0, L.y || 0, rad, colorOf(L, t), alphaOf(L, s, w), L.hard || 2.5);
    },

    // faíscas
    sparkles(g, asp, s, t, L, w) {
      const n = Math.round((L.count || 20) * (0.3 + s.treb));
      const a = alphaOf(L, s, w);
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * TAU;
        const r = (L.rMin || 0) + Math.random() * ((L.r || 1) - (L.rMin || 0));
        const x = L.full ? (Math.random() * 2 - 1) * asp : Math.cos(ang) * r;
        const y = L.full ? Math.random() * 2 - 1 : Math.sin(ang) * r;
        g.blob(x, y, L.size || 0.012, colorOf(L, t, Math.random()), a, 1.5);
      }
    },

    // polígono girando (vira túnel com o zoom)
    polygon(g, asp, s, t, L, w) {
      const n = L.sides || 4;
      const r = L.r * (1 + (L.beat || 0) * s.beat);
      const a0 = t * (L.spin || 0);
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = a0 + i / n * TAU;
        pts.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.line(pts, L.width || 1.5, colorOf(L, t), alphaOf(L, s, w), L.hard || 0.7, true);
    },

    // túnel: polígonos aninhados vindo do fundo
    tunnel(g, asp, s, t, L, w) {
      const n = L.count || 12;
      const sides = L.sides || 4;
      const ph = (t * (L.speed || 0.35)) % 1;
      const a = alphaOf(L, s, w);
      for (let j = 0; j < n; j++) {
        const z = (j + ph) / n;
        const r = (L.r || 0.04) * Math.exp(z * (L.depth || 4));
        const fadeIn = Math.min(1, z * 4);
        const rot = (L.twist || 0.35) * (j + ph) - t * (L.spin || 0.2);
        const pts = [];
        const wob = 1 + sampleWave(s, z) * 0.12;
        for (let i = 0; i < sides; i++) {
          const ang = rot + i / sides * TAU;
          pts.push(Math.cos(ang) * r * wob, Math.sin(ang) * r * wob);
        }
        g.line(pts, (L.width || 2) * (0.6 + z), colorOf(L, t, z), a * fadeIn, L.hard || 0.7, true);
      }
    },

    // teia: raios tortos do centro
    web(g, asp, s, t, L, w) {
      const n = L.count || 10;
      const a = alphaOf(L, s, w);
      const spin = t * (L.spin || 0);
      for (let i = 0; i < n; i++) {
        const base = i / n * TAU + spin;
        const pts = [];
        const segs = 8;
        for (let j = 0; j <= segs; j++) {
          const k = j / segs;
          const r = k * L.r * (0.7 + 0.5 * sampleSpec(s, i / n));
          const ang = base + sampleWave(s, (k * 0.5 + i / n) % 1) * 0.25 * k;
          pts.push(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        g.line(pts, L.width || 1, colorOf(L, t, i / n), a, L.hard || 0.7);
      }
    },
  };

  const WARP_DEFAULT = {
    zoom: 1, zoomBeat: 0, rot: 0, rotWobble: 0, swirl: 0,
    ripAmp: 0, ripFreq: 20, ripSpeed: 2,
    decay: 0.95, hue: 0, blur: 0, mirror: 0, hole: 0, noise: 0, edge: 0, fade: 0.004,
    waveX: 0, waveY: 0, driftX: 0, driftY: 0, wander: 0, tint: [1, 1, 1],
  };

  const PACKS = [
    { id: 'bateria', name: 'Bateria' },
    { id: 'ambiente', name: 'Ambiente' },
    { id: 'barras', name: 'Barras e Ondas' },
    { id: 'espinhos', name: 'Espinhos' },
    { id: 'cores', name: 'Cores Musicais' },
    { id: 'aura', name: 'Aura' },
  ];

  const PRESETS = [
    {
      id: 'supernova', name: 'Supernova', pack: 'bateria',
      warp: { zoom: 1.022, zoomBeat: 0.02, rot: 0.003, rotWobble: 0.004, blur: 0.5, decay: 0.958, tint: [1.0, 0.94, 0.955], fade: 0.004 },
      layers: [
        { type: 'ring', r: 0.3, amp: 0.22, beat: 0.15, color: [1, 0.8, 0.86], width: 1.4, spin: 0.15, i: 0.95 },
        { type: 'lissajous', amp: 0.34, sx: 0.35, sy: 1.0, color: [1, 1, 1], width: 1.1, i: 0.9, spin: 0.05 },
        { type: 'glow', size: 0.2, color: [0.9, 0.2, 0.32], i: 0.3, beat: 0.6 },
      ],
    },
    {
      id: 'ralo', name: 'Ralo', pack: 'ambiente',
      warp: { zoom: 0.986, rot: 0.014, swirl: 0.08, ripAmp: 0.0035, ripFreq: 36, ripSpeed: 3, decay: 0.986, tint: [0.97, 0.988, 1.0], hole: 0.07, edge: 2, noise: 0.25, fade: 0.002 },
      layers: [
        { type: 'ring', r: 1.05, amp: 0.16, color: [0.5, 0.7, 1], width: 3, i: 0.8, spin: -0.1, sx: 1.6 },
        { type: 'ring', r: 0.78, amp: 0.1, color: [0.45, 0.65, 1], width: 2.2, i: 0.6, spin: -0.1 },
        { type: 'ring', r: 0.55, amp: 0.06, color: [0.25, 0.4, 0.95], width: 1.5, i: 0.5, spin: 0.2 },
        { type: 'sparkles', count: 14, r: 0.95, rMin: 0.5, size: 0.012, color: [0.6, 0.8, 1], i: 0.8 },
      ],
    },
    {
      id: 'agua', name: 'Água', pack: 'ambiente',
      warp: { zoom: 1.016, ripAmp: 0.004, ripFreq: 42, ripSpeed: 4, noise: 0.15, decay: 0.988, tint: [0.975, 0.993, 1.0], fade: 0.002, wander: 0.05 },
      layers: [
        { type: 'ring', r: 0.08, amp: 0.05, beat: 0.6, color: [0.75, 0.92, 1], width: 3, i: 1, beatI: 0.6 },
        { type: 'ring', r: 0.5, amp: 0.08, color: [0.25, 0.55, 1], width: 1.4, i: 0.45, spin: 0.1 },
      ],
    },
    {
      id: 'tunel', name: 'Túnel do Tempo', pack: 'bateria',
      warp: { zoom: 1.012, zoomBeat: 0.01, rot: 0.004, decay: 0.9, hue: 0.01, fade: 0.003 },
      layers: [
        { type: 'tunnel', count: 12, sides: 4, r: 0.035, depth: 4.2, speed: 0.4, twist: 0.3, spin: 0.15, h: 0.55, hspan: 0.6, cyc: 0.05, s: 0.8, width: 2.2 },
        { type: 'lissajous', amp: 0.12, h: 0.1, cyc: 0.05, s: 0.4, width: 1, i: 0.3 },
      ],
    },
    {
      id: 'caleido', name: 'Caleidoscópio', pack: 'bateria',
      warp: { zoom: 1.02, rot: 0.006, mirror: 6, noise: 0.5, decay: 0.962, hue: 0.006, edge: 2, fade: 0.003 },
      layers: [
        { type: 'lissajous', amp: 0.45, h: 0.8, cyc: 0.05, s: 0.85, width: 1.6, spin: 0.2, x: 0.3, i: 0.85 },
        { type: 'blobs', count: 3, size: 0.07, rx: 0.4, ry: 0.4, h: 0.1, hspan: 0.5, cyc: 0.03, i: 0.5 },
      ],
    },
    {
      id: 'teia', name: 'Teia', pack: 'bateria',
      warp: { zoom: 0.996, rot: -0.007, decay: 0.94, tint: [0.97, 1.0, 0.97], blur: 0.3, fade: 0.004 },
      layers: [
        { type: 'web', count: 9, r: 0.95, h: 0.33, hspan: 0.15, cyc: 0.01, s: 0.5, width: 1, spin: 0.08, i: 0.85 },
        { type: 'ring', r: 0.35, amp: 0.1, color: [0.75, 1, 0.75], width: 1, i: 0.6, spin: -0.2 },
      ],
    },
    {
      id: 'pulsar', name: 'Pulsar', pack: 'bateria',
      warp: { zoom: 1.03, zoomBeat: 0.04, decay: 0.935, hue: 0.012, blur: 0.4, fade: 0.004 },
      layers: [
        { type: 'glow', size: 0.16, h: 0.0, cyc: 0.05, s: 0.85, i: 0.35, beat: 0.8 },
        { type: 'ring', r: 0.16, amp: 0.1, beat: 0.5, h: 0.5, cyc: 0.05, s: 0.85, width: 1.6, rainbow: 'mirror', hspan: 0.4, i: 0.9 },
      ],
    },
    {
      id: 'barras', name: 'Barras', pack: 'barras',
      warp: { zoom: 1, decay: 0.0, fade: 0 },
      layers: [
        { type: 'bars', count: 28, h: 1.45, cBot: [0.05, 0.2, 0.9], cTop: [0.55, 0.9, 1], cPeak: [1, 1, 1] },
      ],
    },
    {
      id: 'fogo', name: 'Tempestade de Fogo', pack: 'barras',
      warp: { zoom: 1, driftY: 0.006, noise: 0.6, decay: 0.93, tint: [1, 0.9, 0.72], fade: 0.003 },
      layers: [
        { type: 'bars', count: 40, h: 0.9, y: -1.0, gap: 0.35, cBot: [0.8, 0.1, 0], cTop: [1, 0.85, 0.3], cPeak: [1, 0.9, 0.6], peaks: false, i: 0.9 },
      ],
    },
    {
      id: 'nevoa', name: 'Névoa do Oceano', pack: 'barras',
      warp: { zoom: 1.004, driftY: 0.004, noise: 0.8, blur: 0.2, decay: 0.955, tint: [0.93, 0.98, 1], fade: 0.002 },
      layers: [
        { type: 'bars', count: 36, h: 0.6, y: -0.05, gap: 0.4, mirror: 1, cBot: [0.0, 0.15, 0.5], cTop: [0.4, 0.8, 1], peaks: false, i: 0.6 },
      ],
    },
    {
      id: 'scope', name: 'Osciloscópio', pack: 'barras',
      warp: { zoom: 1.0, driftY: 0, decay: 0.8, tint: [0.85, 1, 0.85], blur: 0, fade: 0.004 },
      layers: [
        { type: 'scope', y: 0, amp: 0.55, color: [0.4, 1, 0.45], width: 1.6, taper: 0.3 },
      ],
    },
    {
      id: 'ameba', name: 'Ameba', pack: 'espinhos',
      warp: { zoom: 1.012, rot: 0.004, decay: 0.92, hue: 0.003, fade: 0.004 },
      layers: [
        { type: 'amoeba', r: 0.3, amp: 0.5, beat: 0.15, h: 0.8, cyc: 0.02, s: 0.65, width: 1.8, rainbow: 'mirror', hspan: 0.3, spin: 0.1 },
      ],
    },
    {
      id: 'espinhos', name: 'Espinhos', pack: 'espinhos',
      warp: { zoom: 1.015, rot: -0.004, decay: 0.9, fade: 0.004 },
      layers: [
        { type: 'spikes', count: 64, r: 0.18, len: 0.95, h: 0.55, hspan: 0.5, cyc: 0.02, rainbow: true, width: 1.3, spin: 0.1 },
        { type: 'glow', size: 0.12, color: [0.5, 0.7, 1], i: 0.4 },
      ],
    },
    {
      id: 'cores', name: 'Cores em Movimento', pack: 'cores',
      warp: { zoom: 1.004, rot: 0.003, noise: 0.9, decay: 0.986, hue: 0.003, fade: 0.002, edge: 2 },
      layers: [
        { type: 'blobs', count: 6, size: 0.22, rx: 0.75, ry: 0.7, h: 0.0, hspan: 0.7, cyc: 0.02, s: 0.75, i: 0.75, speed: 1.4 },
      ],
    },
    {
      id: 'aurora', name: 'Aurora', pack: 'aura',
      warp: { zoom: 1.0, driftY: 0.0035, waveX: 0.004, noise: 0.5, blur: 0, decay: 0.975, tint: [0.98, 1.0, 0.99], fade: 0.002, edge: 0 },
      layers: [
        { type: 'scope', y: -0.55, amp: 0.12, h: 0.38, cyc: 0.01, s: 0.7, width: 2.2, i: 0.55, taper: 0.6, bend: 0.4 },
        { type: 'scope', y: -0.7, amp: 0.08, h: 0.78, cyc: 0.01, s: 0.6, width: 1.8, i: 0.4, taper: 0.6, phase: 0.5, bend: -0.3 },
      ],
    },
    {
      id: 'bolha', name: 'Bolha', pack: 'aura',
      warp: { zoom: 0.996, ripAmp: 0.003, ripFreq: 25, ripSpeed: 2.5, noise: 0.4, decay: 0.97, hue: 0.002, fade: 0.002, edge: 2 },
      layers: [
        { type: 'ring', r: 0.4, amp: 0.12, beat: 0.1, h: 0.52, cyc: 0.02, s: 0.5, width: 2, rainbow: 'mirror', hspan: 0.25, spin: 0.05 },
        { type: 'glow', size: 0.35, color: [0.2, 0.4, 0.7], i: 0.15, beat: 0.2 },
      ],
    },
  ];

  const PALETTES = [
    { id: 'original', name: 'Original' },
    { id: 'luna', name: 'Luna Azul', stops: [[0, [0, 0.02, 0.08]], [0.35, [0.04, 0.16, 0.54]], [0.65, [0.18, 0.48, 1]], [0.85, [0.62, 0.82, 1]], [1, [1, 1, 1]]] },
    { id: 'aqua', name: 'Aqua', stops: [[0, [0, 0.03, 0.05]], [0.35, [0, 0.23, 0.27]], [0.65, [0.03, 0.63, 0.76]], [0.85, [0.64, 0.96, 1]], [1, [1, 1, 1]]] },
    { id: 'rosa', name: 'Rosa Y2K', stops: [[0, [0.04, 0, 0.04]], [0.35, [0.42, 0.02, 0.32]], [0.65, [1, 0.3, 0.7]], [0.85, [1, 0.75, 0.9]], [1, [1, 1, 1]]] },
    { id: 'oliva', name: 'Oliva', stops: [[0, [0.02, 0.03, 0]], [0.35, [0.12, 0.16, 0.04]], [0.65, [0.42, 0.56, 0.14]], [0.85, [0.83, 0.9, 0.62]], [1, [1, 1, 1]]] },
    { id: 'prata', name: 'Prata', stops: [[0, [0, 0, 0.01]], [0.4, [0.22, 0.24, 0.28]], [0.75, [0.66, 0.7, 0.76]], [1, [1, 1, 1]]] },
    { id: 'zune', name: 'Laranja Zune', stops: [[0, [0, 0, 0]], [0.35, [0.23, 0.08, 0]], [0.65, [1, 0.42, 0]], [0.85, [1, 0.82, 0.54]], [1, [1, 1, 1]]] },
    { id: 'fogo', name: 'Fogo', stops: [[0, [0, 0, 0]], [0.3, [0.3, 0, 0]], [0.6, [0.95, 0.15, 0]], [0.85, [1, 0.8, 0]], [1, [1, 1, 0.9]]] },
    { id: 'matrix', name: 'Fósforo Verde', stops: [[0, [0, 0, 0]], [0.35, [0, 0.14, 0]], [0.7, [0, 0.67, 0.2]], [1, [0.75, 1, 0.75]]] },
  ];

  AV.hsv = hsv;
  AV.LAYERS = LAYERS;
  AV.WARP_DEFAULT = WARP_DEFAULT;
  AV.PACKS = PACKS;
  AV.PRESETS = PRESETS;
  AV.PALETTES = PALETTES;
})(window.AV = window.AV || {});
