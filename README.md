# Remotion video

<p align="center">
  <a href="https://github.com/remotion-dev/logo">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://github.com/remotion-dev/logo/raw/main/animated-logo-banner-dark.apng">
      <img alt="Animated Remotion Logo" src="https://github.com/remotion-dev/logo/raw/main/animated-logo-banner-light.gif">
    </picture>
  </a>
</p>

Welcome to your Remotion project!

## Commands

**Install Dependencies**

```console
npm i --loglevel=error
```

**Start Preview**

```console
npm run dev
```

**Render video**

```console
npx remotion render
```

**Upgrade Remotion**

```console
npx remotion upgrade
```

## Docs

Get started with Remotion by reading the [fundamentals page](https://www.remotion.dev/docs/the-fundamentals).

## Help

We provide help on our [Discord server](https://discord.gg/6VzzNDwUwV).

## Issues

Found an issue with Remotion? [File an issue here](https://github.com/remotion-dev/remotion/issues/new).

## License

Note that for some entities a company license is needed. [Read the terms here](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md).

## Legendas automáticas e filtros

Requer FFmpeg e Python 3.9+. Na primeira vez, o transcritor (Whisper) é instalado e baixado sozinho.

```console
npm run legendar -- video.mp4                      # vídeo com legendas animadas + .srt
npm run legendar -- video.mp4 --filtro=analogico   # legendas e filtro juntos
npm run filtrar  -- video.mp4 --filtro=cinema      # só o filtro
npm run filtros  -- video.mp4                      # compara todos os filtros em uma imagem
npm run luts                                       # exporta .cube para Premiere, DaVinci e CapCut
```

Rode `node scripts/editor.mjs` para ver todas as opções. Os resultados ficam em `out/`.

Para corrigir uma palavra, edite `public/projetos/<video>/legendas.json` e rode `legendar` de novo: a correção é mantida.
