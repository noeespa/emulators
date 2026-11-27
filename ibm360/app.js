// ===== SYNTHÈSE AUDIO MAINFRAME (RELAIS & SELECTRIC 1052) =====
class MainframeAudio {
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

  relayClick(pitch = 320) {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.025);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  typewriterClack() {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.018);
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.022);
  }
}

// ===== DÉFINITION DES 276 LAMPES DU PANNEAU =====
const STATUS_LAMP_DEFS = [
  { key: "power",  label: "POWER",  tone: "green" },
  { key: "system", label: "SYSTEM", tone: "green" },
  { key: "manual", label: "MANUAL", tone: "amber" },
  { key: "wait",   label: "WAIT",   tone: "amber" },
  { key: "load",   label: "LOAD",   tone: "blue"  },
  { key: "test",   label: "TEST",   tone: "amber" },
  { key: "check",  label: "CHECK",  tone: "red"   },
  { key: "prog",   label: "PROG",   tone: "red"   },
  { key: "prot",   label: "PROT",   tone: "red"   },
  { key: "mach",   label: "MACH",   tone: "red"   },
  { key: "supv",   label: "SUPV",   tone: "blue"  },
  { key: "prob",   label: "PROB",   tone: "amber" },
  { key: "fetch",  label: "I-FETCH",tone: "amber" },
  { key: "exec",   label: "EXEC",   tone: "amber" },
  { key: "read",   label: "RD-CORE",tone: "blue"  },
  { key: "write",  label: "WR-CORE",tone: "red"   },
  { key: "ch1",    label: "CH-1",   tone: "blue"  },
  { key: "ch2",    label: "CH-2",   tone: "blue"  },
  { key: "ch3",    label: "CH-3",   tone: "blue"  },
  { key: "parity", label: "PARITY", tone: "green" },
  { key: "cc0",    label: "CC-0",   tone: "amber" },
  { key: "cc1",    label: "CC-1",   tone: "amber" },
  { key: "cc2",    label: "CC-2",   tone: "amber" },
  { key: "cc3",    label: "CC-3",   tone: "amber" },
];

const REGISTER_ROW_DEFS = [
  { id: "sar", title: "SAR",      sub: "Storage Address" },
  { id: "sdr", title: "SDR",      sub: "Storage Data"    },
  { id: "pswH",title: "PSW 0-31", sub: "Mask/Key/Int"    },
  { id: "pswL",title: "PSW / IC", sub: "ILC/CC/Address"  },
  { id: "ir",  title: "IR BUS",   sub: "Instruction Reg" },
  { id: "gpr", title: "GPR BUS",  sub: "General Reg"     },
  { id: "alu", title: "ALU OUT",  sub: "Arith/Logic Bus" },
];

// ===== INITIALISATION MACHINE & INTERFACE =====
const audio = new MainframeAudio();
const paperEl = document.getElementById("console-paper");
const liveStatsEl = document.getElementById("live-stats");

function logConsole(line) {
  paperEl.textContent += line + "\n";
  if (paperEl.textContent.length > 10000) {
    paperEl.textContent = paperEl.textContent.slice(-8000);
  }
  paperEl.scrollTop = paperEl.scrollHeight;
  audio.typewriterClack();
}

const cpu = new System360CPU(logConsole);

let isRunning = false;
let lampTest = false;
let currentProg = "blinkenlights";
let selectedGpr = -1; // -1 = AUTO
let targetHz = 12;

// Cache DOM pour mise à jour ultra-rapide (zéro allocation par frame)
const statusLampEls = {};
const regBitEls = {};
const regHexEls = {};
const regSubEls = {};
const gprValEls = [];
const gprCellEls = [];

// 1. Construction des 24 lampes d'état
function buildStatusLamps() {
  const root = document.getElementById("status-lamps");
  for (const def of STATUS_LAMP_DEFS) {
    const el = document.createElement("div");
    el.className = `status-lamp tone-${def.tone}`;
    el.textContent = def.label;
    root.appendChild(el);
    statusLampEls[def.key] = el;
  }
}

