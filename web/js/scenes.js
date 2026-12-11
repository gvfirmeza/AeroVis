/*
 * Head Unit scenes: little animated pictures in the spirit of the blue dot-matrix
 * displays of 2000s car stereos (leaping dolphins, a night drive, a waterfall...).
 * All of them are drawn here from scratch, in shades of gray, on a 256×144 canvas.
 * The engine adds them to the picture, and the palette gives them their color; the
 * Car Stereo skin then shows every pixel as one round dot.
 */
(function (AV) {
  'use strict';

  const W = 256, H = 144;
  const TAU = Math.PI * 2;

  // fixed-seed random numbers, so every scene looks the same each time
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

  const gray = (v) => {
    const c = Math.round(Math.max(0, Math.min(1, v)) * 255);
    return `rgb(${c},${c},${c})`;
  };

  function stars(n, seed, maxY) {
    const r = rng(seed);
    const out = [];
    for (let i = 0; i < n; i++) out.push({ x: r() * W, y: r() * maxY, b: 0.3 + r() * 0.7, p: r() * TAU, s: 0.5 + r() * 2 });
    return out;
  }

  function drawStars(g, list, t) {
    for (const s of list) {
      const v = s.b * (0.55 + 0.45 * Math.sin(t * s.s + s.p));
      g.fillStyle = gray(v);
      g.fillRect(Math.floor(s.x), Math.floor(s.y), 1, 1);
    }
  }

  // sun with the retro horizontal cuts, centered at (x, y)
  function stripedSun(g, x, y, r, t, bright = 0.85) {
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.clip();
    const grd = g.createLinearGradient(0, y - r, 0, y + r);
    grd.addColorStop(0, gray(bright));
    grd.addColorStop(1, gray(bright * 0.55));
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = '#000';
    const off = (t * 3) % 6;
    for (let k = 0; k < 8; k++) {
      const yy = y + k * 6 - off;
      const h = 1 + k * 0.45;
      if (yy > y - r * 0.15) g.fillRect(x - r, yy, r * 2, h);
    }
    g.restore();
  }

  // dolphin silhouette, nose pointing to +x, about 34 px long
  function dolphin(g, x, y, ang, s, v) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.scale(s, s);
    g.fillStyle = gray(v);
    g.beginPath();
    g.moveTo(18, 1);              // beak
    g.quadraticCurveTo(15, -1.5, 12, -2.5);
    g.quadraticCurveTo(6, -6, -4, -5.5); // back
    g.lineTo(-1, -11);            // dorsal fin
    g.lineTo(-8, -5);
    g.quadraticCurveTo(-14, -3.5, -17, -1);
    g.lineTo(-23, -6);            // tail fluke
    g.lineTo(-21, 0);
    g.lineTo(-24, 5);
    g.lineTo(-16, 1.5);
    g.quadraticCurveTo(-6, 4.5, 4, 3.5); // belly
    g.lineTo(5, 7);               // flipper
    g.lineTo(9, 3);
    g.quadraticCurveTo(14, 2.5, 18, 1);
    g.closePath();
    g.fill();
    // belly shade and eye
    g.fillStyle = gray(v * 0.5);
    g.beginPath();
    g.moveTo(14, 1.5);
    g.quadraticCurveTo(2, 4, -12, 1.5);
    g.quadraticCurveTo(0, 2.5, 14, 1.5);
    g.fill();
    g.fillStyle = '#000';
    g.fillRect(11, -1.5, 1.4, 1.4);
    g.restore();
  }

  // ---------------- scenes ----------------
  const SCENES = {
    // leaping dolphins over a sea at sunset
    dolphins: {
      init(st) {
        st.stars = stars(60, 7, 70);
        st.drops = [];
        st.pods = [
          { off: 0, period: 5.2, x0: 30, span: 92, h: 52, s: 1.15, row: 104 },
          { off: 1.1, period: 5.2, x0: 52, span: 92, h: 46, s: 1.0, row: 106 },
          { off: 2.9, period: 6.4, x0: 120, span: 100, h: 40, s: 0.8, row: 100 },
        ];
        for (const p of st.pods) p.last = -1;
      },
      draw(g, t, st, dt) {
        const hz = 92;
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        // sky glow near the horizon
        const sky = g.createLinearGradient(0, 30, 0, hz);
        sky.addColorStop(0, gray(0));
        sky.addColorStop(1, gray(0.2));
        g.fillStyle = sky;
        g.fillRect(0, 30, W, hz - 30);
        drawStars(g, st.stars, t);
        stripedSun(g, 176, hz - 4, 30, t);
        // birds
        for (let i = 0; i < 3; i++) {
          const bx = ((t * 9 + i * 70) % (W + 40)) - 20;
          const by = 24 + i * 9 + Math.sin(t * 1.3 + i) * 3;
          const flap = Math.sin(t * 8 + i * 2) * 2;
          g.strokeStyle = gray(0.7);
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(bx - 4, by - flap);
          g.lineTo(bx, by);
          g.lineTo(bx + 4, by - flap);
          g.stroke();
        }
        // sea
        g.fillStyle = gray(0.06);
        g.fillRect(0, hz, W, H - hz);
        for (let row = 0; row < 18; row++) {
          const y = hz + 1 + row * row * 0.17 + row * 1.6;
          if (y > H) break;
          const amp = 0.4 + row * 0.18;
          const len = 4 + row * 1.5;
          const v = 0.22 + row * 0.03;
          g.fillStyle = gray(v);
          for (let x = -20; x < W + 20; x += len * 2.2) {
            const xx = x + Math.sin(t * 0.8 + row * 1.7) * 6 + ((t * (4 + row)) % (len * 2.2));
            g.fillRect(Math.floor(xx), Math.floor(y + Math.sin(t * 2 + x * 0.05 + row) * amp), Math.ceil(len), 1);
          }
        }
        // sun glitter on the water
        for (let k = 0; k < 26; k++) {
          const y = hz + 2 + k * 2;
          const w = 26 - k * 0.5 + Math.sin(t * 5 + k * 1.3) * 6;
          const v = 0.95 - k * 0.025;
          if ((k + Math.floor(t * 6)) % 3 === 0) continue;
          g.fillStyle = gray(v);
          g.fillRect(Math.floor(176 - w / 2 + Math.sin(t * 3 + k) * 3), y, Math.max(2, Math.floor(w * (0.3 + 0.7 * Math.abs(Math.sin(k * 7.1 + t))))), 1);
        }
        // dolphins: a parabola above the water, clipped at their surface line
        for (const p of st.pods) {
          const ph = ((t + p.off) % p.period) / p.period;
          const n = Math.floor((t + p.off) / p.period);
          const u = ph / 0.5; // 0..1 in the air during the first half of the cycle
          const dir = n % 2 === 0 ? 1 : -1;
          const xs = dir > 0 ? p.x0 : p.x0 + p.span;
          if (u <= 1.08) {
            const uu = Math.min(u, 1.08);
            const x = xs + dir * p.span * uu;
            const y = p.row - p.h * Math.sin(Math.PI * uu) * 1.0 + 10 * p.s;
            const dy = -p.h * Math.PI * Math.cos(Math.PI * uu);
            let ang = Math.atan2(dy, p.span * dir);
            g.save();
            g.beginPath();
            g.rect(0, 0, W, p.row + 1);
            g.clip();
            if (dir < 0) {
              g.translate(x, y);
              g.scale(-1, 1);
              ang = Math.atan2(dy, p.span);
              dolphin(g, 0, 0, ang, p.s, 1);
            } else dolphin(g, x, y, ang, p.s, 1);
            g.restore();
          }
          // splash when leaving and entering the water
          if (p.last !== n * 2 && u < 0.12) { p.last = n * 2; splash(st, xs + dir * p.span * 0.1, p.row, p.s); }
          if (p.last !== n * 2 + 1 && u > 0.9 && u < 1.1) { p.last = n * 2 + 1; splash(st, xs + dir * p.span * 0.92, p.row, p.s); }
        }
        // spray
        for (let i = st.drops.length - 1; i >= 0; i--) {
          const d = st.drops[i];
          d.vy += 70 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.life -= dt;
          if (d.life <= 0 || d.y > d.floor) { st.drops.splice(i, 1); continue; }
          g.fillStyle = gray(0.5 + d.life);
          g.fillRect(Math.floor(d.x), Math.floor(d.y), 1, 1);
        }
        // a foam line where they come out
        for (const p of st.pods) {
          g.fillStyle = gray(0.45);
          const w = 8 * p.s;
          g.fillRect(Math.floor(p.x0 - w / 2 + Math.sin(t) * 2), p.row + 1, Math.floor(w), 1);
          g.fillRect(Math.floor(p.x0 + p.span - w / 2), p.row + 1, Math.floor(w), 1);
        }
      },
    },

    // synthwave night drive: road to the horizon, palms going by, striped sun
    drive: {
      init(st) {
        st.stars = stars(70, 3, 60);
        const r = rng(11);
        st.mount = [];
        for (let x = 0; x <= W; x += 4) st.mount.push(10 + Math.abs(Math.sin(x * 0.031) * 14 + Math.sin(x * 0.087 + 1) * 7) + r() * 3);
      },
      draw(g, t, st) {
        const hz = 74, cx = W / 2;
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        drawStars(g, st.stars, t);
        stripedSun(g, cx, hz - 6, 34, t * 0.5, 0.75);
        // mountains: dark mass with a bright ridge line
        g.fillStyle = gray(0.12);
        g.beginPath();
        g.moveTo(0, hz);
        st.mount.forEach((h, i) => g.lineTo(i * 4, hz - h * (Math.abs(i * 4 - cx) / cx * 0.8 + 0.25)));
        g.lineTo(W, hz);
        g.fill();
        g.strokeStyle = gray(0.55);
        g.lineWidth = 1;
        g.beginPath();
        st.mount.forEach((h, i) => {
          const y = hz - h * (Math.abs(i * 4 - cx) / cx * 0.8 + 0.25);
          if (i) g.lineTo(i * 4, y); else g.moveTo(0, y);
        });
        g.stroke();
        // ground grid
        g.fillStyle = '#000';
        g.fillRect(0, hz, W, H - hz);
        const speed = 1.6;
        for (let k = 0; k < 14; k++) {
          const z = ((k - (t * speed) % 1) + 0.6);
          const y = hz + 70 / z;
          if (y > H || y < hz) continue;
          g.fillStyle = gray(Math.min(0.6, 0.12 + 2.4 / (z * z + 2)));
          g.fillRect(0, Math.floor(y), W, 1);
        }
        for (let k = -12; k <= 12; k++) {
          g.strokeStyle = gray(0.22);
          g.beginPath();
          g.moveTo(cx + k * 3, hz);
          g.lineTo(cx + k * 60, H);
          g.stroke();
        }
        // road
        g.fillStyle = '#000';
        g.beginPath();
        g.moveTo(cx - 3, hz);
        g.lineTo(cx + 3, hz);
        g.lineTo(cx + 110, H);
        g.lineTo(cx - 110, H);
        g.fill();
        g.strokeStyle = gray(0.9);
        g.beginPath();
        g.moveTo(cx - 3, hz); g.lineTo(cx - 110, H);
        g.moveTo(cx + 3, hz); g.lineTo(cx + 110, H);
        g.stroke();
        for (let k = 0; k < 12; k++) {
          const z = ((k - (t * speed * 2) % 1) + 0.6);
          const z2 = z + 0.45;
          const y1 = hz + 70 / z, y2 = hz + 70 / z2;
          if (y1 < hz) continue;
          g.fillStyle = gray(0.85);
          const w = Math.max(1, 3 / z);
          g.fillRect(Math.floor(cx - w / 2), Math.floor(y2), Math.ceil(w), Math.max(1, Math.floor(Math.min(H, y1) - y2)));
        }
        // palm trees on both sides, coming toward us
        for (let k = 0; k < 6; k++) {
          const z = 6 - ((t * speed * 0.5 + k) % 6);
          if (z < 0.35) continue;
          const side = k % 2 ? 1 : -1;
          const sc = 1 / z;
          const x = cx + side * (40 + 150) * sc * 0.75;
          const base = hz + 70 * sc * 0.75;
          palm(g, x, Math.min(base, H + 30), sc * 1.3, side);
        }
        // our car, seen from behind
        car(g, cx, 140 + Math.sin(t * 7) * 0.5, t);
      },
    },

    // waterfall between two cliffs under the moon
    falls: {
      init(st) {
        st.stars = stars(50, 21, 50);
        const r = rng(5);
        st.streaks = [];
        for (let i = 0; i < 70; i++) st.streaks.push({ x: r(), o: r() * 200, s: 50 + r() * 40, l: 4 + r() * 10, b: 0.5 + r() * 0.5 });
        st.mist = [];
        for (let i = 0; i < 40; i++) st.mist.push({ a: r() * TAU, r: r(), s: 0.3 + r() });
      },
      draw(g, t, st) {
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        drawStars(g, st.stars, t);
        // moon
        g.fillStyle = gray(0.95);
        g.beginPath(); g.arc(200, 22, 10, 0, TAU); g.fill();
        g.fillStyle = '#000';
        g.beginPath(); g.arc(205, 19, 9, 0, TAU); g.fill();
        // far hills
        g.fillStyle = gray(0.14);
        g.beginPath();
        g.moveTo(0, 70);
        for (let x = 0; x <= W; x += 8) g.lineTo(x, 58 + Math.sin(x * 0.05) * 6 + Math.sin(x * 0.13) * 3);
        g.lineTo(W, 70);
        g.fill();
        const top = 40, bottom = 112, x0 = 104, x1 = 152;
        // the falling water
        const wg = g.createLinearGradient(0, top, 0, bottom);
        wg.addColorStop(0, gray(0.55));
        wg.addColorStop(1, gray(0.3));
        g.fillStyle = wg;
        g.fillRect(x0, top, x1 - x0, bottom - top);
        for (const s of st.streaks) {
          const x = x0 + 2 + s.x * (x1 - x0 - 4);
          const y = top + ((s.o + t * s.s) % (bottom - top + 20)) - 10;
          const y0 = Math.max(top + 2, y), y1 = Math.min(bottom, y + s.l);
          if (y1 <= y0) continue;
          g.fillStyle = gray(s.b);
          g.fillRect(Math.floor(x), Math.floor(y0), 1, Math.ceil(y1 - y0));
        }
        // lip of the fall
        g.fillStyle = gray(0.9);
        g.fillRect(x0, top, x1 - x0, 2);
        // cliffs
        const cliff = (pts, v) => {
          g.fillStyle = gray(v);
          g.beginPath();
          g.moveTo(pts[0][0], pts[0][1]);
          for (const p of pts) g.lineTo(p[0], p[1]);
          g.fill();
        };
        cliff([[0, 30], [40, 26], [70, 34], [96, 36], [106, 38], [104, 70], [110, 120], [0, 120]], 0);
        cliff([[256, 22], [220, 30], [180, 34], [156, 37], [150, 40], [152, 80], [146, 120], [256, 120]], 0);
        // rock layers
        g.strokeStyle = gray(0.26);
        for (const [ax, ay, bx, by] of [[10, 50, 60, 46], [30, 66, 96, 62], [4, 84, 70, 88], [40, 102, 104, 98], [160, 52, 230, 48], [170, 70, 250, 74], [156, 90, 220, 86], [190, 104, 254, 108]]) {
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        }
        g.strokeStyle = gray(0.45);
        g.beginPath(); g.moveTo(106, 38); g.lineTo(104, 70); g.lineTo(110, 112); g.moveTo(150, 40); g.lineTo(152, 80); g.lineTo(146, 112); g.stroke();
        g.strokeStyle = gray(0.5);
        g.beginPath();
        g.moveTo(0, 30); g.lineTo(40, 26); g.lineTo(70, 34); g.lineTo(96, 36); g.lineTo(106, 38);
        g.moveTo(256, 22); g.lineTo(220, 30); g.lineTo(180, 34); g.lineTo(156, 37); g.lineTo(150, 40);
        g.stroke();
        // pine trees on the cliffs
        for (const [x, y, s] of [[20, 30, 1], [34, 28, 0.8], [62, 33, 0.9], [196, 31, 1], [232, 27, 0.85], [176, 34, 0.7]]) pine(g, x, y, s);
        // pool with ripples and mist
        g.fillStyle = gray(0.04);
        g.fillRect(0, 112, W, H - 112);
        for (let k = 0; k < 6; k++) {
          const ph = (t * 0.5 + k / 6) % 1;
          g.strokeStyle = gray(0.6 * (1 - ph));
          g.beginPath();
          g.ellipse(128, 114, 20 + ph * 110, 3 + ph * 22, 0, 0, Math.PI);
          g.stroke();
        }
        for (const m of st.mist) {
          const a = m.a + t * 0.4 * m.s;
          const rr = 10 + ((m.r * 30 + t * 6 * m.s) % 30);
          g.fillStyle = gray(0.7 * (1 - rr / 40));
          g.fillRect(Math.floor(128 + Math.cos(a) * rr * 1.5), Math.floor(112 - Math.abs(Math.sin(a)) * rr * 0.5), 2, 1);
        }
      },
    },

    // spectrum analyzer with falling peak caps, the classic stereo display
    spectrum: {
      init(st) {
        st.bars = new Array(32).fill(0);
        st.peaks = new Array(32).fill(0);
        st.hold = new Array(32).fill(0);
        st.r = rng(9);
      },
      draw(g, t, st, dt) {
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        const n = st.bars.length;
        const bw = 6, gap = 2;
        const x0 = Math.floor((W - n * (bw + gap)) / 2);
        const base = 104, segH = 3, segs = 22;
        // a groove that changes slowly, with kicks
        const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.05)), 8);
        for (let i = 0; i < n; i++) {
          const f = i / n;
          let v = 0.55 * Math.exp(-f * 2.2) * (0.6 + 0.4 * Math.sin(t * 1.7 + i * 0.4))
            + 0.25 * (0.5 + 0.5 * Math.sin(t * 3.1 - i * 0.7))
            + 0.25 * beat * Math.exp(-f * 4)
            + 0.15 * st.r();
          v = Math.max(0.04, Math.min(1, v));
          st.bars[i] += (v - st.bars[i]) * Math.min(1, dt * (v > st.bars[i] ? 18 : 6));
          if (st.bars[i] > st.peaks[i]) { st.peaks[i] = st.bars[i]; st.hold[i] = 0.5; } else if ((st.hold[i] -= dt) < 0) st.peaks[i] = Math.max(0, st.peaks[i] - dt * 0.6);
          const lit = Math.round(st.bars[i] * segs);
          const x = x0 + i * (bw + gap);
          for (let k = 0; k < segs; k++) {
            const y = base - (k + 1) * (segH + 1);
            g.fillStyle = k < lit ? gray(k > segs * 0.75 ? 1 : 0.7) : gray(0.1);
            g.fillRect(x, y, bw, segH);
          }
          const py = base - (Math.round(st.peaks[i] * segs) + 1) * (segH + 1);
          g.fillStyle = gray(1);
          g.fillRect(x, py, bw, 1);
          // reflection
          for (let k = 0; k < Math.min(lit, 8); k++) {
            g.fillStyle = gray(0.22 - k * 0.025);
            g.fillRect(x, base + 3 + k * 4, bw, 2);
          }
        }
        // frequency ticks
        g.fillStyle = gray(0.4);
        for (let i = 0; i <= 8; i++) g.fillRect(x0 + i * (n / 8) * (bw + gap) - 1, 10, 1, 3);
        g.fillRect(x0 - 1, 12, n * (bw + gap), 1);
      },
    },

    // lighthouse on the rocks, its beam sweeping the night sea
    lighthouse: {
      init(st) {
        st.stars = stars(80, 31, 80);
      },
      draw(g, t, st) {
        const hz = 88, lx = 70, ly = 38;
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        drawStars(g, st.stars, t);
        // beam: a wedge that turns around; it gets wider and dimmer as it goes away
        const a = t * 0.9;
        const dx = Math.cos(a);
        const towardUs = Math.sin(a);
        const len = 210;
        const spread = 0.09 + 0.05 * Math.max(0, towardUs);
        const ex = lx + dx * len, ey = ly + 4 * Math.sin(a * 2);
        const bg = g.createLinearGradient(lx, ly, ex, ey);
        const bv = 0.35 + 0.4 * Math.max(0, towardUs);
        bg.addColorStop(0, gray(bv + 0.3));
        bg.addColorStop(1, gray(0.05));
        g.fillStyle = bg;
        g.beginPath();
        g.moveTo(lx, ly);
        g.lineTo(ex, ey - len * spread);
        g.lineTo(ex, ey + len * spread);
        g.fill();
        // sea
        g.fillStyle = gray(0.04);
        g.fillRect(0, hz, W, H - hz);
        for (let row = 0; row < 14; row++) {
          const y = hz + 2 + row * row * 0.22 + row * 2;
          g.fillStyle = gray(0.16 + row * 0.02);
          const step = 10 + row * 3;
          for (let x = -step; x < W + step; x += step) {
            const xx = x + ((t * (3 + row * 0.6) + row * 13) % step);
            g.fillRect(Math.floor(xx), Math.floor(y + Math.sin(t * 1.5 + x * 0.1) * 0.8), Math.floor(step * 0.45), 1);
          }
        }
        // where the beam touches the water
        const hit = lx + dx * 120;
        g.fillStyle = gray(0.3 + 0.5 * Math.max(0, towardUs));
        for (let k = 0; k < 6; k++) g.fillRect(Math.floor(hit - 14 + Math.sin(t * 4 + k) * 4), hz + 4 + k * 3, 28 - k * 2, 1);
        // rocks
        g.fillStyle = gray(0.12);
        g.beginPath();
        g.moveTo(30, hz + 8); g.lineTo(46, 74); g.lineTo(62, 70); g.lineTo(84, 72); g.lineTo(98, 80); g.lineTo(112, hz + 8);
        g.fill();
        g.strokeStyle = gray(0.4);
        g.beginPath(); g.moveTo(30, hz + 8); g.lineTo(46, 74); g.lineTo(62, 70); g.lineTo(84, 72); g.lineTo(98, 80); g.lineTo(112, hz + 8); g.stroke();
        // tower with stripes
        g.fillStyle = gray(0.75);
        g.beginPath(); g.moveTo(63, 72); g.lineTo(66, 44); g.lineTo(74, 44); g.lineTo(77, 72); g.fill();
        g.fillStyle = gray(0.2);
        g.fillRect(64, 52, 12, 4);
        g.fillRect(64, 62, 13, 4);
        g.fillStyle = gray(0.5);
        g.fillRect(64, 42, 12, 2);
        g.fillRect(66, 33, 8, 1);
        g.fillStyle = gray(1);
        g.fillRect(66, 35, 8, 7);
        g.fillStyle = gray(0.6);
        g.beginPath(); g.moveTo(65, 34); g.lineTo(70, 29); g.lineTo(75, 34); g.fill();
        // a small boat far away, rocking
        const bx = (W + 30) - ((t * 5) % (W + 60));
        const rock = Math.sin(t * 1.8) * 1;
        g.fillStyle = gray(0.55);
        g.fillRect(Math.floor(bx), hz + 1 + rock, 12, 2);
        g.fillRect(Math.floor(bx + 5), hz - 9 + rock, 1, 10);
        g.beginPath(); g.moveTo(bx + 6, hz - 9 + rock); g.lineTo(bx + 11, hz - 1 + rock); g.lineTo(bx + 6, hz - 1 + rock); g.fill();
        g.fillStyle = gray(1);
        g.fillRect(Math.floor(bx + 1), hz + rock, 1, 1);
      },
    },

    // ringed planet turning slowly while stars stream past
    planet: {
      init(st) {
        const r = rng(17);
        st.warp = [];
        for (let i = 0; i < 90; i++) st.warp.push({ a: r() * TAU, z: r(), s: 0.15 + r() * 0.3 });
        st.moon = 0;
      },
      draw(g, t, st, dt) {
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        const cx = 128, cy = 72;
        // stars flying out from the middle
        for (const s of st.warp) {
          s.z += dt * s.s;
          if (s.z > 1) s.z -= 1;
          const d = Math.pow(s.z, 2.2) * 170;
          const x = cx + Math.cos(s.a) * d * 1.6, y = cy + Math.sin(s.a) * d;
          const l = 1 + s.z * 4;
          g.strokeStyle = gray(0.2 + s.z * 0.8);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - Math.cos(s.a) * l * 1.6, y - Math.sin(s.a) * l);
          g.stroke();
        }
        const px = 150, py = 70, pr = 30;
        const tilt = -0.32;
        const ring = (back) => {
          g.save();
          g.translate(px, py);
          g.rotate(tilt);
          for (let k = 0; k < 3; k++) {
            g.strokeStyle = gray([0.75, 0.5, 0.9][k]);
            g.lineWidth = k === 1 ? 2 : 1;
            g.beginPath();
            g.ellipse(0, 0, pr * (1.45 + k * 0.17), pr * (0.34 + k * 0.04), 0, back ? Math.PI : 0, back ? TAU : Math.PI);
            g.stroke();
          }
          g.restore();
        };
        ring(true);
        // the planet, lit from the left, with drifting bands
        g.save();
        g.beginPath(); g.arc(px, py, pr, 0, TAU); g.clip();
        const pg = g.createRadialGradient(px - 12, py - 12, 2, px, py, pr * 1.1);
        pg.addColorStop(0, gray(1));
        pg.addColorStop(0.45, gray(0.6));
        pg.addColorStop(1, gray(0.05));
        g.fillStyle = pg;
        g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        for (let k = -4; k <= 4; k++) {
          const yy = py + k * 7 + Math.sin(t * 0.3 + k) * 1.5;
          g.save();
          g.translate(px, yy);
          g.rotate(tilt);
          g.fillRect(-pr * 1.2, -1, pr * 2.4, 2 + (k & 1));
          g.restore();
        }
        g.restore();
        ring(false);
        // little moon going around
        const ma = t * 0.6;
        const mx = px + Math.cos(ma) * 62, my = py + Math.sin(ma) * 16 - Math.cos(ma) * 6;
        if (Math.sin(ma) > -0.2 || Math.abs(mx - px) > pr) {
          g.fillStyle = gray(0.85);
          g.beginPath(); g.arc(mx, my, 3.5, 0, TAU); g.fill();
        }
      },
    },
  };

  function car(g, x, y, t) {
    const w = 64;
    // body
    g.fillStyle = gray(0.1);
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.lineTo(x - w / 2, y - 12);
    g.quadraticCurveTo(x - w / 2, y - 15, x - w / 2 + 4, y - 15);
    g.lineTo(x - 19, y - 16);
    g.lineTo(x - 15, y - 26);
    g.lineTo(x + 15, y - 26);
    g.lineTo(x + 19, y - 16);
    g.lineTo(x + w / 2 - 4, y - 15);
    g.quadraticCurveTo(x + w / 2, y - 15, x + w / 2, y - 12);
    g.lineTo(x + w / 2, y);
    g.fill();
    // outline and rear window
    g.strokeStyle = gray(0.6);
    g.stroke();
    g.fillStyle = gray(0.28);
    g.beginPath();
    g.moveTo(x - 16, y - 17); g.lineTo(x - 13, y - 24); g.lineTo(x + 13, y - 24); g.lineTo(x + 16, y - 17);
    g.fill();
    // tail lights, plate, bumper
    const pulse = 0.85 + 0.15 * Math.sin(t * 3);
    g.fillStyle = gray(pulse);
    g.fillRect(x - w / 2 + 2, y - 12, 14, 3);
    g.fillRect(x + w / 2 - 16, y - 12, 14, 3);
    g.fillStyle = gray(0.45);
    g.fillRect(x - 8, y - 10, 16, 5);
    g.fillStyle = '#000';
    g.fillRect(x - 6, y - 9, 12, 3);
    g.fillStyle = gray(0.35);
    g.fillRect(x - w / 2, y - 4, w, 1);
    // exhaust puffs
    for (let k = 0; k < 3; k++) {
      const ph = (t * 1.5 + k / 3) % 1;
      g.fillStyle = gray(0.35 * (1 - ph));
      g.fillRect(Math.floor(x + 20 + ph * 6), Math.floor(y - 2 - ph * 6), 2, 2);
    }
  }

  function palm(g, x, base, s, side) {
    if (s < 0.08) return;
    const h = 60 * s;
    g.strokeStyle = gray(0.35);
    g.lineWidth = Math.max(1, 3 * s);
    g.beginPath();
    g.moveTo(x, base);
    g.quadraticCurveTo(x - side * 8 * s, base - h * 0.6, x - side * 4 * s, base - h);
    g.stroke();
    const tx = x - side * 4 * s, ty = base - h;
    g.strokeStyle = gray(0.6);
    g.lineWidth = Math.max(1, 2 * s);
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.55;
      const l = 22 * s;
      g.beginPath();
      g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + Math.cos(a) * l * 0.7, ty + Math.sin(a) * l * 0.7 - 6 * s, tx + Math.cos(a) * l, ty + Math.sin(a) * l + 8 * s);
      g.stroke();
    }
    g.lineWidth = 1;
  }

  function pine(g, x, y, s) {
    g.fillStyle = gray(0.22);
    g.beginPath();
    g.moveTo(x, y - 16 * s);
    g.lineTo(x + 6 * s, y);
    g.lineTo(x - 6 * s, y);
    g.fill();
    g.strokeStyle = gray(0.45);
    g.beginPath();
    g.moveTo(x, y - 16 * s); g.lineTo(x + 6 * s, y);
    g.stroke();
  }

  function splash(st, x, y, s) {
    const n = Math.round(12 * s);
    for (let i = 0; i < n; i++) {
      st.drops.push({ x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 30, vy: -25 - Math.random() * 35 * s, life: 0.5 + Math.random() * 0.5, floor: y + 2 });
    }
  }

  /* Draws a scene for one preset instance and returns its canvas. */
  const Scenes = {
    W, H,
    render(inst, t, dt) {
      const sc = SCENES[inst.preset.scene];
      if (!sc) return null;
      let st = inst.scene;
      if (!st) {
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        st = inst.scene = { canvas: c, g: c.getContext('2d') };
        st.g.imageSmoothingEnabled = false;
        sc.init(st);
        st.last = t;
      }
      const step = Math.max(0, Math.min(0.1, dt === undefined ? t - st.last : dt));
      st.last = t;
      sc.draw(st.g, t, st, step);
      return st.canvas;
    },
    has: (id) => !!SCENES[id],
  };

  AV.Scenes = Scenes;
})(window.AV = window.AV || {});
