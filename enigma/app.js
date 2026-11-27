// ===== MECHANICAL AUDIO SYNTH =====
class EnigmaAudio {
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

  keyClack() {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;

    // Short filtered noise burst + low mechanical thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  rotorTick() {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.02);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }
}

// ===== SHARED UI HELPERS =====
const QWERTZ_ROWS = ["QWERTZUIO", "ASDFGHJK", "PYXCVBNML"];
const CABLE_COLORS = [
  "#e05d5d", "#e09f3e", "#52b788", "#4ea8de", "#b5838d",
  "#9b72cf", "#f4a261", "#2a9d8f", "#d66ba0", "#8ecae6",
];

function populateLetterSelects(prefix) {
  for (let i = 0; i < 3; i++) {
    const ringEl = document.getElementById(`${prefix}-ring-${i}`);
    const initEl = document.getElementById(`${prefix}-init-${i}`);
    for (let c = 0; c < 26; c++) {
      const letter = ALPHABET[c];
      const opt1 = document.createElement("option");
      opt1.value = c;
      opt1.textContent = `${letter} (${String(c + 1).padStart(2, "0")})`;
      ringEl.appendChild(opt1);

      const opt2 = document.createElement("option");
      opt2.value = c;
      opt2.textContent = letter;
      initEl.appendChild(opt2);
    }
  }
}

function readStationConfig(prefix, plugPairs) {
  return {
    reflector: document.getElementById(`${prefix}-reflector`).value,
    rotors: [0, 1, 2].map((i) => document.getElementById(`${prefix}-rotor-${i}`).value),
    rings: [0, 1, 2].map((i) => parseInt(document.getElementById(`${prefix}-ring-${i}`).value, 10)),
    positions: [0, 1, 2].map((i) => parseInt(document.getElementById(`${prefix}-init-${i}`).value, 10)),
    plugPairs: [...plugPairs],
  };
}

function writeStationConfig(prefix, cfg) {
  document.getElementById(`${prefix}-reflector`).value = cfg.reflector;
  for (let i = 0; i < 3; i++) {
    document.getElementById(`${prefix}-rotor-${i}`).value = cfg.rotors[i];
    document.getElementById(`${prefix}-ring-${i}`).value = cfg.rings[i];
    document.getElementById(`${prefix}-init-${i}`).value = cfg.positions[i];
  }
}

function updateRotorWindows(prefix, positions) {
  for (let i = 0; i < 3; i++) {
    document.getElementById(`${prefix}-win-${i}`).textContent = ALPHABET[positions[i]];
  }
}

// ===== INTERACTIVE PLUGBOARD WIDGET =====
class PlugboardUI {
  constructor(containerId, countId, clearBtnId, onChange) {
    this.container = document.getElementById(containerId);
    this.countEl = document.getElementById(countId);
    this.onChange = onChange;
    this.pairs = [];
    this.selectedLetter = null;

    document.getElementById(clearBtnId).addEventListener("click", () => {
      this.pairs = [];
      this.selectedLetter = null;
      this.render();
      this.onChange(this.pairs);
    });

    this.render();
  }

  setPairs(pairs) {
    this.pairs = [...pairs];
    this.selectedLetter = null;
    this.render();
  }

  handleClick(letter) {
    // If already paired, unplug it
    const existingIdx = this.pairs.findIndex((p) => p.includes(letter));
    if (existingIdx !== -1) {
      this.pairs.splice(existingIdx, 1);
      this.selectedLetter = null;
      this.render();
      this.onChange(this.pairs);
      return;
    }

    if (this.selectedLetter === letter) {
      this.selectedLetter = null;
      this.render();
      return;
    }

    if (!this.selectedLetter) {
      if (this.pairs.length >= 10) return;
      this.selectedLetter = letter;
      this.render();
      return;
    }

    const pair = [this.selectedLetter, letter].sort().join("");
    this.pairs.push(pair);
    this.selectedLetter = null;
    this.render();
    this.onChange(this.pairs);
  }