// 2. Construction des 7 × 36 = 252 lampes de registres
function buildRegisterMatrix() {
  const root = document.getElementById("register-matrix");

  for (const def of REGISTER_ROW_DEFS) {
    const row = document.createElement("div");
    row.className = "lamp-row";

    const labelBox = document.createElement("div");
    labelBox.className = "row-label";
    const strong = document.createElement("strong");
    strong.textContent = def.title;
    const sub = document.createElement("span");
    sub.textContent = def.sub;
    labelBox.appendChild(strong);
    labelBox.appendChild(sub);
    regSubEls[def.id] = sub;

    const bytesBox = document.createElement("div");
    bytesBox.className = "row-bytes";

    const bitArray = [];
    for (let byteIdx = 0; byteIdx < 4; byteIdx++) {
      const group = document.createElement("div");
      group.className = "byte-group";

      // Lampe de parité impaire (P) en tête de chaque octet (norme IBM 360)
      const pLamp = document.createElement("div");
      pLamp.className = "bit-lamp parity";
      pLamp.textContent = "P";
      group.appendChild(pLamp);
      bitArray.push({ el: pLamp, type: "parity", byteIdx });

      // 8 bits de données (numérotation IBM 0..31 de gauche à droite)
      for (let b = 0; b < 8; b++) {
        const bitNum = byteIdx * 8 + b;
        const lamp = document.createElement("div");
        lamp.className = "bit-lamp";
        lamp.textContent = String(bitNum);
        group.appendChild(lamp);
        bitArray.push({ el: lamp, type: "data", shift: 31 - bitNum });
      }
      bytesBox.appendChild(group);
    }

    const hexBox = document.createElement("div");
    hexBox.className = "row-hex";
    hexBox.textContent = "00000000";

    row.appendChild(labelBox);
    row.appendChild(bytesBox);
    row.appendChild(hexBox);
    root.appendChild(row);

    regBitEls[def.id] = bitArray;
    regHexEls[def.id] = hexBox;
  }
}

// 3. Grille R0–R15 cliquable
function buildGprGrid() {
  const root = document.getElementById("gpr-grid");
  for (let i = 0; i < 16; i++) {
    const cell = document.createElement("div");
    cell.className = "gpr-cell";
    cell.innerHTML = `<span class="rname">R${i}</span><span class="rval">00000000</span>`;
    cell.addEventListener("click", () => {
      selectedGpr = i;
      document.getElementById("gpr-select").value = String(i);
      updatePanelLamps();
    });
    root.appendChild(cell);
    gprCellEls.push(cell);
    gprValEls.push(cell.querySelector(".rval"));
  }
}

// 4. Molettes rotatives hexadécimales (6 chiffres Adresse, 8 chiffres Données)
const addrNibbles = [0, 0, 0, 4, 0, 0]; // $000400 par défaut
const dataNibbles = [0, 0, 0, 0, 0, 0, 0, 0];

function buildHexDials(containerId, nibbles) {
  const root = document.getElementById(containerId);
  root.innerHTML = "";
  nibbles.forEach((val, idx) => {
    const dial = document.createElement("div");
    dial.className = "hex-dial";

    const up = document.createElement("button");
    up.textContent = "▲";
    const disp = document.createElement("div");
    disp.className = "dial-val";
    disp.textContent = val.toString(16).toUpperCase();
    const down = document.createElement("button");
    down.textContent = "▼";

    up.addEventListener("click", () => {
      nibbles[idx] = (nibbles[idx] + 1) & 0x0f;
      disp.textContent = nibbles[idx].toString(16).toUpperCase();
      audio.relayClick(440);
    });
    down.addEventListener("click", () => {
      nibbles[idx] = (nibbles[idx] + 15) & 0x0f;
      disp.textContent = nibbles[idx].toString(16).toUpperCase();
      audio.relayClick(360);
    });

    dial.appendChild(up);
    dial.appendChild(disp);
    dial.appendChild(down);
    root.appendChild(dial);
  });
}

