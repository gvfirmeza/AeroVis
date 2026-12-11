/*
 * OEL clips: the original animations of 2000s car stereos with blue OEL displays
 * (.lkd files), as collected by the Carozerra project (github.com/youxufkhan/carozerra).
 * They are not part of this repository: they are downloaded from Carozerra's GitHub
 * repository the first time they are shown, and kept in memory.
 *
 * .lkd format (worked out by Carozerra): "zLKD" + 16 header bytes (frame count at
 * offset 16), then gzip → tar → one 24-bit BMP with every frame stacked vertically.
 */
(function (AV) {
  'use strict';

  const BASE = 'https://raw.githubusercontent.com/youxufkhan/carozerra/d9602015196a92c1bfabcd1cd2f13c50e0c9cb9a/assets/clips/';

  const cache = {};

  async function decode(buf) {
    const dv = new DataView(buf);
    const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    if (magic !== 'zLKD') throw new Error('not an .lkd file');
    const frames = dv.getUint32(16, true);
    if (typeof DecompressionStream === 'undefined') throw new Error('no gzip support');
    const stream = new Blob([buf.slice(20)]).stream().pipeThrough(new DecompressionStream('gzip'));
    const tar = await new Response(stream).arrayBuffer();
    const head = new Uint8Array(tar, 124, 12);
    const size = parseInt(new TextDecoder().decode(head).replace(/\0.*/, '').trim(), 8);
    return { frames, strip: bmp(tar.slice(512, 512 + size)) };
  }

  // 24-bit BMP → canvas
  function bmp(b) {
    const dv = new DataView(b);
    const off = dv.getUint32(10, true);
    const w = dv.getInt32(18, true);
    const h0 = dv.getInt32(22, true);
    if (dv.getUint16(28, true) !== 24) throw new Error('unexpected BMP');
    const h = Math.abs(h0);
    const stride = (w * 3 + 3) & ~3;
    const px = new Uint8Array(b);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    const o = img.data;
    for (let y = 0; y < h; y++) {
      const row = off + (h0 > 0 ? h - 1 - y : y) * stride;
      for (let x = 0; x < w; x++) {
        const s = row + x * 3, d = (y * w + x) * 4;
        o[d] = px[s + 2];
        o[d + 1] = px[s + 1];
        o[d + 2] = px[s];
        o[d + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  const Clips = {
    /* state of a clip: undefined (never asked), {loading}, {error} or {strip, frames, w, h} */
    get(name) { return cache[name]; },

    load(name) {
      let e = cache[name];
      if (e && e.promise) return e.promise;
      e = cache[name] = { loading: true };
      e.promise = fetch(BASE + name)
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then(decode)
        .then(({ frames, strip }) => {
          Object.assign(e, { loading: false, strip, frames, w: strip.width, h: strip.height / frames });
          return e;
        })
        .catch((err) => {
          e.loading = false;
          e.error = String(err.message || err);
          // try again later
          setTimeout(() => { if (cache[name] === e) delete cache[name]; }, 20000);
          return e;
        });
      return e.promise;
    },
  };

  AV.Clips = Clips;
})(window.AV = window.AV || {});
