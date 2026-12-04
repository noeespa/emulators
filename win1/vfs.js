// ===== SYNTHÈSE PC SPEAKER 1985 (WEB AUDIO) =====
class PCSpeaker {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensure() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  beep(freq = 880, duration = 0.06, volume = 0.04) {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  bootBeep() {
    this.beep(1000, 0.11, 0.05);
  }

  click() {
    this.beep(520, 0.02, 0.02);
  }

  error() {
    this.beep(260, 0.12, 0.05);
  }
}

// ===== SYSTÈME DE FICHIERS VIRTUEL MS-DOS 3.10 =====
const VFS = {
  drives: {
    "C:": {
      label: "MS-DOS_310",
      path: "C:\\WINDOWS",
      files: {
        "CALC.EXE":     { type: "exe", app: "calc",    size: 24576, date: "11-20-85" },
        "CLOCK.EXE":    { type: "exe", app: "clock",   size: 7936,  date: "11-20-85" },
        "COMMAND.COM":  { type: "exe", app: "dos",     size: 23210, date: "03-07-85" },
        "CONTROL.EXE":  { type: "exe", app: "control", size: 51712, date: "11-20-85" },
        "MSDOS.EXE":    { type: "exe", app: "msdos",   size: 42368, date: "11-20-85" },
        "NOTEPAD.EXE":  { type: "exe", app: "notepad", size: 18592, date: "11-20-85" },
        "PAINT.EXE":    { type: "exe", app: "paint",   size: 90176, date: "11-20-85" },
        "REVERSI.EXE":  { type: "exe", app: "reversi", size: 14784, date: "11-20-85" },
        "README.TXT": {
          type: "txt",
          size: 512,
          date: "11-20-85",
          content:
`MICROSOFT WINDOWS VERSION 1.01
RELEASE NOTES - NOVEMBER 1985
==============================

Bienvenue dans Windows 1.01 !

Particularites historiques :
- Les fenetres ne se chevauchent pas : elles se
  partagent l'ecran en mosaique (tiling).
- Cliquez sur [▼] pour reduire une fenetre dans
  la barre d'icones en bas de l'ecran.
- Cliquez sur [▲] pour zoomer en plein ecran.
- Double-cliquez sur un fichier .EXE dans
  MS-DOS Executive pour lancer un programme.

Bon voyage en 1985 !`
        },
        "WIN.INI": {
          type: "txt",
          size: 298,
          date: "11-20-85",
          content:
`[windows]
spooler=yes
DoubleClickSpeed=452
CursorBlinkRate=530
Beep=yes

[extensions]
txt=notepad.exe ^.txt
ini=notepad.exe ^.ini
msp=paint.exe ^.msp

[colors]
Background=0 128 128
ActiveTitle=0 0 168`
        },
        "AUTOEXEC.BAT": {
          type: "txt",
          size: 84,
          date: "11-20-85",
          content:
`@ECHO OFF
PROMPT $P$G
PATH C:\\DOS;C:\\WINDOWS
CD WINDOWS
WIN`
        },
      },
    },
    "A:": {
      label: "WIN101_DISK1",
      path: "A:\\",
      files: {
        "README.1ST": {
          type: "txt",
          size: 240,
          date: "11-20-85",
          content:
`DISQUETTE 5.25" - SETUP DISK 1/5
--------------------------------
Microsoft Windows Operating Environment
Version 1.01 (360 KB Floppy)

Memoire requise : 256 KB RAM minimum
Affichage       : CGA / Hercules / EGA`
        },
        "NOTES85.TXT": {
          type: "txt",
          size: 168,
          date: "11-20-85",
          content:
`LISTE DE CHOSES A TESTER :
1. Faire une partie de REVERSI.EXE contre l'IA
2. Dessiner un pixel art 1-bit dans PAINT.EXE
3. Changer le theme EGA/CGA dans CONTROL.EXE`
        },
      },
    },
  },
};

function flashDriveLed() {
  const led = document.getElementById("led-hdd");
  if (!led) return;
  led.classList.add("on");
  clearTimeout(led._t);
  led._t = setTimeout(() => led.classList.remove("on"), 180);
}