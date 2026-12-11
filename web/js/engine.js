/*
 * WebGL2 engine in the style of the old visualizers:
 *   1) warp: the previous frame is distorted (zoom, rotation, ripples), darkened and tinted
 *   2) draw: new shapes (waves, rings, bars) are added on top
 *   3) composite: stretches the low-res image to the screen + retro effects
 */
(function (AV) {
  'use strict';

  const VS_FULL = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FS_WARP = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uPrev;
uniform vec2 uRes;
uniform float uTime;
uniform float uZoom, uRot, uSwirl, uRipAmp, uRipFreq, uRipSpeed;
uniform float uDecay, uHue, uBlur, uMirror, uHole, uNoise, uEdge, uFade;
uniform float uWaveX, uWaveY;
uniform float uFlow, uFlowScale, uFlowSpeed;
uniform float uSoft, uEdgeGlow, uEdgeWidth, uFog, uFogScale, uFogSpeed, uCore, uCoreSize, uCoreRays;
uniform vec2 uDrift, uCenter;
uniform vec3 uTint;

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), u.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), u.x), u.y);
}
// smooth flow field: warps the image like smoke/ink
vec2 flow(vec2 p) {
  float t = uTime * uFlowSpeed;
  vec2 q = p * uFlowScale;
  return vec2(
    vn(q + vec2(t, 1.7)) + 0.5 * vn(q * 2.03 + vec2(-t * 1.3, 9.2)),
    vn(q + vec2(5.2, -t)) + 0.5 * vn(q * 2.03 + vec2(3.1, t * 1.1))) - 0.75;
}