function nibblesToInt(nibbles) {
  let v = 0;
  for (const n of nibbles) v = ((v << 4) | n) >>> 0;
  return v;
}

function setDataDialValue(word32) {
  const w = word32 >>> 0;
  const vals = document.querySelectorAll("#data-dials .dial-val");
  for (let i = 0; i < 8; i++) {
    const nib = (w >>> ((7 - i) * 4)) & 0x0f;
    dataNibbles[i] = nib;
    if (vals[i]) vals[i].textContent = nib.toString(16).toUpperCase();
  }
}

// ===== RAFRAÎCHISSEMENT DES 276 LAMPES =====
function updateRegisterRow(id, value32) {
  const v = value32 >>> 0;
  const bits = regBitEls[id];

  for (let i = 0; i < bits.length; i++) {
    const item = bits[i];
    let lit = lampTest;
    if (!lit) {
      if (item.type === "parity") {
        const byteVal = (v >>> ((3 - item.byteIdx) * 8)) & 0xff;
        lit = oddParity(byteVal) === 1;
      } else {
        lit = ((v >>> item.shift) & 1) === 1;
      }
    }
    item.el.classList.toggle("on", lit);
  }
  regHexEls[id].textContent = hex(v, 8);
}

function updatePanelLamps() {
  const gprIdx = selectedGpr === -1 ? cpu.lastRegIdx : selectedGpr;
  regSubEls.gpr.textContent = `R${gprIdx} (${selectedGpr === -1 ? "AUTO" : "FIXE"})`;

  updateRegisterRow("sar",  cpu.sar);
  updateRegisterRow("sdr",  cpu.sdr);
  updateRegisterRow("pswH", cpu.pswHigh);
  updateRegisterRow("pswL", cpu.pswLow);
  updateRegisterRow("ir",   cpu.ir);
  updateRegisterRow("gpr",  cpu.regs[gprIdx] >>> 0);
  updateRegisterRow("alu",  cpu.alu);

  const cc = cpu.getCC();
  const s = cpu.status;
  const flags = {
    ...s,
    test: lampTest,
    cc0: cc === 0,
    cc1: cc === 1,
    cc2: cc === 2,
    cc3: cc === 3,
  };

  for (const def of STATUS_LAMP_DEFS) {
    statusLampEls[def.key].classList.toggle("on", lampTest || Boolean(flags[def.key]));
  }

  for (let i = 0; i < 16; i++) {
    gprValEls[i].textContent = hex(cpu.regs[i], 8);
    gprCellEls[i].classList.toggle("active-reg", i === gprIdx);
  }

  liveStatsEl.textContent =
    `CYCLES: ${cpu.cycles} • HORLOGE: ${isRunning ? targetHz + " Hz" : "STOP"} • IC: ${hex(cpu.getIC(), 6)}`;
}

// Courbe logarithmique du curseur d'horloge (1 Hz → 2000 Hz)
function sliderToHz(val) {
  const ratio = (val - 1) / 99;
  return Math.round(Math.pow(2000, ratio));
}

// ===== BOUCLE TEMPS RÉEL (60 FPS) =====
let lastTime = performance.now();
let accumulator = 0;

function tick(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (isRunning && !cpu.status.wait) {
    accumulator += dt * targetHz;
    const steps = Math.min(Math.floor(accumulator), 200);
    accumulator -= steps;

    for (let i = 0; i < steps; i++) {
      cpu.step();
      if (cpu.status.wait) {
        isRunning = false;
        break;
      }
    }
  } else {
    accumulator = 0;
  }

  updatePanelLamps();
  requestAnimationFrame(tick);
}

// ===== CONTRÔLES OPÉRATEUR =====
buildStatusLamps();
buildRegisterMatrix();
buildGprGrid();
buildHexDials("addr-dials", addrNibbles);
buildHexDials("data-dials", dataNibbles);

