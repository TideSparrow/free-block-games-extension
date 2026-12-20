# Free Block Games – Block Drop & Finder

[简体中文](./README.zh-CN.md)

Lightweight Manifest V3 browser side panel extension for **[FreeBlockGames.com](https://freeblockgames.com/)**.

## Features

- **Persistent Browser Side Panel** — Click the toolbar icon to open the side panel in Chrome, Edge, or Firefox. Stays open while you browse without losing focus or closing accidentally.
- **Built-in Offline Block Drop Mini-Game** — Play a crisp falling-block puzzle right inside the side panel. Features ghost landing preview, next-piece preview, keyboard (`Arrows` / `WASD` / `Space` / `P`) + on-screen controls, retro Web Audio effects, local high score, and **auto-save**.
- **Fast Block Game Finder** — Switch to the **Games** tab to search curated block puzzles, falling-sand games, 2048 & merge titles, brick breakers, color sliders, and voxel craft worlds.
- **Local Favorites & Random Pick** — Star your go-to games or hit **Random** for an instant spotlight suggestion.
- **Minimal Permissions** — Only uses `sidePanel` (no `host_permissions`, no `content_scripts`, and 100% local game code).

## Development & Packaging

Requires Node.js 22+.

```bash
# Run unit & i18n checks
npm run check

# Build Chrome/Edge (.zip) and Firefox (.zip) packages into dist/
npm run package
```

## Privacy & License

- [Privacy Policy](./PRIVACY.md)
- [MIT License](./LICENSE)
