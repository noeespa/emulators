# Retro Emulators

A zero-dependency collection of classic hardware emulators running directly in the browser using vanilla HTML, CSS, and JavaScript. Boot into either the French **Alcatel Minitel 1B (1985)** or the **Apple Computer 1 (1976)** from a unified retro launcher.

**Live Demo:** [https://noeespa.github.io/emulators/](https://noeespa.github.io/emulators/)

---

## Main Menu Launcher (`index.html`)

- Unified entry screen for booting **Minitel 1B** or **Apple I**
- Keyboard quick-launch shortcuts: press `1` for Minitel 1B or `2` for Apple I
- Gates `/apple1/` behind the main menu using a `sessionStorage` pass (direct URL hits redirect back to the launcher)

---

## 1. Minitel 1B (`minitel/`)

An Alcatel Minitel 1B Videotex terminal with a built-in Télétel 3615 portal, Web Audio synthesis, and live WebSocket support.

### Features
- **40×25 Videotex Engine (`videotex.js`):** C0 control codes (`FF`, `US`, `ESC`, `SO`/`SI`, `REP`, `CAN`, `CON`/`COFF`, `BEL`, `PRO1/2/3`, `CSI`), French accented characters via `SS2`, G1 2×3 semi-graphic mosaics (contiguous & disjoint), double height/width/2×2 sizing, blinking, underlining, and video inversion
- **Display Modes:** Instant toggle between **8-level monochrome grayscale** and **8-color Videotex**, with CRT scanlines and glare
- **Web Audio Sound (`app.js`):** Key clicks, terminal bell, V.23 modem handshake (1300/2100 Hz), and 8-bit buzzer melodies
- **WebSocket Gateway:** Connect to real online Minitel servers over `wss://` (preconfigured with `wss://mntl.joher.com:2018`)

### Local 3615 Services
Type any service code on the Minitel home screen and press **Enter** (`ENVOI`):

| Code | Service | Description |
| :--- | :--- | :--- |
| `METEO` | **3615 Météo** | Live French national weather bulletin + worldwide city search with 3-day forecasts and dynamic mosaic icons |
| `NOEL` | **3615 Hallo Père Noël** | Interactive Christmas hotline with countdown, live Rovaniemi (Lapland) weather, mosaic tree, elf certificate, and buzzer *Jingle Bells* |
| `WIKI` | **3615 Wiki** | Live French Wikipedia search formatted and paginated for 40 columns |
| `BOURSE` | **3615 Bourse** | Real-time ECB exchange rates (EUR) and live BTC, ETH, SOL prices with 24h change |
| `JEUX` | **3615 Jeux** | Playable Hangman (*Le Pendu*) with progressive ASCII gallows |
| `3699` / `HEURE` | **3699 Horloge Parlante** | Real-time double-size clock, world time zones, and minute chime |
| `3611` | **3611 Annuaire** | Local electronic phone directory searchable by name or city |
| `DEMO` | **3615 Démo** | Full Videotex attribute and mosaic test screen |

### Minitel Shortcuts
`Enter` = **ENVOI** · `Backspace` = **CORRECTION** · `Escape` = **SOMMAIRE** · `Tab` = **SUITE** · `Page Up` = **RETOUR**

---

## 2. Apple Computer 1 (`apple1/`)

A cycle-stepped MOS 6502 Apple I emulator with a Woz-compatible Monitor ROM, green phosphor CRT, hex loader, and native 6502 demo programs. *(Access via the main menu.)*

### Features
- **MOS 6502 CPU (`cpu6502.js`):** All 151 official opcodes, BCD decimal mode, `$0100–$01FF` hardware stack, `NMI`/`RESET`/`IRQ` vectors, and live register readout (`PC`, `A`, `X`, `Y`, `SP`, `P`)
- **Hardware & Memory Map (`apple1.js`):**
  - `32 KB RAM` (`$0000–$7FFF`)
  - `PIA 6820` keyboard and display registers (`$D010–$D013`)
  - `Monitor ROM` (`$FD00–$FFFF`) exposing standard Apple I entry points: `$FF00` (RESET), `$FFDC` (PRBYTE), `$FFE5` (PRHEX), and `$FFEF` (ECHO)
- **40×24 Green Phosphor CRT:** Authentic blinking `@` cursor, uppercase display, and toggleable output speed (**1976 60 chars/s** or **Turbo**)
- **Built-in 2-Pass 6502 Assembler & Demo Tapes:** One-click native 6502 programs loaded at `$0300` (**Hello Apple I**, **Test ASCII 1976**, **Compteur Hexa**, **Devine le Nombre**)
- **Hex / Woz Monitor Loader:** Paste raw hex dumps and inject them straight into the keyboard buffer

### Monitor Commands
- `FF00.FF1F` — Examine memory range
- `0300: A9 C1 20 EF FF 00` — Write hex bytes starting at `$0300`
- `0300R` — Execute code starting at `$0300`
- `Escape` — Return to the `\` prompt

---

## Project Structure

```text
emulators/
├── index.html          # Main menu launcher & Apple I access gate
├── .nojekyll           # Disables Jekyll processing on GitHub Pages
├── README.md
├── minitel/
│   ├── index.html      # Minitel chassis, CRT canvas, WebSocket bar, keypad
│   ├── style.css       # Retro beige casing, CRT scanlines, LEDs
│   ├── videotex.js     # 40×25 Videotex protocol decoder & Canvas renderer
│   └── app.js          # Web Audio synth, WebSocket bridge, local 3615 portal
└── apple1/
    ├── index.html      # Wood-grain chassis, CRT, tape deck, hex loader
    ├── style.css       # Walnut enclosure & green phosphor CRT styling
    ├── cpu6502.js      # MOS 6502 CPU emulator
    └── apple1.js       # 6502 assembler, PIA 6820, Monitor ROM & demo tapes
```

---

## Running Locally

```bash
git clone [https://github.com/noeespa/emulators.git](https://github.com/noeespa/emulators.git)
cd emulators
```

Open `index.html` directly in any modern browser—no build step, backend, or API keys are required.

---

## External APIs Used (Minitel Local Portal)

- **Weather & Geocoding:** [Open-Meteo](https://open-meteo.com/)
- **Encyclopedia:** [Wikipedia FR REST & OpenSearch API](https://fr.wikipedia.org/api/rest_v1/)
- **Exchange Rates:** [Frankfurter (ECB)](https://www.frankfurter.app/)
- **Cryptocurrency Prices:** [CoinGecko Public API](https://www.coingecko.com/en/api)
