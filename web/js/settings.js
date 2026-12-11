/* Settings: menu options, defaults and local storage. */
(function (AV) {
  'use strict';

  const OPTIONS = [
    { key: 'auto', label: 'Auto switch', type: 'toggle', def: true },
    // dot-matrix skins only: which car stereo animations Auto switch goes through
    { key: 'autoClips', label: 'Auto switch plays', dots: true, choices: [['oel-movies', 'Movies only'], ['all', 'Everything'], ['oel-bg', 'Backgrounds only'], ['oel-stills', 'Stills only'], ['oel-meters', 'Level meters only'], ['oel-color', 'Color only']], def: 'oel-movies' },
    { key: 'shuffle', label: 'Visualization order', choices: [[true, 'Alchemy (random)'], [false, 'In sequence']], def: true },
    { key: 'interval', label: 'Switch every', choices: [[15, '15 seconds'], [30, '30 seconds'], [60, '1 minute'], [120, '2 minutes'], [300, '5 minutes']], def: 30 },
    { key: 'speed', label: 'Speed', choices: [[0.5, 'Very slow'], [0.75, 'Slow'], [1, 'Normal'], [1.25, 'Fast'], [1.6, 'Turbo']], def: 1 },
    { key: 'intensity', label: 'Wave intensity', choices: [[0.6, 'Soft'], [1, 'Normal'], [1.35, 'Strong']], def: 1 },
    { key: 'palette', label: 'Color palette', choices: () => AV.PALETTES.map((p) => [p.id, p.name]), def: 'auto' },
    { key: 'res', label: 'Internal resolution', choices: [[180, 'Old school (320p)'], [270, 'Classic (480p)'], [360, 'Sharp (640p)'], [540, 'HD (960p)']], def: 270 },
    { key: 'pixel', label: 'Upscaling', choices: [[false, 'Smooth'], [true, 'Pixelated']], def: false },
    { key: 'scan', label: 'CRT scanlines', type: 'toggle', def: false },
    { key: 'dither', label: '16-bit color', type: 'toggle', def: false },
    { key: 'vignette', label: 'Edge vignette', type: 'toggle', def: true },
    { key: 'trackInfo', label: 'Track name on screen', choices: [['change', 'On track change'], ['always', 'Always'], ['never', 'Never']], def: 'change' },
    { key: 'visInfo', label: 'Visualization name', choices: [[true, 'Show on change'], [false, 'Hide']], def: true },
    { key: 'clock', label: 'Clock', type: 'toggle', def: false },
    { key: 'sounds', label: 'Interface sounds', type: 'toggle', def: true },
    { key: 'boot', label: 'Splash screen', type: 'toggle', def: true },
  ];

  const KEY = 'aerovis.settings.v3';
  const OLD_KEY = 'aerovis.settings.v2';

  const Settings = {
    values: {},
    listeners: [],
    load() {
      const v = {};
      for (const o of OPTIONS) v[o.key] = o.def;
      v.skin = 'aero';
      v.preset = 'supernova';
      try {
        let saved = localStorage.getItem(KEY);
        if (!saved && localStorage.getItem(OLD_KEY)) {
          // v2 had Luna as the default skin: keep the other settings, start in the default skin
          const old = JSON.parse(localStorage.getItem(OLD_KEY));
          delete old.skin;
          saved = JSON.stringify(old);
        }
        Object.assign(v, JSON.parse(saved || '{}'));
        // skins that no longer exist (Luna, the old Full Screen id) fall back to Aero
        if (AV.SKINS && !AV.SKINS.some((s) => s.id === v.skin)) v.skin = 'aero';
      } catch (e) { /* no localStorage */ }
      this.values = v;
      return v;
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(this.values)); } catch (e) { /* ignore */ }
    },
    set(key, value) {
      this.values[key] = value;
      this.save();
      for (const fn of this.listeners) fn(key, value);
    },
    on(fn) { this.listeners.push(fn); },
    choicesOf(opt) {
      if (opt.type === 'toggle') return [[true, 'On'], [false, 'Off']];
      return typeof opt.choices === 'function' ? opt.choices() : opt.choices;
    },
    labelOf(opt) {
      const v = this.values[opt.key];
      const c = this.choicesOf(opt).find((x) => x[0] === v);
      return c ? c[1] : String(v);
    },
    cycle(opt, dir) {
      const cs = this.choicesOf(opt);
      let i = cs.findIndex((x) => x[0] === this.values[opt.key]);
      i = (i + dir + cs.length) % cs.length;
      this.set(opt.key, cs[i][0]);
    },
  };

  AV.OPTIONS = OPTIONS;
  AV.Settings = Settings;
})(window.AV = window.AV || {});
