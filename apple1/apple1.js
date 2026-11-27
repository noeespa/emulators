// ===== MINI-ASSEMBLEUR 6502 INTERNE (2 PASSES) =====
const ASM_OPS = {
  LDA: { IMM: 0xa9, ZP: 0xa5, ZPX: 0xb5, ABS: 0xad, ABX: 0xbd, ABY: 0xb9, IZX: 0xa1, IZY: 0xb1 },
  LDX: { IMM: 0xa2, ZP: 0xa6, ZPY: 0xb6, ABS: 0xae, ABY: 0xbe },
  LDY: { IMM: 0xa0, ZP: 0xa4, ZPX: 0xb4, ABS: 0xac, ABX: 0xbc },
  STA: { ZP: 0x85, ZPX: 0x95, ABS: 0x8d, ABX: 0x9d, ABY: 0x99, IZX: 0x81, IZY: 0x91 },
  STX: { ZP: 0x86, ZPY: 0x96, ABS: 0x8e },
  STY: { ZP: 0x84, ZPX: 0x94, ABS: 0x8c },
  ADC: { IMM: 0x69, ZP: 0x65, ZPX: 0x75, ABS: 0x6d, ABX: 0x7d, ABY: 0x79, IZX: 0x61, IZY: 0x71 },
  SBC: { IMM: 0xe9, ZP: 0xe5, ZPX: 0xf5, ABS: 0xed, ABX: 0xfd, ABY: 0xf9, IZX: 0xe1, IZY: 0xf1 },
  CMP: { IMM: 0xc9, ZP: 0xc5, ZPX: 0xd5, ABS: 0xcd, ABX: 0xdd, ABY: 0xd9, IZX: 0xc1, IZY: 0xd1 },
  CPX: { IMM: 0xe0, ZP: 0xe4, ABS: 0xec },
  CPY: { IMM: 0xc0, ZP: 0xc4, ABS: 0xcc },
  AND: { IMM: 0x29, ZP: 0x25, ZPX: 0x35, ABS: 0x2d, ABX: 0x3d, ABY: 0x39, IZX: 0x21, IZY: 0x31 },
  ORA: { IMM: 0x09, ZP: 0x05, ZPX: 0x15, ABS: 0x0d, ABX: 0x1d, ABY: 0x19, IZX: 0x01, IZY: 0x11 },
  EOR: { IMM: 0x49, ZP: 0x45, ZPX: 0x55, ABS: 0x4d, ABX: 0x5d, ABY: 0x59, IZX: 0x41, IZY: 0x51 },
  BIT: { ZP: 0x24, ABS: 0x2c },
  INC: { ZP: 0xe6, ZPX: 0xf6, ABS: 0xee, ABX: 0xfe },
  DEC: { ZP: 0xc6, ZPX: 0xd6, ABS: 0xce, ABX: 0xde },
  ASL: { ACC: 0x0a, ZP: 0x06, ZPX: 0x16, ABS: 0x0e, ABX: 0x1e },
  LSR: { ACC: 0x4a, ZP: 0x46, ZPX: 0x56, ABS: 0x4e, ABX: 0x5e },
  ROL: { ACC: 0x2a, ZP: 0x26, ZPX: 0x36, ABS: 0x2e, ABX: 0x3e },
  ROR: { ACC: 0x6a, ZP: 0x66, ZPX: 0x76, ABS: 0x6e, ABX: 0x7e },
  JMP: { ABS: 0x4c, IND: 0x6c },
  JSR: { ABS: 0x20 },
  BPL: { REL: 0x10 }, BMI: { REL: 0x30 }, BVC: { REL: 0x50 }, BVS: { REL: 0x70 },
  BCC: { REL: 0x90 }, BCS: { REL: 0xb0 }, BNE: { REL: 0xd0 }, BEQ: { REL: 0xf0 },
  TAX: { IMP: 0xaa }, TAY: { IMP: 0xa8 }, TXA: { IMP: 0x8a }, TYA: { IMP: 0x98 },
  TSX: { IMP: 0xba }, TXS: { IMP: 0x9a }, PHA: { IMP: 0x48 }, PHP: { IMP: 0x08 },
  PLA: { IMP: 0x68 }, PLP: { IMP: 0x28 }, INX: { IMP: 0xe8 }, INY: { IMP: 0xc8 },
  DEX: { IMP: 0xca }, DEY: { IMP: 0x88 }, RTS: { IMP: 0x60 }, RTI: { IMP: 0x40 },
  BRK: { IMP: 0x00 }, CLC: { IMP: 0x18 }, SEC: { IMP: 0x38 }, CLI: { IMP: 0x58 },
  SEI: { IMP: 0x78 }, CLV: { IMP: 0xb8 }, CLD: { IMP: 0xd8 }, SED: { IMP: 0xf8 },
  NOP: { IMP: 0xea },
};

