/*
 * "Now Playing". Shows nothing until a real source sends a track:
 * - on the TV, the Android app calls window.AeroVis.setNowPlaying({...}) with the
 *   Spotify data, and commands go to window.AeroVisAndroid.control(cmd);
 * - on a computer, AV.Spotify polls the Spotify account once it's connected.
 */
(function (AV) {
  'use strict';

  const EMPTY = { title: '', artist: '', album: '', art: null, playing: false, position: 0, duration: 0 };

  const NowPlaying = {
    source: 'none', // none | spotify | android
    state: Object.assign({}, EMPTY),
    listeners: [],
    trackKey: '',

    init() {
      if (window.AeroVisAndroid) this.source = 'android';
      else if (AV.Spotify) AV.Spotify.init();
    },
    on(fn) { this.listeners.push(fn); },
    emit(trackChanged) {
      for (const fn of this.listeners) fn(this.state, trackChanged);
    },

    // real data, from the Android app or from Spotify
    setExternal(d, source = 'android') {
      this.source = source;
      const key = (d.artist || '') + '|' + (d.title || '');
      const changed = key !== this.trackKey;
      this.trackKey = key;
      Object.assign(this.state, {
        title: d.title || '', artist: d.artist || '', album: d.album || '',
        art: d.art || null, playing: !!d.playing,
        position: d.position || 0, duration: d.duration || 0,
      });
      this.emit(changed);
    },

    clear() {
      if (!this.trackKey && !this.state.title) return;
      this.trackKey = '';
      Object.assign(this.state, EMPTY);
      this.emit(true);
    },

    control(cmd) {
      if (window.AeroVisAndroid && window.AeroVisAndroid.control) window.AeroVisAndroid.control(cmd);
      else if (AV.Spotify && AV.Spotify.connected) AV.Spotify.control(cmd);
    },

    // keeps the progress bar moving between updates
    tick(dt) {
      const s = this.state;
      if (s.playing && s.duration) s.position = Math.min(s.duration, s.position + dt);
    },
  };

  AV.NowPlaying = NowPlaying;
})(window.AV = window.AV || {});
