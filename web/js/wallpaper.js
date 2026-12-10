/*
 * Papel de parede da skin Luna: colina verde e céu azul no clima do XP,
 * pintado aqui mesmo no canvas (a foto original é da Microsoft, então não vem junto).
 * Pra usar uma imagem sua, salve como web/img/papel-de-parede.jpg.
 */
(function (AV) {
  'use strict';

  const W = 1600, H = 900;
  const CUSTOM = 'img/papel-de-parede.jpg';
  let cached = null;
  let custom; // undefined = ainda não testou, null = não existe

  // aleatório com semente: o desenho é sempre o mesmo
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hillPath(c, pts, close = true) {
    c.beginPath();
    c.moveTo(pts[0] * W, pts[1] * H);
    for (let i = 2; i < pts.length; i += 6) {
      c.bezierCurveTo(pts[i] * W, pts[i + 1] * H, pts[i + 2] * W, pts[i + 3] * H, pts[i + 4] * W, pts[i + 5] * H);
    }
    if (close) { c.lineTo(W, H); c.lineTo(0, H); c.closePath(); }
  }

  function cloud(c, R, cx, cy, w, h, n, alpha) {
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2;
      const d = Math.sqrt(R());
      const x = cx + Math.cos(a) * d * w;
      const y = cy + Math.sin(a) * d * h * (Math.sin(a) > 0 ? 0.45 : 1); // base mais reta
      const r = (0.25 + R() * 0.55) * h * 1.3;
      const g = c.createRadialGradient(x, y - r * 0.25, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${alpha})`);
      g.addColorStop(0.55, `rgba(246,250,255,${alpha * 0.55})`);
      g.addColorStop(1, 'rgba(230,240,255,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }

  function paint() {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d');
    const R = rng(20011025);

    // céu
    let g = c.createLinearGradient(0, 0, 0, H * 0.8);
    g.addColorStop(0, '#0c48c4');
    g.addColorStop(0.3, '#2a72e4');
    g.addColorStop(0.62, '#6aa9f2');
    g.addColorStop(1, '#cfe6fd');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    // brilho do sol (canto de cima)
    g = c.createRadialGradient(W * 0.86, -H * 0.05, 0, W * 0.86, -H * 0.05, H * 0.75);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.35, 'rgba(210,235,255,0.18)');
    g.addColorStop(1, 'rgba(210,235,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    // nuvens: fiapos altos e cúmulos fofos
    for (let i = 0; i < 6; i++) cloud(c, R, W * (0.1 + R() * 0.8), H * (0.07 + R() * 0.12), W * 0.16, H * 0.025, 26, 0.18);
    cloud(c, R, W * 0.27, H * 0.3, W * 0.15, H * 0.085, 70, 0.42);
    cloud(c, R, W * 0.12, H * 0.38, W * 0.09, H * 0.05, 36, 0.38);
    cloud(c, R, W * 0.62, H * 0.24, W * 0.12, H * 0.06, 50, 0.36);
    cloud(c, R, W * 0.88, H * 0.36, W * 0.1, H * 0.05, 34, 0.32);
    cloud(c, R, W * 0.47, H * 0.44, W * 0.12, H * 0.03, 30, 0.28);

    // colina do fundo, mais azulada
    hillPath(c, [0.42, 0.72, 0.6, 0.66, 0.8, 0.6, 1.0, 0.63]);
    g = c.createLinearGradient(0, H * 0.6, 0, H * 0.8);
    g.addColorStop(0, '#6fae4c');
    g.addColorStop(1, '#3e7d2b');
    c.fillStyle = g;
    c.fill();

    // colina da frente
    const front = [0, 0.67, 0.12, 0.58, 0.3, 0.51, 0.45, 0.58, 0.6, 0.66, 0.74, 0.79, 0.88, 0.76, 0.94, 0.74, 1.0, 0.72, 1.0, 0.72];
    hillPath(c, front);
    g = c.createRadialGradient(W * 0.3, H * 0.5, 0, W * 0.3, H * 0.5, W * 0.85);
    g.addColorStop(0, '#a6e05a');
    g.addColorStop(0.22, '#7cc63a');
    g.addColorStop(0.5, '#4f9f24');
    g.addColorStop(1, '#2d6e14');
    c.fillStyle = g;
    c.fill();

    // textura de grama: risquinhos claros e escuros só dentro da colina
    c.save();
    hillPath(c, front);
    c.clip();
    c.lineWidth = 1.4;
    for (let i = 0; i < 14000; i++) {
      const x = R() * W;
      const y = H * (0.5 + R() * 0.5);
      const len = 3 + R() * 7 * (y / H);
      const light = R() < 0.5;
      c.strokeStyle = light ? `rgba(200,255,140,${0.05 + R() * 0.1})` : `rgba(20,70,10,${0.06 + R() * 0.12})`;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (R() - 0.5) * 3, y - len);
      c.stroke();
    }
    // brilho na crista, vindo de cima
    g = c.createLinearGradient(0, H * 0.5, 0, H * 0.7);
    g.addColorStop(0, 'rgba(230,255,190,0.35)');
    g.addColorStop(1, 'rgba(230,255,190,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.restore();

    // névoa leve no horizonte
    g = c.createLinearGradient(0, H * 0.55, 0, H * 0.75);
    g.addColorStop(0, 'rgba(220,238,255,0)');
    g.addColorStop(0.5, 'rgba(220,238,255,0.12)');
    g.addColorStop(1, 'rgba(220,238,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    return cv.toDataURL('image/jpeg', 0.9);
  }

  function apply(el) {
    if (!el) return;
    const set = (url) => { el.style.backgroundImage = `url("${url}")`; };
    if (custom) { set(custom); return; }
    if (!cached) cached = paint();
    set(cached);
    if (custom === undefined) {
      const img = new Image();
      img.onload = () => { custom = CUSTOM; set(CUSTOM); };
      img.onerror = () => { custom = null; };
      img.src = CUSTOM;
    }
  }

  AV.Wallpaper = { apply };
})(window.AV = window.AV || {});
