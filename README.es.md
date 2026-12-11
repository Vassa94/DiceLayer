# DiceLayer

[Read in English](README.md)

Lanzador de dados 3D pensado para mesas presenciales de rol con doble pantalla.

Nació de un problema simple: masterear D&D con Obsidian en la notebook y un televisor conectado como segunda pantalla para mostrar mapas e imágenes a los jugadores. En vez de abrir un VTT pesado o cambiar de ventana cada vez que hace falta tirar un dado, **DiceLayer** coloca una capa transparente sobre la TV donde ruedan los dados 3D con físicas reales, mientras el Master controla todo desde una ventana chica al costado de sus notas.

Además, incluye un servidor Wi-Fi local con código QR para que los jugadores puedan lanzar sus propios dados en la TV directamente desde el celular, con su nombre y color.

<!--
  Tip: antes de subir a GitHub, puedes reemplazar este bloque con una captura o GIF de la TV + el panel DM:
  ![DiceLayer en acción](docs/preview.gif)
-->

## Descarga

No hace falta instalar Node ni Rust para usar la app. Ve a la sección [**Releases**](https://github.com/Vassa94/DiceLayer/releases/latest) de este repositorio y descarga el instalador para tu sistema:

- **Windows:** `.exe` (NSIS, recomendado) o `.msi`
- **macOS:** `.dmg` (Apple Silicon M1–M4 / Intel)
- **Linux:** `.AppImage`, `.deb` o `.rpm`

> Al ser un proyecto indie sin certificado comercial de firma, Windows SmartScreen o macOS Gatekeeper pueden mostrar una advertencia la primera vez que lo abres.

---

## Qué hace

### Overlay transparente para la TV
- Ventana sin bordes, siempre encima y *click-through* (puedes mover mapas, hacer zoom en imágenes o usar Obsidian/navegador debajo sin que el overlay estorbe).
- Dados poliédricos 3D (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`) con físicas reales y sombras sobre fondo transparente usando `@3d-dice/dice-box`.
- Muestra quién lanzó, la etiqueta de la tirada (ej. *Ataque*, *Salvación*), el desglose de cada dado, el modificador y el total.
- Destaque visual y sonoro para **Crítico Natural (20)** y **Pifia Natural (1)** en `d20`.
- Cola de tiradas (si dos jugadores tiran a la vez, no se pisan entre sí) y desvanecimiento automático configurable para dejar el mapa despejado.
- Sonido real de dados sobre madera (grabaciones CC0) con opción de silenciar.

### Panel compacto para el Master
- Pensado para ocupar poco espacio al lado de Obsidian o tus notas.
- Selección rápida de dados (clic izquierdo suma, clic derecho resta), modificador (`-99` a `+99`), **Ventaja / Desventaja**, nombre editable (útil para tirar como un monstruo o NPC), etiquetas rápidas y selector de color.
- Selector de pantalla para elegir en qué monitor/TV va el overlay, ajuste de escala de los dados 3D y tiempo de desvanecimiento.
- Historial en vivo de todas las tiradas de la sesión (tanto del DM como de los jugadores).

### Modo celulares por Wi-Fi local (QR en la TV)
- Desde el panel DM puedes activar el servidor local y mostrar un **código QR flotante en una esquina de la TV**.
- Los jugadores escanean el QR desde el celular (sin instalar apps, solo estando en el mismo Wi-Fi), eligen su nombre de personaje y color de dado, y tiran directo hacia la TV.
- Los resultados vuelven en tiempo real al teléfono por WebSocket y quedan en el historial de la mesa.
- El DM puede ver quién está conectado y pausar o reanudar las tiradas de jugadores en cualquier momento.

### Idiomas incluidos
Disponible en **Español**, **English**, **Português (Brasil)**, **Français**, **Deutsch** y **简体中文**. El panel DM sincroniza el idioma con la TV, mientras que cada jugador puede elegir su propio idioma en el celular.

---

## Cómo usarlo en una partida

1. Abre **DiceLayer**. El panel del Master aparecerá en tu pantalla y el overlay transparente se ubicará automáticamente en la pantalla secundaria (si tienes más de una).
2. Si necesitas cambiar de monitor, abre la pestaña **TV y Celulares** y elige la pantalla correcta.
3. Arma tu tirada desde **Lanzar** y pulsa **Lanzar en TV**.
4. *(Opcional)* Si quieres que los jugadores tiren desde sus teléfonos:
   - Pulsa **QR TV** arriba a la derecha (o activa el servidor desde **TV y Celulares**).
   - La primera vez que lo actives en Windows, acepta el permiso del Firewall para **redes privadas**.
   - Cuando todos hayan escaneado el código en la TV, vuelve a pulsar **QR TV** para ocultarlo.

---

## Stack técnico

- **Escritorio y ventanas:** [Tauri v2](https://v2.tauri.app/) (Rust) — instalador liviano (~3.5 MB en Windows) y multiplataforma (Windows, macOS y Linux).
- **Servidor LAN y WebSockets:** [Axum](https://github.com/tokio-rs/axum) + Tokio embebido en Rust, sirviendo la interfaz móvil como un único archivo HTML autocontenido (`vite-plugin-singlefile`).
- **Frontend:** React, TypeScript, Vite y Tailwind CSS.
- **Motor 3D:** [`@3d-dice/dice-box`](https://github.com/3d-dice/dice-box) (Babylon.js + Ammo.js WASM).

### Estructura del proyecto

```text
├── src/
│   ├── dm/         # Panel de control del Master
│   ├── overlay/    # Ventana transparente 3D + placa de resultado + QR
│   ├── mobile/     # Interfaz web LAN para celulares
│   └── shared/     # Tipos, notación de dados, audio e i18n (6 idiomas)
└── src-tauri/
    └── src/
        ├── lib.rs      # Comandos Tauri, monitores y ventanas
        ├── server.rs   # Servidor HTTP + WebSocket (Axum)
        └── state.rs    # Estado compartido de la mesa
```

---

## Desarrollo y compilación

### Requisitos
- [Node.js](https://nodejs.org/) (v20 o superior) y [pnpm](https://pnpm.io/)
- [Rust y Cargo](https://www.rust-lang.org/)
- Prerrequisitos del sistema para [Tauri v2](https://v2.tauri.app/start/prerequisites/) (en Windows: WebView2 y Visual Studio C++ Build Tools)

### Correr en desarrollo

```bash
pnpm install
pnpm run tauri:dev
```

> Nota para Windows: el servidor de desarrollo de Vite corre en el puerto `5173` para evitar conflictos con rangos de puertos reservados por Hyper-V/WSL2.

### Generar instalador / ejecutable

```bash
pnpm run tauri:build
```

Los instaladores generados (`.exe` / `.msi` en Windows, `.dmg` en macOS, `.AppImage` / `.deb` en Linux) quedan en `src-tauri/target/release/bundle/`.

---

## Créditos y licencias

- Licencia [MIT](LICENSE).
- Motor de físicas y dados 3D: [`@3d-dice/dice-box`](https://github.com/3d-dice/dice-box) (MIT).
- Efectos de sonido de dados sobre madera: grabaciones de dominio público (**CC0 1.0**) provenientes de [Kenney Casino Audio](https://kenney.nl/assets/casino-audio) y Freesound.
