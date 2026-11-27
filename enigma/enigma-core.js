const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// Historical Enigma I / M3 rotor wirings and turnover notches
const ROTOR_SPECS = {
  I:   { wiring: "EKMFLGDQVZNTOWYHXUSPAIBRCJ", notch: 16 }, // Q
  II:  { wiring: "AJDKSIRUXBLHWTMCQGZNPYFVOE", notch: 4  }, // E
  III: { wiring: "BDFHJLCPRTXVZNYEIWGAKMUSQO", notch: 21 }, // V
  IV:  { wiring: "ESOVPZJAYQUIRHXLNFTGKDCMWB", notch: 9  }, // J
  V:   { wiring: "VZBRGITYUPSDNHLXAWMJQOFECK", notch: 25 }, // Z
};

const REFLECTOR_SPECS = {
  B: "YRUHQSLDPXNGOKMIEBFZCWVJAT",
  C: "FVPJIAOYEDRZXWGCTKUQSBNMHL",
};

function invertWiring(wiring) {
  const inv = Array(26);
  for (let i = 0; i < 26; i++) {
    inv[wiring.charCodeAt(i) - 65] = ALPHABET[i];
  }
  return inv.join("");
}

class EnigmaRotor {
  constructor(name, position = 0, ring = 0) {
    const spec = ROTOR_SPECS[name];
    this.name = name;
    this.wiring = spec.wiring;
    this.inverse = invertWiring(spec.wiring);
    this.notch = spec.notch;
    this.position = ((position % 26) + 26) % 26;
    this.ring = ((ring % 26) + 26) % 26;
  }

  atNotch() {
    return this.position === this.notch;
  }

  step() {
    this.position = (this.position + 1) % 26;
  }

  forward(index) {
    const shift = (this.position - this.ring + 26) % 26;
    const contact = (index + shift) % 26;
    const wired = this.wiring.charCodeAt(contact) - 65;
    return (wired - shift + 26) % 26;
  }

  backward(index) {
    const shift = (this.position - this.ring + 26) % 26;
    const contact = (index + shift) % 26;
    const wired = this.inverse.charCodeAt(contact) - 65;
    return (wired - shift + 26) % 26;
  }
}

class EnigmaMachine {
  constructor(config = {}) {
    this.configure(config);
  }

  configure({
    rotors = ["I", "II", "III"],
    positions = [0, 0, 0],
    rings = [0, 0, 0],
    reflector = "B",
    plugPairs = [],
  } = {}) {
    this.reflectorName = REFLECTOR_SPECS[reflector] ? reflector : "B";
    this.reflectorWiring = REFLECTOR_SPECS[this.reflectorName];
    // Order: [Left, Middle, Right]
    this.rotors = [
      new EnigmaRotor(rotors[0], positions[0], rings[0]),
      new EnigmaRotor(rotors[1], positions[1], rings[1]),
      new EnigmaRotor(rotors[2], positions[2], rings[2]),
    ];
    this.setPlugboard(plugPairs);
  }

  setPlugboard(pairs = []) {
    this.plugMap = Array.from({ length: 26 }, (_, i) => i);
    this.plugPairs = [];
    const used = new Set();

    for (const pair of pairs) {
      if (!pair || pair.length !== 2) continue;
      const a = pair.charCodeAt(0) - 65;
      const b = pair.charCodeAt(1) - 65;
      if (a < 0 || a > 25 || b < 0 || b > 25 || a === b) continue;
      if (used.has(a) || used.has(b)) continue;
      used.add(a);
      used.add(b);
      this.plugMap[a] = b;
      this.plugMap[b] = a;
      this.plugPairs.push(ALPHABET[a] + ALPHABET[b]);
      if (this.plugPairs.length >= 10) break;
    }
  }

  getPositions() {
    return this.rotors.map((r) => r.position);
  }

  setPositions(positions) {
    for (let i = 0; i < 3; i++) {
      this.rotors[i].position = ((positions[i] % 26) + 26) % 26;
    }
  }

  // Authentic mechanical stepping with middle-rotor double-stepping anomaly
  stepRotors() {
    const [left, middle, right] = this.rotors;
    const middleAtNotch = middle.atNotch();
    const rightAtNotch = right.atNotch();

    if (middleAtNotch) {
      left.step();
      middle.step();
    } else if (rightAtNotch) {
      middle.step();
    }
    right.step();
  }

  pressKey(letter) {
    const clean = letter.toUpperCase();
    const idx = ALPHABET.indexOf(clean);
    if (idx === -1) return null;

    this.stepRotors();

    const [left, middle, right] = this.rotors;
    const trace = [{ stage: "IN", letter: ALPHABET[idx] }];

    let c = this.plugMap[idx];
    trace.push({ stage: "PLUG", letter: ALPHABET[c] });

    c = right.forward(c);
    trace.push({ stage: `R(${right.name})`, letter: ALPHABET[c] });

    c = middle.forward(c);
    trace.push({ stage: `M(${middle.name})`, letter: ALPHABET[c] });

    c = left.forward(c);
    trace.push({ stage: `L(${left.name})`, letter: ALPHABET[c] });

    c = this.reflectorWiring.charCodeAt(c) - 65;
    trace.push({ stage: `UKW-${this.reflectorName}`, letter: ALPHABET[c] });

    c = left.backward(c);
    trace.push({ stage: `L(${left.name})`, letter: ALPHABET[c] });

    c = middle.backward(c);
    trace.push({ stage: `M(${middle.name})`, letter: ALPHABET[c] });

    c = right.backward(c);
    trace.push({ stage: `R(${right.name})`, letter: ALPHABET[c] });

    c = this.plugMap[c];
    trace.push({ stage: "OUT", letter: ALPHABET[c] });

    return {
      input: clean,
      output: ALPHABET[c],
      positions: this.getPositions(),
      trace,
    };
  }
}

function formatFiveGroups(str) {
  return str.replace(/(.{5})(?=.)/g, "$1 ");
}