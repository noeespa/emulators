// ===== UTILITAIRES BINAIRES & PARITÉ IMPAIRE IBM 360 =====
function oddParity(byte) {
  let b = byte & 0xff;
  let ones = 0;
  while (b) {
    ones += b & 1;
    b >>= 1;
  }
  return ones % 2 === 0 ? 1 : 0; // 1 si pair -> total des 9 bits toujours impair
}

function hex(val, width = 8) {
  return ((val >>> 0).toString(16).toUpperCase()).padStart(width, "0");
}

// ===== MINI-ASSEMBLEUR IBM SYSTEM/360 (2 PASSES) =====
const RR_OPS = {
  LR: 0x18, AR: 0x1a, SR: 0x1b, CR: 0x19,
  NR: 0x14, OR: 0x16, XR: 0x17, MR: 0x1c, DR: 0x1d,
  BCR: 0x07, BCTR: 0x06, BALR: 0x05,
};

const RX_OPS = {
  L: 0x58, ST: 0x50, A: 0x5a, S: 0x5b, C: 0x59,
  N: 0x54, O: 0x56, X: 0x57, LA: 0x41, IC: 0x43, STC: 0x42,
  BC: 0x47, BCT: 0x46, BAL: 0x45,
};

const BRANCH_ALIASES = {
  B: 15, BE: 8, BZ: 8, BNE: 7, BNZ: 7,
  BL: 4, BM: 4, BH: 2, BP: 2, BLE: 12, BHE: 10,
};

const SHIFT_OPS = {
  SRL: 0x88, SLL: 0x89, SRA: 0x8a, SLA: 0x8b,
};