function assemble6502(source) {
  const labels = {};
  const lines = source.split("\n");

  const isZpLiteral = (s) => /^\$[0-9A-Fa-f]{1,2}$/.test(s.trim());
  const parseExpr = (expr, pass) => {
    const t = expr.trim();
    if (t.startsWith("$")) return parseInt(t.slice(1), 16);
    if (/^\d+$/.test(t)) return parseInt(t, 10);
    if (labels[t] !== undefined) return labels[t];
    if (pass === 2) throw new Error("Label inconnu : " + t);
    return 0;
  };

  const output = new Map();

  for (let pass = 1; pass <= 2; pass++) {
    let pc = 0x0300;

    for (const rawLine of lines) {
      let line = rawLine.replace(/;.*$/, "").trim();
      if (!line) continue;

      const qIdx = line.indexOf('"');
      const cIdx = line.indexOf(":");
      if (cIdx !== -1 && (qIdx === -1 || cIdx < qIdx)) {
        const lbl = line.slice(0, cIdx).trim();
        if (pass === 1) labels[lbl] = pc;
        line = line.slice(cIdx + 1).trim();
        if (!line) continue;
      }

      if (line.startsWith(".ORG")) {
        pc = parseExpr(line.slice(4), pass);
        continue;
      }

      if (line.startsWith(".BYTE")) {
        const parts = line.slice(5).split(",");
        for (const p of parts) {
          if (pass === 2) output.set(pc, parseExpr(p, pass) & 0xff);
          pc++;
        }
        continue;
      }

      if (line.startsWith(".WORD")) {
        const val = parseExpr(line.slice(5), pass);
        if (pass === 2) {
          output.set(pc, val & 0xff);
          output.set(pc + 1, (val >> 8) & 0xff);
        }
        pc += 2;
        continue;
      }

      if (line.startsWith(".A1STR")) {
        const m = line.match(/"(.*)"/);
        if (m) {
          const str = m[1].replace(/\\r/g, "\r");
          for (let i = 0; i < str.length; i++) {
            if (pass === 2) output.set(pc, (str.charCodeAt(i) & 0x7f) | 0x80);
            pc++;
          }
        }
        continue;
      }

      const match = line.match(/^([A-Z]{3})(?:\s+(.*))?$/i);
      if (!match) throw new Error("Syntaxe ASM invalide : " + line);

      const mnem = match[1].toUpperCase();
      const opStr = (match[2] || "").trim();
      const table = ASM_OPS[mnem];
      if (!table) throw new Error("Instruction inconnue : " + mnem);

      let mode = "IMP";
      let arg = "";

      if (!opStr) {
        mode = table.IMP !== undefined ? "IMP" : "ACC";
      } else if (opStr.toUpperCase() === "A" && table.ACC !== undefined) {
        mode = "ACC";
      } else if (table.REL !== undefined) {
        mode = "REL";
        arg = opStr;
      } else if (opStr.startsWith("#")) {
        mode = "IMM";
        arg = opStr.slice(1);
      } else if (/^\(.+,X\)$/i.test(opStr)) {
        mode = "IZX";
        arg = opStr.slice(1, -3);
      } else if (/^\(.+\),Y$/i.test(opStr)) {
        mode = "IZY";
        arg = opStr.slice(1, -3);
      } else if (/^\(.+\)$/.test(opStr)) {
        mode = "IND";
        arg = opStr.slice(1, -1);
      } else if (/^.+,[XY]$/i.test(opStr)) {
        const reg = opStr.slice(-1).toUpperCase();
        arg = opStr.slice(0, -2).trim();
        const zpMode = "ZP" + reg;
        mode = isZpLiteral(arg) && table[zpMode] !== undefined ? zpMode : "AB" + reg;
      } else {
        arg = opStr;
        mode = isZpLiteral(arg) && table.ZP !== undefined ? "ZP" : "ABS";
      }

      const opcode = table[mode];
      if (opcode === undefined) throw new Error(`Mode ${mode} invalide pour ${mnem} (${line})`);

      if (pass === 2) output.set(pc, opcode);
      pc++;

      if (mode === "IMP" || mode === "ACC") continue;

      if (mode === "REL") {
        if (pass === 2) {
          const target = parseExpr(arg, pass);
          const off = target - (pc + 1);
          if (off < -128 || off > 127) {
            throw new Error(`Branchement hors limites (${off}) sur : ${line}`);
          }
          output.set(pc, off & 0xff);
        }
        pc++;
      } else if (["IMM", "ZP", "ZPX", "ZPY", "IZX", "IZY"].includes(mode)) {
        if (pass === 2) output.set(pc, parseExpr(arg, pass) & 0xff);
        pc++;
      } else {
        if (pass === 2) {
          const val = parseExpr(arg, pass);
          output.set(pc, val & 0xff);
          output.set(pc + 1, (val >> 8) & 0xff);
        }
        pc += 2;
      }
    }
  }

  return output;
}

