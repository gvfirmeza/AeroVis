/*
 * Spotify on a computer: signs in with the Spotify account (OAuth with PKCE, no
 * server needed) and polls what is playing on any device: the desktop app, the
 * web player in another tab, a phone. Play/pause/skip need Spotify Premium.
 *
 * It needs the Client ID of a Spotify app (developer.spotify.com/dashboard) whose
 * Redirect URI is this page's address. The ID is not a secret.
 */
(function (AV) {
  'use strict';

  // Client ID used when the person hasn't set their own in Options.
  const DEFAULT_CLIENT_ID = '';

  const K = { id: 'aerovis.spotify.clientId', tok: 'aerovis.spotify.token', ver: 'aerovis.spotify.verifier' };
  const SCOPES = 'user-read-currently-playing user-read-playback-state user-modify-playback-state';
  const API = 'https://api.spotify.com/v1';
  const ACCOUNTS = 'https://accounts.spotify.com';

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };

  function redirectUri() {
    return location.origin + location.pathname.replace(/index\.html$/, '');
  }

  function b64url(bytes) {
    let s = '';
    for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function randomVerifier() {
    const a = new Uint8Array(48);
    crypto.getRandomValues(a);
    return b64url(a);
  }

  const Spotify = {
    token: null,
    status: 'off', // off | connecting | on | error
    error: '',
    timer: 0,
    playing: false,

    get clientId() { return ls.get(K.id) || DEFAULT_CLIENT_ID; },
    get customId() { return !!ls.get(K.id); },
    get canConnect() { return location.protocol === 'https:' || /^http:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(location.href); },
    get connected() { return !!this.token; },

    async init() {
      try { this.token = JSON.parse(ls.get(K.tok) || 'null'); } catch (e) { this.token = null; }
      const q = new URLSearchParams(location.search);
      if (q.has('code') || q.has('error')) {
        const code = q.get('code');
        history.replaceState(null, '', redirectUri());
        if (code) await this._exchange(code);
        else this._fail('Spotify sign-in was cancelled.');
      }
      if (this.token) this._start();
    },

    setClientId(id) {
      ls.set(K.id, (id || '').trim() || null);
      this.disconnect();
    },

    async connect() {
      if (!this.canConnect) { this._fail('Open the online version of AeroVis to connect Spotify.'); return false; }
      if (!this.clientId) { this._fail('Set a Spotify Client ID first.'); return false; }
      const verifier = randomVerifier();
      ls.set(K.ver, verifier);
      const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      const p = new URLSearchParams({
        client_id: this.clientId, response_type: 'code', redirect_uri: redirectUri(),
        scope: SCOPES, code_challenge_method: 'S256', code_challenge: challenge,
      });
      location.href = `${ACCOUNTS}/authorize?${p}`;
      return true;
    },

    disconnect() {
      clearTimeout(this.timer);
      this.token = null;
      ls.set(K.tok, null);
      this.status = 'off';
      this.error = '';
      AV.NowPlaying.clear();
    },

    async _exchange(code) {
      this.status = 'connecting';
      const ok = await this._tokenRequest({
        grant_type: 'authorization_code', code, redirect_uri: redirectUri(),
        client_id: this.clientId, code_verifier: ls.get(K.ver) || '',
      });
      ls.set(K.ver, null);
      if (!ok) this._fail('Spotify sign-in failed. Check the Client ID and the Redirect URI.');
    },

    async _refresh() {
      if (!this.token || !this.token.refresh) return false;
      return this._tokenRequest({ grant_type: 'refresh_token', refresh_token: this.token.refresh, client_id: this.clientId });
    },

    async _tokenRequest(body) {
      try {
        const r = await fetch(`${ACCOUNTS}/api/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(body),
        });
        if (!r.ok) return false;
        const j = await r.json();
        this.token = {
          access: j.access_token,
          refresh: j.refresh_token || (this.token && this.token.refresh),
          exp: Date.now() + (j.expires_in - 60) * 1000,
        };
        ls.set(K.tok, JSON.stringify(this.token));
        this.status = 'on';
        this.error = '';
        return true;
      } catch (e) {
        return false;
      }
    },

    _fail(msg) {
      this.status = 'error';
      this.error = msg;
      if (AV.UI && AV.UI.toast) AV.UI.toast(msg);
    },

    async _api(method, path) {
      if (!this.token) return null;
      if (Date.now() > this.token.exp && !(await this._refresh())) { this.disconnect(); return null; }
      let r = await fetch(API + path, { method, headers: { Authorization: 'Bearer ' + this.token.access } });
      if (r.status === 401 && (await this._refresh())) {
        r = await fetch(API + path, { method, headers: { Authorization: 'Bearer ' + this.token.access } });
      }
      if (r.status === 401) { this.disconnect(); return null; }
      return r;
    },

    _start() {
      this.status = 'on';
      clearTimeout(this.timer);
      this._poll();
    },

    async _poll() {
      clearTimeout(this.timer);
      let wait = document.hidden ? 15000 : 3000;
      try {
        const r = await this._api('GET', '/me/player/currently-playing?additional_types=episode');
        if (!r) return;
        if (r.status === 429) wait = Math.max(wait, (Number(r.headers.get('Retry-After')) || 10) * 1000);
        else if (r.status === 204 || !r.ok) AV.NowPlaying.clear();
        else this._push(await r.json());
      } catch (e) { /* offline: try again later */ }
      if (this.token) this.timer = setTimeout(() => this._poll(), wait);
    },

    _push(j) {
      const it = j && j.item;
      if (!it) { AV.NowPlaying.clear(); return; }
      const artist = it.artists ? it.artists.map((a) => a.name).join(', ') : (it.show && it.show.name) || '';
      const imgs = (it.album && it.album.images) || it.images || [];
      const img = imgs.find((i) => i.width && i.width <= 320) || imgs[0];
      this.playing = !!j.is_playing;
      AV.NowPlaying.setExternal({
        title: it.name || '', artist, album: (it.album && it.album.name) || '',
        art: img ? img.url : null, playing: this.playing,
        position: (j.progress_ms || 0) / 1000, duration: (it.duration_ms || 0) / 1000,
      }, 'spotify');
    },

    async control(cmd) {
      const map = {
        play: this.playing ? ['PUT', '/me/player/pause'] : ['PUT', '/me/player/play'],
        next: ['POST', '/me/player/next'],
        prev: ['POST', '/me/player/previous'],
        stop: ['PUT', '/me/player/pause'],
      };
      const m = map[cmd];
      if (!m) return;
      try {
        const r = await this._api(m[0], m[1]);
        if (r && r.status === 403) this._fail('Spotify only allows play/pause/skip from other apps with Premium.');
        else if (r && r.status === 404) this._fail('Start playing something on Spotify first.');
      } catch (e) { /* ignore */ }
      setTimeout(() => this._poll(), 400);
    },
  };

  AV.Spotify = Spotify;
})(window.AV = window.AV || {});
