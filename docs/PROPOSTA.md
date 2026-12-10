# TV Music Visualizer: pesquisa e proposta

> Objetivo: um app pra Google TV (TCL) que fica na tela enquanto o Spotify toca no fundo e reage à música com visualizações **o mais fiéis possível** às do Windows Media Player (era XP/Vista), com UI Y2K / Frutiger Aero.

## Decisões (atualizado depois da conversa)

- **Não escuta a música.** Os visuais rodam sozinhos, como protetor de tela. Uma "música falsa" interna dá ritmo às ondas. Isso elimina o maior risco técnico (captura de áudio). As seções 2 e 3 abaixo ficam como registro da pesquisa.
- **Sem troca de visual na batida.**
- **Mantém**: ler o nome da música do Spotify e controlar play/próxima pelo controle remoto (fase Android).
- **Primeiro valida no PC** (`web/index.html`), depois empacota o APK e instala por ADB.
- Nome provisório: **AeroVis**.

---

## 1. Como os visualizers do WMP funcionavam (e por que eram tão hipnóticos)

### O catálogo original

| Visualização | Versão | Como era | Presets conhecidos |
|---|---|---|---|
| **Battery** | WMP 8 (padrão no XP) | O "psicodélico" clássico: explosões radiais, túneis, rastros que giram e somem, com uma linha de onda (osciloscópio) desenhada por cima | dezenas de presets (é a família da 1ª imagem que você mandou, a vermelha) |
| **Alchemy** | WMP 9+ | Fica **sorteando e misturando** efeitos sozinho: ondas na água, redemoinhos, morphs, cores mudando. Tem modo EQ no WMP 11/12 | aleatório por natureza |
| **Ambience** | WMP 7–10 (sumiu no 11) | Mais suave e líquido: água, redemoinho, "ralo" | Water, Swirl, Warp, Down the Drain, Bubble… *(nomes de memória, não consegui confirmar online)* |
| **Bars and Waves** | WMP 7+ | Barras de espectro com "tampinha" de pico, osciloscópio | Bars, Scope, Ocean Mist, Fire Storm |
| **Musical Colors** | WMP 7–10 | Blocos/manchas de cor pulsando | Colors In Motion… |
| **Spikes** | WMP 7+ | Forma com espinhos que pulsa com o grave | Spike, Amoeba |
| **Plenoptic**, **Particle**, **DotPlane** | WMP 7+ | Partículas, pontos em plano 3D | — |
| **Geiss** (3rd party) | plugin | Feito pelo Ryan Geiss, que depois criou o MilkDrop | — |

A 2ª imagem (buraco azul na água) é exatamente a vibe "Ambience/Alchemy líquido".

### O segredo técnico (é isso que vai fazer ficar fiel)

Quase tudo que parecia "mágico" vem de **três truques**:

1. **Feedback buffer**: cada frame é o frame anterior **distorcido** (zoom, rotação, deslocamento tipo onda), **escurecido** um pouco e com a cor deslocada. Depois desenha a forma de onda nova por cima. Por isso os rastros, túneis e explosões. É o mesmo princípio do Geiss/MilkDrop.
2. **Baixa resolução esticada**: o WMP renderizava numa janelinha pequena e esticava. Esse borrado/pixelado e o banding de cor (16-bit) fazem parte do charme. Se renderizar em 4K nítido, **não parece** WMP.
3. **Dado de áudio "tosco"**: forma de onda e espectro de baixa resolução, suavizados. Movimento meio "nervoso" na linha, suave no fundo.

**Conclusão**: a fidelidade vem de replicar o *pipeline* (feedback + warp + resolução interna baixa + paletas da época), não de efeito moderno bonitinho. A gente faz isso em shader (GPU), e a TV aguenta tranquilo porque a resolução interna é baixa.

---

## 2. Problema nº 1: pegar o áudio do Spotify

O app precisa "ouvir" o que o Spotify tá tocando **na própria TV**.

| Opção | Como | Prós | Contras |
|---|---|---|---|
| **A. `Visualizer` API, sessão 0 (mix global)** ✅ recomendada | API do Android feita pra *isso*: entrega forma de onda + FFT do que está saindo no som | Não precisa de tela de consentimento; o app **projectM TV** (Android TV) usa exatamente isso pra visualizar outro app tocando | Oficialmente "deprecated" na sessão 0, mas ainda funciona em muitos aparelhos; depende do firmware da TCL. Taxa de captura baixa (~20 Hz), a gente interpola pra 60 fps |
| B. `AudioPlaybackCapture` (Android 10+) | Captura o áudio de outros apps via MediaProjection | Áudio de qualidade | Exige diálogo de "gravar tela", que TV às vezes nem tem; o Spotify pode bloquear a captura |
| C. Modo "sem áudio" | Visual animado com batida simulada | Sempre funciona | Não reage de verdade |

**Primeiro passo obrigatório**: um **APK de teste minúsculo** (1 tela com barras de espectro) pra instalar na sua TCL e confirmar que:
- o Spotify **continua tocando** quando o nosso app está na frente;
- a opção A recebe o áudio do Spotify.