// ===== ROM MONITEUR COMPATIBLE APPLE I ($FD00-$FFFF) =====
// Points d'entrée standards conservés :
//   $FF00 : RESET / Retour Moniteur
//   $FFDC : PRBYTE
//   $FFE5 : PRHEX
//   $FFEF : ECHO
const MONITOR_ROM_ASM = `
  .ORG $FD00

RESET:
  CLD
  CLI
  LDX #$FF
  TXS
  LDA #$A7
  STA $D011
  STA $D013

ESCAPE:
  LDA #$DC        ; '\\' | $80
  JSR ECHO

GETLINE:
  LDA #$8D        ; CR
  JSR ECHO
  LDY #$00

NEXTCHAR:
  LDA $D011
  BPL NEXTCHAR
  LDA $D010
  STA $0200,Y
  JSR ECHO
  CMP #$9B        ; ESC
  BEQ ESCAPE
  CMP #$DF        ; '_' (Rubout Apple I)
  BEQ BACKSPACE
  CMP #$88        ; Backspace
  BEQ BACKSPACE
  CMP #$8D        ; CR
  BEQ PARSE_START
  INY
  BPL NEXTCHAR
  BMI ESCAPE

BACKSPACE:
  DEY
  BMI ESCAPE
  JMP NEXTCHAR

PARSE_START:
  LDY #$FF
  LDA #$00
  STA $2B         ; MODE = 0 (XAM)

NEXTITEM:
  INY
  LDA $0200,Y
  CMP #$8D
  BNE NOT_CR
  JMP GETLINE
NOT_CR:
  CMP #$AE        ; '.'
  BCC NEXTITEM
  BEQ SETBLOCK
  CMP #$BA        ; ':'
  BEQ SETSTOR
  CMP #$D2        ; 'R'
  BEQ RUNPROG

  LDA #$00
  STA $28
  STA $29
  STY $2A

NEXTHEX:
  LDA $0200,Y
  SEC
  SBC #$B0        ; - '0'
  BCC NOTHEX
  CMP #$0A
  BCC DIG
  CMP #$11        ; < 'A'
  BCC NOTHEX
  CMP #$17        ; > 'F'
  BCS NOTHEX
  SEC
  SBC #$07
DIG:
  ASL A
  ASL A
  ASL A
  ASL A
  LDX #$04
HEXSHIFT:
  ASL A
  ROL $28
  ROL $29
  DEX
  BNE HEXSHIFT
  INY
  BNE NEXTHEX

SETBLOCK:
  LDA #$80
  STA $2B
  JMP NEXTITEM

SETSTOR:
  LDA #$40
  STA $2B
  JMP NEXTITEM

RUNPROG:
  JMP ($0024)

NOTHEX:
  CPY $2A
  BNE HEX_OK
  JMP ESCAPE
HEX_OK:
  DEY
  BIT $2B
  BVS DO_STOR
  BMI DO_BLOCK

  LDA $28
  STA $24
  STA $26
  LDA $29
  STA $25
  STA $27
  JSR PRINT_ADDR_LINE
  JSR PRINT_XAM_BYTE
  JMP NEXTITEM

DO_STOR:
  LDA $28
  LDX #$00
  STA ($26,X)
  INC $26
  BNE STOR_DONE
  INC $27
STOR_DONE:
  JMP NEXTITEM

DO_BLOCK:
BLOCK_LOOP:
  LDA $24
  CMP $28
  LDA $25
  SBC $29
  BCS BLOCK_DONE
  INC $24
  BNE NO_INC_HI
  INC $25
NO_INC_HI:
  LDA $24
  AND #$07
  BNE SAME_LINE
  JSR PRINT_ADDR_LINE
SAME_LINE:
  JSR PRINT_XAM_BYTE
  JMP BLOCK_LOOP

BLOCK_DONE:
  LDA #$00
  STA $2B
  JMP NEXTITEM

PRINT_ADDR_LINE:
  LDA #$8D
  JSR ECHO
  LDA $25
  JSR PRBYTE
  LDA $24
  JSR PRBYTE
  LDA #$BA        ; ':'
  JSR ECHO
  RTS

PRINT_XAM_BYTE:
  LDA #$A0        ; ' '
  JSR ECHO
  LDX #$00
  LDA ($24,X)
  JSR PRBYTE
  RTS

  .ORG $FF00
  JMP RESET

  .ORG $FFDC
PRBYTE:
  PHA
  LSR A
  LSR A
  LSR A
  LSR A
  JSR PRHEX
  PLA

  .ORG $FFE5
PRHEX:
  AND #$0F
  ORA #$B0
  CMP #$BA
  BCC ECHO
  ADC #$06

  .ORG $FFEF
ECHO:
  BIT $D012
  BMI ECHO
  STA $D012
  RTS

  .ORG $FFFA
  .WORD ESCAPE    ; NMI
  .WORD RESET     ; RESET
  .WORD ESCAPE    ; IRQ / BRK
`;

