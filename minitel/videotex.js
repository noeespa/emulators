class VideotexTerminal {
  constructor(canvas, onBell = () => {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onBell = onBell;

    this.cols = 40;
    this.rows = 25; // Ligne 0 = barre d'état, lignes 1..24 = écran
    this.cellW = canvas.width / this.cols;  // 16px
    this.cellH = canvas.height / this.rows; // 20px

    this.powered = true;
    this.colorMode = false; // false = Minitel 1B 8 niveaux de gris
    this.blinkPhase = true;
    this.cursorVisible = true;

    // Palettes Videotex (ordre officiel des niveaux de gris sur Minitel 1B)
    this.paletteColor = [
      "#000000", // 0 Noir
      "#ff3333", // 1 Rouge
      "#33ff55", // 2 Vert
      "#ffff44", // 3 Jaune
      "#4466ff", // 4 Bleu
      "#ff44ff", // 5 Magenta
      "#44ffff", // 6 Cyan
      "#ffffff", // 7 Blanc
    ];
    this.paletteMono = [
      "#000000", // 0 Noir (0%)
      "#6e6e6e", // 1 Rouge (40%)
      "#b5b5b5", // 2 Vert (70%)
      "#dadada", // 3 Jaune (85%)
      "#474747", // 4 Bleu (25%)
      "#919191", // 5 Magenta (55%)
      "#c8c8c8", // 6 Cyan (78%)
      "#f2f4f0", // 7 Blanc (100%)
    ];

    this.reset();

    setInterval(() => {
      this.blinkPhase = !this.blinkPhase;
      this.render();
    }, 500);
  }

  createEmptyCell() {
    return {
      char: " ",
      isMosaic: false,
      mosaicCode: 0x20,
      fg: 7,
      bg: 0,
      blink: false,
      invert: false,
      underline: false,
      doubleH: false,
      doubleW: false,
      disjoint: false,
      skip: false,
    };
  }

  reset() {
    this.grid = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => this.createEmptyCell())
    );
    this.row = 1;
    this.col = 0;
    this.savedCursor = null;
    this.lastChar = " ";
    this.lastWasMosaic = false;
    this.state = "NORMAL";
    this.pendingRow = 1;
    this.pendingAccent = 0;
    this.proRemaining = 0;
    this.resetAttributes();
    this.render();
  }

  resetAttributes() {
    this.attr = {
      isMosaic: false,
      fg: 7,
      bg: 0,
      blink: false,
      invert: false,
      underline: false,
      doubleH: false,
      doubleW: false,
      disjoint: false,
    };
  }

  clearScreen(includeStatus = false) {
    const startRow = includeStatus ? 0 : 1;
    for (let r = startRow; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.grid[r][c] = this.createEmptyCell();
      }
    }
    this.row = 1;
    this.col = 0;
    this.resetAttributes();
  }

  writeBytes(bytes) {
    for (let i = 0; i < bytes.length; i++) {
      this.processByte(bytes[i] & 0x7f);
    }
    this.render();
  }

  processByte(b) {
    if (this.state === "PRO") {
      this.proRemaining--;
      if (this.proRemaining <= 0) this.state = "NORMAL";
      return;
    }

    if (this.state === "CSI") {
      if (b >= 0x40 && b <= 0x7e) this.state = "NORMAL";
      return;
    }

    if (this.state === "US_ROW") {
      this.pendingRow = b >= 0x40 ? b - 0x40 : 1;
      this.state = "US_COL";
      return;
    }

    if (this.state === "US_COL") {
      const targetRow = Math.max(0, Math.min(this.rows - 1, this.pendingRow));
      const targetCol = Math.max(0, Math.min(this.cols - 1, b >= 0x41 ? b - 0x41 : 0));
      if (targetRow === 0 && this.row !== 0) {
        this.savedCursor = { row: this.row, col: this.col, attr: { ...this.attr } };
      }
      this.row = targetRow;
      this.col = targetCol;
      this.resetAttributes();
      this.state = "NORMAL";
      return;
    }

    if (this.state === "REP") {
      const count = Math.max(0, b - 0x40);
      for (let i = 0; i < count; i++) {
        this.putSymbol(this.lastChar, this.lastWasMosaic);
      }
      this.state = "NORMAL";
      return;
    }

    if (this.state === "SS2") {
      if ([0x41, 0x42, 0x43, 0x48, 0x4b].includes(b)) {
        this.pendingAccent = b;
        this.state = "SS2_ACCENT";
        return;
      }
      const special = {
        0x23: "£",
        0x24: "$",
        0x27: "§",
        0x2c: "←",
        0x2d: "↑",
        0x2e: "→",
        0x2f: "↓",
        0x30: "°",
        0x31: "±",
        0x32: "²",
        0x33: "³",
        0x38: "÷",
        0x3c: "¼",
        0x3d: "½",
        0x3e: "¾",
        0x6a: "Œ",
        0x7a: "œ",
        0x7b: "ß",
      };
      this.putSymbol(special[b] || " ", false);
      this.state = "NORMAL";
      return;
    }

    if (this.state === "SS2_ACCENT") {
      const base = String.fromCharCode(b);
      const map = {
        0x41: { a: "à", e: "è", u: "ù", A: "À", E: "È", U: "Ù" },
        0x42: { e: "é", E: "É" },
        0x43: { a: "â", e: "ê", i: "î", o: "ô", u: "û" },
        0x48: { a: "ä", e: "ë", i: "ï", o: "ö", u: "ü" },
        0x4b: { c: "ç", C: "Ç" },
      };
      const ch = (map[this.pendingAccent] && map[this.pendingAccent][base]) || base;
      this.putSymbol(ch, false);
      this.state = "NORMAL";
      return;
    }

    if (this.state === "ESC") {
      this.state = "NORMAL";
      if (b >= 0x40 && b <= 0x47) {
        this.attr.fg = b - 0x40;
      } else if (b >= 0x50 && b <= 0x57) {
        this.attr.bg = b - 0x50;
      } else if (b === 0x48) {
        this.attr.blink = true;
      } else if (b === 0x49) {
        this.attr.blink = false;
      } else if (b === 0x4c) {
        this.attr.doubleH = false;
        this.attr.doubleW = false;
      } else if (b === 0x4d) {
        this.attr.doubleH = true;
        this.attr.doubleW = false;
      } else if (b === 0x4e) {
        this.attr.doubleH = false;
        this.attr.doubleW = true;
      } else if (b === 0x4f) {
        this.attr.doubleH = true;
        this.attr.doubleW = true;
      } else if (b === 0x59) {
        this.attr.disjoint = true;
      } else if (b === 0x5a) {
        this.attr.disjoint = false;
      } else if (b === 0x5c) {
        this.attr.invert = false;
      } else if (b === 0x5d) {
        this.attr.invert = true;
      } else if (b === 0x5e) {
        this.attr.underline = false;
      } else if (b === 0x5f) {
        this.attr.underline = true;
      } else if (b === 0x39 || b === 0x3a || b === 0x3b) {
        this.state = "PRO";
        this.proRemaining = b - 0x38;
      } else if (b === 0x5b) {
        this.state = "CSI";
      }
      return;
    }

    // Mode NORMAL : codes de contrôle C0
    if (b < 0x20) {
      switch (b) {
        case 0x07: // BEL
          this.onBell();
          break;
        case 0x08: // BS
          if (this.col > 0) this.col--;
          else if (this.row > 1) {
            this.row--;
            this.col = this.cols - 1;
          }
          break;
        case 0x09: // HT
          this.advanceCursor();
          break;
        case 0x0a: // LF
          if (this.row === 0 && this.savedCursor) {
            this.row = this.savedCursor.row;
            this.col = this.savedCursor.col;
            this.attr = { ...this.savedCursor.attr };
            this.savedCursor = null;
          } else if (this.row < this.rows - 1) {
            this.row++;
          } else {
            this.row = 1;
          }
          break;
        case 0x0b: // VT
          if (this.row > 1) this.row--;
          break;
        case 0x0c: // FF
          this.clearScreen(false);
          break;
        case 0x0d: // CR
          this.col = 0;
          break;
        case 0x0e: // SO (semi-graphique G1)
          this.attr.isMosaic = true;
          break;
        case 0x0f: // SI (alphanumérique G0)
          this.attr.isMosaic = false;
          break;
        case 0x11: // CON
          this.cursorVisible = true;
          break;
        case 0x12: // REP
          this.state = "REP";
          break;
        case 0x14: // COFF
          this.cursorVisible = false;
          break;
        case 0x18: // CAN (efface fin de ligne)
          for (let c = this.col; c < this.cols; c++) {
            this.grid[this.row][c] = {
              ...this.createEmptyCell(),
              bg: this.attr.bg,
            };
          }
          break;
        case 0x19: // SS2 (accents / symboles)
          this.state = "SS2";
          break;
        case 0x1b: // ESC
          this.state = "ESC";
          break;
        case 0x1e: // RS (Home)
          this.row = 1;
          this.col = 0;
          this.resetAttributes();
          break;
        case 0x1f: // US (Positionnement curseur)
          this.state = "US_ROW";
          break;
      }
      return;
    }

    // Caractères imprimables 0x20..0x7F
    if (this.attr.isMosaic && ((b >= 0x20 && b <= 0x3f) || (b >= 0x60 && b <= 0x7f))) {
      this.putSymbol(b, true);
    } else {
      this.putSymbol(String.fromCharCode(b), false);
    }
  }

  putSymbol(symbol, isMosaic) {
    this.lastChar = symbol;
    this.lastWasMosaic = isMosaic;

    const cell = {
      char: isMosaic ? " " : symbol,
      isMosaic,
      mosaicCode: isMosaic ? symbol : 0x20,
      fg: this.attr.fg,
      bg: this.attr.bg,
      blink: this.attr.blink,
      invert: this.attr.invert,
      underline: this.attr.underline,
      doubleH: this.attr.doubleH && !isMosaic && this.row > 1,
      doubleW: this.attr.doubleW && !isMosaic,
      disjoint: this.attr.disjoint,
      skip: false,
    };

    this.grid[this.row][this.col] = cell;

    // Efface la cellule de droite si double largeur
    if (cell.doubleW && this.col + 1 < this.cols) {
      this.grid[this.row][this.col + 1] = { ...cell, skip: true };
    }

    // Marque la cellule du dessus si double hauteur
    if (cell.doubleH && this.row > 1) {
      this.grid[this.row - 1][this.col] = { ...cell, skip: true };
      if (cell.doubleW && this.col + 1 < this.cols) {
        this.grid[this.row - 1][this.col + 1] = { ...cell, skip: true };
      }
    }

    this.advanceCursor(cell.doubleW ? 2 : 1);
  }

  advanceCursor(step = 1) {
    this.col += step;
    if (this.col >= this.cols) {
      this.col = 0;
      if (this.row === 0) {
        this.col = this.cols - 1;
      } else if (this.row < this.rows - 1) {
        this.row++;
      } else {
        this.row = 1;
      }
    }
  }

  getColor(index) {
    const pal = this.colorMode ? this.paletteColor : this.paletteMono;
    return pal[index] || pal[7];
  }

  drawMosaic(code, x, y, w, h, fg, bg, disjoint) {
    const ctx = this.ctx;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    const bits = [
      { mask: 0x01, cx: 0, cy: 0 },
      { mask: 0x02, cx: 1, cy: 0 },
      { mask: 0x04, cx: 0, cy: 1 },
      { mask: 0x08, cx: 1, cy: 1 },
      { mask: 0x10, cx: 0, cy: 2 },
      { mask: 0x40, cx: 1, cy: 2 },
    ];

    const subW = w / 2;
    const subH = h / 3;
    const gap = disjoint ? 1.5 : 0;

    ctx.fillStyle = fg;
    for (const bit of bits) {
      if (code & bit.mask) {
        ctx.fillRect(
          x + bit.cx * subW + gap,
          y + bit.cy * subH + gap,
          subW - gap * 2,
          subH - gap * 2
        );
      }
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    if (!this.powered) return;

    ctx.textBaseline = "top";
    ctx.textAlign = "left";

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (cell.skip) continue;

        const x = c * this.cellW;
        const y = r * this.cellH;
        const fg = this.getColor(cell.invert ? cell.bg : cell.fg);
        const bg = this.getColor(cell.invert ? cell.fg : cell.bg);
        const hiddenByBlink = cell.blink && !this.blinkPhase;

        if (cell.isMosaic) {
          this.drawMosaic(
            hiddenByBlink ? 0x20 : cell.mosaicCode,
            x,
            y,
            this.cellW,
            this.cellH,
            fg,
            bg,
            cell.disjoint
          );
          continue;
        }

        const drawW = cell.doubleW ? this.cellW * 2 : this.cellW;
        const drawH = cell.doubleH ? this.cellH * 2 : this.cellH;
        const drawY = cell.doubleH ? y - this.cellH : y;

        ctx.fillStyle = bg;
        ctx.fillRect(x, drawY, drawW, drawH);

        if (!hiddenByBlink) {
          ctx.save();
          ctx.translate(x, drawY);
          ctx.scale(cell.doubleW ? 2 : 1, cell.doubleH ? 2 : 1);
          ctx.fillStyle = fg;
          ctx.font = "bold 16px 'Courier New', monospace";
          ctx.fillText(cell.char, 2, 2);
          ctx.restore();

          if (cell.underline) {
            ctx.fillStyle = fg;
            ctx.fillRect(x, y + this.cellH - 2, drawW, 2);
          }
        }
      }
    }

    // Curseur clignotant
    if (this.cursorVisible && this.blinkPhase) {
      ctx.fillStyle = this.getColor(7);
      ctx.fillRect(
        this.col * this.cellW,
        this.row * this.cellH + this.cellH - 4,
        this.cellW,
        4
      );
    }
  }
}