Se passar, o resto é só capricho. Se falhar, a gente tenta a B e, em último caso, a C.

### Bônus: saber a música e controlar o Spotify
Com um `NotificationListenerService` dá pra ler a **sessão de mídia** do Spotify:
- **nome da música, artista e capa** → mostrar igual o WMP ("David Byrne / *Like Humans Do*" no canto, texto verde de LCD "Playing…");
- **controlar** play/pause/próxima pelo controle remoto, então os botões estilo WMP **funcionam de verdade**.

Na Google TV essa permissão é liberada por ADB (`cmd notification allow_listener …`), igual você já fez com outras coisas.

---

## 3. Arquitetura recomendada

```
┌──────────── App Android TV (Kotlin) ────────────┐
│  • Captura áudio (Visualizer API)               │
│  • Lê sessão de mídia do Spotify (título/capa)  │
│  • Controla Spotify (play/pause/next)           │
│  • Screensaver (DreamService)                   │
│              │ ponte (WebMessagePort, ~60 Hz)   │
│  ┌───────────▼───────────────────────────────┐  │
│  │ WebView                                    │  │
│  │  • Engine de visualização em WebGL2/GLSL   │  │
│  │  • UI Y2K em HTML/CSS (glass, gloss, aqua) │  │
│  └────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────┘
```

**Por que híbrido (nativo + WebView)?**
- UI Frutiger Aero (vidro, brilho, gradiente, bolhas) sai **muito** melhor e mais rápido em CSS do que em UI nativa de TV.
- Dá pra desenvolver e testar tudo **no navegador do PC** (com MP3 ou microfone) antes de jogar na TV.
- Os shaders funcionam igual nos dois lugares.
- Se a WebView da TCL ficar pesada, a resolução interna baixa (que já é a autêntica) resolve; em último caso porta os shaders pra OpenGL ES nativo.

Instalação: sideload do APK (ADB pelo PC, ou "Send Files to TV"/Downloader).

---

## 4. As visualizações (fiéis ao estilo, código nosso)

Proposta inicial de pacotes, cada um com vários presets:

1. **Battery-like**: o pacote principal, com feedback + warp + osciloscópio
   - *Supernova*: explosão radial vermelha com linha de onda (sua 1ª imagem)
   - *Túnel do Tempo*: túnel girando que puxa a imagem pro centro
   - *Caleidoscópio*: espelhamento simétrico
   - *Teia*: linhas de onda radiais deixando rastro
2. **Ambience-like**: água e líquido
   - *Ralo*: o buraco azul na água (sua 2ª imagem)
   - *Água*: ondulações concêntricas no grave
   - *Redemoinho*, *Bolhas*
3. **Bars & Waves**
   - *Barras* com tampinhas de pico caindo, *Scope*, *Ocean Mist*, *Fire Storm*
4. **Spikes / Amoeba**: a forma que pulsa
5. **Colors in Motion**: manchas de cor
6. **Capa do Álbum**: a capa da música atual, distorcida e pulsando (o WMP também tinha um modo "Album Art")
7. **Alchemy (modo automático)**: sorteia presets e faz *morph* entre eles sozinho, igual o original. Provavelmente vai ser o modo padrão.

Todos com: paleta trocável, sensibilidade, velocidade, e as opções de "autenticidade" abaixo.

---

## 5. UI Y2K / Frutiger Aero

### Modos de tela (as "skins")
Criadas por nós, no estilo da época. Não dá pra usar logo/arte da Microsoft, mas dá pra chegar muito perto da vibe:

- **Tela cheia**: só o visualizer. A skin aparece quando aperta qualquer botão e some depois de alguns segundos.
- **Luna (XP)**: janela azul brilhante tipo WMP 9/10 (sua 3ª imagem): abas na lateral, LCD verde "Ready", bolha de play.
- **Compacta flutuante**: aquela skin oval prateada/azul boiando no fundo preto (sua 2ª imagem). Muito aesthetic na TV.
- **Glass (Vista/7)**: preto translúcido com abas no topo e botão de play azul brilhante (sua 1ª imagem, WMP 11).
- *(depois)* um formato simples de skin (JSON + PNGs) pra você criar as suas.

> Importar os arquivos `.wmz` originais do arquivo de skins exigiria recriar o motor de skins do WMP (XML + JScript). Fica fora do escopo inicial. Dá pra usar as skins como **referência visual** pras nossas.

### Menu (navegável com o controle)
Abas no estilo WMP: **Tocando Agora · Visualizações · Skins · Opções**
- Botões bolha brilhantes, foco com glow azul, sons de clique "estilo Windows" (feitos por nós)
- **Visualizações**: grade com preview ao vivo de cada preset
- **Opções**:
  - Sensibilidade (ganho) e suavização
  - Trocar visual: manual / a cada X segundos / a cada música / na batida forte
  - Paleta: Luna Azul, Oliva, Prata, Zune Preto, Aqua, Rosa Y2K, "da capa do álbum" (automática)
  - **Autenticidade**: resolução interna (320×240 "raiz" / 640×360 "clássico" / HD), dither 16-bit, scanlines CRT, ghosting
  - Mostrar nome da música: sempre / ao trocar de faixa / nunca
  - Relógio e timer pra dormir

