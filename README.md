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
android/        app da TV: WebView + leitura do Spotify + protetor de tela
docs/           pesquisa e plano
```

## Instalar na TV (Google TV / Android TV)

O APK é o app `android/` (Kotlin + WebView) com a pasta `web/` dentro. Instalação pelo PC, com ADB:

1. Na TV: **Configurações → Sistema → Sobre → Build do SO** (aperta OK 7 vezes) pra liberar as Opções do desenvolvedor, e lá liga a **Depuração USB**.
2. No PC (mesma rede da TV): `adb connect IP-DA-TV` e aceita o aviso que aparece na TV.
3. `adb install -r AeroVis.apk`
4. Pra mostrar a música do Spotify, libera uma vez o acesso à sessão de mídia:
   `adb shell cmd notification allow_listener com.aerovis.tv/com.aerovis.tv.MediaListener`
   Sem isso o app funciona, só não mostra o nome da música (os botões de play/próxima funcionam mesmo assim).
5. *(Opcional)* virar o protetor de tela. Antes, anota o atual com `adb shell settings get secure screensaver_components`, depois:
   `adb shell settings put secure screensaver_components com.aerovis.tv/.AeroDream`
   Pra voltar, roda o mesmo `put` com o valor que você anotou.

No controle: setas navegam, OK seleciona, **Voltar** fecha o menu e sai do app, botão **Menu** abre o menu, e os botões de mídia vão direto pro Spotify.

Problemas no app dá pra ver no PC em `chrome://inspect` (Chrome), com a TV conectada no ADB.

O APK é assinado com chave de depuração: se um dia o `adb install -r` reclamar de assinatura, roda `adb uninstall com.aerovis.tv` e instala de novo (as configurações do app se perdem).

### Compilar o APK

Precisa de JDK 17+ e do Android SDK (platform 35). Em `android/`: cria `local.properties` com `sdk.dir=CAMINHO-DO-SDK` e roda `./gradlew assembleDebug`. Sai em `android/app/build/outputs/apk/debug/app-debug.apk`.

## Ponte com o app Android

A página já expõe:
- `window.AeroVis.setNowPlaying({title, artist, album, art, playing, position, duration})`: o app chama com os dados do Spotify
- `window.AeroVis.back()`: o app chama quando aperta Voltar no controle; retorna `false` se a página não usou (aí o app fecha)
- `window.AeroVisAndroid.control('play'|'next'|'prev'|'stop')`: a página chama pra controlar o Spotify