// ===== CASSETTES DÉMO EN CODE MACHINE 6502 ($0300) =====
const DEMO_TAPES = {
  hello: {
    name: "Hello Apple I",
    asm: `
      .ORG $0300
      LDX #$00
    LOOP:
      LDA MSG,X
      BEQ DONE
      JSR $FFEF
      INX
      BNE LOOP
    DONE:
      JMP $FF00
    MSG:
      .A1STR "\\r========================================\\r"
      .A1STR "        APPLE COMPUTER 1 (1976)\\r"
      .A1STR "========================================\\r"
      .A1STR "CPU : MOS 6502 @ 1.023 MHZ\\r"
      .A1STR "RAM : 32 KB ($0000 - $7FFF)\\r"
      .A1STR "ROM : MONITOR COMPATIBLE ($FF00)\\r\\r"
      .A1STR "BIENVENUE DANS LES ANNEES 70 !\\r"
      .BYTE $00
    `,
  },

  ascii: {
    name: "Test ASCII 1976",
    asm: `
      .ORG $0300
      LDA #$A0
    NEXT:
      JSR $FFEF
      CLC
      ADC #$01
      CMP #$E0
      BNE NEXT
      LDA #$A0
      JMP NEXT
    `,
  },

  counter: {
    name: "Compteur Hexa",
    asm: `
      .ORG $0300
      LDA #$8D
      JSR $FFEF
      LDY #$00
    LOOP:
      TYA
      JSR $FFDC
      LDA #$A0
      JSR $FFEF
      INY
      TYA
      AND #$07
      BNE NO_NL
      LDA #$8D
      JSR $FFEF
    NO_NL:
      CPY #$40
      BNE LOOP
      JMP $FF00
    `,
  },

  guess: {
    name: "Devine le Nombre",
    asm: `
      .ORG $0300
      LDX #$00
    P_INTRO:
      LDA INTRO,X
      BEQ WAIT_KEY
      JSR $FFEF
      INX
      BNE P_INTRO

    WAIT_KEY:
      INX
      LDA $D011
      BPL WAIT_KEY
      LDA $D010

      TXA
    MOD10:
      CMP #$0A
      BCC GOT_NUM
      SEC
      SBC #$0A
      JMP MOD10
    GOT_NUM:
      ORA #$B0
      STA $00

    ASK:
      LDX #$00
    P_ASK:
      LDA PROMPT,X
      BEQ READ_TRY
      JSR $FFEF
      INX
      BNE P_ASK

    READ_TRY:
      LDA $D011
      BPL READ_TRY
      LDA $D010
      JSR $FFEF
      CMP #$9B
      BEQ EXIT_GAME
      CMP $00
      BEQ WIN
      BCC TOO_LOW

      LDX #$00
    P_HIGH:
      LDA MSG_HIGH,X
      BEQ ASK
      JSR $FFEF
      INX
      BNE P_HIGH

    TOO_LOW:
      LDX #$00
    P_LOW:
      LDA MSG_LOW,X
      BEQ ASK
      JSR $FFEF
      INX
      BNE P_LOW

    WIN:
      LDX #$00
    P_WIN:
      LDA MSG_WIN,X
      BEQ EXIT_GAME
      JSR $FFEF
      INX
      BNE P_WIN

    EXIT_GAME:
      JMP $FF00

    INTRO:
      .A1STR "\\r*** DEVINE LE CHIFFRE (0 A 9) ***\\r"
      .A1STR "APPUIE SUR UNE TOUCHE POUR DEMARRER...\\r"
      .BYTE $00
    PROMPT:
      .A1STR "\\rTON ESSAI (0-9, ESC=FIN) ? "
      .BYTE $00
    MSG_LOW:
      .A1STR "  -> PLUS GRAND !"
      .BYTE $00
    MSG_HIGH:
      .A1STR "  -> PLUS PETIT !"
      .BYTE $00
    MSG_WIN:
      .A1STR "\\r\\rBRAVO ! TU AS TROUVE LE CHIFFRE !\\r"
      .BYTE $00
    `,
  },
};