### Controle remoto
- ◀ ▶ preset anterior/próximo · ▲ ▼ troca de pacote
- OK: mostra/esconde a skin · segurar OK: menu
- ⏯ ⏭ controlam o Spotify

---

## 6. Ideias extras

- **Virar o protetor de tela da TV**: quando a TV fica parada com o Spotify tocando, entra o visualizer em vez das fotos do Google. Na Google TV isso se ativa por ADB (`settings put secure screensaver_components …`), igual o Aerial Views faz.
- **Abertura Y2K**: tela de carregamento estilo boot do XP com barrinha correndo.
- **Transição de faixa**: o nome da nova música entra grande no canto, igual o WMP fazia.
- **Beat detection**: flash/troca de preset em batidas fortes ("modo festa").
- **Easter eggs**: preset secreto com código no controle (↑↑↓↓…).

---

## 7. Plano de desenvolvimento

| Fase | Entrega | Status |
|---|---|---|
| **1. Protótipo no PC** | Engine WebGL2 (feedback/warp/retrô), visuais, modo Alquimia, skins, menu Aero navegável por setas, "Tocando agora" de demonstração | ✅ feito |
| **2. Ajuste fino** | Visuais refeitos com base nos prints da wiki (Battery/Ambience): tela sempre cheia, um matiz por vez mudando devagar, fumaça/raios/túneis. Só skins Tela Cheia e Luna (com colina e céu), relógio na fonte do XP | ✅ feito |
| **3. App Android TV** | Shell Kotlin + WebView carregando `web/`, tecla Voltar, tela sempre ligada, APK pra instalar por ADB | 🔄 APK pronto, falta testar na TV |
| **4. Spotify** | `NotificationListenerService` lendo a sessão de mídia (título, artista, capa) e mandando play/pause/próxima | 🔄 no mesmo APK, falta testar na TV |
| **5. Protetor de tela** | `DreamService` pra virar o screensaver da Google TV (ativado por ADB) | 🔄 no mesmo APK, experimental |

## 8. Riscos e o que preciso de você

- **Áudio na TCL** (maior risco): só testando na TV. Por isso a Fase 0 vem primeiro.
- **Referência visual**: os prints dos 26 presets do Battery, dos 13 do Ambience e do Alchemy vieram da wiki [wmpvis.fandom.com](https://wmpvis.fandom.com/wiki/Battery). Vídeo do YouTube não abre daqui (rede da sessão); se precisar, mande prints ou frames.
- **Nome do app**: não pode ser "Windows Media Player". Sugestões: *AeroVis*, *Luna Waves*, *Visualizações XP*, *MediaGlow*, *Y2Wave*.
- **Como você instala app na TV hoje** (ADB pelo PC? app Downloader?): define como eu te entrego o APK.

### Fontes
- WMP Visualizations Wiki: [Battery](https://wmpvis.fandom.com/wiki/Battery), [Ambience](https://wmpvis.fandom.com/wiki/Ambience), [Alchemy](https://wmpvis.fandom.com/wiki/Alchemy) (galerias com print de cada preset)
- Microsoft, WMP SDK: [User Overview](https://learn.microsoft.com/ru-ru/windows/win32/wmp/user-overview), [Presets](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wmp/presets), [Custom Visualizations](https://learn.microsoft.com/en-us/windows/win32/wmp/windows-media-player-custom-visualizations)
- [Ambience e Musical Colors removidos depois do WMP 10](https://learn.microsoft.com/en-us/answers/a/12407355) · [Musical Colors: "Colors In Motion"](https://wmpvis.fandom.com/wiki/File:Musical_Colors_(Colors_In_Motion).png) · [Bug Wine: Battery padrão no WMP9](https://www.winehq.org/pipermail/wine-bugs/2007-October/073932.html)
- Android: [Visualizer API](https://developer.android.com/reference/kotlin/android/media/audiofx/Visualizer) · [AudioPlaybackCapture](https://developer.android.com/media/platform/av-capture) · [Esper: sessão 0 depreciada mas ainda presente](https://www.esper.io/blog/android-equalizer-apps-inconsistent)
- [projectM TV (F-Droid)](https://f-droid.org/packages/nl.neerdael.projectmtv/): prova de que dá pra visualizar outro app na Android TV pela Visualizer API
- Protetor de tela na Google TV: [Aerial Views](https://github.com/mouthofadesert/aerialviews) · [guia ADB](https://buzzblender.gitbook.io/buzzblender-docs/advanced-setup-with-adb-commands)
- Plane9: [Beyond3D](https://forum.beyond3d.com/threads/plane9-free-visualizer-with-realtime-cg-shader-editor.49298/) · [changelog](https://www.softpedia.com/progChangelog/Plane9-Changelog-129533.html) · [Betanews](https://betanews.com/article/plane9-is-a-fun-music-visualizer-and-screensaver)
- [milkshake: MilkDrop em WebGL](https://github.com/riptl/milkshake), referência da técnica de feedback no navegador