  render() {
    this.container.innerHTML = "";
    this.countEl.textContent = String(this.pairs.length);

    const colorMap = {};
    const partnerMap = {};
    this.pairs.forEach((pair, idx) => {
      const col = CABLE_COLORS[idx % CABLE_COLORS.length];
      colorMap[pair[0]] = col;
      colorMap[pair[1]] = col;
      partnerMap[pair[0]] = pair[1];
      partnerMap[pair[1]] = pair[0];
    });

    for (const letter of ALPHABET) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "plug-socket";
      if (this.selectedLetter === letter) btn.classList.add("selected");

      if (colorMap[letter]) {
        btn.style.borderColor = colorMap[letter];
        btn.style.backgroundColor = `${colorMap[letter]}28`;
      }

      const main = document.createElement("span");
      main.textContent = letter;
      const sub = document.createElement("span");
      sub.className = "pair-tag";
      sub.textContent = partnerMap[letter] ? `↔${partnerMap[letter]}` : "";
      if (colorMap[letter]) sub.style.color = colorMap[letter];

      btn.appendChild(main);
      btn.appendChild(sub);
      btn.addEventListener("click", () => this.handleClick(letter));
      this.container.appendChild(btn);
    }
  }
}

// ===== MAIN CONTROLLER =====
const audio = new EnigmaAudio();
populateLetterSelects("enc");
populateLetterSelects("dec");

const encoder = new EnigmaMachine();
const decoder = new EnigmaMachine();

let activeTab = "encoder";
let encPlain = "";
let encCipher = "";
let litTimer = null;

// Decoder step state
let decSourceClean = "";
let decCursor = 0;
let decPlain = "";

const encPlugUI = new PlugboardUI("enc-plugboard", "enc-plug-count", "enc-plug-clear", () => {
  applyEncoderConfig();
});

const decPlugUI = new PlugboardUI("dec-plugboard", "dec-plug-count", "dec-plug-clear", () => {
  applyDecoderConfig();
});

function applyEncoderConfig() {
  const cfg = readStationConfig("enc", encPlugUI.pairs);
  encoder.configure(cfg);
  updateRotorWindows("enc", encoder.getPositions());
  encPlain = "";
  encCipher = "";
  renderEncoderTapes();
}

function applyDecoderConfig() {
  const cfg = readStationConfig("dec", decPlugUI.pairs);
  decoder.configure(cfg);
  updateRotorWindows("dec", decoder.getPositions());
  decCursor = 0;
  decPlain = "";
  renderDecoderOutput();
  clearSignalTrace();
}

function renderEncoderTapes() {
  document.getElementById("enc-plain-tape").textContent = formatFiveGroups(encPlain);
  document.getElementById("enc-cipher-tape").textContent = formatFiveGroups(encCipher);
}

function renderDecoderOutput() {
  const cleanLen = cleanAlpha(document.getElementById("dec-cipher-input").value).length;
  document.getElementById("dec-plain-output").textContent = formatFiveGroups(decPlain);
  document.getElementById("dec-progress").textContent = `${decCursor} / ${cleanLen}`;
}

function cleanAlpha(str) {
  return str
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z]/g, "");
}

function clearSignalTrace() {
  document.getElementById("dec-signal-trace").innerHTML =
    '<span class="trace-placeholder">Decode or step a ciphertext character to inspect the rotor wiring path.</span>';
}

function renderSignalTrace(trace) {
  const el = document.getElementById("dec-signal-trace");
  el.innerHTML = "";
  trace.forEach((step, idx) => {
    const node = document.createElement("span");
    node.className = "trace-node" + (step.stage === "OUT" ? " out" : "");
    node.innerHTML = `${step.stage}:<strong>${step.letter}</strong>`;
    el.appendChild(node);
    if (idx < trace.length - 1) {
      const arrow = document.createElement("span");
      arrow.className = "trace-arrow";
      arrow.textContent = "→";
      el.appendChild(arrow);
    }
  });
}

// Build Encoder QWERTZ lampboard & keyboard
const lampElements = {};
const keyElements = {};