vec3 hueRot(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}
vec4 samp(vec2 uv) {
  if (uEdge > 1.5) uv = 1.0 - abs(1.0 - mod(uv, 2.0));
  vec4 c = texture(uPrev, uv);
  if (uEdge < 0.5) {
    vec2 m = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    c *= m.x * m.y;
  }
  return c;
}
void main() {
  float asp = uRes.x / uRes.y;
  vec2 p = (vUv - uCenter) * vec2(asp, 1.0);
  float r = length(p);
  float a = atan(p.y, p.x);
  if (uMirror > 0.5) {
    float s = 6.2831853 / uMirror;
    a = mod(a, s);
    a = abs(a - s * 0.5);
  }
  a += uRot + uSwirl * (1.0 - smoothstep(0.0, 0.9, r));
  r += uRipAmp * sin(r * uRipFreq - uTime * uRipSpeed);
  r /= uZoom;
  p = vec2(cos(a), sin(a)) * r;
  p += uNoise * 0.01 * vec2(
    sin(p.y * 9.0 + uTime * 1.3) + 0.5 * sin(p.y * 23.0 - uTime * 0.7),
    cos(p.x * 8.0 - uTime * 1.1) + 0.5 * cos(p.x * 19.0 + uTime * 0.9));
  if (uFlow > 0.0) p += uFlow * 0.01 * flow(p);
  p.x += uWaveX * sin(p.y * 7.0 + uTime * 0.9);
  p.y += uWaveY * sin(p.x * 6.0 + uTime * 0.7);
  vec2 uv = p / vec2(asp, 1.0) + uCenter - uDrift;
  vec4 c;
  if (abs(uBlur) > 0.001) {
    vec2 d = (uv - uCenter) * uBlur * 0.05;
    c = (samp(uv) + samp(uv - d) + samp(uv - d * 2.0) + samp(uv - d * 3.0)) * 0.25;
  } else {
    c = samp(uv);
  }
  // soften (diffusion): trails become smoke/watercolor instead of hard lines
  if (uSoft > 0.0) {
    vec2 px = 1.5 / uRes;
    vec3 nb = (samp(uv + vec2(px.x, 0.0)).rgb + samp(uv - vec2(px.x, 0.0)).rgb +
               samp(uv + vec2(0.0, px.y)).rgb + samp(uv - vec2(0.0, px.y)).rgb) * 0.25;
    c.rgb = mix(c.rgb, nb, uSoft);
  }
  vec3 col = c.rgb * uDecay * uTint;
  // continuous light sources that the warp drags around, keeping the screen full
  vec2 q = (vUv - uCenter) * vec2(asp, 1.0);
  float rq = length(q);
  vec2 dirq = q / max(rq, 1e-4);
  float inj = 0.0;
  if (uEdgeGlow > 0.0) {
    float e = smoothstep(0.5 - uEdgeWidth, 0.6, rq);
    float m = vn(dirq * 2.5 + vec2(uTime * 0.11, uTime * 0.37));
    inj += uEdgeGlow * e * (0.08 + 0.92 * m * m);
  }
  if (uCore > 0.0) {
    float cr = 1.0 - smoothstep(0.0, uCoreSize, rq);
    float rays = vn(dirq * uCoreRays + vec2(uTime * 0.17, -uTime * 0.11));
    inj += uCore * cr * (0.06 + 0.94 * rays * rays * rays);
  }
  if (uFog > 0.0) {
    vec2 fq = q * uFogScale + uTime * uFogSpeed * vec2(0.7, -0.4);
    float n = vn(fq) * 0.6 + vn(fq * 2.13 + 3.7) * 0.3 + vn(fq * 4.37 - 1.1) * 0.1;
    inj += uFog * smoothstep(0.38, 0.85, n);
  }
  col += inj;
  if (abs(uHue) > 0.00001) col = hueRot(col, uHue);
  col -= uFade;
  if (uHole > 0.0) {
    float rr = length((vUv - uCenter) * vec2(asp, 1.0));
    col *= smoothstep(uHole, uHole + 0.15, rr);
  }
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  const VS_DRAW = `#version 300 es
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec3 aLocal;
layout(location = 2) in vec4 aCol;
uniform float uAsp;
out vec3 vL;
out vec4 vC;
void main() {
  vL = aLocal;
  vC = aCol;
  gl_Position = vec4(aPos.x / uAsp, aPos.y, 0.0, 1.0);
}`;

  const FS_DRAW = `#version 300 es
precision highp float;
in vec3 vL;
in vec4 vC;
out vec4 o;
void main() {
  float d = length(vL.xy);
  float f = clamp(1.0 - d, 0.0, 1.0);
  f = vL.z > 0.0 ? pow(f, vL.z) : 1.0;
  o = vec4(vC.rgb * vC.a * f, 1.0);
}`;

  const FS_COMP = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform sampler2D uPal;
uniform vec2 uRes;
uniform float uPixel, uPalMix, uScan, uDither, uVig, uBright, uDot, uRaw;
const float bayer[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main() {
  vec2 uv = vUv;
  vec3 c;
  if (uDot > 0.5) {
    // dot-matrix display: each internal pixel is one round dot, in a few dithered levels
    vec2 p = uv * uRes;
    vec2 cell = min(floor(p), uRes - 1.0);
    vec2 f = fract(p) - 0.5;
    vec3 s = texelFetch(uTex, ivec2(cell), 0).rgb;
    float l = clamp(max(max(s.r, s.g), s.b) * 0.65 + dot(s, vec3(0.299, 0.587, 0.114)) * 0.45, 0.0, 1.0);
    ivec2 bp = ivec2(cell) & 3;
    float bv = (bayer[bp.y * 4 + bp.x] + 0.5) / 16.0;
    vec3 pc;
    if (uRaw > 0.5) {
      // full-color clip: its own colors, a little brighter
      pc = min(s * 1.12, 1.0);
    } else {
      l = clamp(floor(l * 3.0 + bv) / 3.0, 0.0, 1.0);
      pc = texture(uPal, vec2(l, 0.5)).rgb;
    }
    float d = length(f);
    float m = smoothstep(0.5, 0.32, d);
    float halo = smoothstep(0.75, 0.2, d) * 0.22;
    // bloom: the light of the lit dots spreads over the glass around them
    vec2 px = 1.0 / uRes;
    float bl = 0.0;
    vec3 bc = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982 + 0.39;
      vec2 o = vec2(cos(a), sin(a)) * px;
      vec3 s1 = texture(uTex, uv + o * 1.7).rgb;
      vec3 s2 = texture(uTex, uv + o * 3.6).rgb;
      bl += max(max(s1.r, s1.g), s1.b) + 0.55 * max(max(s2.r, s2.g), s2.b);
      bc += s1 + 0.55 * s2;
    }
    bl = clamp(bl / 12.4, 0.0, 1.0);
    vec3 glow = uRaw > 0.5 ? bc / (12.4 * max(bl, 0.05)) : texture(uPal, vec2(bl * 0.8, 0.5)).rgb;
    c = pc * (m + halo) + vec3(0.012, 0.03, 0.036) * m * (1.0 - l) + glow * bl * bl * 0.6;
    if (uVig > 0.0) {
      vec2 q = uv - 0.5;
      c *= 1.0 - uVig * pow(length(q) * 1.35, 2.6);
    }
    o = vec4(clamp(c * uBright, 0.0, 1.0), 1.0);
    return;
  }
  if (uPixel > 0.5) {
    ivec2 ip = ivec2(min(floor(uv * uRes), uRes - 1.0));
    c = texelFetch(uTex, ip, 0).rgb;
  } else {
    c = texture(uTex, uv).rgb;
  }
  if (uPalMix > 0.0) {
    float l = clamp(max(max(c.r, c.g), c.b) * 0.65 + dot(c, vec3(0.299, 0.587, 0.114)) * 0.45, 0.0, 1.0);
    vec3 pc = texture(uPal, vec2(l, 0.5)).rgb;
    c = mix(c, pc, uPalMix);
  }
  c *= uBright;
  if (uDither > 0.5) {
    ivec2 ip = ivec2(uv * uRes) & 3;
    float bv = (bayer[ip.y * 4 + ip.x] + 0.5) / 16.0 - 0.5;
    vec3 lv = vec3(31.0, 63.0, 31.0);
    c = floor(c * lv + 0.5 + bv) / lv;
  }
  if (uScan > 0.0) {
    float ph = fract(uv.y * uRes.y);
    float s = 0.5 - 0.5 * cos(ph * 6.2831853);
    c *= 1.0 - uScan * 0.5 * (1.0 - s);
  }
  if (uVig > 0.0) {
    vec2 q = uv - 0.5;
    c *= 1.0 - uVig * pow(length(q) * 1.35, 2.6);
  }
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

  // a picture drawn on a 2D canvas (the Head Unit scenes), added on top like the shapes
  const FS_SCENE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uImg;
uniform float uW;
void main() {
  o = vec4(texture(uImg, vec2(vUv.x, 1.0 - vUv.y)).rgb * uW, 1.0);
}`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error('Shader: ' + log);
    }
    return s;
  }

  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('Program: ' + gl.getProgramInfoLog(p));
    }
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const name = info.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  /* Geometry: 9 floats per vertex (pos2, local3, color4). Centered
     coordinates: y from -1 (bottom) to 1 (top), x from -asp to asp. */
  class Geo {
    constructor() {
      this.data = new Float32Array(9 * 6 * 4096);
      this.count = 0;
      this.px = 1 / 180;
    }
    reset(resY) {
      this.count = 0;
      this.px = 2 / resY;
    }
    _grow() {
      const d = new Float32Array(this.data.length * 2);
      d.set(this.data);
      this.data = d;
    }
    v(x, y, lx, ly, h, r, g, b, a) {
      if ((this.count + 1) * 9 > this.data.length) this._grow();
      const d = this.data;
      let i = this.count * 9;
      d[i++] = x; d[i++] = y; d[i++] = lx; d[i++] = ly; d[i++] = h;
      d[i++] = r; d[i++] = g; d[i++] = b; d[i] = a;
      this.count++;
    }
    /* polyline; pts = [x0,y0,x1,y1,...]; optional cols = [r,g,b,...] per point */
    line(pts, widthPx, col, alpha, hard = 0.7, closed = false, cols = null) {
      const n = pts.length / 2;
      if (n < 2) return;
      const w = widthPx * this.px;
      const segs = closed ? n : n - 1;
      for (let s = 0; s < segs; s++) {
        const i0 = s, i1 = (s + 1) % n;
        const x0 = pts[i0 * 2], y0 = pts[i0 * 2 + 1];
        const x1 = pts[i1 * 2], y1 = pts[i1 * 2 + 1];
        let dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx, dy) || 1e-6;
        // extend a little so the joints don't leave gaps
        const ex = dx / len * w * 0.5, ey = dy / len * w * 0.5;
        const nx = -dy / len * w, ny = dx / len * w;
        let r0, g0, b0, r1, g1, b1;
        if (cols) {
          r0 = cols[i0 * 3]; g0 = cols[i0 * 3 + 1]; b0 = cols[i0 * 3 + 2];
          r1 = cols[i1 * 3]; g1 = cols[i1 * 3 + 1]; b1 = cols[i1 * 3 + 2];
        } else {
          r0 = r1 = col[0]; g0 = g1 = col[1]; b0 = b1 = col[2];
        }
        const ax = x0 - ex, ay = y0 - ey, bx = x1 + ex, by = y1 + ey;
        this.v(ax + nx, ay + ny, 0, 1, hard, r0, g0, b0, alpha);
        this.v(ax - nx, ay - ny, 0, -1, hard, r0, g0, b0, alpha);
        this.v(bx + nx, by + ny, 0, 1, hard, r1, g1, b1, alpha);
        this.v(bx + nx, by + ny, 0, 1, hard, r1, g1, b1, alpha);
        this.v(ax - nx, ay - ny, 0, -1, hard, r0, g0, b0, alpha);
        this.v(bx - nx, by - ny, 0, -1, hard, r1, g1, b1, alpha);
      }
    }
    blob(x, y, rad, col, alpha, hard = 2.2) {
      const x0 = x - rad, x1 = x + rad, y0 = y - rad, y1 = y + rad;
      const [r, g, b] = col;
      this.v(x0, y0, -1, -1, hard, r, g, b, alpha);
      this.v(x1, y0, 1, -1, hard, r, g, b, alpha);
      this.v(x1, y1, 1, 1, hard, r, g, b, alpha);
      this.v(x0, y0, -1, -1, hard, r, g, b, alpha);
      this.v(x1, y1, 1, 1, hard, r, g, b, alpha);
      this.v(x0, y1, -1, 1, hard, r, g, b, alpha);
    }
    rect(x0, y0, x1, y1, cBot, cTop, alpha) {
      this.v(x0, y0, 0, 0, 0, cBot[0], cBot[1], cBot[2], alpha);
      this.v(x1, y0, 0, 0, 0, cBot[0], cBot[1], cBot[2], alpha);
      this.v(x1, y1, 0, 0, 0, cTop[0], cTop[1], cTop[2], alpha);
      this.v(x0, y0, 0, 0, 0, cBot[0], cBot[1], cBot[2], alpha);
      this.v(x1, y1, 0, 0, 0, cTop[0], cTop[1], cTop[2], alpha);
      this.v(x0, y1, 0, 0, 0, cTop[0], cTop[1], cTop[2], alpha);
    }
  }

  class Engine {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: !!opts.preserve,
        powerPreference: 'high-performance',
      });
      if (!gl) throw new Error('WebGL2 not available');
      this.gl = gl;
      this.geo = new Geo();
      this.resW = 0;
      this.resH = 0;
      this.cur = 0;
      this.paletteKey = null;
      this._init();
    }

    _init() {
      const gl = this.gl;
      this.pWarp = program(gl, VS_FULL, FS_WARP);
      this.pDraw = program(gl, VS_DRAW, FS_DRAW);
      this.pComp = program(gl, VS_FULL, FS_COMP);
      this.pScene = program(gl, VS_FULL, FS_SCENE);
      this.sceneTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.vaoFull = gl.createVertexArray();

      this.vaoDraw = gl.createVertexArray();
      this.vbo = gl.createBuffer();
      gl.bindVertexArray(this.vaoDraw);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      const stride = 9 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 8);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 20);
      gl.bindVertexArray(null);

      this.palTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.palTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      this.targets = [];
    }

    setResolution(w, h) {
      w = Math.max(16, Math.round(w));
      h = Math.max(16, Math.round(h));
      if (w === this.resW && h === this.resH) return;
      const gl = this.gl;
      const old = this.targets;
      const fresh = [];
      for (let i = 0; i < 2; i++) {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        fresh.push({ tex, fbo });
      }
      // keep the current image when the resolution changes
      if (old.length) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old[this.cur].fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fresh[0].fbo);
        gl.blitFramebuffer(0, 0, this.resW, this.resH, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
        for (const t of old) {
          gl.deleteTexture(t.tex);
          gl.deleteFramebuffer(t.fbo);
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.targets = fresh;
      this.cur = 0;
      this.resW = w;
      this.resH = h;
    }

    clear() {
      const gl = this.gl;
      for (const t of this.targets) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    setPalette(key, stops) {
      if (key === this.paletteKey) return;
      this.paletteKey = key;
      const data = new Uint8Array(256 * 4);
      for (let i = 0; i < 256; i++) {
        const x = i / 255;
        let k = 0;
        while (k < stops.length - 2 && x > stops[k + 1][0]) k++;
        const [x0, c0] = stops[k];
        const [x1, c1] = stops[k + 1];
        const f = Math.min(1, Math.max(0, (x - x0) / Math.max(1e-6, x1 - x0)));
        for (let j = 0; j < 3; j++) data[i * 4 + j] = Math.round((c0[j] + (c1[j] - c0[j]) * f) * 255);
        data[i * 4 + 3] = 255;
      }
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.palTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }

    /* precomputed palette (256 RGBA colors), updated every frame */
    setPaletteData(data) {
      this.paletteKey = null;
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.palTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }

    /* w: warp parameters already scaled for dt; draw(geo) fills the geometry; post: effects */
    render(time, w, drawFn, post) {
      const gl = this.gl;
      const src = this.targets[this.cur];
      const dst = this.targets[1 - this.cur];

      // 1) warp
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, this.resW, this.resH);
      gl.disable(gl.BLEND);
      const pw = this.pWarp;
      gl.useProgram(pw.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      const u = pw.u;
      gl.uniform1i(u.uPrev, 0);
      gl.uniform2f(u.uRes, this.resW, this.resH);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uZoom, w.zoom);
      gl.uniform1f(u.uRot, w.rot);
      gl.uniform1f(u.uSwirl, w.swirl);
      gl.uniform1f(u.uRipAmp, w.ripAmp);
      gl.uniform1f(u.uRipFreq, w.ripFreq);
      gl.uniform1f(u.uRipSpeed, w.ripSpeed);
      gl.uniform1f(u.uDecay, w.decay);
      gl.uniform1f(u.uHue, w.hue);
      gl.uniform1f(u.uBlur, w.blur);
      gl.uniform1f(u.uMirror, w.mirror);
      gl.uniform1f(u.uHole, w.hole);
      gl.uniform1f(u.uNoise, w.noise);
      gl.uniform1f(u.uEdge, w.edge);
      gl.uniform1f(u.uFade, w.fade);
      gl.uniform1f(u.uWaveX, w.waveX);
      gl.uniform1f(u.uWaveY, w.waveY);
      gl.uniform1f(u.uFlow, w.flow);
      gl.uniform1f(u.uFlowScale, w.flowScale);
      gl.uniform1f(u.uFlowSpeed, w.flowSpeed);
      gl.uniform1f(u.uSoft, w.soft || 0);
      gl.uniform1f(u.uEdgeGlow, w.edgeGlow || 0);
      gl.uniform1f(u.uEdgeWidth, w.edgeWidth || 0.3);
      gl.uniform1f(u.uFog, w.fog || 0);
      gl.uniform1f(u.uFogScale, w.fogScale || 2.5);
      gl.uniform1f(u.uFogSpeed, w.fogSpeed || 0.04);
      gl.uniform1f(u.uCore, w.core || 0);
      gl.uniform1f(u.uCoreSize, w.coreSize || 0.25);
      gl.uniform1f(u.uCoreRays, w.coreRays || 4);
      gl.uniform2f(u.uDrift, w.driftX, w.driftY);
      gl.uniform2f(u.uCenter, 0.5 + w.cx, 0.5 + w.cy);
      gl.uniform3f(u.uTint, w.tint[0], w.tint[1], w.tint[2]);
      gl.bindVertexArray(this.vaoFull);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 2) new shapes, added on top
      const geo = this.geo;
      geo.reset(this.resH);
      drawFn(geo, this.resW / this.resH);
      if (geo.count > 0) {
        gl.enable(gl.BLEND);
        // MAX instead of add: line joints don't blow out to white
        gl.blendEquation(gl.MAX);
        gl.useProgram(this.pDraw.p);
        gl.uniform1f(this.pDraw.u.uAsp, this.resW / this.resH);
        gl.bindVertexArray(this.vaoDraw);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, geo.data.subarray(0, geo.count * 9), gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, geo.count);
        gl.blendEquation(gl.FUNC_ADD);
        gl.disable(gl.BLEND);
      }

      // 2b) scenes: pictures from a 2D canvas, mixed in with MAX like the shapes
      if (post.scenes && post.scenes.length) {
        const ps = this.pScene;
        gl.useProgram(ps.p);
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.MAX);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
        gl.uniform1i(ps.u.uImg, 0);
        gl.bindVertexArray(this.vaoFull);
        for (const sc of post.scenes) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sc.canvas);
          gl.uniform1f(ps.u.uW, sc.w);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.blendEquation(gl.FUNC_ADD);
        gl.disable(gl.BLEND);
      }

      // 3) composite to the screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      const pc = this.pComp;
      gl.useProgram(pc.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, dst.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.palTex);
      gl.uniform1i(pc.u.uTex, 0);
      gl.uniform1i(pc.u.uPal, 1);
      gl.uniform2f(pc.u.uRes, this.resW, this.resH);
      gl.uniform1f(pc.u.uPixel, post.pixel ? 1 : 0);
      gl.uniform1f(pc.u.uPalMix, post.palMix || 0);
      gl.uniform1f(pc.u.uScan, post.scan || 0);
      gl.uniform1f(pc.u.uDither, post.dither ? 1 : 0);
      gl.uniform1f(pc.u.uVig, post.vignette || 0);
      gl.uniform1f(pc.u.uBright, post.bright || 1);
      gl.uniform1f(pc.u.uDot, post.dot ? 1 : 0);
      gl.uniform1f(pc.u.uRaw, post.raw ? 1 : 0);
      gl.bindVertexArray(this.vaoFull);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);

      this.cur = 1 - this.cur;
    }
  }

  AV.Engine = Engine;
})(window.AV = window.AV || {});
