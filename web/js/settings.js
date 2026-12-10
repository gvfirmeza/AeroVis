/* Configurações: opções do menu, valores padrão e salvamento local. */
(function (AV) {
  'use strict';

  const OPTIONS = [
    { key: 'auto', label: 'Troca automática', type: 'toggle', def: true },
    { key: 'shuffle', label: 'Ordem das visualizações', choices: [[true, 'Alquimia (aleatória)'], [false, 'Sequência']], def: true },
    { key: 'interval', label: 'Trocar a cada', choices: [[15, '15 segundos'], [30, '30 segundos'], [60, '1 minuto'], [120, '2 minutos'], [300, '5 minutos']], def: 30 },
    { key: 'speed', label: 'Velocidade', choices: [[0.5, 'Bem lenta'], [0.75, 'Lenta'], [1, 'Normal'], [1.25, 'Rápida'], [1.6, 'Turbo']], def: 1 },
    { key: 'intensity', label: 'Intensidade das ondas', choices: [[0.6, 'Suave'], [1, 'Normal'], [1.35, 'Forte']], def: 1 },
    { key: 'palette', label: 'Paleta de cores', choices: () => AV.PALETTES.map((p) => [p.id, p.name]), def: 'original' },
    { key: 'res', label: 'Resolução interna', choices: [[180, 'Raiz (320p)'], [270, 'Clássica (480p)'], [360, 'Nítida (640p)'], [540, 'HD (960p)']], def: 270 },
    { key: 'pixel', label: 'Ampliação', choices: [[false, 'Suave'], [true, 'Pixelada']], def: false },
    { key: 'scan', label: 'Linhas de TV de tubo', type: 'toggle', def: false },
    { key: 'dither', label: 'Cores 16 bits', type: 'toggle', def: false },
    { key: 'vignette', label: 'Vinheta nas bordas', type: 'toggle', def: true },
    { key: 'trackInfo', label: 'Nome da música na tela', choices: [['change', 'Ao trocar de faixa'], ['always', 'Sempre'], ['never', 'Nunca']], def: 'change' },
    { key: 'visInfo', label: 'Nome da visualização', choices: [[true, 'Mostrar ao trocar'], [false, 'Esconder']], def: true },
    { key: 'clock', label: 'Relógio', type: 'toggle', def: false },
    { key: 'sounds', label: 'Sons da interface', type: 'toggle', def: true },
    { key: 'boot', label: 'Tela de abertura', type: 'toggle', def: true },
  ];

  const KEY = 'aerovis.settings.v1';

  const Settings = {
    values: {},
    listeners: [],
    load() {
      const v = {};
      for (const o of OPTIONS) v[o.key] = o.def;
      v.skin = 'luna';
      v.preset = 'supernova';
      try {
        Object.assign(v, JSON.parse(localStorage.getItem(KEY) || '{}'));
      } catch (e) { /* sem localStorage */ }
      this.values = v;
      return v;
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(this.values)); } catch (e) { /* ignora */ }
    },
    set(key, value) {
      this.values[key] = value;
      this.save();
      for (const fn of this.listeners) fn(key, value);
    },
    on(fn) { this.listeners.push(fn); },
    choicesOf(opt) {
      if (opt.type === 'toggle') return [[true, 'Ligado'], [false, 'Desligado']];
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