// ===== ÉCRAN CRT APPLE I (40x24 PHOSPHORE VERT) =====
class Apple1Display {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cols = 40;
    this.rows = 24;
    this.cellW = canvas.width / this.cols;
    this.cellH = canvas.height / this.rows;
    this.blink = true;
    this.clear();

    setInterval(() => {
      this.blink = !this.blink;
      this.render();
    }, 350);
  }

  clear() {
    this.screen = Array.from({ length: this.rows }, () => Array(this.cols).fill(" "));
    this.row = 0;
    this.col = 0;
    this.render();
  }

  scroll() {
    this.screen.shift();
    this.screen.push(Array(this.cols).fill(" "));
    this.row = this.rows - 1;
  }

  putChar(byte) {
    const ch = byte & 0x7f;
    if (ch === 0x0d) {
      this.col = 0;
      this.row++;
      if (this.row >= this.rows) this.scroll();
      return;
    }
    if (ch === 0x08 || ch === 0x5f) {
      if (this.col > 0) {
        this.col--;
        this.screen[this.row][this.col] = " ";
      }
      return;
    }
    if (ch < 0x20 || ch > 0x7e) return;

    const printable = String.fromCharCode(ch).toUpperCase();
    this.screen[this.row][this.col] = printable;
    this.col++;
    if (this.col >= this.cols) {
      this.col = 0;
      this.row++;
      if (this.row >= this.rows) this.scroll();
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.fillStyle = "#030a04";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.font = "bold 16px 'Courier New', monospace";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#3dff72";
    ctx.shadowColor = "rgba(61, 255, 114, 0.55)";
    ctx.shadowBlur = 5;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = this.screen[r][c];
        if (ch !== " ") {
          ctx.fillText(ch, c * this.cellW + 2, r * this.cellH + 1);
        }
      }
    }

    if (this.blink) {
      ctx.fillText("@", this.col * this.cellW + 2, this.row * this.cellH + 1);
    }
    ctx.shadowBlur = 0;
  }
}

// ===== MACHINE COMPLÈTE APPLE I =====
class Apple1Machine {
  constructor(canvas) {
    this.display = new Apple1Display(canvas);
    this.ram = new Uint8Array(0x8000); // 32 KB RAM ($0000 - $7FFF)
    this.rom = new Uint8Array(0x0300); // 768 B ROM ($FD00 - $FFFF)

    this.kbdData = 0x00;
    this.kbdReady = false;
    this.keyQueue = [];
    this.dspBusyCycles = 0;
    this.turbo = false;

    this.loadMonitorRom();
    this.cpu = new CPU6502(this);
    this.cpu.reset();
  }

  loadMonitorRom() {
    const bytes = assemble6502(MONITOR_ROM_ASM);
    for (const [addr, val] of bytes.entries()) {
      if (addr >= 0xfd00 && addr <= 0xffff) {
        this.rom[addr - 0xfd00] = val;
      }
    }
  }

  read(addr) {
    if (addr < 0x8000) return this.ram[addr];
    if (addr >= 0xfd00) return this.rom[addr - 0xfd00];

    if (addr === 0xd010) {
      this.kbdReady = false;
      return this.kbdData;
    }
    if (addr === 0xd011) {
      return this.kbdReady ? 0x80 : 0x00;
    }
    if (addr === 0xd012) {
      return this.dspBusyCycles > 0 ? 0x80 : 0x00;
    }
    if (addr === 0xd013) {
      return 0x00;
    }
    return 0xff;
  }