function buildQwertzBoards() {
  const lampRoot = document.getElementById("enc-lampboard");
  const keyRoot = document.getElementById("enc-keyboard");

  QWERTZ_ROWS.forEach((rowStr) => {
    const lRow = document.createElement("div");
    lRow.className = "board-row";
    const kRow = document.createElement("div");
    kRow.className = "board-row";

    for (const ch of rowStr) {
      const lamp = document.createElement("div");
      lamp.className = "lamp";
      lamp.textContent = ch;
      lampElements[ch] = lamp;
      lRow.appendChild(lamp);

      const key = document.createElement("button");
      key.type = "button";
      key.className = "ekey";
      key.textContent = ch;
      key.addEventListener("click", () => pressEncoderKey(ch));
      keyElements[ch] = key;
      kRow.appendChild(key);
    }

    lampRoot.appendChild(lRow);
    keyRoot.appendChild(kRow);
  });
}

function lightLamp(letter) {
  Object.values(lampElements).forEach((el) => el.classList.remove("lit"));
  if (lampElements[letter]) {
    lampElements[letter].classList.add("lit");
  }
  clearTimeout(litTimer);
  litTimer = setTimeout(() => {
    if (lampElements[letter]) lampElements[letter].classList.remove("lit");
  }, 900);
}

function pressEncoderKey(letter) {
  const res = encoder.pressKey(letter);
  if (!res) return;
  audio.keyClack();
  updateRotorWindows("enc", res.positions);
  lightLamp(res.output);

  const keyBtn = keyElements[res.input];
  if (keyBtn) {
    keyBtn.classList.add("pressed");
    setTimeout(() => keyBtn.classList.remove("pressed"), 140);
  }

  encPlain += res.input;
  encCipher += res.output;
  renderEncoderTapes();
}

// ===== EVENT LISTENERS =====
buildQwertzBoards();
applyEncoderConfig();
applyDecoderConfig();

// Station tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeTab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    document.getElementById("station-encoder").classList.toggle("active", activeTab === "encoder");
    document.getElementById("station-decoder").classList.toggle("active", activeTab === "decoder");
  });
});

// Sound toggle
document.getElementById("btn-sound").addEventListener("click", (e) => {
  audio.enabled = !audio.enabled;
  e.target.classList.toggle("active", audio.enabled);
  e.target.textContent = audio.enabled ? "🔊 Sound" : "🔇 Muted";
});

// Encoder config selects
["enc-reflector", "enc-rotor-0", "enc-rotor-1", "enc-rotor-2",
 "enc-ring-0", "enc-ring-1", "enc-ring-2",
 "enc-init-0", "enc-init-1", "enc-init-2"].forEach((id) => {
  document.getElementById(id).addEventListener("change", applyEncoderConfig);
});

// Decoder config selects
["dec-reflector", "dec-rotor-0", "dec-rotor-1", "dec-rotor-2",
 "dec-ring-0", "dec-ring-1", "dec-ring-2",
 "dec-init-0", "dec-init-1", "dec-init-2"].forEach((id) => {
  document.getElementById(id).addEventListener("change", applyDecoderConfig);
});

// Manual ▲ / ▼ rotor thumbwheels on Encoder
document.querySelectorAll(".step-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const slot = parseInt(btn.dataset.slot, 10);
    const dir = parseInt(btn.dataset.dir, 10);
    const pos = encoder.getPositions();
    pos[slot] = (pos[slot] + dir + 26) % 26;
    encoder.setPositions(pos);
    updateRotorWindows("enc", pos);
    audio.rotorTick();
    if (encPlain.length === 0) {
      document.getElementById(`enc-init-${slot}`).value = pos[slot];
    }
  });
});

// Encoder action buttons
document.getElementById("enc-reset-pos").addEventListener("click", () => {
  const initPos = [0, 1, 2].map((i) => parseInt(document.getElementById(`enc-init-${i}`).value, 10));
  encoder.setPositions(initPos);
  updateRotorWindows("enc", initPos);
  audio.rotorTick();
});

document.getElementById("enc-clear").addEventListener("click", () => {
  applyEncoderConfig();
});

document.getElementById("enc-random-key").addEventListener("click", () => {
  const pool = ["I", "II", "III", "IV", "V"].sort(() => Math.random() - 0.5);
  const letters = [...ALPHABET].sort(() => Math.random() - 0.5);
  const pairs = [];
  for (let i = 0; i < 6; i++) {
    pairs.push([letters[i * 2], letters[i * 2 + 1]].sort().join(""));
  }

  writeStationConfig("enc", {
    reflector: Math.random() < 0.7 ? "B" : "C",
    rotors: pool.slice(0, 3),
    rings: [0, 1, 2].map(() => Math.floor(Math.random() * 26)),
    positions: [0, 1, 2].map(() => Math.floor(Math.random() * 26)),
  });
  encPlugUI.setPairs(pairs);
  applyEncoderConfig();
  audio.rotorTick();
});

