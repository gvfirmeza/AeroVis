/*
 * Skins: the interface drawn on top of the full-screen visual, made from scratch in HTML/CSS.
 * Each skin has a .screen (where the visual goes), [data-bind] fields and [data-act] buttons.
 */
(function (AV) {
  'use strict';

  const P = 'viewBox="0 0 24 24" aria-hidden="true"';
  const ICONS = {
    play: `<svg ${P}><path d="M8 5.5v13l11-6.5z"/></svg>`,
    pause: `<svg ${P}><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>`,
    stop: `<svg ${P}><path d="M6.5 6.5h11v11h-11z"/></svg>`,
    prev: `<svg ${P}><path d="M6 6h2.2v12H6zM9 12l9.5 6V6z"/></svg>`,
    next: `<svg ${P}><path d="M15.8 6H18v12h-2.2zM15 12L5.5 6v12z"/></svg>`,
    vol: `<svg ${P}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15 8.5a5 5 0 0 1 0 7M17.3 6.2a8.2 8.2 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    menu: `<svg ${P}><path d="M4 6h16v2.2H4zM4 11h16v2.2H4zM4 16h16v2.2H4z"/></svg>`,
    left: `<svg ${P}><path d="M15.5 5L8 12l7.5 7z"/></svg>`,
    right: `<svg ${P}><path d="M8.5 5L16 12l-7.5 7z"/></svg>`,
    shuffle: `<svg ${P}><path d="M4 7h3.5l8 10H19M4 17h3.5l2.5-3.1M13.2 10.1L15.5 7H19" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M18 4.5l3 2.5-3 2.5zM18 14.5l3 2.5-3 2.5z"/></svg>`,
    grid: `<svg ${P}><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>`,
    note: `<svg ${P}><path d="M9 17.5V6l10-2v11.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="17.5" r="2.6"/><circle cx="16.5" cy="15.5" r="2.6"/></svg>`,
  };

  // logo: blue orb with a wave
  const LOGO = `<span class="logo-orb"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 21c3-7 6-7 9 0s6 7 9 0 6-7 10-1" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg></span>`;

  const btn = (act, icon, cls = '', label = '') =>
    `<button class="fx ${cls}" data-act="${act}" title="${label}" aria-label="${label}">${ICONS[icon]}</button>`;

  const playBtn = (cls) =>
    `<button class="fx ${cls}" data-act="play" title="Play/Pause" aria-label="Play or pause"><span class="ico-play">${ICONS.play}</span><span class="ico-pause">${ICONS.pause}</span></button>`;

  // pod button for the Xbox skin: a glowing green sphere with a ring around it
  const pod = (act, icon, cls = '', label = '') =>
    `<button class="fx pod ${cls}" data-act="${act}" title="${label}" aria-label="${label}"><span class="pod-core">${ICONS[icon]}</span></button>`;

  const playPod = (cls = '') =>
    `<button class="fx pod ${cls}" data-act="play" title="Play/Pause" aria-label="Play or pause"><span class="pod-core"><span class="ico-play">${ICONS.play}</span><span class="ico-pause">${ICONS.pause}</span></span></button>`;

  // car-stereo keys: a small rubber pill with a printed label
  const key = (act, label, title, cls = '') =>
    `<button class="fx d-key ${cls}" data-act="${act}" title="${title}" aria-label="${title}"><span>${label}</span></button>`;

  // the six preset keys pick the six Head Unit scenes, like radio stations
  const presetKeys = () => (AV.PRESETS || []).filter((p) => p.scene).slice(0, 6).map((p, i) =>
    `<button class="fx d-pre" data-act="set-preset:${p.id}" title="${p.name}" aria-label="Preset ${i + 1}: ${p.name}"><b>${i + 1}</b><i></i></button>`).join('');

  /*
   * A skin is the look of the interface on top of the visual, which is always
   * full screen: controls (.hud), menu, notices, clock, font and sounds.
   * palette: forces the visuals' colors while the skin is on.
   */
  const SKINS = [
    {
      id: 'aero',
      name: 'Aero',
      desc: 'Glass and gloss, Frutiger Aero with an XP feel. The controls show up when you press a key.',
      html: `
<div class="skin skin-aero">
  <div class="screen"></div>
  <div class="hud fade-ui">
    <div class="hud-bar">
      ${btn('prev', 'prev', 'round sm', 'Previous track')}
      ${playBtn('orb')}
      ${btn('next', 'next', 'round sm', 'Next track')}
      <div class="hud-info">
        <div class="hud-title" data-bind="title"></div>
        <div class="hud-artist" data-bind="artist"></div>
        <div class="seek"><i data-bind="seek"></i></div>
      </div>
      <div class="hud-vis">
        ${btn('vis-prev', 'left', 'round xs', 'Previous visual')}
        <span data-bind="vis"></span>
        ${btn('vis-next', 'right', 'round xs', 'Next visual')}
      </div>
      ${btn('menu', 'menu', 'round sm', 'Menu')}
    </div>
  </div>
</div>`,
    },
    {
      id: 'xbox',
      name: 'Xbox',
      desc: 'Neon green, translucent and 3D, like the first Xbox dashboard. The visuals turn green.',
      palette: 'xbox',
      sound: 'xbox',
      html: `
<div class="skin skin-xbox">
  <div class="screen"></div>
  <div class="hud xhud fade-ui">
    <div class="x-np">
      <span class="x-lens" data-bind="art"></span>
      <div class="x-card">
        <span class="x-label">Now playing</span>
        <div class="x-title" data-bind="title"></div>
        <div class="x-artist" data-bind="artist"></div>
        <div class="x-timeline"><div class="seek x-seek"><i data-bind="seek"></i></div><span class="x-time" data-bind="time"></span></div>
      </div>
    </div>
    <div class="x-dock">
      <div class="x-pods">
        ${pod('prev', 'prev', 'sm', 'Previous track')}
        ${playPod('big')}
        ${pod('next', 'next', 'sm', 'Next track')}
      </div>
      <div class="x-vis">
        ${pod('vis-prev', 'left', 'xs', 'Previous visual')}
        <span class="x-visname" data-bind="vis"></span>
        ${pod('vis-next', 'right', 'xs', 'Next visual')}
      </div>
      ${pod('menu', 'menu', 'sm', 'Menu')}
    </div>
  </div>
</div>`,
    },
    {
      id: 'deck',
      name: 'Car Stereo',
      desc: 'A 2000s car stereo with a blue dot-matrix display. Every visual turns into glowing dots; keys 1 to 6 play the Head Unit scenes.',
      palette: 'oel',
      sound: 'deck',
      dots: 144,
      html: `
<div class="skin skin-deck">
  <div class="screen"></div>
  <div class="hud dhud fade-ui">
    <div class="d-face">
      <div class="d-left">
        <button class="fx d-knob" data-act="play" title="Play/Pause" aria-label="Play or pause">
          <span class="d-knob-cap"><span class="ico-play">${ICONS.play}</span><span class="ico-pause">${ICONS.pause}</span></span>
        </button>
        <span class="d-print">PLAY · PAUSE</span>
      </div>
      <div class="d-mid">
        <div class="d-brand"><b>AeroVis</b><span>AV-2K · MP3 / WMA · OEL DISPLAY</span></div>
        <div class="d-oel">
          <div class="d-line1"><span class="d-tag">TRK</span><span class="d-status" data-bind="status"></span><span class="d-vis" data-bind="vis"></span></div>
          <div class="d-titlebox"><span class="d-marq" data-bind="title"></span></div>
          <div class="d-line3"><span class="d-artist" data-bind="artist"></span><span class="d-time" data-bind="time"></span></div>
          <div class="d-seek"><i data-bind="seek"></i></div>
          <div class="d-meter" aria-hidden="true"><i></i><i></i></div>
          <div class="d-idle">NO DISC</div>
        </div>
        <div class="d-keys">
          ${key('shuffle', 'RDM', 'Alchemy (random visuals)')}
          ${key('clean', 'DISP', 'Visual only')}
          ${key('menu', 'MENU', 'Menu', 'wide')}
          <span class="d-presets">${presetKeys()}</span>
        </div>
      </div>
      <div class="d-right">
        <div class="d-pad">
          ${btn('vis-next', 'left', 'd-arrow up', 'Next visual')}
          ${btn('prev', 'prev', 'd-arrow lf', 'Previous track')}
          ${btn('menu', 'menu', 'd-arrow mid', 'Menu')}
          ${btn('next', 'next', 'd-arrow rt', 'Next track')}
          ${btn('vis-prev', 'right', 'd-arrow dn', 'Previous visual')}
        </div>
        <span class="d-print">TRACK ◂ ▸ · VISUAL ▴ ▾</span>
      </div>
    </div>
  </div>
</div>`,
    },
  ];

  AV.ICONS = ICONS;
  AV.LOGO = LOGO;
  AV.SKINS = SKINS;
})(window.AV = window.AV || {});