function assembleS360(source) {
  const labels = {};
  const lines = source.split("\n");
  const output = new Map();

  const parseReg = (s) => {
    const t = s.trim().toUpperCase();
    if (/^R(\d+)$/.test(t)) return parseInt(t.slice(1), 10) & 0x0f;
    return parseInt(t, 10) & 0x0f;
  };

  const parseNum = (s, pass) => {
    const t = s.trim();
    if (/^0x[0-9a-f]+$/i.test(t)) return parseInt(t.slice(2), 16) >>> 0;
    if (/^-?\d+$/.test(t)) return parseInt(t, 10) >>> 0;
    if (labels[t] !== undefined) return labels[t] >>> 0;
    if (pass === 2) throw new Error("Symbole S/360 inconnu : " + t);
    return 0;
  };

  const parseAddr = (expr, pass) => {
    // Supporte : LABEL, 0x400, 4(R7), 0(R2,R7)
    const m = expr.trim().match(/^([^()]+)\(([^()]+)\)$/);
    if (m) {
      const disp = parseNum(m[1], pass) & 0x0fff;
      const regs = m[2].split(",").map((r) => parseReg(r));
      const x2 = regs[0] || 0;
      const b2 = regs[1] || 0;
      return { disp, x2, b2 };
    }
    return { disp: parseNum(expr, pass) & 0x0fff, x2: 0, b2: 0 };
  };

  for (let pass = 1; pass <= 2; pass++) {
    let pc = 0x0200;

    for (const rawLine of lines) {
      let line = rawLine.replace(/;.*$/, "").trim();
      if (!line) continue;

      const cIdx = line.indexOf(":");
      const qIdx = line.indexOf('"');
      if (cIdx !== -1 && (qIdx === -1 || cIdx < qIdx)) {
        const lbl = line.slice(0, cIdx).trim();
        if (pass === 1) labels[lbl] = pc;
        line = line.slice(cIdx + 1).trim();
        if (!line) continue;
      }

      if (line.startsWith(".ORG")) {
        pc = parseNum(line.slice(4), pass);
        continue;
      }

      if (line.startsWith(".WORD")) {
        const parts = line.slice(5).split(",");
        for (const p of parts) {
          const v = parseNum(p, pass) >>> 0;
          if (pass === 2) {
            output.set(pc,     (v >>> 24) & 0xff);
            output.set(pc + 1, (v >>> 16) & 0xff);
            output.set(pc + 2, (v >>> 8)  & 0xff);
            output.set(pc + 3,  v         & 0xff);
          }
          pc += 4;
        }
        continue;
      }

      if (line.startsWith(".ASCII")) {
        const m = line.match(/"(.*)"/);
        if (m) {
          const str = m[1];
          for (let i = 0; i < str.length; i++) {
            if (pass === 2) output.set(pc, str.charCodeAt(i) & 0xff);
            pc++;
          }
          if (pass === 2) output.set(pc, 0);
          pc++;
          // Aligne sur frontière 2 octets
          if (pc % 2 !== 0) {
            if (pass === 2) output.set(pc, 0);
            pc++;
          }
        }
        continue;
      }

      const match = line.match(/^([A-Z]+)\s+(.*)$/i);
      if (!match) throw new Error("Syntaxe S/360 invalide : " + line);
      const mnem = match[1].toUpperCase();
      const ops = match[2].trim();

      if (mnem === "SVC") {
        const code = parseNum(ops, pass) & 0xff;
        if (pass === 2) {
          output.set(pc, 0x0a);
          output.set(pc + 1, code);
        }
        pc += 2;
      } else if (RR_OPS[mnem] !== undefined) {
        const [a, b] = ops.split(",");
        if (pass === 2) {
          output.set(pc, RR_OPS[mnem]);
          output.set(pc + 1, ((parseReg(a) << 4) | parseReg(b)) & 0xff);
        }
        pc += 2;
      } else if (BRANCH_ALIASES[mnem] !== undefined) {
        const { disp, x2, b2 } = parseAddr(ops, pass);
        const mask = BRANCH_ALIASES[mnem];
        if (pass === 2) {
          output.set(pc, 0x47);
          output.set(pc + 1, ((mask << 4) | x2) & 0xff);
          output.set(pc + 2, ((b2 << 4) | ((disp >>> 8) & 0x0f)) & 0xff);
          output.set(pc + 3, disp & 0xff);
        }
        pc += 4;
      } else if (RX_OPS[mnem] !== undefined) {
        const comma = ops.indexOf(",");
        const r1 = parseReg(ops.slice(0, comma));
        const { disp, x2, b2 } = parseAddr(ops.slice(comma + 1), pass);
        if (pass === 2) {
          output.set(pc, RX_OPS[mnem]);
          output.set(pc + 1, ((r1 << 4) | x2) & 0xff);
          output.set(pc + 2, ((b2 << 4) | ((disp >>> 8) & 0x0f)) & 0xff);
          output.set(pc + 3, disp & 0xff);
        }
        pc += 4;
      } else if (SHIFT_OPS[mnem] !== undefined) {
        const [rStr, amtStr] = ops.split(",");
        const r1 = parseReg(rStr);
        const amt = parseNum(amtStr, pass) & 0x3f;
        if (pass === 2) {
          output.set(pc, SHIFT_OPS[mnem]);
          output.set(pc + 1, (r1 << 4) & 0xf0);
          output.set(pc + 2, 0x00);
          output.set(pc + 3, amt);
        }
        pc += 4;
      } else {
        throw new Error("Instruction S/360 inconnue : " + mnem);
      }
    }
  }

  return output;
}

