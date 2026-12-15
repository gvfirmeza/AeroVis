/* Wires everything together: engine, synthetic signal, director, interface and the animation loop. */
(function (AV) {
  'use strict';

  const App = {
    init() {
      const S = AV.Settings;
      const fresh = !localStorage.getItem('aerovis.settings.v3');
      S.load();
      // Android Auto (the car's screen, drawn by the phone): no splash, and the
      // first time it opens it starts on the Car Stereo skin with the track and clock on
      if (/[?&]car=1/.test(location.search)) {
        S.values.boot = false;
        if (fresh) Object.assign(S.values, { skin: 'deck', clock: true, trackInfo: 'always' });
        document.body.classList.add('car');
      }
      // Android screensaver: no splash, saved settings left untouched
      if (/[?&]dream=1/.test(location.search)) {
        S.values.boot = false;
        S.save = () => {};
        document.body.classList.add('dream');
      }
      AV.NowPlaying.init();

      this.canvas = document.createElement('canvas');
      this.canvas.id = 'vis';
      try {
        this.engine = new AV.Engine(this.canvas);
      } catch (e) {
        document.getElementById('fatal').hidden = false;
        document.getElementById('fatal-msg').textContent = e.message;
        return;
      }
      this.signal = new AV.Signal();
      this.director = new AV.Director();
      this.director.onChange = (p) => {
        if (!p.hybrid) {
          S.values.preset = p.id;
          // each skin remembers its own last visual
          S.values.skinPreset = Object.assign({}, S.values.skinPreset, { [S.values.skin]: p.id });
          S.save();
        }
        AV.UI.refreshVis(p);
      };

      AV.UI.init(this);
      this.director.set(S.values.preset, true);
      AV.UI.applySkin(S.values.skin);
      this._skinVisual();
      AV.UI.refreshNow(AV.NowPlaying.state, true);
      S.on((k) => this.onSetting(k));

      this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
      this.canvas.addEventListener('webglcontextrestored', () => location.reload());

      window.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (AV.UI.onKey(e)) e.preventDefault();
      });
      window.addEventListener('resize', () => this.resize());

      this.boot();
      this.t = 0;
      this.last = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));
    },

    boot() {
      const b = document.getElementById('boot');
      if (!AV.Settings.values.boot) { b.remove(); return; }
      setTimeout(() => b.classList.add('out'), 2600);
      setTimeout(() => b.remove(), 3400);
    },

    observeScreen(el) {
      if (this.ro) this.ro.disconnect();
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(el);
      this.resize();
    },

    resize() {
      const el = AV.UI.screenEl;
      if (!el) return;
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      const sk = AV.UI.skin;
      const rh = (sk && sk.dots) || AV.Settings.values.res;
      this.engine.setResolution(Math.round(rh * w / h), rh);
    },

    // a skin with its own visuals starts on the first of them
    _skinVisual() {
      const d = this.director;
      if (!d.filter || !d.cur || d.filter(d.cur.preset)) return;
      const saved = (AV.Settings.values.skinPreset || {})[AV.Settings.values.skin];
      const next = d.list.find((p) => p.id === saved && d.filter(p)) || d.list.find((p) => d.filter(p));
      if (next) d.set(next);
    },

    onSetting(k) {
      if (k === 'res') this.resize();
      AV.UI.onSetting(k);
    },

    action(act) {
      const S = AV.Settings;
      const NP = AV.NowPlaying;
      if (act.startsWith('set-preset:')) { this.director.set(act.slice(11)); return; }
      if (act.startsWith('set-skin:')) {
        S.set('skin', act.slice(9));
        AV.UI.applySkin(S.values.skin);
        this._skinVisual();
        if (AV.UI.mode === 'menu') AV.UI.setTab('skins', true);
        return;
      }
      if (act.startsWith('tab:')) { AV.UI.openMenu(act.slice(4)); return; }
      switch (act) {
        case 'play': case 'next': case 'prev': case 'stop': NP.control(act); break;
        case 'vis-next': this.director.step(1); break;
        case 'vis-prev': this.director.step(-1); break;
        case 'shuffle': S.set('auto', !S.values.auto); break;
        case 'menu': AV.UI.openMenu(); break;
        case 'close-menu': AV.UI.closeMenu(); break;
        case 'skin-next': {
          const i = AV.SKINS.findIndex((s) => s.id === S.values.skin);
          this.action('set-skin:' + AV.SKINS[(i + 1) % AV.SKINS.length].id);
          break;
        }
        case 'clean': document.body.classList.toggle('clean'); break;
        case 'spotify':
          if (AV.Spotify.connected) { AV.Spotify.disconnect(); AV.UI.toast('Spotify disconnected.'); }
          else AV.Spotify.connect();
          if (AV.UI.mode === 'menu') AV.UI.setTab('options', false);
          break;
        case 'spotify-id': {
          const id = window.prompt(
            'Spotify Client ID\n\nCreate an app at developer.spotify.com/dashboard with this Redirect URI:\n'
            + location.origin + location.pathname.replace(/index\.html$/, '')
            + '\n\nLeave empty to use the built-in one.', AV.Spotify.customId ? AV.Spotify.clientId : '');
          if (id !== null) AV.Spotify.setClientId(id);
          if (AV.UI.mode === 'menu') AV.UI.setTab('options', false);
          break;
        }
        case 'fullscreen':
          try {
            const r = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
            if (r && r.catch) r.catch(() => {});
          } catch (e) { /* blocked */ }
          break;
        default: break;
      }
    },

    loop(ts) {
      requestAnimationFrame((t) => this.loop(t));
      if (document.hidden) { this.last = ts; return; }
      const dt = Math.min(0.1, Math.max(0, (ts - this.last) / 1000));
      this.last = ts;
      const V = AV.Settings.values;
      const dots = !!(AV.UI.skin && AV.UI.skin.dots);
      // the car stereo animations have their own frame rate: the skin keeps the speed at Normal
      const sdt = dt * (dots ? 1 : V.speed);
      this.director.autoPack = dots && V.autoClips !== 'all' ? V.autoClips : null;
      this.t += sdt;

      this.signal.update(sdt, V.intensity);
      this.signal.dt = sdt;
      this.director.update(dt, V);
      AV.NowPlaying.tick(dt);
      AV.UI.tick(dt);

      const forced = AV.UI.skin && AV.UI.skin.palette;
      const pal = AV.PALETTES.find((p) => p.id === (forced || V.palette)) || AV.PALETTES[0];
      let palMix;
      const cur = this.director.cur && this.director.cur.preset;
      const raw = !!(cur && cur.color);
      if (raw) {
        palMix = 0; // full-color clips keep their own colors
      } else if (pal.stops) {
        this.engine.setPalette(pal.id, pal.stops);
        palMix = 0.9;
      } else {
        palMix = this.director.palette(this.t);
        this.engine.setPaletteData(this.director.palB);
      }
      const t = this.t;
      const sig = this.signal;
      this.engine.render(
        t,
        this.director.warp(t, sig, sdt * 60),
        (g, asp) => this.director.draw(g, asp, sig, t, 1),
        {
          pixel: V.pixel,
          palMix,
          scan: V.scan ? 1 : 0,
          dither: V.dither,
          vignette: V.vignette ? 0.35 : 0,
          bright: dots ? 1.12 : 1,
          dot: dots,
          raw,
          scenes: this.director.scenes(t, sdt),
        });
    },
  };

  // API for the Android app (WebView) to talk to the page
  window.AeroVis = {
    setNowPlaying(d) {
      try { AV.NowPlaying.setExternal(typeof d === 'string' ? JSON.parse(d) : d); } catch (e) { /* ignore */ }
    },
    back() {
      const consumed = AV.UI.onKey({ key: 'Escape' });
      return !!consumed;
    },
    // buttons and gestures on the car's screen (Android Auto)
    action(act) { App.action(act); },
    scroll(dx, dy) {
      const panel = AV.UI.mode === 'menu' && document.querySelector('.aero-panel');
      if (panel) panel.scrollBy(dx, dy);
    },
  };

  AV.App = App;
  window.addEventListener('DOMContentLoaded', () => App.init());
})(window.AV = window.AV || {});
