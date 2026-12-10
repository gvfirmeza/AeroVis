/*
 * Skins: Y2K-player style frames, drawn from scratch in HTML/CSS.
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

  const SKINS = [
    {
      id: 'full',
      name: 'Full Screen',
      desc: 'Just the visual. The controls show up when you press a key.',
      html: `
<div class="skin skin-full">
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
      id: 'luna',
      name: 'Luna',
      desc: 'XP-era blue window over a green hill and blue sky.',
      html: `
<div class="skin skin-luna">
  <div class="desk-hill"><i class="glare"></i></div>
  <div class="luna-win">
    <div class="luna-title">
      ${LOGO}<span class="luna-ttext">AeroVis</span>
      <span class="luna-tbtns"><i class="tb min"></i><i class="tb max"></i><i class="tb close"></i></span>
    </div>
    <div class="luna-menu"><span>File</span><span>View</span><span>Play</span><span>Tools</span><span>Help</span></div>
    <div class="luna-body">
      <nav class="luna-task">
        <button class="fx task on" data-act="noop">Now Playing</button>
        <button class="fx task" data-act="tab:visuals">Visuali&shy;zations</button>
        <button class="fx task" data-act="tab:skins">Skins</button>
        <button class="fx task" data-act="tab:options">Options</button>
        <button class="fx task" data-act="tab:about">About</button>
      </nav>
      <div class="luna-center">
        <div class="luna-toolbar">
          ${btn('vis-prev', 'left', 'pill-btn', 'Previous visual')}
          <span class="luna-visname" data-bind="vis"></span>
          ${btn('vis-next', 'right', 'pill-btn', 'Next visual')}
          ${btn('shuffle', 'shuffle', 'pill-btn', 'Alchemy: switch by itself')}
        </div>
        <div class="screen luna-screen"></div>
        <div class="lcd"><span class="lcd-status" data-bind="status"></span><span class="lcd-marquee" data-bind="marquee"></span><span class="lcd-time" data-bind="time"></span></div>
      </div>
      <aside class="luna-list">
        <div class="luna-list-head">${ICONS.grid}<span>Visualizations</span></div>
        <div class="vis-list" data-list="presets"></div>
      </aside>
    </div>
    <div class="luna-transport">
      ${playBtn('orb big')}
      ${btn('stop', 'stop', 'round sm', 'Stop')}
      <div class="luna-skip">
        ${btn('prev', 'prev', 'round sm', 'Previous track')}
        ${btn('next', 'next', 'round sm', 'Next track')}
      </div>
      <div class="seek luna-seek"><i data-bind="seek"></i></div>
      <span class="vol">${ICONS.vol}<span class="vol-track"><i></i></span></span>
      ${btn('menu', 'menu', 'round sm', 'Menu')}
    </div>
  </div>
</div>`,
    },
  ];

  AV.ICONS = ICONS;
  AV.LOGO = LOGO;
  AV.SKINS = SKINS;
})(window.AV = window.AV || {});
