/*
 * Skins: molduras no estilo dos players Y2K, desenhadas do zero em HTML/CSS.
 * Cada skin tem um .screen (onde entra o visual), campos [data-bind] e botões [data-act].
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

  // logotipo: orbe azul com onda
  const LOGO = `<span class="logo-orb"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 21c3-7 6-7 9 0s6 7 9 0 6-7 10-1" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg></span>`;

  const btn = (act, icon, cls = '', label = '') =>
    `<button class="fx ${cls}" data-act="${act}" title="${label}" aria-label="${label}">${ICONS[icon]}</button>`;

  const playBtn = (cls) =>
    `<button class="fx ${cls}" data-act="play" title="Tocar/Pausar" aria-label="Tocar ou pausar"><span class="ico-play">${ICONS.play}</span><span class="ico-pause">${ICONS.pause}</span></button>`;

  const SKINS = [
    {
      id: 'tela',
      name: 'Tela Cheia',
      desc: 'Só o visual. Os controles aparecem quando você aperta alguma tecla.',
      html: `
<div class="skin skin-tela">
  <div class="screen"></div>
  <div class="hud fade-ui">
    <div class="hud-bar">
      ${btn('prev', 'prev', 'round sm', 'Faixa anterior')}
      ${playBtn('orb')}
      ${btn('next', 'next', 'round sm', 'Próxima faixa')}
      <div class="hud-info">
        <div class="hud-title" data-bind="title"></div>
        <div class="hud-artist" data-bind="artist"></div>
        <div class="seek"><i data-bind="seek"></i></div>
      </div>
      <div class="hud-vis">
        ${btn('vis-prev', 'left', 'round xs', 'Visual anterior')}
        <span data-bind="vis"></span>
        ${btn('vis-next', 'right', 'round xs', 'Próximo visual')}
      </div>
      ${btn('menu', 'menu', 'round sm', 'Menu')}
    </div>
  </div>
</div>`,
    },
    {
      id: 'luna',
      name: 'Luna',
      desc: 'Janela azul brilhante da era XP, com painel de tarefas e lista de visuais.',
      html: `
<div class="skin skin-luna">
  <div class="desk-hill"><i class="cloud c1"></i><i class="cloud c2"></i><i class="cloud c3"></i></div>
  <div class="luna-win">
    <div class="luna-title">
      ${LOGO}<span class="luna-ttext">AeroVis</span>
      <span class="luna-tbtns"><i class="tb min"></i><i class="tb max"></i><i class="tb close"></i></span>
    </div>
    <div class="luna-menu"><span>Arquivo</span><span>Exibir</span><span>Reproduzir</span><span>Ferramentas</span><span>Ajuda</span></div>
    <div class="luna-body">
      <nav class="luna-task">
        <button class="fx task on" data-act="noop">Tocando<br>Agora</button>
        <button class="fx task" data-act="tab:visuais">Visua&shy;lizações</button>
        <button class="fx task" data-act="tab:skins">Skins</button>
        <button class="fx task" data-act="tab:opcoes">Opções</button>
        <button class="fx task" data-act="tab:sobre">Sobre</button>
      </nav>
      <div class="luna-center">
        <div class="luna-toolbar">
          ${btn('vis-prev', 'left', 'pill-btn', 'Visual anterior')}
          <span class="luna-visname" data-bind="vis"></span>
          ${btn('vis-next', 'right', 'pill-btn', 'Próximo visual')}
          ${btn('shuffle', 'shuffle', 'pill-btn', 'Alquimia: trocar sozinho')}
        </div>
        <div class="screen luna-screen"></div>
        <div class="lcd"><span class="lcd-status" data-bind="status"></span><span class="lcd-marquee" data-bind="marquee"></span><span class="lcd-time" data-bind="time"></span></div>
      </div>
      <aside class="luna-list">
        <div class="luna-list-head">${ICONS.grid}<span>Visualizações</span></div>
        <div class="vis-list" data-list="presets"></div>
      </aside>
    </div>
    <div class="luna-transport">
      ${playBtn('orb big')}
      ${btn('stop', 'stop', 'round sm', 'Parar')}
      <div class="luna-skip">
        ${btn('prev', 'prev', 'round sm', 'Faixa anterior')}
        ${btn('next', 'next', 'round sm', 'Próxima faixa')}
      </div>
      <div class="seek luna-seek"><i data-bind="seek"></i></div>
      <span class="vol">${ICONS.vol}<span class="vol-track"><i></i></span></span>
      ${btn('menu', 'menu', 'round sm', 'Menu')}
    </div>
  </div>
</div>`,
    },
    {
      id: 'compacta',
      name: 'Compacta',
      desc: 'O playerzinho prateado flutuando no escuro. Pura nostalgia.',
      html: `
<div class="skin skin-compacta">
  <div class="cmp">
    <div class="cmp-top">
      ${btn('vis-prev', 'left', 'round xs', 'Visual anterior')}
      ${btn('shuffle', 'shuffle', 'round xs', 'Alquimia')}
      ${btn('vis-next', 'right', 'round xs', 'Próximo visual')}
      ${btn('menu', 'menu', 'round xs', 'Menu')}
    </div>
    <div class="cmp-glass"><div class="screen cmp-screen"></div></div>
    <div class="cmp-lcd lcd"><span class="lcd-status" data-bind="status"></span><span class="lcd-marquee" data-bind="marquee"></span><span class="lcd-time" data-bind="time"></span></div>
    <div class="seek cmp-seek"><i data-bind="seek"></i></div>
    <div class="cmp-ctrl">
      ${playBtn('orb')}
      ${btn('stop', 'stop', 'round sm', 'Parar')}
      ${btn('prev', 'prev', 'round sm', 'Faixa anterior')}
      ${btn('next', 'next', 'round sm', 'Próxima faixa')}
      <span class="vol">${ICONS.vol}<span class="vol-track"><i></i></span></span>
    </div>
  </div>
</div>`,
    },
    {
      id: 'vidro',
      name: 'Vidro',
      desc: 'Preto translúcido com orbe azul, no clima Vista/7.',
      html: `
<div class="skin skin-vidro">
  <div class="g-win">
    <div class="g-top">
      <span class="g-logo">${LOGO}</span>
      <button class="fx g-tab on" data-act="noop">Tocando Agora</button>
      <button class="fx g-tab" data-act="tab:visuais">Visualizações</button>
      <button class="fx g-tab" data-act="tab:skins">Skins</button>
      <button class="fx g-tab" data-act="tab:opcoes">Opções</button>
      <button class="fx g-tab" data-act="tab:sobre">Sobre</button>
    </div>
    <div class="g-body">
      <div class="screen g-screen"></div>
      <aside class="g-side">
        <div class="g-art" data-bind="art"></div>
        <div class="g-title" data-bind="title"></div>
        <div class="g-artist" data-bind="artist"></div>
        <div class="g-list-head">Visualizações</div>
        <div class="vis-list" data-list="presets"></div>
      </aside>
    </div>
    <div class="g-bottom">
      <span class="g-time" data-bind="time"></span>
      <div class="g-ctrl">
        ${btn('shuffle', 'shuffle', 'gbtn', 'Alquimia')}
        ${btn('stop', 'stop', 'gbtn', 'Parar')}
        <span class="g-skip">
          ${btn('prev', 'prev', 'gbtn skip-l', 'Faixa anterior')}
          ${playBtn('orb glow')}
          ${btn('next', 'next', 'gbtn skip-r', 'Próxima faixa')}
        </span>
        <span class="vol">${ICONS.vol}<span class="vol-track"><i></i></span></span>
      </div>
      <div class="g-right">
        ${btn('vis-prev', 'left', 'gbtn', 'Visual anterior')}
        ${btn('vis-next', 'right', 'gbtn', 'Próximo visual')}
        ${btn('menu', 'menu', 'gbtn', 'Menu')}
      </div>
      <div class="seek g-seek"><i data-bind="seek"></i></div>
    </div>
  </div>
</div>`,
    },
  ];

  AV.ICONS = ICONS;
  AV.LOGO = LOGO;
  AV.SKINS = SKINS;
})(window.AV = window.AV || {});
