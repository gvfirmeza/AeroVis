# AeroVis

**Visualizador de música no estilo dos players do começo dos anos 2000**, feito pra deixar rodando na TV enquanto o Spotify toca. São ondas, fumaça, túneis e raios de luz que se deformam devagar e vão mudando de cor, como as visualizações Battery e Ambience da era Windows XP. A interface segue a estética Y2K / Frutiger Aero.

Roda no navegador do PC e como app de **Google TV / Android TV**. Na TV ele mostra a música que está tocando no Spotify e deixa controlar a reprodução pelo controle remoto.

![Skin Luna](docs/img/luna.jpg)

![Alguns dos visuais](docs/img/visuais.jpg)

## O que tem

- **17 visuais** em quatro pacotes:
  - **Bateria:** Supernova, Dente-de-Leão, Fumaça ou Água, Caleidoscópio, Eu Vejo a Verdade
  - **Ambiente:** Hipnose, Ralo, Água, Liquidificador, Niágara, Anônimo, Marca do X
  - **Ondas:** Névoa do Oceano, Osciloscópio
  - **Aura:** Cores em Movimento, Aurora, Bolha
- **Modo Alquimia:** troca de visual sozinho de tempos em tempos e às vezes mistura dois visuais.
- **Não escuta o áudio.** Os visuais rodam sozinhos, lentos e contínuos, como um protetor de tela. Não precisa de microfone nem de permissão de áudio.
- **2 skins:**
  - **Tela Cheia:** só o visual, e os controles aparecem quando você aperta uma tecla.
  - **Luna:** janela azul estilo XP sobre uma colina verde.
- **"Tocando agora":** nome da música, artista e capa. No PC usa músicas fictícias de demonstração; na TV, os dados reais do Spotify ou de outro app de música.
- **Menu de vidro navegável só com as setas**, pensado pro controle remoto. As opções incluem:
  - velocidade e intensidade;
  - paleta de cores (automática, ou fixa: azul, aqua, rosa, laranja Zune etc.);
  - resolução interna e pixels grandes;
  - scanlines, dither de 16 bits e vinheta;
  - relógio.
- **Protetor de tela** da TV (experimental).

![Menu](docs/img/menu.jpg)

## Rodar no PC

Abra `web/index.html` no Chrome ou no Edge: dar dois cliques no arquivo já funciona, sem instalar nada. Precisa de WebGL2, que qualquer navegador atual tem.

| Tecla | O que faz |
|---|---|
| `←` `→` | Visual anterior / próximo |
| `Enter` ou `M` | Abre o menu (Visualizações, Skins, Opções, Sobre) |
| `↑` `↓` | Entra nos botões da skin (navega com as setas, `Enter` aperta) |
| `Espaço` | Tocar / pausar |
| `N` `P` | Próxima / faixa anterior |
| `A` | Liga/desliga a Alquimia |
| `S` | Troca de skin |
| `H` | Esconde tudo, fica só o visual |
| `F` | Tela cheia |
| `Esc` | Voltar / fechar |

**Papel de parede da Luna:** a colina e o céu são pintados pelo próprio app. Pra usar uma imagem sua, salve como `web/img/papel-de-parede.jpg`.

## Instalar na TV (Google TV / Android TV)

O app da TV fica em `android/`: é um app Kotlin com um WebView que carrega a pasta `web/`. A instalação é feita pelo PC, com ADB.

### 1. Gerar o APK

Precisa de JDK 17+ e do Android SDK (platform 35). Em `android/`, crie um `local.properties` com `sdk.dir=CAMINHO-DO-SDK` e rode:

```bash
./gradlew assembleDebug
```

O APK sai em `android/app/build/outputs/apk/debug/app-debug.apk`.

### 2. Instalar o ADB no PC

Baixe o [SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) da Google e extraia o zip. No Windows, abra o terminal dentro da pasta extraída e use `.\adb` no lugar de `adb` nos comandos abaixo.

### 3. Liberar a depuração na TV

1. Vá em **Configurações → Sistema → Sobre** e aperte OK umas 7 vezes em **Build do SO** até liberar as Opções do desenvolvedor.
2. Em **Configurações → Sistema → Opções do desenvolvedor**, ligue a **Depuração USB**.
3. Pegue o IP da TV em **Configurações → Rede e Internet** (clicando na rede conectada).