// ===== 4 PROGRAMMES IPL EN VRAI CODE MACHINE S/360 =====
const S360_PROGRAMS = {
  blinkenlights: {
    name: "BLINKENLIGHTS & ALU STRESS TEST",
    asm: `
      .ORG 0x0200
      LA R1, MSG_BANNER
      SVC 2

      LA R1, 1
      L  R2, BIT31
      L  R4, SEED
      SR R5, R5
      L  R7, MEM_BASE
      LA R9, 24

    LOOP:
      SLL R1, 1
      CR  R1, R0
      BNE R1_OK
      LA  R1, 1
    R1_OK:
      SRL R2, 1
      CR  R2, R0
      BNE R2_OK
      L   R2, BIT31
    R2_OK:
      LR  R3, R1
      OR  R3, R2          ; Double faisceau croisé 32 bits
      XR  R4, R3          ; Mélange logique XOR
      AR  R5, R4          ; Accumulateur binaire 32 bits
      ST  R3, 0(R7)       ; Écrit en mémoire cœur (allume SAR/SDR/WRITE)
      ST  R5, 4(R7)
      LA  R7, 8(R7)
      N   R7, MEM_MASK
      O   R7, MEM_BASE

      BCT R9, LOOP
      LA  R9, 24
      LR  R1, R5
      SVC 1               ; Imprime un point de contrôle sur la 1052
      B   LOOP

      .ORG 0x0380
    BIT31:    .WORD 0x80000000
    SEED:     .WORD 0xA55A3C69
    MEM_BASE: .WORD 0x0500
    MEM_MASK: .WORD 0x00FF
    MSG_BANNER:
      .ASCII "IPL 01: S/360 BLINKENLIGHTS & ALU TEST EN COURS..."
    `,
  },

  fibonacci: {
    name: "SUITE DE FIBONACCI 32-BIT",
    asm: `
      .ORG 0x0200
      LA R1, MSG_START
      SVC 2

      SR R0, R0
      SR R1, R1           ; F(0) = 0
      LA R2, 1            ; F(1) = 1
      LA R6, 40           ; 40 termes (F0 .. F39)
      LA R7, 0x0400       ; Stockage mémoire cœur à partir de $0400

    FIB_LOOP:
      ST  R1, 0(R7)
      LA  R7, 4(R7)
      SVC 1               ; Affiche R1 sur console 1052
      LR  R3, R1
      AR  R3, R2          ; R3 = F(n) + F(n+1)
      LR  R1, R2
      LR  R2, R3
      BCT R6, FIB_LOOP

      LA  R1, MSG_END
      SVC 2
      SVC 3               ; Passage en état WAIT

      .ORG 0x0360
    MSG_START:
      .ASCII "IPL 02: CALCUL FIBONACCI F(0)..F(39) EN MEMOIRE $0400"
    MSG_END:
      .ASCII "EOJ: 40 TERMES STOCKES EN MEMOIRE COEUR. CPU EN WAIT."
    `,
  },

  primes: {
    name: "NOMBRES PREMIERS (DIVISION DR)",
    asm: `
      .ORG 0x0200
      LA R1, MSG_START
      SVC 2

      SR R0, R0
      LA R7, 0x0500
      LA R1, 2            ; 2 est le premier nombre premier
      ST R1, 0(R7)
      LA R7, 4(R7)
      SVC 1

      LA R1, 3            ; Candidat N = 3
      LA R8, 199          ; Borne supérieure

    CAND_LOOP:
      LA R2, 2            ; Diviseur D = 2
    DIV_LOOP:
      SR R4, R4           ; Paire 64-bit (R4, R5) = N
      LR R5, R1
      DR R4, R2           ; R4 = reste, R5 = quotient
      CR R4, R0
      BE NOT_PRIME        ; Reste == 0 -> composé
      CR R2, R5
      BH IS_PRIME         ; D > N/D -> premier !
      LA R2, 1(R2)
      B  DIV_LOOP

    IS_PRIME:
      ST  R1, 0(R7)
      LA  R7, 4(R7)
      SVC 1

    NOT_PRIME:
      LA R1, 2(R1)        ; Candidat impair suivant
      CR R1, R8
      BLE CAND_LOOP

      LA R1, MSG_END
      SVC 2
      SVC 3

      .ORG 0x0360
    MSG_START:
      .ASCII "IPL 03: RECHERCHE DES NOMBRES PREMIERS < 200 (OPCODE DR)"
    MSG_END:
      .ASCII "EOJ: NOMBRES PREMIERS STOCKES EN $0500. CPU EN WAIT."
    `,
  },

  factorial: {
    name: "FACTORIELLES 1! A 12! (MULTIPLICATION MR)",
    asm: `
      .ORG 0x0200
      LA R1, MSG_START
      SVC 2

      LA R5, 1            ; Résultat cumulé (registre impair pour MR)
      LA R2, 1            ; Compteur n = 1
      LA R3, 12           ; Max = 12! (479 001 600)
      LA R7, 0x0600       ; Stockage mémoire cœur

    FACT_LOOP:
      MR  R4, R2          ; (R4, R5) = R5 * R2
      LR  R1, R5
      ST  R1, 0(R7)
      LA  R7, 4(R7)
      SVC 1
      LA  R2, 1(R2)
      CR  R2, R3
      BLE FACT_LOOP

      LA  R1, MSG_END
      SVC 2
      SVC 3

      .ORG 0x0360
    MSG_START:
      .ASCII "IPL 04: CALCUL DES FACTORIELLES 1! .. 12! (OPCODE MR)"
    MSG_END:
      .ASCII "EOJ: 12! = 479001600 STOCKE EN $0600. CPU EN WAIT."
    `,
  },
};