document.getElementById("enc-batch-btn").addEventListener("click", () => {
  const inputEl = document.getElementById("enc-batch-input");
  const clean = cleanAlpha(inputEl.value);
  if (!clean) return;
  let lastOut = "";
  for (const ch of clean) {
    const res = encoder.pressKey(ch);
    if (res) {
      encPlain += res.input;
      encCipher += res.output;
      lastOut = res.output;
    }
  }
  updateRotorWindows("enc", encoder.getPositions());
  if (lastOut) lightLamp(lastOut);
  audio.keyClack();
  renderEncoderTapes();
  inputEl.value = "";
});

document.getElementById("enc-copy-cipher").addEventListener("click", () => {
  if (!encCipher) return;
  navigator.clipboard.writeText(formatFiveGroups(encCipher)).catch(() => {});
});

document.getElementById("enc-send-decoder").addEventListener("click", () => {
  document.getElementById("dec-cipher-input").value = formatFiveGroups(encCipher);
  applyDecoderConfig();
  document.querySelector('.tab-btn[data-tab="decoder"]').click();
});

// Decoder action buttons
document.getElementById("dec-sync-key").addEventListener("click", () => {
  const encCfg = readStationConfig("enc", encPlugUI.pairs);
  writeStationConfig("dec", encCfg);
  decPlugUI.setPairs(encCfg.plugPairs);
  applyDecoderConfig();
  audio.rotorTick();
});

document.getElementById("dec-reset-pos").addEventListener("click", () => {
  applyDecoderConfig();
  audio.rotorTick();
});

document.getElementById("dec-cipher-input").addEventListener("input", () => {
  decCursor = 0;
  decPlain = "";
  const cfg = readStationConfig("dec", decPlugUI.pairs);
  decoder.configure(cfg);
  updateRotorWindows("dec", decoder.getPositions());
  renderDecoderOutput();
});

document.getElementById("dec-run-all").addEventListener("click", () => {
  const clean = cleanAlpha(document.getElementById("dec-cipher-input").value);
  const cfg = readStationConfig("dec", decPlugUI.pairs);
  decoder.configure(cfg);
  decSourceClean = clean;
  decPlain = "";
  decCursor = 0;

  let lastTrace = null;
  for (const ch of clean) {
    const res = decoder.pressKey(ch);
    if (res) {
      decPlain += res.output;
      decCursor++;
      lastTrace = res.trace;
    }
  }

  updateRotorWindows("dec", decoder.getPositions());
  renderDecoderOutput();
  if (lastTrace) {
    renderSignalTrace(lastTrace);
    audio.keyClack();
  } else {
    clearSignalTrace();
  }
});

document.getElementById("dec-step-one").addEventListener("click", () => {
  const clean = cleanAlpha(document.getElementById("dec-cipher-input").value);
  if (!clean) return;

  if (decCursor === 0 || decSourceClean !== clean) {
    decSourceClean = clean;
    decCursor = 0;
    decPlain = "";
    decoder.configure(readStationConfig("dec", decPlugUI.pairs));
  }

  if (decCursor >= clean.length) return;

  const res = decoder.pressKey(clean[decCursor]);
  if (res) {
    decPlain += res.output;
    decCursor++;
    updateRotorWindows("dec", res.positions);
    renderSignalTrace(res.trace);
    renderDecoderOutput();
    audio.keyClack();
  }
});

document.getElementById("dec-clear").addEventListener("click", () => {
  document.getElementById("dec-cipher-input").value = "";
  applyDecoderConfig();
});

// Physical PC keyboard -> Encoder
window.addEventListener("keydown", (e) => {
  if (activeTab !== "encoder") return;
  const tag = document.activeElement.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (/^[a-zA-Z]$/.test(e.key)) {
    e.preventDefault();
    pressEncoderKey(e.key.toUpperCase());
  }
});