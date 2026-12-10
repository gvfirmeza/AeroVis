/*
 * "Tocando agora". No PC roda um modo demonstração com faixas fictícias.
 * Na TV, o app Android vai chamar window.AeroVis.setNowPlaying({...}) com os
 * dados do Spotify, e os comandos vão pra window.AeroVisAndroid.control(cmd).
 */
(function (AV) {
  'use strict';

  const DEMO = [
    { title: 'Céu de Vidro', artist: 'Frutiger Club', album: 'Aero', duration: 214, hue: 205 },
    { title: 'Garota do MSN', artist: 'Os Plugins', album: 'Status: Ausente', duration: 187, hue: 320 },
    { title: 'Download Completo', artist: 'Banda Larga', album: '56k', duration: 241, hue: 130 },
    { title: 'Protetor de Tela', artist: 'Pixel 2000', album: 'Modo Espera', duration: 199, hue: 265 },
    { title: 'Bolhas de Sabão', artist: 'Cristal Aqua', album: 'Translúcido', duration: 226, hue: 185 },
    { title: 'Colina Verde', artist: 'DJ Luna', album: 'Papel de Parede', duration: 252, hue: 95 },
  ];

  function demoArt(t) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 256, 256);
    grd.addColorStop(0, `hsl(${t.hue},85%,70%)`);
    grd.addColorStop(1, `hsl(${(t.hue + 60) % 360},80%,25%)`);
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9; i++) {
      const x = 30 + ((i * 97) % 200), y = 30 + ((i * 61) % 200), r = 12 + ((i * 37) % 40);
      const b = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 1, x, y, r);
      b.addColorStop(0, 'rgba(255,255,255,0.9)');
      b.addColorStop(0.35, 'rgba(255,255,255,0.15)');
      b.addColorStop(1, 'rgba(255,255,255,0.35)');
      g.fillStyle = b;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.font = 'bold 26px Trebuchet MS, sans-serif';
    g.fillText(t.album, 16, 236);
    return c.toDataURL('image/png');
  }

  const NowPlaying = {
    source: 'demo',
    index: 0,
    state: { title: '', artist: '', album: '', art: null, playing: true, position: 0, duration: 0 },
    listeners: [],
    trackKey: '',

    init() {
      // dentro do app da TV: sem faixas de demonstração, espera os dados do Spotify
      if (window.AeroVisAndroid) {
        this.source = 'android';
        this.state.playing = false;
        return;
      }
      this._loadDemo(0);
      this.state.playing = true;
    },
    on(fn) { this.listeners.push(fn); },
    emit(trackChanged) {
      for (const fn of this.listeners) fn(this.state, trackChanged);
    },
    _loadDemo(i) {
      const n = DEMO.length;
      this.index = (i + n) % n;
      const t = DEMO[this.index];
      if (!t.art) t.art = demoArt(t);
      Object.assign(this.state, { title: t.title, artist: t.artist, album: t.album, art: t.art, position: 0, duration: t.duration });
      this.trackKey = t.artist + '|' + t.title;
      this.emit(true);
    },

    // chamado pelo app Android com os dados reais
    setExternal(d) {
      this.source = 'android';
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

    control(cmd) {
      if (this.source === 'android' && window.AeroVisAndroid && window.AeroVisAndroid.control) {
        window.AeroVisAndroid.control(cmd);
        return;
      }
      if (cmd === 'play') { this.state.playing = !this.state.playing; this.emit(false); }
      else if (cmd === 'next') this._loadDemo(this.index + 1);
      else if (cmd === 'prev') {
        if (this.state.position > 4) { this.state.position = 0; this.emit(false); }
        else this._loadDemo(this.index - 1);
      } else if (cmd === 'stop') { this.state.playing = false; this.state.position = 0; this.emit(false); }
    },

    tick(dt) {
      const s = this.state;
      if (!s.playing || !s.duration) return;
      s.position += dt;
      if (this.source === 'demo' && s.position >= s.duration) this._loadDemo(this.index + 1);
    },
  };

  AV.NowPlaying = NowPlaying;
})(window.AV = window.AV || {});