// ===== PROCESSEUR IBM SYSTEM/360 =====
class System360CPU {
  constructor(onConsolePrint) {
    this.ram = new Uint8Array(65536); // 64 KB Core Memory
    this.regs = new Int32Array(16);
    this.onConsolePrint = onConsolePrint || (() => {});
    this.reset();
  }

  reset() {
    this.regs.fill(0);
    // PSW 64-bit : [High 32 bits: Mask(8)|Key(4)|AMWP(4)|IntCode(16)]
    //              [Low  32 bits: ILC(2)|CC(2)|ProgMask(4)|IC(24)]
    this.pswHigh = 0xff000000 >>> 0;
    this.pswLow  = 0x00000200 >>> 0;

    // Registres matériels internes exposés sur le panneau 276 lampes
    this.sar = 0x00000200 >>> 0;
    this.sdr = 0x00000000 >>> 0;
    this.ir  = 0x00000000 >>> 0;
    this.alu = 0x00000000 >>> 0;

    this.lastRegIdx = 0;
    this.cycles = 0;

    this.status = {
      power: true,
      system: false,
      manual: true,
      wait: false,
      load: false,
      check: false,
      prog: false,
      prot: false,
      mach: false,
      test: false,
      ch1: false,
      ch2: false,
      ch3: false,
      read: false,
      write: false,
      fetch: false,
      exec: false,
      supv: true,
      prob: false,
      parity: true,
    };
  }

  getIC() {
    return this.pswLow & 0x00ffffff;
  }

  setIC(addr) {
    this.pswLow = ((this.pswLow & 0xff000000) | (addr & 0x00ffffff)) >>> 0;
  }

  getCC() {
    return (this.pswLow >>> 28) & 0x03;
  }

  setCC(cc) {
    this.pswLow = ((this.pswLow & 0xcfffffff) | ((cc & 0x03) << 28)) >>> 0;
  }

  setILC(ilc) {
    this.pswLow = ((this.pswLow & 0x3fffffff) | ((ilc & 0x03) << 30)) >>> 0;
  }

  setWait(flag) {
    this.status.wait = flag;
    if (flag) this.pswHigh = (this.pswHigh | 0x00020000) >>> 0;
    else this.pswHigh = (this.pswHigh & ~0x00020000) >>> 0;
  }

  readByte(addr) {
    const a = addr & 0xffff;
    this.sar = a >>> 0;
    this.status.read = true;
    return this.ram[a];
  }

  writeByte(addr, val) {
    const a = addr & 0xffff;
    this.sar = a >>> 0;
    this.ram[a] = val & 0xff;
    this.status.write = true;
  }

  readWord(addr) {
    const a = addr & 0xfffc;
    this.sar = a >>> 0;
    const val = (
      (this.ram[a] << 24) |
      (this.ram[a + 1] << 16) |
      (this.ram[a + 2] << 8) |
      this.ram[a + 3]
    ) >>> 0;
    this.sdr = val;
    this.status.read = true;
    return val;
  }

  writeWord(addr, val) {
    const a = addr & 0xfffc;
    const v = val >>> 0;
    this.sar = a >>> 0;
    this.sdr = v;
    this.ram[a]     = (v >>> 24) & 0xff;
    this.ram[a + 1] = (v >>> 16) & 0xff;
    this.ram[a + 2] = (v >>> 8)  & 0xff;
    this.ram[a + 3] =  v         & 0xff;
    this.status.write = true;
  }

  readHalf(addr) {
    const a = addr & 0xfffe;
    this.sar = a >>> 0;
    this.status.read = true;
    return ((this.ram[a] << 8) | this.ram[a + 1]) >>> 0;
  }

