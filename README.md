# AeroVis

Visualizador de música no estilo dos players do começo dos anos 2000 (era XP/Vista), pra deixar rodando na TV (Google TV) enquanto o Spotify toca.

Não escuta a música: os visuais rodam sozinhos, tipo protetor de tela. Na TV, a ideia é mostrar o nome da música que está tocando e controlar o Spotify pelo controle remoto.

## Rodar no PC

Abra `web/index.html` no Chrome ou no Edge (dois cliques no arquivo já funciona).

| Tecla | O que faz |
|---|---|
| `←` `→` | Visual anterior / próximo |
| `Enter` ou `M` | Abre o menu (Visualizações, Skins, Opções, Sobre) |
| `↑` `↓` | Entra nos botões da skin (navega com as setas, `Enter` aperta) |
| `Espaço` | Tocar / pausar |
| `N` `P` | Próxima / faixa anterior |
| `A` | Liga/desliga a Alquimia (troca de visual sozinho) |
| `S` | Troca de skin |
| `H` | Esconde tudo, fica só o visual |
| `F` | Tela cheia do navegador |
| `Esc` | Voltar / fechar |

No PC, o "Tocando agora" usa músicas inventadas de demonstração.

**Papel de parede da Luna:** o fundo (colina verde e céu azul) é pintado pelo próprio app. Pra usar uma imagem sua, inclusive o papel de parede original do XP, salve como `web/img/papel-de-parede.jpg`, que ele é usado no lugar.

## Estrutura

```
web/            o app (HTML/CSS/JS puro, sem build). É isso que vai dentro do APK
  js/engine.js    WebGL2: feedback (warp) + formas + composição retrô
  js/presets.js   camadas, paletas e os 17 visuais
  js/director.js  transição entre visuais e modo Alquimia
  js/signal.js    "música falsa" que dá ritmo às ondas
  js/ui.js        menu, skins, navegação por setas (controle da TV)
  js/skins.js     as 2 skins (Tela Cheia e Luna)
  js/wallpaper.js papel de parede da Luna (colina e céu pintados no canvas)
tools/          página pra testar os visuais isolados
docs/           pesquisa e plano
```

## Ponte com o app Android (próxima fase)

A página já expõe:
- `window.AeroVis.setNowPlaying({title, artist, album, art, playing, position, duration})`: o app chama com os dados do Spotify
- `window.AeroVis.back()`: o app chama quando aperta Voltar no controle; retorna `false` se a página não usou (aí o app fecha)
- `window.AeroVisAndroid.control('play'|'next'|'prev'|'stop')`: a página chama pra controlar o Spotify