// Charge et démarre automatiquement la démo Blinkenlights au chargement
cpu.loadProgram(currentProg);
isRunning = true;
cpu.status.system = true;
cpu.status.manual = false;
requestAnimationFrame(tick);

document.getElementById("btn-start").addEventListener("click", () => {
  if (cpu.status.wait) cpu.setWait(false);
  isRunning = true;
  cpu.status.system = true;
  cpu.status.manual = false;
  audio.relayClick(260);
});

document.getElementById("btn-stop").addEventListener("click", () => {
  isRunning = false;
  cpu.status.system = false;
  cpu.status.manual = true;
  audio.relayClick(180);
});

document.getElementById("btn-step").addEventListener("click", () => {
  isRunning = false;
  cpu.status.system = false;
  cpu.status.manual = true;
  if (cpu.status.wait) cpu.setWait(false);
  const trace = cpu.step();
  if (trace) logConsole(trace);
  audio.relayClick(340);
});

document.getElementById("btn-reset").addEventListener("click", () => {
  isRunning = false;
  cpu.reset();
  logConsole("--- SYSTEM RESET ---");
  audio.relayClick(140);
});

document.getElementById("btn-ipl").addEventListener("click", () => {
  isRunning = false;
  cpu.loadProgram(currentProg);
  isRunning = true;
  cpu.status.system = true;
  cpu.status.manual = false;
  audio.relayClick(220);
});

document.getElementById("btn-lamptest").addEventListener("click", (e) => {
  lampTest = !lampTest;
  e.target.classList.toggle("active", lampTest);
  audio.relayClick(480);
});

document.getElementById("btn-sound").addEventListener("click", (e) => {
  audio.enabled = !audio.enabled;
  e.target.classList.toggle("active", audio.enabled);
  e.target.textContent = audio.enabled ? "🔊 Audio" : "🔇 Muet";
});

document.getElementById("clock-slider").addEventListener("input", (e) => {
  targetHz = sliderToHz(Number(e.target.value));
  document.getElementById("clock-label").textContent =
    targetHz >= 1000 ? `${(targetHz / 1000).toFixed(1)} kHz` : `${targetHz} Hz`;
});
// Initialise l'affichage de la fréquence
targetHz = sliderToHz(Number(document.getElementById("clock-slider").value));
document.getElementById("clock-label").textContent = `${targetHz} Hz`;

document.getElementById("gpr-select").addEventListener("change", (e) => {
  selectedGpr = Number(e.target.value);
});

// Boutons des 4 cartes perforées IPL
document.querySelectorAll(".deck-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentProg = btn.dataset.prog;
    document.querySelectorAll(".deck-btn").forEach((b) => b.classList.toggle("active", b === btn));
    cpu.loadProgram(currentProg);
    isRunning = true;
    cpu.status.system = true;
    cpu.status.manual = false;
    audio.relayClick(250);
  });
});

// Opérations mémoire manuelles (Molettes Hexa)
document.getElementById("btn-display").addEventListener("click", () => {
  const addr = nibblesToInt(addrNibbles) & 0xfffc;
  const word = cpu.readWord(addr);
  setDataDialValue(word);
  logConsole(`DISPLAY $${hex(addr, 6)} -> ${hex(word, 8)}`);
  audio.relayClick(310);
});

document.getElementById("btn-store").addEventListener("click", () => {
  const addr = nibblesToInt(addrNibbles) & 0xfffc;
  const word = nibblesToInt(dataNibbles);
  cpu.writeWord(addr, word);
  logConsole(`STORE   $${hex(addr, 6)} <- ${hex(word, 8)}`);
  audio.relayClick(270);
});

document.getElementById("btn-set-ic").addEventListener("click", () => {
  const addr = nibblesToInt(addrNibbles) & 0xfffe;
  cpu.setIC(addr);
  cpu.sar = addr;
  logConsole(`SET IC  -> $${hex(addr, 6)}`);
  audio.relayClick(300);
});

document.getElementById("btn-clear-log").addEventListener("click", () => {
  paperEl.textContent = "";
});