### 4. Conectar e instalar

Com o PC na mesma rede da TV:

```bash
adb connect IP-DA-TV
```

Na primeira vez, aceite o aviso que aparece na TV. Depois instale:

```bash
adb install -r app-debug.apk
```

### 5. Mostrar a música do Spotify

É preciso liberar uma vez o acesso à sessão de mídia:

```bash
adb shell cmd notification allow_listener com.aerovis.tv/com.aerovis.tv.MediaListener
```

Sem isso o app funciona, só não mostra o nome da música. Os botões de tocar, pausar e pular continuam funcionando.

Depois é só colocar música no Spotify e abrir o **AeroVis** na lista de apps da TV. No controle:
- as setas navegam e o OK seleciona;
- **Voltar** fecha o menu e, sem nada aberto, sai do app;
- **Menu** abre o menu;
- os botões de mídia do controle vão direto pro Spotify.

### 6. (Opcional) Protetor de tela

Anote o protetor atual, pra poder voltar depois:

```bash
adb shell settings get secure screensaver_components
```

Ative o AeroVis:

```bash
adb shell settings put secure screensaver_components com.aerovis.tv/.AeroDream
```

Pra voltar, rode o mesmo `put` com o valor que você anotou. Algumas Google TVs forçam o modo ambiente do Google e podem ignorar essa configuração.

### Problemas

- **Ver o que acontece dentro do app:** com a TV conectada no ADB, abra `chrome://inspect` no Chrome do PC.
- **Ver os logs do app:**

  ```bash
  adb logcat -d -s AeroVis
  ```

- **Erro de assinatura ao reinstalar:** o APK de depuração é assinado com uma chave gerada na máquina que compilou. Se o `install -r` reclamar de assinatura, desinstale e instale de novo (as configurações do app se perdem):

  ```bash
  adb uninstall com.aerovis.tv
  ```

## Como funciona

Os visuais usam a técnica clássica dos visualizers antigos, feita em WebGL2:
1. **Warp:** cada frame pega o anterior e aplica zoom, giro, redemoinho, ondulação, fluxo de fumaça e desfoque, escurecendo um pouco.
2. **Fontes de luz:** a imagem recebe luz o tempo todo pelas bordas, por um núcleo com raios no centro e por uma névoa. É isso que mantém a tela sempre cheia.
3. **Formas:** linhas de onda, anéis e brilhos são desenhados por cima.
4. **Cor:** a imagem final é colorida por uma paleta de um matiz só, que vai girando devagar, e esticada pra tela a partir de uma resolução baixa (270 linhas por padrão), com dither e scanlines opcionais.

Não existe análise de áudio: o "ritmo" vem de um sinal sintético suave.

```
web/              o app (HTML/CSS/JS puro, sem build); é o que vai dentro do APK
  js/engine.js      WebGL2: warp, fontes de luz, formas e composição retrô
  js/presets.js     camadas, paletas e os 17 visuais
  js/director.js    transição entre visuais e modo Alquimia
  js/signal.js      sinal sintético que dá movimento às ondas
  js/ui.js          menu, skins e navegação por setas
  js/skins.js       as skins Tela Cheia e Luna
  js/wallpaper.js   papel de parede da Luna, pintado no canvas
  js/nowplaying.js  "Tocando agora" (demonstração no PC, Spotify na TV)
android/          app da TV: WebView, leitura da sessão de mídia, protetor de tela
tools/            página pra testar os visuais isolados
docs/             pesquisa e plano do projeto
```

### Ponte entre a página e o app Android

- `window.AeroVis.setNowPlaying({title, artist, album, art, playing, position, duration})`: o app manda os dados da música.
- `window.AeroVis.back()`: o app chama no botão Voltar; retorna `false` se a página não tinha nada pra fechar.
- `window.AeroVisAndroid.control('play' | 'next' | 'prev' | 'stop')`: a página manda comandos pro player.

## Aviso

Projeto de fã, sem ligação com a Microsoft. Windows, Windows XP e Windows Media Player são marcas da Microsoft. Os visuais, a interface e as imagens deste repositório foram feitos do zero, inspirados na estética da época. Nenhum arquivo, código ou imagem dos produtos originais está incluído.