  loadProgram(progKey) {
    const prog = S360_PROGRAMS[progKey];
    if (!prog) return;
    this.ram.fill(0);
    this.reset();
    this.status.load = true;
    this.status.ch1 = true;

    const bytes = assembleS360(prog.asm);
    for (const [addr, val] of bytes.entries()) {
      this.ram[addr & 0xffff] = val;
    }

    this.setIC(0x0200);
    this.sar = 0x0200;
    this.sdr = this.readWord(0x0200);
    this.onConsolePrint(`*** IPL LOADED: ${prog.name} ($0200) ***`);
  }

  setArithCC(res32, overflow = false) {
    if (overflow) this.setCC(3);
    else if (res32 === 0) this.setCC(0);
    else if (res32 < 0) this.setCC(1);
    else this.setCC(2);
  }

  setCompareCC(a, b) {
    if (a === b) this.setCC(0);
    else if (a < b) this.setCC(1);
    else this.setCC(2);
  }

  effectiveAddr(x2, b2, d2) {
    let ea = d2 & 0x0fff;
    if (x2 !== 0) ea += this.regs[x2] >>> 0;
    if (b2 !== 0) ea += this.regs[b2] >>> 0;
    return ea & 0x00ffffff;
  }

  readAsciiZ(addr) {
    let str = "";
    for (let i = 0; i < 120; i++) {
      const b = this.ram[(addr + i) & 0xffff];
      if (b === 0) break;
      str += String.fromCharCode(b);
    }
    return str;
  }

