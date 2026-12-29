<p align="center"><img src="images/icon.png" alt="" width="128"></p>
<h1 align="center">The Void's Abyss Cinema</h1>
<p align="center">Um cliente não oficial do Stremio, com um card melhor no Discord e pulo automático de aberturas · <a href=".github/README.md">Read in English</a></p>

> **Não oficial.** Este é um projeto da comunidade. Não é afiliado, endossado nem patrocinado pelo Stremio ou pelo Discord. Stremio é marca da Smart Code OOD; Discord é marca da Discord Inc.

Um fork do [**Stremio Enhanced**](https://github.com/REVENGE977/stremio-enhanced), de [REVENGE977](https://github.com/REVENGE977), com os recursos do [StremioRPC](https://github.com/VOIDpsps/stremio-discord-rpc) embutidos. Player, temas, plugins, downloads e todo o resto vêm do Stremio Enhanced: veja o [README dele](README.md) (em inglês) e apoie o [projeto original](https://github.com/REVENGE977/stremio-enhanced).

![Card do Discord: assistindo, pausado e no menu](docs/discord-card.png)

## O que muda

- **Card do Discord:** nome do episódio, "3 de 13", links, botões e selos próprios.
- **Pausa em texto:** "Pausado em 44:20 de 2:39:00", com um relógio que conta o tempo de pausa.
- **Abertura e recapitulação puladas automaticamente**, com um botão para voltar. Também dá para deixar só o botão, ou desligar.
- **Privacidade:** modo privacidade, lista de bloqueio e tipos ocultos.
- **7 idiomas**, seguindo o do sistema: Português, English, Español, Français, Deutsch, Italiano, 日本語.
- **Outros aparelhos** (desligado por padrão): o que você assiste no celular ou na TV com a mesma conta do Stremio.
- **Um ícone só na bandeja do Windows:** o servidor de streaming do Stremio Service roda sem o ícone dele.

Tudo fica em **Settings → General**. O card do Discord vem desligado; ative **Discord Rich Presence** ali.

## Instalação (Windows)

Baixe o instalador (`Setup`) ou a versão portátil em [Releases](https://github.com/VOIDpsps/voids-abyss-cinema/releases). Na primeira vez, escolha o **Stremio Service**: é ele que reproduz os streams, e o app o instala se for preciso.

O app não é assinado, então o SmartScreen do Windows pode avisar. Compare o arquivo com o `SHA256SUMS.txt` do release ou compile você mesmo.

## Bom saber

**Pular abertura:** os horários são enviados pelas comunidades do [TheIntroDB](https://theintrodb.org) (séries) e do [AniSkip](https://api.aniskip.com/api-docs) (anime dos catálogos Kitsu ou MyAnimeList). Nem todo episódio tem, e alguns podem estar errados. Com o plugin do TheIntroDB ou do AniSkip ligado, não aparece um segundo botão.

**Outros aparelhos:** o Stremio sincroniza a cada 3 minutos durante a reprodução e quando o vídeo para, mas não quando ele volta. Por isso o card some na pausa e pode levar até 3 minutos para reaparecer. Funciona com este app aberto, também na bandeja. Este PC sempre tem prioridade.

**Seus dados**
- O código do card nunca grava a sua sessão do Stremio em disco nem no log. Com "outros aparelhos" ligado, ela fica na memória e só é enviada para `api.strem.io`. A página do Stremio dentro do app guarda o próprio login, como em qualquer navegador.
- Com o pular ligado, o TheIntroDB ou o AniSkip recebem o ID do título e o número do episódio (em títulos do Kitsu, o Kitsu também recebe o ID).
- Títulos sem detalhes são consultados pelo ID no Cinemeta, do Stremio.
- O que o card mostra vai para o Discord deste PC.

Ajustes, temas e plugins ficam em `%APPDATA%\voids-abyss-cinema`, separados do Stremio Enhanced. Para trazer os ajustes, exporte lá e importe aqui (Settings → General).

## Compilar

```
npm ci
npm run dev             # rodar
npm test                # testes unitários
npm run test:e2e:card   # card e pulo no app real, sem internet (precisa do ffmpeg; feche o Discord antes)
npm run build:win:x64   # instalador e portátil, no Windows
```

Como o fork é organizado, como trazer atualizações e como lançar versões: [FORK.md](FORK.md). Mudanças: [CHANGES.md](CHANGES.md). Os dois estão em inglês.

## Licença

- O app como um todo é distribuído sob a **GPL-3.0** ([COPYING](COPYING)).
- O código do Stremio Enhanced continua sob a licença **MIT**, © 2026 REVENGE977 ([LICENSE.md](LICENSE.md)).
- Os arquivos marcados com `SPDX-License-Identifier: GPL-3.0-only` são deste fork. Parte deles foi portada do StremioRPC, derivado do *StremioDiscordRichPresence*, de Loukious (GPL-3.0).