  write(addr, val) {
    if (addr < 0x8000) {
      this.ram[addr] = val & 0xff;
      return;
    }
    if (addr === 0xd012) {
      this.display.putChar(val);
      this.dspBusyCycles = this.turbo ? 0 : 14000;
    }
  }

  enqueueKey(asciiCode) {
    this.keyQueue.push((asciiCode & 0x7f) | 0x80);
  }

  enqueueText(text) {
    for (let i = 0; i < text.length; i++) {
      let code = text.charCodeAt(i);
      if (code === 0x0a) code = 0x0d;
      if (code >= 0x61 && code <= 0x7a) code -= 0x20;
      this.enqueueKey(code);
    }
  }

  reset() {
    this.keyQueue = [];
    this.kbdReady = false;
    this.dspBusyCycles = 0;
    this.cpu.reset();
  }

  loadTapeAndRun(tapeKey) {
    const tape = DEMO_TAPES[tapeKey];
    if (!tape) return;
    const bytes = assemble6502(tape.asm);
    for (const [addr, val] of bytes.entries()) {
      if (addr < 0x8000) this.ram[addr] = val;
    }
    this.reset();
    this.enqueueText("0300R\r");
  }

  runFrame() {
    const budget = this.turbo ? 60000 : 17050;
    let spent = 0;

    while (spent < budget) {
      if (!this.kbdReady && this.keyQueue.length > 0 && this.dspBusyCycles === 0) {
        this.kbdData = this.keyQueue.shift();
        this.kbdReady = true;
      }

      const c = this.cpu.step();
      spent += c;
      if (this.dspBusyCycles > 0) {
        this.dspBusyCycles = Math.max(0, this.dspBusyCycles - c);
      }
    }

    this.display.render();
  }

  formatRegisters() {
    const hex2 = (v) => v.toString(16).toUpperCase().padStart(2, "0");
    const hex4 = (v) => v.toString(16).toUpperCase().padStart(4, "0");
    const p = this.cpu.P;
    const flags =
      (p & 0x80 ? "N" : "n") +
      (p & 0x40 ? "V" : "v") +
      "-" +
      (p & 0x10 ? "B" : "b") +
      (p & 0x08 ? "D" : "d") +
      (p & 0x04 ? "I" : "i") +
      (p & 0x02 ? "Z" : "z") +
      (p & 0x01 ? "C" : "c");
    return `PC:${hex4(this.cpu.PC)}  A:${hex2(this.cpu.A)}  X:${hex2(this.cpu.X)}  Y:${hex2(this.cpu.Y)}  SP:${hex2(this.cpu.SP)}  P:${flags}`;
  }
}

// ===== BOUCLE PRINCIPALE & INTERACTIONS =====
const canvas = document.getElementById("apple1-screen");
const cpuRegsEl = document.getElementById("cpu-regs");
const machine = new Apple1Machine(canvas);

function loop() {
  machine.runFrame();
  cpuRegsEl.textContent = machine.formatRegisters();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener("keydown", (e) => {
  if (document.activeElement.tagName === "TEXTAREA" || document.activeElement.tagName === "INPUT") {
    return;
  }

  if (e.key === "Enter") {
    e.preventDefault();
    machine.enqueueKey(0x0d);
  } else if (e.key === "Backspace") {
    e.preventDefault();
    machine.enqueueKey(0x5f);
  } else if (e.key === "Escape") {
    e.preventDefault();
    machine.enqueueKey(0x1b);
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const upper = e.key.toUpperCase();
    const code = upper.charCodeAt(0);
    if (code >= 0x20 && code <= 0x5f) {
      machine.enqueueKey(code);
    }
  }
});

document.getElementById("btn-reset").addEventListener("click", () => {
  machine.reset();
});

document.getElementById("btn-cls").addEventListener("click", () => {
  machine.display.clear();
});

document.getElementById("btn-turbo").addEventListener("click", (e) => {
  machine.turbo = !machine.turbo;
  e.target.classList.toggle("active", machine.turbo);
  e.target.textContent = machine.turbo ? "⚡ Turbo" : "⚡ 1976 (60c/s)";
});

document.querySelectorAll(".tape-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    machine.loadTapeAndRun(btn.dataset.tape);
    btn.blur();
  });
});

document.getElementById("btn-load-hex").addEventListener("click", () => {
  const input = document.getElementById("hex-input");
  const text = input.value.trim();
  if (!text) return;
  machine.enqueueText(text + "\r");
  input.blur();
});