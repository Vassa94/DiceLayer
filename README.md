# DiceLayer

[Leer en Español](README.es.md)

A transparent 3D dice overlay built for in-person tabletop RPG sessions with a two-screen setup.

I built this because I run D&D sessions from **Obsidian** on my laptop while using a **TV as a second screen** for player maps and handouts. Instead of running a heavy VTT or alt-tabbing every time someone needs to roll, **DiceLayer** sits as a transparent, click-through layer over the TV so 3D physics dice roll directly on top of your maps—while you control everything from a compact window next to your notes.

It also embeds a local Wi-Fi web server with a toggleable QR code on the TV, so players at the table can scan it with their phones, pick their character name and dice color, and roll onto the TV without installing anything.

<!--
  Tip: drop a short GIF or screenshot here once captured:
  ![DiceLayer in action](docs/preview.gif)
-->

## Download

You don't need Node.js or Rust to use DiceLayer. Grab the installer for your OS from the [**Latest Release**](https://github.com/Vassa94/DiceLayer/releases/latest):

- **Windows:** `DiceLayer_0.1.0_x64-setup.exe` (recommended) or `.msi`
- **macOS:** `aarch64.dmg` (Apple Silicon M1–M4) or `x64.dmg` (Intel)
- **Linux:** `.AppImage`, `.deb`, or `.rpm`

> Because this is an indie open-source project without a paid code-signing certificate, Windows SmartScreen or macOS Gatekeeper may show a first-run warning.

---

## Features

### Transparent TV Overlay
- Borderless, always-on-top, **click-through** window — keep zooming maps, switching images, or using Obsidian underneath without interference.
- Full polyhedral D&D set (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`) with real 3D physics and shadows on a transparent canvas (`@3d-dice/dice-box`).
- Result plaque showing who rolled, optional roll label (e.g. *Attack*, *Saving Throw*), individual dice breakdown, modifier, and total.
- Distinct visual and audio highlights for **Natural 20 (Critical)** and **Natural 1 (Fumble)**.
- Roll queue so simultaneous player rolls don't overwrite each other, plus configurable auto-fade so your map stays unobstructed.
- Real recorded dice-on-hardwood sound effects (CC0) with a mute toggle.

### Compact DM Control Panel
- Small mahogany-and-crimson-velvet tabletop tray designed to sit neatly beside Obsidian or your session notes.
- Fast dice builder (left-click adds, right-click removes), modifiers (`-99` to `+99`), **Advantage / Disadvantage**, editable roller name (great for rolling as NPCs or monsters), quick labels, and custom dice colors.
- Monitor picker to send the overlay to your TV in one click, 3D dice scale slider, and auto-fade timing.
- Live session roll history across the DM and all connected players.

### LAN Mobile Roller (QR Code on TV)
- Toggle the built-in local Wi-Fi server and show a floating **QR code directly on the TV**.
- Players scan it from their phone browser (same Wi-Fi, no app install), set their name and dice color, and roll straight onto the TV.
- Results sync back to every connected phone in real time over WebSockets.
- See who is connected and pause/resume player rolls whenever you need the table's attention.

### Multi-Language Support
Includes **English**, **Español**, **Português (Brasil)**, **Français**, **Deutsch**, and **简体中文**. The DM panel syncs its language with the TV overlay, and each player can independently pick their preferred language on their phone.

---

## Session Workflow

1. Open **DiceLayer**. The DM panel opens on your primary screen and the transparent overlay automatically targets your secondary display (TV) if connected.
2. Need to switch displays? Open the **TV & Phones** tab and pick the right monitor.
3. Build a roll in the **Roll** tab and click **Roll on TV**.
4. *(Optional)* To let players roll from their phones:
   - Click **TV QR** in the top bar (or enable Wi-Fi under **TV & Phones**).
   - On Windows, allow private-network access if the Firewall prompt appears the first time.
   - Once everyone has scanned the QR code, click **TV QR** again to hide it.

---

## Tech Stack

- **Desktop & Multi-Window Core:** [Tauri v2](https://v2.tauri.app/) (Rust) — ~3.5 MB Windows installer, cross-platform.
- **Embedded LAN Server & WebSockets:** [Axum](https://github.com/tokio-rs/axum) + Tokio serving the mobile UI as a single self-contained HTML bundle (`vite-plugin-singlefile`).
- **Frontend:** React, TypeScript, Vite, Tailwind CSS.
- **3D Dice Engine:** [`@3d-dice/dice-box`](https://github.com/3d-dice/dice-box) (Babylon.js + Ammo.js WASM).

### Project Structure

```text
├── src/
│   ├── dm/         # Compact DM control panel
│   ├── overlay/    # Transparent 3D TV overlay + result plaque + QR placard
│   ├── mobile/     # LAN mobile web roller
│   └── shared/     # Shared types, dice notation, audio, and 6-language i18n
└── src-tauri/
    └── src/
        ├── lib.rs      # Tauri commands, monitor detection, and window lifecycle
        ├── server.rs   # Embedded HTTP + WebSocket server (Axum)
        └── state.rs    # Shared table state
```

---

## Building from Source

### Prerequisites
- [Node.js](https://nodejs.org/) (v20+) and [pnpm](https://pnpm.io/)
- [Rust & Cargo](https://www.rust-lang.org/)
- Platform prerequisites for [Tauri v2](https://v2.tauri.app/start/prerequisites/)

### Run in Development

```bash
pnpm install
pnpm run tauri:dev
```

> Windows note: Vite runs on port `5173` to avoid common Hyper-V/WSL2 reserved port ranges.

### Build Native Installers

```bash
pnpm run tauri:build
```

Generated installers appear under `src-tauri/target/release/bundle/`.

---

## Credits & Licenses

- Licensed under the [MIT License](LICENSE).
- 3D dice physics engine: [`@3d-dice/dice-box`](https://github.com/3d-dice/dice-box) (MIT).
- Hardwood dice audio samples: **CC0 1.0 Public Domain** recordings from [Kenney Casino Audio](https://kenney.nl/assets/casino-audio) and Freesound.