  step() {
    if (this.status.wait) return null;

    // Reset des voyants transitoires de cycle
    this.status.read = false;
    this.status.write = false;
    this.status.load = false;
    this.status.ch1 = false;
    this.status.ch2 = false;
    this.status.ch3 = false;
    this.status.fetch = true;
    this.status.exec = true;

    const pc = this.getIC();
    const op = this.readByte(pc);
    const b1 = this.readByte(pc + 1);
    const r1 = (b1 >>> 4) & 0x0f;
    const r2 = b1 & 0x0f;

    // Longueur d'instruction S/360 selon les 2 bits de poids fort de l'opcode
    const top2 = op >>> 6;
    const len = top2 === 0 ? 2 : 4;
    let hw2 = 0;

    if (len === 2) {
      this.ir = ((op << 24) | (b1 << 16)) >>> 0;
      this.setILC(1);
      this.setIC(pc + 2);
    } else {
      hw2 = this.readHalf(pc + 2);
      this.ir = ((op << 24) | (b1 << 16) | hw2) >>> 0;
      this.setILC(2);
      this.setIC(pc + 4);
    }

    this.sdr = this.ir;
    const b2 = (hw2 >>> 12) & 0x0f;
    const d2 = hw2 & 0x0fff;
    let disasm = `${hex(pc, 6)}: ${hex(op, 2)} ${hex(b1, 2)}`;
    if (len === 4) disasm += ` ${hex(hw2, 4)}`;

    const writeReg = (idx, val) => {
      this.regs[idx] = val | 0;
      this.alu = val >>> 0;
      this.lastRegIdx = idx;
    };

    switch (op) {
      // ===== INSTRUCTIONS RR (2 OCTETS) =====
      case 0x0a: { // SVC
        this.status.ch2 = true;
        this.pswHigh = ((this.pswHigh & 0xffff0000) | b1) >>> 0;
        if (b1 === 1) {
          const v = this.regs[1] | 0;
          this.onConsolePrint(`  OUT R1 = ${String(v).padStart(11, " ")}   (0x${hex(v, 8)})`);
        } else if (b1 === 2) {
          const msg = this.readAsciiZ(this.regs[1] >>> 0);
          this.onConsolePrint(msg);
        } else if (b1 === 3) {
          this.setWait(true);
          this.status.system = false;
          this.status.manual = true;
        }
        disasm += `  SVC  ${b1}`;
        break;
      }

      case 0x18: // LR
        writeReg(r1, this.regs[r2]);
        disasm += `  LR   R${r1},R${r2}`;
        break;

      case 0x1a: { // AR
        const a = this.regs[r1], b = this.regs[r2];
        const sum = (a + b) | 0;
        const ovf = ((a ^ sum) & (b ^ sum) & 0x80000000) !== 0;
        writeReg(r1, sum);
        this.setArithCC(sum, ovf);
        disasm += `  AR   R${r1},R${r2}`;
        break;
      }

      case 0x1b: { // SR
        const a = this.regs[r1], b = this.regs[r2];
        const diff = (a - b) | 0;
        const ovf = ((a ^ b) & (a ^ diff) & 0x80000000) !== 0;
        writeReg(r1, diff);
        this.setArithCC(diff, ovf);
        disasm += `  SR   R${r1},R${r2}`;
        break;
      }

      case 0x19: // CR
        this.setCompareCC(this.regs[r1], this.regs[r2]);
        this.alu = (this.regs[r1] - this.regs[r2]) >>> 0;
        disasm += `  CR   R${r1},R${r2}`;
        break;

      case 0x14: { // NR
        const res = this.regs[r1] & this.regs[r2];
        writeReg(r1, res);
        this.setCC(res === 0 ? 0 : 1);
        disasm += `  NR   R${r1},R${r2}`;
        break;
      }

      case 0x16: { // OR
        const res = this.regs[r1] | this.regs[r2];
        writeReg(r1, res);
        this.setCC(res === 0 ? 0 : 1);
        disasm += `  OR   R${r1},R${r2}`;
        break;
      }

      case 0x17: { // XR
        const res = this.regs[r1] ^ this.regs[r2];
        writeReg(r1, res);
        this.setCC(res === 0 ? 0 : 1);
        disasm += `  XR   R${r1},R${r2}`;
        break;
      }

      case 0x1c: { // MR (32x32 -> 64 bits dans paire paire R1, R1+1)
        const even = r1 & 0x0e;
        const prod = BigInt(this.regs[even + 1]) * BigInt(this.regs[r2]);
        const hi = Number((prod >> 32n) & 0xffffffffn) | 0;
        const lo = Number(prod & 0xffffffffn) | 0;
        this.regs[even] = hi;
        writeReg(even + 1, lo);
        disasm += `  MR   R${even},R${r2}`;
        break;
      }

      case 0x1d: { // DR (64 / 32 -> R1=reste, R1+1=quotient)
        const even = r1 & 0x0e;
        const divisor = BigInt(this.regs[r2]);
        if (divisor === 0n) {
          this.status.prog = true;
          this.status.check = true;
          this.setWait(true);
        } else {
          const dividend = (BigInt(this.regs[even]) << 32n) | BigInt(this.regs[even + 1] >>> 0);
          const q = dividend / divisor;
          const rem = dividend % divisor;
          this.regs[even] = Number(rem & 0xffffffffn) | 0;
          writeReg(even + 1, Number(q & 0xffffffffn) | 0);
        }
        disasm += `  DR   R${even},R${r2}`;
        break;
      }

      case 0x07: { // BCR
        const cc = this.getCC();
        if (r2 !== 0 && (r1 & (8 >>> cc)) !== 0) {
          this.setIC(this.regs[r2]);
        }
        disasm += `  BCR  ${r1},R${r2}`;
        break;
      }

      case 0x06: { // BCTR
        const next = (this.regs[r1] - 1) | 0;
        writeReg(r1, next);
        if (next !== 0 && r2 !== 0) this.setIC(this.regs[r2]);
        disasm += `  BCTR R${r1},R${r2}`;
        break;
      }

      // ===== INSTRUCTIONS RX (4 OCTETS) =====
      case 0x41: { // LA
        const ea = this.effectiveAddr(r2, b2, d2);
        writeReg(r1, ea);
        disasm += `  LA   R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x58: { // L
        const ea = this.effectiveAddr(r2, b2, d2);
        writeReg(r1, this.readWord(ea) | 0);
        disasm += `  L    R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x50: { // ST
        const ea = this.effectiveAddr(r2, b2, d2);
        this.writeWord(ea, this.regs[r1]);
        this.alu = this.regs[r1] >>> 0;
        this.status.ch3 = true;
        disasm += `  ST   R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x5a: { // A
        const ea = this.effectiveAddr(r2, b2, d2);
        const a = this.regs[r1], b = this.readWord(ea) | 0;
        const sum = (a + b) | 0;
        const ovf = ((a ^ sum) & (b ^ sum) & 0x80000000) !== 0;
        writeReg(r1, sum);
        this.setArithCC(sum, ovf);
        disasm += `  A    R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x5b: { // S
        const ea = this.effectiveAddr(r2, b2, d2);
        const a = this.regs[r1], b = this.readWord(ea) | 0;
        const diff = (a - b) | 0;
        const ovf = ((a ^ b) & (a ^ diff) & 0x80000000) !== 0;
        writeReg(r1, diff);
        this.setArithCC(diff, ovf);
        disasm += `  S    R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x59: { // C
        const ea = this.effectiveAddr(r2, b2, d2);
        const b = this.readWord(ea) | 0;
        this.setCompareCC(this.regs[r1], b);
        this.alu = (this.regs[r1] - b) >>> 0;
        disasm += `  C    R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x54: { // N
        const ea = this.effectiveAddr(r2, b2, d2);
        const res = this.regs[r1] & (this.readWord(ea) | 0);
        writeReg(r1, res);
        this.setCC(res === 0 ? 0 : 1);
        disasm += `  N    R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x56: { // O
        const ea = this.effectiveAddr(r2, b2, d2);
        const res = this.regs[r1] | (this.readWord(ea) | 0);
        writeReg(r1, res);
        this.setCC(res === 0 ? 0 : 1);
        disasm += `  O    R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x57: { // X
        const ea = this.effectiveAddr(r2, b2, d2);
        const res = this.regs[r1] ^ (this.readWord(ea) | 0);
        writeReg(r1, res);
        this.setCC(res === 0 ? 0 : 1);
        disasm += `  X    R${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x47: { // BC
        const ea = this.effectiveAddr(r2, b2, d2);
        const cc = this.getCC();
        if ((r1 & (8 >>> cc)) !== 0) {
          this.setIC(ea);
        }
        disasm += `  BC   ${r1},0x${hex(ea, 4)}`;
        break;
      }

      case 0x46: { // BCT
        const ea = this.effectiveAddr(r2, b2, d2);
        const next = (this.regs[r1] - 1) | 0;
        writeReg(r1, next);
        if (next !== 0) this.setIC(ea);
        disasm += `  BCT  R${r1},0x${hex(ea, 4)}`;
        break;
      }

      // ===== DÉCALAGES RS (4 OCTETS) =====
      case 0x88: { // SRL
        const sh = this.effectiveAddr(0, b2, d2) & 0x3f;
        const res = sh >= 32 ? 0 : ((this.regs[r1] >>> sh) >>> 0);
        writeReg(r1, res | 0);
        disasm += `  SRL  R${r1},${sh}`;
        break;
      }

      case 0x89: { // SLL
        const sh = this.effectiveAddr(0, b2, d2) & 0x3f;
        const res = sh >= 32 ? 0 : ((this.regs[r1] << sh) >>> 0);
        writeReg(r1, res | 0);
        disasm += `  SLL  R${r1},${sh}`;
        break;
      }

      case 0x8a: { // SRA
        const sh = this.effectiveAddr(0, b2, d2) & 0x3f;
        const res = sh >= 32 ? (this.regs[r1] < 0 ? -1 : 0) : (this.regs[r1] >> sh);
        writeReg(r1, res);
        this.setArithCC(res, false);
        disasm += `  SRA  R${r1},${sh}`;
        break;
      }

      case 0x8b: { // SLA
        const sh = this.effectiveAddr(0, b2, d2) & 0x3f;
        const res = sh >= 31 ? 0 : ((this.regs[r1] << sh) | 0);
        writeReg(r1, res);
        this.setArithCC(res, false);
        disasm += `  SLA  R${r1},${sh}`;
        break;
      }

      default:
        this.status.prog = true;
        this.status.check = true;
        this.setWait(true);
        disasm += `  ???  OP=${hex(op, 2)}`;
        break;
    }

    this.cycles++;
    return disasm;
  }
}