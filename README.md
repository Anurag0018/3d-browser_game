# NIGHT SHIFT — Courier Protocol

A 3D neon-city motorcycle courier runner built with React, TypeScript, Tailwind CSS, and Three.js. Thread rain-slicked traffic in District 07, bank glowing parcels, and clear drop gates before your shift window expires.

Every texture and sound in the game is procedurally generated at runtime—canvas-synthesized materials, wet asphalt reflections, dynamic weather, and a Web Audio API soundtrack and engine synthesizer—packaged into a self-contained single-file web build.

![NIGHT SHIFT Menu](shots/menu.png)

![NIGHT SHIFT Gameplay](shots/action.png)

## Features

- **Procedural 3D City & Wet Physics**: Endless chunked District 07 corridor with instanced traffic (cars and trucks), construction barriers, glowing storefronts, neon signage, rain particles, and wet road reflections.
- **Post-Processing & Lighting**: ACES Filmic tone mapping, PMREM sky IBL reflections, `UnrealBloomPass` bloom, dynamic shadows, and 4 lighting presets (`Night`, `Dusk`, `Dawn`, `Storm`).
- **Dynamic Weather**: Cycle automatically (`Auto`) or lock to `Clear`, `Rain`, `Storm` (with lightning flashes and delayed thunder), or `Fog`.
- **100% Procedural Web Audio**: Synthesized synthwave/electronic score, speed-reactive motorcycle engine note, rain, wind, thunder, horn, near-miss whooshes, pickups, and impact SFX—no external audio files required.
- **Responsive Desktop & Touch Controls**: Full keyboard support on desktop plus an adaptive touch HUD (steer pads, brake, and boost) on coarse-pointer devices.
- **Local Persistence**: Saves settings, custom rider callsign (default `NOMAD-07`), and top 8 high scores in `localStorage`.

## Gameplay & Scoring

- **Shift Window**: Each run begins with a **75-second** countdown (capped at 99s when extended). When the timer hits zero, the shift ends.
- **Parcels**: Riding through glowing parcels awards `180 × multiplier` points, **+2.4s** shift time, **+9%** nitro charge, and +1 to your combo chain.
- **Drop Gates**: Clearing a drop gate awards `420 × multiplier` points, **+8s** shift time, **+26%** nitro charge, **+16%** frame integrity repair, and +2 to your combo chain.
- **Chain Multiplier**: Every 4 combo links increases your score multiplier by 1, up to **×5**. Collisions or letting the combo window expire reset the chain.
- **Near Misses**: Skimming past traffic without colliding grants `70 × multiplier` points and **+13%** nitro boost.
- **Frame Integrity**: Hitting traffic or construction barriers reduces frame integrity by **34%** (three impacts result in a wreck).

## Controls

### Keyboard

| Action | Keys |
| :--- | :--- |
| Steer | `A` / `D` or `←` / `→` |
| Throttle | `W` / `↑` |
| Brake | `S` / `↓` |
| Nitro Boost | `Shift` or `Space` |
| Horn (traffic yields) | `E` |
| Toggle Camera (`Chase` / `Hood`) | `C` |
| Pause / Resume | `Esc` or `P` |
| Mute / Unmute Audio | `M` |
| Restart Run | `R` (or `Enter` on Game Over) |

### Touch

On touch devices, an on-screen HUD provides left/right steering pads, a **Brake** button, and a **Boost** button (toggleable via **Settings → Controls → Touch steering**).

## Settings

Accessible from the main menu or pause screen:

- **Display**: Graphics quality (`Low`, `Med`, `High`), lighting preset (`Night`, `Dusk`, `Dawn`, `Storm`), weather (`Auto`, `Clear`, `Rain`, `Storm`, `Fog`), camera (`Chase`, `Hood`), and camera shake (`On` / `Off`).
- **Audio**: Independent `Master`, `Music`, and `Effects & engine` volume sliders.
- **Controls**: Custom rider callsign (up to 12 characters) and touch steering toggle.

## Tech Stack

- **UI & State**: React 19, TypeScript 5.9, Tailwind CSS 4 (`@tailwindcss/vite`)
- **3D Engine**: Three.js (`^0.169.0`) with `EffectComposer` + `UnrealBloomPass`
- **Build Tooling**: Vite 7 with `vite-plugin-singlefile` (outputs a standalone `dist/index.html`)

## Getting Started

### Prerequisites

- Node.js (v18+ recommended) and npm
- A modern browser with WebGL 2 and hardware acceleration enabled

### Installation & Development

```bash
npm install
npm run dev
```

### Production Build & Preview

```bash
npm run build
npm run preview
```

`npm run build` bundles the entire application into `dist/index.html`.

## Project Structure

```text
├── index.html               # Entry HTML and font imports
├── package.json             # Dependencies and npm scripts
├── vite.config.ts           # Vite + React + Tailwind + singlefile config
├── shots/                   # Reference screenshots of menus and gameplay
└── src/
    ├── App.tsx              # App shell, phase orchestration, shortcuts, persistence
    ├── main.tsx             # React root mount
    ├── index.css            # Tailwind v4 theme tokens, glass HUD & animation styles
    ├── utils/
    │   └── cn.ts            # Classname helper (clsx + tailwind-merge)
    ├── components/
    │   ├── Hud.tsx          # Speedometer, nitro/frame meters, gate tracker, touch pads
    │   ├── Screens.tsx      # Loading, Menu, Briefing, Settings, Pause, Game Over, Leaderboard
    │   └── ui.tsx           # Reusable UI primitives and icons
    └── game/
        ├── Game.ts          # Core Three.js loop, bike physics, traffic/gates/collisions
        ├── city.ts          # Procedural District 07 blocks, wet road, signs, lighting
        ├── models.ts        # Motorcycle/rider rig, drop gates, rain, particle systems
        ├── textures.ts      # Procedural canvas textures and sky/atmosphere presets
        ├── audio.ts         # Procedural Web Audio API synth and SFX engine
        └── types.ts         # Shared types, defaults, and localStorage helpers
```
