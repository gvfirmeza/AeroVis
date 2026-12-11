/*
 * Interface: skins, Aero menu, arrow-key navigation (built for a TV remote),
 * on-screen notices (track name, visual name, clock).
 */
(function (AV) {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function fmtTime(s) {
    s = Math.max(0, Math.floor(s || 0));
    const m = Math.floor(s / 60);
    return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  const TABS = [
    { id: 'visuals', name: 'Visualizations' },
    { id: 'skins', name: 'Skins' },
    { id: 'options', name: 'Options' },
    { id: 'about', name: 'About' },
  ];

  const UI = {
    mode: 'view',
    tab: 'visuals',
    focusEl: null,
    thumbs: {},
    thumbsStarted: false,
    awakeTimer: 0,
    controlsTimer: 0,
    trackToastTimer: 0,
    visToastTimer: 0,
    uiTick: 0,

    init(app) {
      this.app = app;
      this.stage = $('#stage');
      this.overlay = $('#overlay');
      this._buildMenu();

      document.addEventListener('click', (e) => {
        const el = e.target.closest('[data-act],[data-opt],[data-tab]');
        if (!el) return;
        e.preventDefault();
        this.activate(el, true);
      });
      document.addEventListener('mousemove', (e) => {
        if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) this._mouseMoved = true;
        this.wake();
      });
      document.addEventListener('keydown', () => { this._mouseMoved = false; }, true);
      document.addEventListener('mouseover', (e) => {
        if (!this._mouseMoved) return;
        const el = e.target.closest('.fx');
        if (el && (this.mode === 'menu' ? el.closest('#menu') : true)) this._markFocus(el, false);
      });
      AV.NowPlaying.on((s, changed) => this.refreshNow(s, changed));
    },

    // ---------- skins ----------
    applySkin(id) {
      const skin = AV.SKINS.find((s) => s.id === id) || AV.SKINS[0];
      this.skin = skin;
      this.stage.innerHTML = skin.html;
      this.skinEl = this.stage.firstElementChild;
      this.screenEl = $('.screen', this.skinEl);
      this.screenEl.appendChild(this.app.canvas);
      this.screenEl.appendChild(this.overlay);
      document.body.dataset.skin = skin.id;
      // packs marked "only" belong to one skin: that skin shows only them, the others never
      const own = AV.PACKS.filter((k) => k.only === skin.id).map((k) => k.id);
      const only = AV.PACKS.filter((k) => k.only).map((k) => k.id);
      this.app.director.filter = own.length ? (p) => own.includes(p.pack) : (p) => !only.includes(p.pack);
      this.packOk = own.length ? (k) => own.includes(k.id) : (k) => !k.only;
      // menu thumbnails are drawn in the skin's colors
      const thumbPal = skin.palette || '';
      if (thumbPal !== this.thumbPal) {
        this.thumbPal = thumbPal;
        this.thumbs = {};
        this.thumbsStarted = false;
        if (this.thumbJob) this.thumbJob.cancel();
      }
      this._fillVisLists();
      this.refreshNow(AV.NowPlaying.state, false);
      if (this.app.director.cur) this.refreshVis(this.app.director.cur.preset, false);
      this._refreshShuffle();
      this.app.observeScreen(this.screenEl);
      if (this.mode === 'controls') this.exitControls();
    },

    _fillVisLists() {
      for (const box of $$('[data-list="presets"]', this.skinEl)) {
        box.innerHTML = AV.PRESETS.map((p) =>
          `<button class="fx vis-item" data-act="set-preset:${p.id}"><span class="vi-dot"></span>${esc(p.name)}</button>`).join('');
      }
    },

    // ---------- on-screen data ----------
    refreshNow(s, changed) {
      const set = (k, v) => { for (const el of $$(`[data-bind="${k}"]`)) el.textContent = v; };
      set('title', s.title || '');
      set('artist', s.artist || '');
      set('marquee', s.artist ? `${s.artist} — ${s.title}` : (s.title || ''));
      set('status', !s.title ? '' : s.playing ? 'Playing' : 'Paused');
      document.body.classList.toggle('no-track', !s.title);
      for (const el of $$('[data-bind="art"]')) {
        el.style.backgroundImage = s.art ? `url("${s.art}")` : '';
        el.classList.toggle('empty', !s.art);
      }
      document.body.classList.toggle('playing', !!s.playing);
      this._refreshTime(s);
      this._refreshTrackToast(s, changed);
    },

    _refreshTime(s) {
      const txt = s.title ? `${fmtTime(s.position)} / ${s.duration ? fmtTime(s.duration) : '--:--'}` : '';
      for (const el of $$('[data-bind="time"]')) el.textContent = txt;
      const pct = s.duration ? Math.min(100, s.position / s.duration * 100) : 0;
      for (const el of $$('[data-bind="seek"]')) el.style.width = pct + '%';
    },

    _refreshTrackToast(s, changed) {
      const mode = AV.Settings.values.trackInfo;
      const t = $('#np-toast');
      $('.np-artist', t).textContent = s.artist || '';
      $('.np-title', t).textContent = s.title || '';
      $('.np-album', t).textContent = s.album || '';
      const art = $('.np-art', t);
      art.style.backgroundImage = s.art ? `url("${s.art}")` : '';
      art.classList.toggle('empty', !s.art);
      clearTimeout(this.trackToastTimer);
      if (mode === 'never' || !s.title) { t.classList.remove('show'); return; }
      if (mode === 'always') { t.classList.add('show'); return; }
      if (changed) {
        t.classList.add('show');
        this.trackToastTimer = setTimeout(() => t.classList.remove('show'), 7000);
      }
    },

    // short message in the same spot as the visualization name
    toast(msg) {
      const v = $('#vis-toast');
      if (!v) return;
      v.innerHTML = `<span>${esc(msg)}</span>`;
      v.classList.add('show');
      clearTimeout(this.visToastTimer);
      this.visToastTimer = setTimeout(() => v.classList.remove('show'), 5000);
    },

    refreshVis(p, toast = true) {
      const name = p.name;
      // OEL clips draw their own read-out (track, clock) on the Car Stereo display
      document.body.classList.toggle('oel-clip', !!p.clip && !p.meter);
      for (const el of $$('[data-bind="vis"]')) el.textContent = name;
      for (const el of $$('[data-act^="set-preset:"]')) {
        el.classList.toggle('on', el.dataset.act === 'set-preset:' + p.id);
      }
      if (toast && AV.Settings.values.visInfo) {
        const v = $('#vis-toast');
        const pack = p.hybrid ? 'Alchemy' : (AV.PACKS.find((k) => k.id === p.pack) || {}).name || '';
        v.innerHTML = `<b>${esc(name)}</b><span>${esc(pack)}</span>`;
        v.classList.add('show');
        clearTimeout(this.visToastTimer);
        this.visToastTimer = setTimeout(() => v.classList.remove('show'), 2600);
      }
    },

    _refreshShuffle() {
      const on = AV.Settings.values.auto;
      for (const el of $$('[data-act="shuffle"]')) el.classList.toggle('on', on);
    },

    tick(dt) {
      this.uiTick += dt;
      if (this.uiTick < 0.25) return;
      this.uiTick = 0;
      this._refreshTime(AV.NowPlaying.state);
      const c = $('#clock');
      if (AV.Settings.values.clock) {
        const d = new Date();
        const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        if (c.dataset.hm !== hm) {
          c.dataset.hm = hm;
          const day = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
          c.innerHTML = `<span class="clk-time">${hm}</span><span class="clk-date">${esc(day)}</span>`;
        }
        c.hidden = false;
      } else c.hidden = true;
    },

    onSetting(key) {
      if (key === 'auto') this._refreshShuffle();
      if (key === 'trackInfo') this._refreshTrackToast(AV.NowPlaying.state, true);
      if (this.mode === 'menu' && (this.tab === 'options' || this.tab === 'visuals')) {
        const row = $(`[data-opt="${key}"] .opt-val b`, this.menu);
        const opt = AV.OPTIONS.find((o) => o.key === key);
        if (row && opt) row.textContent = AV.Settings.labelOf(opt);
      }
      if (this.mode === 'menu' && this.tab === 'visuals' && key === 'auto') {
        const b = $('[data-opt="auto"] .opt-val b', this.menu);
        if (b) b.textContent = AV.Settings.labelOf(AV.OPTIONS[0]);
      }
    },

    // ---------- wake up / hide controls ----------
    wake() {
      document.body.classList.add('awake');
      clearTimeout(this.awakeTimer);
      this.awakeTimer = setTimeout(() => {
        if (this.mode === 'view') document.body.classList.remove('awake');
      }, 3500);
    },

    // ---------- menu ----------
    _buildMenu() {
      const m = document.createElement('div');
      m.id = 'menu';
      m.className = 'aero';
      m.hidden = true;
      m.innerHTML = `
        <div class="aero-title">${AV.LOGO}<span class="aero-name">AeroVis</span>
          <span class="aero-hint">Arrows move · OK selects · Back closes</span>
          <button class="fx aero-close" data-act="close-menu" aria-label="Close"><span>✕</span></button>
        </div>
        <div class="x-orb" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="aero-tabs">${TABS.map((t) => `<button class="fx aero-tab" data-tab="${t.id}"><i class="tab-pod"></i><span class="tab-bar">${t.name}</span></button>`).join('')}</div>
        <div class="aero-body"><div class="aero-panel"></div></div>
        <div class="aero-foot"><span class="btn-a">A</span>Select<span class="btn-b">B</span>Back</div>`;
      document.body.appendChild(m);
      this.menu = m;
      this.panel = $('.aero-panel', m);
    },

    openMenu(tab) {
      if (this.mode === 'controls') this.exitControls();
      this.mode = 'menu';
      this.menu.hidden = false;
      document.body.classList.add('menu-open');
      requestAnimationFrame(() => this.menu.classList.add('in'));
      AV.Sound.open();
      this.setTab(tab || this.tab, true);
    },

    closeMenu() {
      this.mode = 'view';
      this.menu.classList.remove('in');
      document.body.classList.remove('menu-open');
      setTimeout(() => { if (this.mode !== 'menu') this.menu.hidden = true; }, 200);
      this._clearFocus();
      AV.Sound.close();
      this.wake();
    },

    setTab(id, focusFirst) {
      this.tab = id;
      for (const t of $$('.aero-tab', this.menu)) t.classList.toggle('on', t.dataset.tab === id);
      const tabInfo = TABS.find((t) => t.id === id);
      $('.aero-body', this.menu).dataset.label = 'MENU \u25b8 ' + (tabInfo ? tabInfo.name : id).toUpperCase();
      const P = this.panel;
      if (id === 'visuals') P.innerHTML = this._panelVisuals();
      else if (id === 'skins') P.innerHTML = this._panelSkins();
      else if (id === 'options') P.innerHTML = this._panelOptions();
      else P.innerHTML = this._panelAbout();
      P.scrollTop = 0;
      if (id === 'visuals') {
        this.refreshVis(this.app.director.cur.preset, false);
        this._startThumbs();
      }
      if (focusFirst) {
        const first = $('.on[data-act]', P) || $('.fx', P);
        this._markFocus($(`.aero-tab[data-tab="${id}"]`, this.menu), false);
        if (first && id !== 'about') this._markFocus(first, false);
      }
    },

    _optRow(opt) {
      return `<button class="fx opt-row" data-opt="${opt.key}"><span class="opt-label">${esc(opt.label)}</span>
        <span class="opt-val"><i class="arr">${AV.ICONS.left}</i><b>${esc(AV.Settings.labelOf(opt))}</b><i class="arr">${AV.ICONS.right}</i></span></button>`;
    },

    _panelVisuals() {
      const autoOpt = AV.OPTIONS.find((o) => o.key === 'auto');
      const clipsOpt = this.skin && this.skin.dots && AV.OPTIONS.find((o) => o.key === 'autoClips');
      let h = `<div class="quick-row">${this._optRow(autoOpt)}${clipsOpt ? this._optRow(clipsOpt) : ''}</div>`;
      for (const pack of AV.PACKS.filter((k) => !this.packOk || this.packOk(k))) {
        const ps = AV.PRESETS.filter((p) => p.pack === pack.id);
        if (!ps.length) continue;
        h += `<h3 class="pack-h">${esc(pack.name)}</h3><div class="card-grid">`;
        for (const p of ps) {
          const img = this.thumbs[p.id] ? `<img src="${this.thumbs[p.id]}" alt="">` : '<span class="thumb-wait"></span>';
          h += `<button class="fx vis-card" data-act="set-preset:${p.id}"><span class="thumb" data-thumb="${p.id}">${img}</span><span class="vc-name">${esc(p.name)}</span></button>`;
        }
        h += '</div>';
      }
      return h;
    },

    _panelSkins() {
      const cur = AV.Settings.values.skin;
      return `<div class="card-grid skins">${AV.SKINS.map((s) => `
        <button class="fx skin-card ${s.id === cur ? 'on' : ''}" data-act="set-skin:${s.id}">
          <span class="sk-prev sk-${s.id}"><i></i><i></i><i></i></span>
          <span class="vc-name">${esc(s.name)}</span><span class="sk-desc">${esc(s.desc)}</span>
        </button>`).join('')}</div>`;
    },

    _panelOptions() {
      const forced = this.skin && this.skin.palette;
      const dots = this.skin && this.skin.dots;
      const rows = AV.OPTIONS.map((o) => {
        if (o.dots && !dots) return '';
        const lock = dots && { speed: 'Normal', res: 'Dot matrix', pixel: 'Round dots', scan: 'Off', dither: 'Dithered' }[o.key];
        if (lock) {
          return `<div class="opt-row locked"><span class="opt-label">${esc(o.label)}</span><span class="opt-val"><b>${lock} (skin)</b></span></div>`;
        }
        if (o.key !== 'palette' || !forced) return this._optRow(o);
        const p = AV.PALETTES.find((x) => x.id === forced);
        return `<div class="opt-row locked"><span class="opt-label">${esc(o.label)}</span><span class="opt-val"><b>${esc(p ? p.name : forced)} (skin)</b></span></div>`;
      });
      return `<div class="opt-list">${this._spotifyRows()}${rows.join('')}</div>`;
    },

    // Spotify account (computer only; on the TV the Android app reads the media session)
    _spotifyRows() {
      const Sp = AV.Spotify;
      if (window.AeroVisAndroid || !Sp) return '';
      const val = Sp.connected ? 'Connected · OK to disconnect' : 'Connect';
      const id = Sp.customId ? 'Your own' : (Sp.clientId ? 'Built-in' : 'Not set');
      return `<button class="fx opt-row" data-act="spotify"><span class="opt-label">Spotify</span><span class="opt-val"><b>${esc(val)}</b></span></button>
        <button class="fx opt-row" data-act="spotify-id"><span class="opt-label">Spotify Client ID</span><span class="opt-val"><b>${esc(id)}</b></span></button>`;
    },

    _panelAbout() {
      const src = window.AeroVisAndroid
        ? 'Reading what is playing on the TV.'
        : 'Connect Spotify in Options to show what is playing on your account (desktop app, web player or phone).';
      return `<div class="about">
        <div class="about-head">${AV.LOGO}<div><div class="about-name">AeroVis <sup>Y2K</sup></div><div class="about-ver">Version 0.1</div></div></div>
        <p>Visualizations in the spirit of early-2000s music players, made to keep running on the TV while the music plays.</p>
        <p class="about-src">${esc(src)}</p>
        <table class="keys">
          <tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>Previous / next visual</td></tr>
          <tr><td><kbd>Enter</kbd> or <kbd>M</kbd></td><td>Opens this menu</td></tr>
          <tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>Shows the skin controls</td></tr>
          <tr><td><kbd>Space</kbd></td><td>Play / pause</td></tr>
          <tr><td><kbd>N</kbd> <kbd>P</kbd></td><td>Next / previous track</td></tr>
          <tr><td><kbd>A</kbd></td><td>Alchemy on/off (switches visuals by itself)</td></tr>
          <tr><td><kbd>S</kbd></td><td>Switch skin</td></tr>
          <tr><td><kbd>H</kbd></td><td>Hide everything (visual only)</td></tr>
          <tr><td><kbd>F</kbd></td><td>Browser full screen</td></tr>
          <tr><td><kbd>Esc</kbd></td><td>Back / close</td></tr>
        </table>
      </div>`;
    },

    _startThumbs() {
      if (this.thumbsStarted) return;
      this.thumbsStarted = true;
      const pal = this.thumbPal;
      this.thumbJob = AV.Thumbs.generate((id, url) => {
        if (pal !== this.thumbPal) return;
        this.thumbs[id] = url;
        const slot = $(`[data-thumb="${id}"]`, this.menu);
        if (slot) slot.innerHTML = `<img src="${url}" alt="">`;
      }, pal, this.app.director.filter);
    },

    // ---------- skin controls ----------
    enterControls() {
      const start = $('[data-act="play"]', this.skinEl);
      if (!start) return;
      this.mode = 'controls';
      document.body.classList.add('controls');
      this.wake();
      this._markFocus(start, false);
      this._bumpControls();
    },

    exitControls() {
      this.mode = 'view';
      document.body.classList.remove('controls');
      clearTimeout(this.controlsTimer);
      this._clearFocus();
    },

    _bumpControls() {
      clearTimeout(this.controlsTimer);
      this.controlsTimer = setTimeout(() => { if (this.mode === 'controls') this.exitControls(); }, 9000);
    },

    // ---------- focus and spatial navigation ----------
    _scope() {
      if (this.mode === 'menu') return this.menu;
      return this.skinEl;
    },

    _focusables() {
      return $$('.fx', this._scope()).filter((el) => {
        if (el.disabled) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && el.offsetParent !== null;
      });
    },

    _markFocus(el, sound = true) {
      if (!el) return;
      if (this.focusEl) this.focusEl.classList.remove('focus');
      this.focusEl = el;
      el.classList.add('focus');
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (sound) AV.Sound.move();
      if (this.mode === 'menu' && el.classList.contains('aero-tab') && el.dataset.tab !== this.tab) {
        this.setTab(el.dataset.tab, false);
      }
    },

    _clearFocus() {
      if (this.focusEl) this.focusEl.classList.remove('focus');
      this.focusEl = null;
    },

    move(dir) {
      const list = this._focusables();
      if (!list.length) return;
      const cur = this.focusEl && list.includes(this.focusEl) ? this.focusEl : null;
      if (!cur) { this._markFocus(list[0]); return; }
      const a = cur.getBoundingClientRect();
      const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      let best = null, bestScore = Infinity;
      for (const el of list) {
        if (el === cur) continue;
        const b = el.getBoundingClientRect();
        const bx = b.left + b.width / 2, by = b.top + b.height / 2;
        const dx = bx - ax, dy = by - ay;
        let main, cross;
        if (dir === 'left') { if (b.right > a.left + 1 && dx > -4) continue; main = -dx; cross = Math.abs(dy); }
        else if (dir === 'right') { if (b.left < a.right - 1 && dx < 4) continue; main = dx; cross = Math.abs(dy); }
        else if (dir === 'up') { if (b.bottom > a.top + 1 && dy > -4) continue; main = -dy; cross = Math.abs(dx); }
        else { if (b.top < a.bottom - 1 && dy < 4) continue; main = dy; cross = Math.abs(dx); }
        if (main <= 0) continue;
        const score = main + cross * 2.2;
        if (score < bestScore) { bestScore = score; best = el; }
      }
      if (best && this.mode === 'menu') {
        const inPanel = (el) => this.panel.contains(el);
        const isTab = (el) => el.classList.contains('aero-tab');
        // going up from the content to the tabs: land on the current tab, don't switch
        if (isTab(best) && inPanel(cur)) best = $('.aero-tab.on', this.menu) || best;
        // going down from the tabs to the content: land on the selected item (or the first one)
        else if (inPanel(best) && !inPanel(cur)) best = $('.on[data-act]', this.panel) || $('.fx', this.panel) || best;
      }
      if (best) this._markFocus(best);
    },

    activate(el, fromMouse = false) {
      if (!el) return;
      if (el.dataset.tab) {
        this.setTab(el.dataset.tab, !fromMouse);
        AV.Sound.select();
        return;
      }
      if (el.dataset.opt) {
        const opt = AV.OPTIONS.find((o) => o.key === el.dataset.opt);
        AV.Settings.cycle(opt, 1);
        AV.Sound.select();
        return;
      }
      const act = el.dataset.act;
      if (!act) return;
      AV.Sound.select();
      this.app.action(act);
    },

    onKey(e) {
      const k = e.key;
      const back = k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack';
      const dirs = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
      const ok = k === 'Enter' || k === 'Select' || k === 'NumpadEnter';
      this.wake();

      if (this.mode === 'menu') {
        if (back || k === 'm' || k === 'M') { this.closeMenu(); return true; }
        if (dirs[k]) {
          const f = this.focusEl;
          if (f && f.dataset.opt && (k === 'ArrowLeft' || k === 'ArrowRight')) {
            AV.Settings.cycle(AV.OPTIONS.find((o) => o.key === f.dataset.opt), k === 'ArrowLeft' ? -1 : 1);
            AV.Sound.move();
          } else this.move(dirs[k]);
          return true;
        }
        if (ok) { this.activate(this.focusEl); return true; }
        return false;
      }

      if (this.mode === 'controls') {
        this._bumpControls();
        if (back) { this.exitControls(); return true; }
        if (dirs[k]) { this.move(dirs[k]); return true; }
        if (ok) { this.activate(this.focusEl); return true; }
      }

      if (this.mode === 'view') {
        if (k === 'ArrowLeft') { this.app.action('vis-prev'); return true; }
        if (k === 'ArrowRight') { this.app.action('vis-next'); return true; }
        if (k === 'ArrowUp' || k === 'ArrowDown') { this.enterControls(); return true; }
        if (ok || k === 'm' || k === 'M' || k === 'ContextMenu') { this.openMenu(); return true; }
        if (back && document.body.classList.contains('clean')) { this.app.action('clean'); return true; }
      }

      // shortcuts that work outside the menu
      switch (k) {
        case ' ': case 'MediaPlayPause': case 'k': this.app.action('play'); return true;
        case 'MediaTrackNext': case 'n': case 'N': this.app.action('next'); return true;
        case 'MediaTrackPrevious': case 'p': case 'P': this.app.action('prev'); return true;
        case 'MediaStop': this.app.action('stop'); return true;
        case 'a': case 'A': this.app.action('shuffle'); return true;
        case 's': case 'S': this.app.action('skin-next'); return true;
        case 'h': case 'H': this.app.action('clean'); return true;
        case 'f': case 'F': this.app.action('fullscreen'); return true;
        default: return false;
      }
    },
  };

  /* Visual thumbnails, rendered on a hidden canvas. */
  const Thumbs = {
    // palId: draws every thumbnail with that palette (skins that force a color)
    // filter: only the visuals of the current skin
    generate(cb, palId, filter) {
      let eng;
      const job = { cancelled: false, cancel() { this.cancelled = true; } };
      const c = document.createElement('canvas');
      c.width = 256; c.height = 144;
      try { eng = new AV.Engine(c, { preserve: true }); } catch (e) { return job; }
      eng.setResolution(256, 144);
      const fixed = palId && AV.PALETTES.find((x) => x.id === palId);
      const list = AV.PRESETS.filter((p) => !filter || filter(p));
      const tried = new Set();
      const next = () => {
        const p = job.cancelled ? null : list.shift();
        if (!p) { const lose = eng.gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); return; }
        // OEL clips are downloaded first
        if (p.clip && AV.Clips && !(AV.Clips.get(p.clip) || {}).strip && !tried.has(p)) {
          tried.add(p);
          list.unshift(p);
          AV.Clips.load(p.clip).then(() => setTimeout(next, 0));
          return;
        }
        eng.clear();
        const sig = new AV.Signal();
        const dir = new AV.Director();
        dir.set(p, true);
        const dt = 1 / 60;
        let t = 0;
        const steps = p.clip ? 40 : 420;
        if (AV.Scenes) AV.Scenes.thumb = true;
        for (let i = 0; i < steps; i++) {
          t += dt;
          sig.update(dt, 1);
          sig.dt = dt;
          let pm;
          if (p.color) { pm = 0; }
          else if (fixed) { eng.setPalette(fixed.id, fixed.stops); pm = 0.9; } else { pm = dir.palette(t); eng.setPaletteData(dir.palB); }
          eng.render(t, dir.warp(t, sig, 1), (g, asp) => dir.draw(g, asp, sig, t, 1), { vignette: 0.3, palMix: pm, scenes: dir.scenes(t, dt) });
        }
        if (AV.Scenes) AV.Scenes.thumb = false;
        cb(p.id, c.toDataURL('image/jpeg', 0.85));
        setTimeout(next, 16);
      };
      setTimeout(next, 50);
      return job;
    },
  };

  AV.UI = UI;
  AV.Thumbs = Thumbs;
})(window.AV = window.AV || {});
