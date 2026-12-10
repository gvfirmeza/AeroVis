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

  function alphaOf(L, s, w, t) {
    let a = (L.i === undefined ? 1 : L.i) * w;
    // osc: liga e desliga devagar, criando faixas (ondas vindo pra tela)
    if (L.osc) a *= 0.5 + 0.5 * Math.sin(t * L.osc);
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
      const r0 = L.r * (1 + (L.beat || 0) * (s.beat - 0.5));
      const spin = t * (L.spin || 0);
      for (let i = 0; i < N; i++) {
        const k = i / N;
        const v = sampleWave(s, k) - (w1 - w0) * (i / (N - 1));
        const r = r0 + L.amp * v;
        const a = k * TAU + spin;
        pts[i * 2] = (L.x || 0) + Math.cos(a) * r * (L.sx || 1);
        pts[i * 2 + 1] = (L.y || 0) + Math.sin(a) * r * (L.sy || 1);
      }
      g.line(pts, L.width || 2, colorOf(L, t), alphaOf(L, s, w, t), L.hard || 1, true, perPointColors(L, t, N));
    },

    // osciloscópio XY (a "minhoca" no meio)
    lissajous(g, asp, s, t, L, w) {
      const N = L.pts || 200;
      const n = s.wave.length;
      const off = L.offset || 37;
      const pts = new Array(N * 2);
      const a = t * (L.spin || 0) + (L.angle || 0);
      const ca = Math.cos(a), sa = Math.sin(a);
      const sc = L.amp;
      const cx = (L.x || 0) * Math.cos(t * (L.orbit || 0)), cy = (L.x || 0) * Math.sin(t * (L.orbit || 0));
      for (let i = 0; i < N; i++) {
        const idx = Math.floor(i / N * n);
        const x = s.wave[idx] * sc * (L.sx || 1);
        const y = s.wave[(idx + off) % n] * sc * (L.sy || 1);
        pts[i * 2] = cx + x * ca - y * sa;
        pts[i * 2 + 1] = cy + x * sa + y * ca;
      }
      g.line(pts, L.width || 2, colorOf(L, t), alphaOf(L, s, w, t), L.hard || 1, false, perPointColors(L, t, N));
    },

    // osciloscópio horizontal (ou vertical)
    scope(g, asp, s, t, L, w) {
      const N = L.pts || 160;
      const pts = new Array(N * 2);
      const span = (L.span || 1.05) * (L.vertical ? 1 : asp);
      const phase = (L.phase || 0) + t * (L.scroll || 0);
      const ang = (L.angle || 0) + t * (L.spin || 0) + (L.tilt ? Math.sin(t * 0.043 + (L.phase || 0) * 5) * L.tilt : 0);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1);
        let v = sampleWave(s, ((k + phase) % 1 + 1) % 1) * L.amp;
        if (L.taper) v *= Math.pow(Math.sin(k * Math.PI), L.taper);
        const base = (L.y || 0) + (L.sway ? Math.sin(t * 0.21 + (L.phase || 0) * 6) * L.sway : 0);
        const along = -span + 2 * span * k;
        const off = base + v + (L.bend ? Math.sin(k * TAU + t * L.bend) * 0.08 : 0);
        const px = L.vertical ? off : along, py = L.vertical ? along : off;
        pts[i * 2] = px * ca - py * sa;
        pts[i * 2 + 1] = px * sa + py * ca;
      }
      g.line(pts, L.width || 2, colorOf(L, t), alphaOf(L, s, w, t), L.hard || 1, false, perPointColors(L, t, N));
    },

    // barras de espectro
    bars(g, asp, s, t, L, w, st) {
      const n = L.count || 32;
      const span = (L.span || 0.9) * asp;
      const base = L.y === undefined ? -0.85 : L.y;
      const maxH = L.h || 1.5;
      const slot = (2 * span) / n;
      const gap = slot * (L.gap === undefined ? 0.22 : L.gap);
      const a = alphaOf(L, s, w, t);
      const cb = L.cBot || [0.1, 0.3, 1];
      const ct = L.cTop || [0.6, 0.9, 1];
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const v = Math.min(1, sampleSpec(s, k * 0.92) * (L.gain || 1.15));
        const hgt = Math.max(0.01, v * maxH);
        const x0 = -span + i * slot + gap * 0.5;
        const x1 = x0 + slot - gap;
        const top = [cb[0] + (ct[0] - cb[0]) * v, cb[1] + (ct[1] - cb[1]) * v, cb[2] + (ct[2] - cb[2]) * v];
        g.rect(x0, base, x1, base + hgt, cb, top, a);
        if (L.mirror) g.rect(x0, base - hgt * L.mirror, x1, base, top, cb, a * 0.6);
      }
    },

    // bolhas de luz passeando
    blobs(g, asp, s, t, L, w) {
      const n = L.count || 5;
      const a = alphaOf(L, s, w, t);
      for (let j = 0; j < n; j++) {
        const f1 = 0.13 + j * 0.041, f2 = 0.11 + j * 0.033;
        const sp = L.speed || 1;
        const x = Math.sin(t * f1 * sp + j * 1.7) * (L.rx || 0.6) * asp;
        const y = Math.cos(t * f2 * sp + j * 2.3) * (L.ry || 0.6);
        const rad = L.size * (0.85 + 0.3 * Math.sin(t * 0.4 + j * 1.3));
        g.blob(x, y, rad, colorOf(L, t, j / n), a, L.hard || 2.2);
      }
    },

    // brilho no centro
    glow(g, asp, s, t, L, w) {
      const rad = L.size * (1 + (L.beat || 0.3) * (s.beat - 0.5));
      g.blob(L.x || 0, L.y || 0, rad, colorOf(L, t), alphaOf(L, s, w, t), L.hard || 2.5);
    },

    // partículas lentas (sem piscar)
    sparkles(g, asp, s, t, L, w) {
      const n = L.count || 20;
      const a = alphaOf(L, s, w, t);
      const sp = L.speed || 0.05;
      for (let i = 0; i < n; i++) {
        const h1 = AV.hash(i * 3.1 + 0.5), h2 = AV.hash(i * 7.7 + 1.5), h3 = AV.hash(i * 1.9 + 2.5);
        let x, y;
        if (L.fall) {
          x = (h1 * 2 - 1) * asp;
          y = 1.1 - (((h2 + t * sp * (0.5 + h3)) % 1) * 2.2);
        } else {
          const ang = h1 * TAU + t * sp * (h3 - 0.5);
          const r = (L.rMin || 0) + h2 * ((L.r || 1) - (L.rMin || 0));
          x = Math.cos(ang) * r;
          y = Math.sin(ang) * r;
        }
        const tw = 0.5 + 0.5 * Math.sin(t * (0.6 + h3) + i);
        g.blob(x, y, (L.size || 0.012) * (0.6 + h3), colorOf(L, t, h1), a * tw, 1.6);
      }
    },

    // teia: raios ondulados saindo do centro
    web(g, asp, s, t, L, w) {
      const n = L.count || 10;
      const a = alphaOf(L, s, w, t);
      const spin = t * (L.spin || 0);
      for (let i = 0; i < n; i++) {
        const base = i / n * TAU + spin;
        const pts = [];
        const segs = 10;
        for (let j = 0; j <= segs; j++) {
          const k = j / segs;
          const r = k * L.r * (0.75 + 0.4 * sampleSpec(s, i / n));
          const ang = base + sampleWave(s, (k * 0.5 + i / n) % 1) * 0.35 * k;
          pts.push(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        g.line(pts, L.width || 2, colorOf(L, t, i / n), a, L.hard || 1);
      }
    },
  };

  const WARP_DEFAULT = {
    zoom: 1, zoomBeat: 0, rot: 0, rotWobble: 0, swirl: 0,
    ripAmp: 0, ripFreq: 20, ripSpeed: 1,
    decay: 0.985, hue: 0, blur: 0, mirror: 0, hole: 0, noise: 0, edge: 0, fade: 0.0015,
    waveX: 0, waveY: 0, driftX: 0, driftY: 0, wander: 0, tint: [1, 1, 1],
    flow: 0, flowScale: 2.5, flowSpeed: 0.08,
    // fontes de luz contínuas (o warp arrasta e a tela fica sempre cheia, como no WMP)
    soft: 0, edgeGlow: 0, edgeWidth: 0.3, fog: 0, fogScale: 2.5, fogSpeed: 0.04,
    core: 0, coreSize: 0.25, coreRays: 4,
  };

  const PACKS = [
    { id: 'bateria', name: 'Bateria' },
    { id: 'ambiente', name: 'Ambiente' },
    { id: 'ondas', name: 'Ondas' },
    { id: 'aura', name: 'Aura' },
  ];

  /* Paletas: pontos [posição, matiz, saturação, brilho]. Como no WMP, quase
     sempre é um matiz só (escuro → cor → branco) que vai mudando devagar.
     lo = brilho do tom mais escuro (fundo nunca fica preto puro). */
  function mono(h, o = {}) {
    const sat = o.sat === undefined ? 0.85 : o.sat;
    const lo = o.lo === undefined ? 0.12 : o.lo;
    const h2 = h + (o.shift || 0);
    return {
      stops: [[0, h, sat, lo], [0.42, h, sat, Math.min(1, lo + 0.5)], [0.74, h2, sat * 0.5, 0.96], [1, h2, 0, 1]],
      cyc: o.cyc === undefined ? 0.004 : o.cyc,
      wob: o.wob === undefined ? 0.04 : o.wob,
    };
  }

  const PAL = {
    morango: mono(0.985, { sat: 0.9, lo: 0.2, cyc: 0, wob: 0.03 }),
    tunel: mono(0.5, { sat: 0.8, lo: 0.18 }),
    fumaca: mono(0.74, { sat: 0.35, lo: 0.06, cyc: 0.002 }),
    pastel: mono(0.12, { sat: 0.35, lo: 0.42, cyc: 0.003, shift: 0.05 }),
    verdade: { stops: [[0, 0.62, 0.9, 0.04], [0.35, 0.7, 0.7, 0.45], [0.6, 0.33, 0.9, 0.8], [0.85, 0.18, 0.75, 1], [1, 0.16, 0.15, 1]], cyc: 0.003, wob: 0.05 },
    leao: mono(0.46, { sat: 0.65, lo: 0.06, shift: -0.04 }),
    azulClaro: mono(0.6, { sat: 0.5, lo: 0.32, cyc: 0.003 }),
    rosaAgua: mono(0.96, { sat: 0.45, lo: 0.34 }),
    azul: mono(0.66, { sat: 0.9, lo: 0.14 }),
    niagara: mono(0.0, { sat: 0.88, lo: 0.16, cyc: 0.003 }),
    anon: mono(0.16, { sat: 0.8, lo: 0.34, cyc: 0.004 }),
    oceano: { stops: [[0, 0.6, 1, 0], [0.35, 0.58, 1, 0.45], [0.65, 0.53, 0.8, 0.85], [0.9, 0.5, 0.35, 1], [1, 0.5, 0, 1]], cyc: 0.001, wob: 0.04 },
    fosforo: mono(0.33, { sat: 0.9, lo: 0.04, cyc: 0.002, wob: 0.06 }),
    arcoIris: { stops: [[0, 0.75, 0.9, 0.1], [0.25, 0.85, 0.85, 0.6], [0.5, 0.02, 0.8, 0.95], [0.72, 0.12, 0.7, 1], [0.9, 0.18, 0.3, 1], [1, 0.2, 0, 1]], cyc: 0.012, wob: 0 },
    aurora: { stops: [[0, 0.66, 0.9, 0.05], [0.35, 0.45, 0.85, 0.45], [0.65, 0.38, 0.7, 0.85], [0.88, 0.8, 0.3, 1], [1, 0.8, 0, 1]], cyc: 0.003, wob: 0.06 },
    bolha: mono(0.86, { sat: 0.75, lo: 0.0 }),
    xis: mono(0.36, { sat: 0.8, lo: 0.12 }),
  };

  const PRESETS = [
    // ---------- Bateria ----------
    {
      // bola de luz no meio de um campo vermelho, risco branco na diagonal
      id: 'supernova', name: 'Supernova', pack: 'bateria', pal: PAL.morango,
      warp: { zoom: 1.006, rot: 0.001, rotWobble: 0.002, blur: 0.45, decay: 0.986, flow: 0.35, soft: 0.15,
        core: 0.03, coreSize: 0.32, coreRays: 3, fog: 0.003, fogScale: 2, edge: 2 },
      layers: [
        { type: 'glow', size: 0.16, color: [1, 1, 1], i: 0.45, beat: 0.4 },
        { type: 'scope', angle: 0.42, tilt: 0.25, amp: 0.16, span: 1.4, color: [1, 1, 1], width: 2.4, hard: 1.1, taper: 0.3, i: 0.85 },
      ],
    },
    {
      // raios saindo do centro, como um dente-de-leão
      id: 'leao', name: 'Dente-de-Leão', pack: 'bateria', pal: PAL.leao,
      warp: { zoom: 1.009, blur: 0.9, decay: 0.976, rotWobble: 0.0015, core: 0.05, coreSize: 0.22, coreRays: 7, soft: 0.04, edge: 2 },
      layers: [
        { type: 'sparkles', count: 24, r: 0.2, size: 0.012, color: [1, 1, 1], i: 0.7, speed: 0.06 },
      ],
    },
    {
      // fumaça girando devagar, cinza-lilás
      id: 'plasma', name: 'Fumaça ou Água', pack: 'bateria', pal: PAL.fumaca,
      warp: { zoom: 1.0, rot: 0.0015, swirl: 0.018, flow: 1.4, flowScale: 2.2, flowSpeed: 0.05, decay: 0.993, soft: 0.25,
        fog: 0.011, fogScale: 2.4, fogSpeed: 0.05, edge: 2 },
      layers: [
        { type: 'lissajous', amp: 0.45, color: [1, 1, 1], width: 2, hard: 1.2, i: 0.35, spin: 0.03, x: 0.3, orbit: 0.05 },
      ],
    },
    {
      id: 'caleido', name: 'Caleidoscópio', pack: 'bateria', pal: PAL.pastel,
      warp: { zoom: 1.007, rot: 0.0016, mirror: 6, flow: 0.45, blur: 0.25, decay: 0.989, soft: 0.12, edge: 2,
        core: 0.025, coreSize: 0.3, coreRays: 5, fog: 0.004, fogScale: 3.5 },
      layers: [
        { type: 'ring', r: 0.3, amp: 0.12, color: [1, 1, 1], width: 2.5, hard: 1.2, spin: 0.02, i: 0.55, osc: 0.35 },
        { type: 'lissajous', amp: 0.35, color: [1, 1, 1], width: 2.4, hard: 1.2, spin: 0.025, x: 0.55, orbit: 0.04, i: 0.6 },
        { type: 'blobs', count: 3, size: 0.09, rx: 0.5, ry: 0.4, color: [1, 1, 1], i: 0.35, speed: 0.5 },
      ],
    },
    {
      // anéis concêntricos que vão crescendo pra fora
      id: 'pulsar', name: 'Eu Vejo a Verdade', pack: 'bateria', pal: PAL.verdade,
      warp: { zoom: 1.008, blur: 0.3, decay: 0.988, soft: 0.1, flow: 0.15, core: 0.04, coreSize: 0.2, coreRays: 6, edge: 2 },
      layers: [
        { type: 'ring', r: 0.14, amp: 0.05, color: [1, 1, 1], width: 3, hard: 1.2, i: 0.6, osc: 0.45, spin: 0.03 },
      ],
    },
    // ---------- Ambiente ----------
    {
      // túnel: a luz entra pelas bordas e escorre pro centro
      id: 'hipnose', name: 'Hipnose', pack: 'ambiente', pal: PAL.tunel,
      warp: { zoom: 0.988, rot: 0.003, rotWobble: 0.004, edge: 2, edgeGlow: 0.014, edgeWidth: 0.2,
        ripAmp: 0.0018, ripFreq: 38, ripSpeed: 0.6, decay: 0.991, soft: 0.18, hole: 0.1, flow: 0.2 },
      layers: [],
    },
    {
      // espiral azul-clara com dois riscos cruzando
      id: 'ralo', name: 'Ralo', pack: 'ambiente', pal: PAL.azulClaro,
      warp: { zoom: 0.992, rot: 0.005, swirl: 0.04, edge: 2, edgeGlow: 0.01, edgeWidth: 0.2, decay: 0.992, soft: 0.15, flow: 0.3, hole: 0.05 },
      layers: [
        { type: 'scope', angle: 0.55, tilt: 0.2, amp: 0.1, span: 1.4, color: [1, 1, 1], width: 2.2, hard: 1.1, i: 0.7 },
        { type: 'scope', angle: -0.6, tilt: 0.2, amp: 0.1, span: 1.4, phase: 0.5, color: [1, 1, 1], width: 2.2, hard: 1.1, i: 0.6 },
      ],
    },
    {
      // manchas rosadas ondulando, risco branco no meio
      id: 'agua', name: 'Água', pack: 'ambiente', pal: PAL.rosaAgua,
      warp: { zoom: 1.004, ripAmp: 0.0022, ripFreq: 30, ripSpeed: 0.8, decay: 0.99, fog: 0.005, fogScale: 3, soft: 0.1, flow: 0.3,
        core: 0.03, coreSize: 0.3, coreRays: 5, edge: 2 },
      layers: [
        { type: 'scope', y: 0, amp: 0.08, tilt: 0.1, color: [1, 1, 1], width: 2.2, hard: 1.1, i: 0.8 },
        { type: 'ring', r: 0.22, amp: 0.05, color: [1, 1, 1], width: 2.5, hard: 1.2, i: 0.5, osc: 0.6 },
      ],
    },
    {
      // esfera azul rodando como um liquidificador
      id: 'redemoinho', name: 'Liquidificador', pack: 'ambiente', pal: PAL.azul,
      warp: { zoom: 1.0, rot: 0.003, swirl: 0.06, decay: 0.99, edge: 2, soft: 0.12, flow: 0.3, core: 0.012, coreSize: 0.5, coreRays: 3, fog: 0.002 },
      layers: [
        { type: 'scope', y: 0.1, amp: 0.14, tilt: 0.12, span: 1.2, color: [1, 1, 1], width: 2.4, hard: 1.1, i: 0.85 },
      ],
    },
    {
      // faixas verticais escorrendo pra baixo
      id: 'cachoeira', name: 'Niágara', pack: 'ambiente', pal: PAL.niagara,
      warp: { zoom: 1.0, driftY: -0.003, waveX: 0.0012, flow: 0.35, flowScale: 3, decay: 0.988, soft: 0.1, fog: 0.003, fogScale: 3, edge: 2 },
      layers: [
        { type: 'scope', vertical: true, y: -1.1, amp: 0.05, span: 1.1, color: [1, 1, 1], width: 2.4, hard: 1.1, i: 0.7, sway: 0.15 },
        { type: 'scope', vertical: true, y: -0.35, amp: 0.06, span: 1.1, phase: 0.3, color: [1, 1, 1], width: 2.4, hard: 1.1, i: 0.6, sway: 0.15 },
        { type: 'scope', vertical: true, y: 0.4, amp: 0.05, span: 1.1, phase: 0.6, color: [1, 1, 1], width: 2.4, hard: 1.1, i: 0.65, sway: 0.15 },
        { type: 'scope', vertical: true, y: 1.15, amp: 0.06, span: 1.1, phase: 0.85, color: [1, 1, 1], width: 2.4, hard: 1.1, i: 0.6, sway: 0.15 },
      ],
    },
    {
      // campo amarelo escorrendo pra esquerda, riscos atravessando
      id: 'fumaca', name: 'Anônimo', pack: 'ambiente', pal: PAL.anon,
      warp: { zoom: 1.002, driftX: -0.0028, flow: 0.9, flowScale: 2.4, flowSpeed: 0.05, decay: 0.992, soft: 0.15, fog: 0.004,
        core: 0.015, coreSize: 0.25, coreRays: 5, waveY: 0.0008, edge: 2 },
      layers: [
        { type: 'scope', vertical: true, y: 0.8, amp: 0.15, span: 1.0, color: [1, 1, 1], width: 3, hard: 1.2, i: 0.6, taper: 0.5 },
        { type: 'scope', y: 0.05, amp: 0.12, tilt: 0.15, color: [1, 1, 1], width: 2.2, hard: 1.1, i: 0.55 },
      ],
    },
    {
      // duas linhas cruzadas girando devagar
      id: 'xis', name: 'Marca do X', pack: 'ambiente', pal: PAL.xis,
      warp: { zoom: 1.003, rot: 0.0015, swirl: 0.03, decay: 0.988, soft: 0.12, flow: 0.4, fog: 0.003, edge: 2 },
      layers: [
        { type: 'scope', angle: 0.6, spin: 0.02, amp: 0.1, span: 1.4, color: [1, 1, 1], width: 2.4, hard: 1.1, i: 0.75 },
        { type: 'scope', angle: -0.6, spin: 0.02, amp: 0.1, span: 1.4, phase: 0.5, color: [1, 1, 1], width: 2.4, hard: 1.1, i: 0.7 },
      ],
    },
    // ---------- Ondas ----------
    {
      id: 'nevoa', name: 'Névoa do Oceano', pack: 'ondas', pal: PAL.oceano,
      warp: { zoom: 1.002, driftY: 0.002, flow: 0.6, blur: 0.15, decay: 0.975 },
      layers: [
        { type: 'bars', count: 36, h: 0.55, y: -0.05, gap: 0.4, mirror: 1, cBot: [0.25, 0.25, 0.25], cTop: [0.9, 0.9, 0.9], i: 0.55 },
      ],
    },
    {
      // linha verde deixando rastro de fumaça
      id: 'scope', name: 'Osciloscópio', pack: 'ondas', pal: PAL.fosforo,
      warp: { zoom: 1.003, rot: 0.0006, rotWobble: 0.0012, decay: 0.984, flow: 0.7, flowScale: 2.4, flowSpeed: 0.05, soft: 0.12, edge: 2 },
      layers: [
        { type: 'scope', y: 0, amp: 0.4, tilt: 0.35, color: [1, 1, 1], width: 2.4, hard: 1.1, taper: 0.4, sway: 0.2, i: 0.9 },
        { type: 'scope', y: 0, amp: 0.25, tilt: 0.3, color: [0.55, 0.55, 0.55], width: 2, hard: 1.1, taper: 0.4, phase: 0.37, sway: 0.25, i: 0.5 },
      ],
    },
    // ---------- Aura ----------
    {
      id: 'cores', name: 'Cores em Movimento', pack: 'aura', pal: PAL.arcoIris,
      warp: { zoom: 1.002, rot: 0.0012, flow: 1.2, flowScale: 2, flowSpeed: 0.05, decay: 0.992, fog: 0.0035, fogScale: 2.4, soft: 0.2, edge: 2 },
      layers: [
        { type: 'blobs', count: 4, size: 0.22, rx: 0.7, ry: 0.6, color: [1, 1, 1], i: 0.18, speed: 0.7, hard: 2.6 },
      ],
    },
    {
      id: 'aurora', name: 'Aurora', pack: 'aura', pal: PAL.aurora,
      warp: { zoom: 1.0, driftY: 0.0028, waveX: 0.0016, flow: 0.5, flowScale: 3, decay: 0.99, soft: 0.15, fog: 0.0035, fogScale: 3, edge: 2 },
      layers: [
        { type: 'scope', y: -0.15, amp: 0.16, color: [1, 1, 1], width: 4, hard: 1.5, i: 0.55, taper: 0.8, bend: 0.12, sway: 0.12 },
        { type: 'scope', y: -0.3, amp: 0.12, color: [0.7, 0.7, 0.7], width: 3.5, hard: 1.5, i: 0.4, taper: 0.8, phase: 0.5, bend: -0.1, sway: 0.1 },
        { type: 'sparkles', count: 30, r: 1.6, size: 0.006, color: [1, 1, 1], i: 0.5, speed: 0.01 },
      ],
    },
    {
      // disco rosado no escuro, com raios escorrendo pro centro
      id: 'bolha', name: 'Bolha', pack: 'aura', pal: PAL.bolha,
      warp: { zoom: 0.994, blur: -0.35, decay: 0.993, hole: 0.03, soft: 0.05, ripAmp: 0.0012, ripFreq: 22, ripSpeed: 0.6, rotWobble: 0.002 },
      layers: [
        { type: 'ring', r: 0.6, amp: 0.07, color: [1, 1, 1], width: 4, hard: 1.2, spin: 0.02, i: 0.9 },
      ],
    },
  ];

  const PALETTES = [
    { id: 'auto', name: 'Automática (muda sozinha)' },
    { id: 'luna', name: 'Luna Azul', stops: [[0, [0, 0.02, 0.08]], [0.35, [0.04, 0.16, 0.54]], [0.65, [0.18, 0.48, 1]], [0.85, [0.62, 0.82, 1]], [1, [1, 1, 1]]] },
    { id: 'aqua', name: 'Aqua', stops: [[0, [0, 0.03, 0.05]], [0.35, [0, 0.23, 0.27]], [0.65, [0.03, 0.63, 0.76]], [0.85, [0.64, 0.96, 1]], [1, [1, 1, 1]]] },
    { id: 'rosa', name: 'Rosa Y2K', stops: [[0, [0.04, 0, 0.04]], [0.35, [0.42, 0.02, 0.32]], [0.65, [1, 0.3, 0.7]], [0.85, [1, 0.75, 0.9]], [1, [1, 1, 1]]] },
    { id: 'oliva', name: 'Oliva', stops: [[0, [0.02, 0.03, 0]], [0.35, [0.12, 0.16, 0.04]], [0.65, [0.42, 0.56, 0.14]], [0.85, [0.83, 0.9, 0.62]], [1, [1, 1, 1]]] },
    { id: 'prata', name: 'Prata', stops: [[0, [0, 0, 0.01]], [0.4, [0.22, 0.24, 0.28]], [0.75, [0.66, 0.7, 0.76]], [1, [1, 1, 1]]] },
    { id: 'zune', name: 'Laranja Zune', stops: [[0, [0, 0, 0]], [0.35, [0.23, 0.08, 0]], [0.65, [1, 0.42, 0]], [0.85, [1, 0.82, 0.54]], [1, [1, 1, 1]]] },
    { id: 'matrix', name: 'Fósforo Verde', stops: [[0, [0, 0, 0]], [0.35, [0, 0.14, 0]], [0.7, [0, 0.67, 0.2]], [1, [0.75, 1, 0.75]]] },
  ];

  /* monta 256 cores da paleta de um preset no instante t */
  function buildPal(pal, t, out, mixInto) {
    const st = pal.stops;
    const shift = t * (pal.cyc || 0) + (pal.wob || 0) * Math.sin(t * 0.07);
    const cols = st.map(([pos, h, sat, v]) => [pos, hsv(h + shift, sat, v)]);
    let k = 0;
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      while (k < cols.length - 2 && x > cols[k + 1][0]) k++;
      const [x0, c0] = cols[k];
      const [x1, c1] = cols[k + 1];
      const f = Math.min(1, Math.max(0, (x - x0) / Math.max(1e-6, x1 - x0)));
      for (let j = 0; j < 3; j++) {
        const v = (c0[j] + (c1[j] - c0[j]) * f) * 255;
        out[i * 4 + j] = mixInto === undefined ? v : out[i * 4 + j] + (v - out[i * 4 + j]) * mixInto;
      }
      out[i * 4 + 3] = 255;
    }
  }

  AV.buildPal = buildPal;
  AV.hsv = hsv;
  AV.LAYERS = LAYERS;
  AV.WARP_DEFAULT = WARP_DEFAULT;
  AV.PACKS = PACKS;
  AV.PRESETS = PRESETS;
  AV.PALETTES = PALETTES;
})(window.AV = window.AV || {});
