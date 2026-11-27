class CPU6502 {
  constructor(bus) {
    this.bus = bus;
    this.A = 0;
    this.X = 0;
    this.Y = 0;
    this.SP = 0xfd;
    this.PC = 0x0000;
    this.P = 0x24; // N V 1 B D I Z C
    this.cycles = 0;
  }

  read(addr) {
    return this.bus.read(addr & 0xffff) & 0xff;
  }

  write(addr, val) {
    this.bus.write(addr & 0xffff, val & 0xff);
  }

  read16(addr) {
    const lo = this.read(addr);
    const hi = this.read((addr + 1) & 0xffff);
    return lo | (hi << 8);
  }

  push(val) {
    this.write(0x0100 | this.SP, val & 0xff);
    this.SP = (this.SP - 1) & 0xff;
  }

  pop() {
    this.SP = (this.SP + 1) & 0xff;
    return this.read(0x0100 | this.SP);
  }

  setFlag(mask, cond) {
    if (cond) this.P |= mask;
    else this.P &= ~mask;
  }

  getFlag(mask) {
    return (this.P & mask) !== 0;
  }

  setZN(val) {
    val &= 0xff;
    this.setFlag(0x02, val === 0);
    this.setFlag(0x80, (val & 0x80) !== 0);
  }

  reset() {
    this.A = 0;
    this.X = 0;
    this.Y = 0;
    this.SP = 0xfd;
    this.P = 0x24;
    this.PC = this.read16(0xfffc);
    this.cycles = 7;
  }

  nmi() {
    this.push(this.PC >> 8);
    this.push(this.PC & 0xff);
    this.push((this.P & ~0x10) | 0x20);
    this.setFlag(0x04, true);
    this.PC = this.read16(0xfffa);
  }

  imm() {
    const a = this.PC;
    this.PC = (this.PC + 1) & 0xffff;
    return a;
  }

  zp() {
    const a = this.read(this.PC);
    this.PC = (this.PC + 1) & 0xffff;
    return a;
  }

  zpx() {
    return (this.zp() + this.X) & 0xff;
  }

  zpy() {
    return (this.zp() + this.Y) & 0xff;
  }

  abs() {
    const a = this.read16(this.PC);
    this.PC = (this.PC + 2) & 0xffff;
    return a;
  }

  abx() {
    return (this.abs() + this.X) & 0xffff;
  }

  aby() {
    return (this.abs() + this.Y) & 0xffff;
  }

  ind() {
    const ptr = this.abs();
    const lo = this.read(ptr);
    const hi = this.read((ptr & 0xff00) | ((ptr + 1) & 0x00ff));
    return lo | (hi << 8);
  }

  izx() {
    const ptr = (this.zp() + this.X) & 0xff;
    return this.read(ptr) | (this.read((ptr + 1) & 0xff) << 8);
  }

  izy() {
    const ptr = this.zp();
    const base = this.read(ptr) | (this.read((ptr + 1) & 0xff) << 8);
    return (base + this.Y) & 0xffff;
  }

  branch(cond) {
    let off = this.read(this.PC);
    this.PC = (this.PC + 1) & 0xffff;
    if (cond) {
      if (off & 0x80) off -= 256;
      this.PC = (this.PC + off) & 0xffff;
      return 3;
    }
    return 2;
  }

  adc(val) {
    const c = this.getFlag(0x01) ? 1 : 0;
    if (this.getFlag(0x08)) {
      let lo = (this.A & 0x0f) + (val & 0x0f) + c;
      if (lo > 9) lo += 6;
      let hi = (this.A >> 4) + (val >> 4) + (lo > 0x0f ? 1 : 0);
      if (hi > 9) hi += 6;
      this.setFlag(0x01, hi > 0x0f);
      this.A = ((hi << 4) | (lo & 0x0f)) & 0xff;
      this.setZN(this.A);
    } else {
      const sum = this.A + val + c;
      this.setFlag(0x01, sum > 0xff);
      this.setFlag(0x40, (~(this.A ^ val) & (this.A ^ sum) & 0x80) !== 0);
      this.A = sum & 0xff;
      this.setZN(this.A);
    }
  }

  sbc(val) {
    if (this.getFlag(0x08)) {
      const borrowIn = this.getFlag(0x01) ? 0 : 1;
      let lo = (this.A & 0x0f) - (val & 0x0f) - borrowIn;
      let borrow = 0;
      if (lo < 0) {
        lo -= 6;
        borrow = 1;
      }
      let hi = (this.A >> 4) - (val >> 4) - borrow;
      if (hi < 0) {
        hi -= 6;
        this.setFlag(0x01, false);
      } else {
        this.setFlag(0x01, true);
      }
      this.A = ((hi << 4) | (lo & 0x0f)) & 0xff;
      this.setZN(this.A);
    } else {
      this.adc(val ^ 0xff);
    }
  }

  cmp(reg, val) {
    this.setFlag(0x01, reg >= val);
    this.setZN((reg - val) & 0xff);
  }

  bit(val) {
    this.setFlag(0x02, (this.A & val) === 0);
    this.setFlag(0x40, (val & 0x40) !== 0);
    this.setFlag(0x80, (val & 0x80) !== 0);
  }

  aslVal(v) {
    this.setFlag(0x01, (v & 0x80) !== 0);
    v = (v << 1) & 0xff;
    this.setZN(v);
    return v;
  }

  lsrVal(v) {
    this.setFlag(0x01, (v & 0x01) !== 0);
    v = (v >> 1) & 0xff;
    this.setZN(v);
    return v;
  }

  rolVal(v) {
    const oldC = this.getFlag(0x01) ? 1 : 0;
    this.setFlag(0x01, (v & 0x80) !== 0);
    v = ((v << 1) | oldC) & 0xff;
    this.setZN(v);
    return v;
  }

  rorVal(v) {
    const oldC = this.getFlag(0x01) ? 0x80 : 0;
    this.setFlag(0x01, (v & 0x01) !== 0);
    v = ((v >> 1) | oldC) & 0xff;
    this.setZN(v);
    return v;
  }

  step() {
    const op = this.read(this.PC);
    this.PC = (this.PC + 1) & 0xffff;
    let a = 0;
    let v = 0;

    switch (op) {
      case 0xa9: this.A = this.read(this.imm()); this.setZN(this.A); return 2;
      case 0xa5: this.A = this.read(this.zp());  this.setZN(this.A); return 3;
      case 0xb5: this.A = this.read(this.zpx()); this.setZN(this.A); return 4;
      case 0xad: this.A = this.read(this.abs()); this.setZN(this.A); return 4;
      case 0xbd: this.A = this.read(this.abx()); this.setZN(this.A); return 4;
      case 0xb9: this.A = this.read(this.aby()); this.setZN(this.A); return 4;
      case 0xa1: this.A = this.read(this.izx()); this.setZN(this.A); return 6;
      case 0xb1: this.A = this.read(this.izy()); this.setZN(this.A); return 5;

      case 0xa2: this.X = this.read(this.imm()); this.setZN(this.X); return 2;
      case 0xa6: this.X = this.read(this.zp());  this.setZN(this.X); return 3;
      case 0xb6: this.X = this.read(this.zpy()); this.setZN(this.X); return 4;
      case 0xae: this.X = this.read(this.abs()); this.setZN(this.X); return 4;
      case 0xbe: this.X = this.read(this.aby()); this.setZN(this.X); return 4;

      case 0xa0: this.Y = this.read(this.imm()); this.setZN(this.Y); return 2;
      case 0xa4: this.Y = this.read(this.zp());  this.setZN(this.Y); return 3;
      case 0xb4: this.Y = this.read(this.zpx()); this.setZN(this.Y); return 4;
      case 0xac: this.Y = this.read(this.abs()); this.setZN(this.Y); return 4;
      case 0xbc: this.Y = this.read(this.abx()); this.setZN(this.Y); return 4;

      case 0x85: this.write(this.zp(),  this.A); return 3;
      case 0x95: this.write(this.zpx(), this.A); return 4;
      case 0x8d: this.write(this.abs(), this.A); return 4;
      case 0x9d: this.write(this.abx(), this.A); return 5;
      case 0x99: this.write(this.aby(), this.A); return 5;
      case 0x81: this.write(this.izx(), this.A); return 6;
      case 0x91: this.write(this.izy(), this.A); return 6;

      case 0x86: this.write(this.zp(),  this.X); return 3;
      case 0x96: this.write(this.zpy(), this.X); return 4;
      case 0x8e: this.write(this.abs(), this.X); return 4;

      case 0x84: this.write(this.zp(),  this.Y); return 3;
      case 0x94: this.write(this.zpx(), this.Y); return 4;
      case 0x8c: this.write(this.abs(), this.Y); return 4;

      case 0xaa: this.X = this.A; this.setZN(this.X); return 2;
      case 0xa8: this.Y = this.A; this.setZN(this.Y); return 2;
      case 0x8a: this.A = this.X; this.setZN(this.A); return 2;
      case 0x98: this.A = this.Y; this.setZN(this.A); return 2;
      case 0xba: this.X = this.SP; this.setZN(this.X); return 2;
      case 0x9a: this.SP = this.X; return 2;

      case 0x48: this.push(this.A); return 3;
      case 0x08: this.push(this.P | 0x30); return 3;
      case 0x68: this.A = this.pop(); this.setZN(this.A); return 4;
      case 0x28: this.P = (this.pop() & ~0x10) | 0x20; return 4;

      case 0x29: this.A &= this.read(this.imm()); this.setZN(this.A); return 2;
      case 0x25: this.A &= this.read(this.zp());  this.setZN(this.A); return 3;
      case 0x35: this.A &= this.read(this.zpx()); this.setZN(this.A); return 4;
      case 0x2d: this.A &= this.read(this.abs()); this.setZN(this.A); return 4;
      case 0x3d: this.A &= this.read(this.abx()); this.setZN(this.A); return 4;
      case 0x39: this.A &= this.read(this.aby()); this.setZN(this.A); return 4;
      case 0x21: this.A &= this.read(this.izx()); this.setZN(this.A); return 6;
      case 0x31: this.A &= this.read(this.izy()); this.setZN(this.A); return 5;

      case 0x09: this.A |= this.read(this.imm()); this.setZN(this.A); return 2;
      case 0x05: this.A |= this.read(this.zp());  this.setZN(this.A); return 3;
      case 0x15: this.A |= this.read(this.zpx()); this.setZN(this.A); return 4;
      case 0x0d: this.A |= this.read(this.abs()); this.setZN(this.A); return 4;
      case 0x1d: this.A |= this.read(this.abx()); this.setZN(this.A); return 4;
      case 0x19: this.A |= this.read(this.aby()); this.setZN(this.A); return 4;
      case 0x01: this.A |= this.read(this.izx()); this.setZN(this.A); return 6;
      case 0x11: this.A |= this.read(this.izy()); this.setZN(this.A); return 5;

      case 0x49: this.A ^= this.read(this.imm()); this.setZN(this.A); return 2;
      case 0x45: this.A ^= this.read(this.zp());  this.setZN(this.A); return 3;
      case 0x55: this.A ^= this.read(this.zpx()); this.setZN(this.A); return 4;
      case 0x4d: this.A ^= this.read(this.abs()); this.setZN(this.A); return 4;
      case 0x5d: this.A ^= this.read(this.abx()); this.setZN(this.A); return 4;
      case 0x59: this.A ^= this.read(this.aby()); this.setZN(this.A); return 4;
      case 0x41: this.A ^= this.read(this.izx()); this.setZN(this.A); return 6;
      case 0x51: this.A ^= this.read(this.izy()); this.setZN(this.A); return 5;

      case 0x24: this.bit(this.read(this.zp()));  return 3;
      case 0x2c: this.bit(this.read(this.abs())); return 4;

      case 0x69: this.adc(this.read(this.imm())); return 2;
      case 0x65: this.adc(this.read(this.zp()));  return 3;
      case 0x75: this.adc(this.read(this.zpx())); return 4;
      case 0x6d: this.adc(this.read(this.abs())); return 4;
      case 0x7d: this.adc(this.read(this.abx())); return 4;
      case 0x79: this.adc(this.read(this.aby())); return 4;
      case 0x61: this.adc(this.read(this.izx())); return 6;
      case 0x71: this.adc(this.read(this.izy())); return 5;

      case 0xe9: this.sbc(this.read(this.imm())); return 2;
      case 0xe5: this.sbc(this.read(this.zp()));  return 3;
      case 0xf5: this.sbc(this.read(this.zpx())); return 4;
      case 0xed: this.sbc(this.read(this.abs())); return 4;
      case 0xfd: this.sbc(this.read(this.abx())); return 4;
      case 0xf9: this.sbc(this.read(this.aby())); return 4;
      case 0xe1: this.sbc(this.read(this.izx())); return 6;
      case 0xf1: this.sbc(this.read(this.izy())); return 5;

      case 0xc9: this.cmp(this.A, this.read(this.imm())); return 2;
      case 0xc5: this.cmp(this.A, this.read(this.zp()));  return 3;
      case 0xd5: this.cmp(this.A, this.read(this.zpx())); return 4;
      case 0xcd: this.cmp(this.A, this.read(this.abs())); return 4;
      case 0xdd: this.cmp(this.A, this.read(this.abx())); return 4;
      case 0xd9: this.cmp(this.A, this.read(this.aby())); return 4;
      case 0xc1: this.cmp(this.A, this.read(this.izx())); return 6;
      case 0xd1: this.cmp(this.A, this.read(this.izy())); return 5;

      case 0xe0: this.cmp(this.X, this.read(this.imm())); return 2;
      case 0xe4: this.cmp(this.X, this.read(this.zp()));  return 3;
      case 0xec: this.cmp(this.X, this.read(this.abs())); return 4;
      case 0xc0: this.cmp(this.Y, this.read(this.imm())); return 2;
      case 0xc4: this.cmp(this.Y, this.read(this.zp()));  return 3;
      case 0xcc: this.cmp(this.Y, this.read(this.abs())); return 4;

      case 0xe6: a = this.zp();  v = (this.read(a) + 1) & 0xff; this.write(a, v); this.setZN(v); return 5;
      case 0xf6: a = this.zpx(); v = (this.read(a) + 1) & 0xff; this.write(a, v); this.setZN(v); return 6;
      case 0xee: a = this.abs(); v = (this.read(a) + 1) & 0xff; this.write(a, v); this.setZN(v); return 6;
      case 0xfe: a = this.abx(); v = (this.read(a) + 1) & 0xff; this.write(a, v); this.setZN(v); return 7;
      case 0xc6: a = this.zp();  v = (this.read(a) - 1) & 0xff; this.write(a, v); this.setZN(v); return 5;
      case 0xd6: a = this.zpx(); v = (this.read(a) - 1) & 0xff; this.write(a, v); this.setZN(v); return 6;
      case 0xce: a = this.abs(); v = (this.read(a) - 1) & 0xff; this.write(a, v); this.setZN(v); return 6;
      case 0xde: a = this.abx(); v = (this.read(a) - 1) & 0xff; this.write(a, v); this.setZN(v); return 7;

      case 0xe8: this.X = (this.X + 1) & 0xff; this.setZN(this.X); return 2;
      case 0xc8: this.Y = (this.Y + 1) & 0xff; this.setZN(this.Y); return 2;
      case 0xca: this.X = (this.X - 1) & 0xff; this.setZN(this.X); return 2;
      case 0x88: this.Y = (this.Y - 1) & 0xff; this.setZN(this.Y); return 2;

      case 0x0a: this.A = this.aslVal(this.A); return 2;
      case 0x06: a = this.zp();  this.write(a, this.aslVal(this.read(a))); return 5;
      case 0x16: a = this.zpx(); this.write(a, this.aslVal(this.read(a))); return 6;
      case 0x0e: a = this.abs(); this.write(a, this.aslVal(this.read(a))); return 6;
      case 0x1e: a = this.abx(); this.write(a, this.aslVal(this.read(a))); return 7;

      case 0x4a: this.A = this.lsrVal(this.A); return 2;
      case 0x46: a = this.zp();  this.write(a, this.lsrVal(this.read(a))); return 5;
      case 0x56: a = this.zpx(); this.write(a, this.lsrVal(this.read(a))); return 6;
      case 0x4e: a = this.abs(); this.write(a, this.lsrVal(this.read(a))); return 6;
      case 0x5e: a = this.abx(); this.write(a, this.lsrVal(this.read(a))); return 7;

      case 0x2a: this.A = this.rolVal(this.A); return 2;
      case 0x26: a = this.zp();  this.write(a, this.rolVal(this.read(a))); return 5;
      case 0x36: a = this.zpx(); this.write(a, this.rolVal(this.read(a))); return 6;
      case 0x2e: a = this.abs(); this.write(a, this.rolVal(this.read(a))); return 6;
      case 0x3e: a = this.abx(); this.write(a, this.rolVal(this.read(a))); return 7;

      case 0x6a: this.A = this.rorVal(this.A); return 2;
      case 0x66: a = this.zp();  this.write(a, this.rorVal(this.read(a))); return 5;
      case 0x76: a = this.zpx(); this.write(a, this.rorVal(this.read(a))); return 6;
      case 0x6e: a = this.abs(); this.write(a, this.rorVal(this.read(a))); return 6;
      case 0x7e: a = this.abx(); this.write(a, this.rorVal(this.read(a))); return 7;

      case 0x10: return this.branch(!this.getFlag(0x80));
      case 0x30: return this.branch( this.getFlag(0x80));
      case 0x50: return this.branch(!this.getFlag(0x40));
      case 0x70: return this.branch( this.getFlag(0x40));
      case 0x90: return this.branch(!this.getFlag(0x01));
      case 0xb0: return this.branch( this.getFlag(0x01));
      case 0xd0: return this.branch(!this.getFlag(0x02));
      case 0xf0: return this.branch( this.getFlag(0x02));

      case 0x4c: this.PC = this.abs(); return 3;
      case 0x6c: this.PC = this.ind(); return 5;
      case 0x20: {
        const target = this.abs();
        const ret = (this.PC - 1) & 0xffff;
        this.push(ret >> 8);
        this.push(ret & 0xff);
        this.PC = target;
        return 6;
      }
      case 0x60: {
        const lo = this.pop();
        const hi = this.pop();
        this.PC = (((hi << 8) | lo) + 1) & 0xffff;
        return 6;
      }
      case 0x40: {
        this.P = (this.pop() & ~0x10) | 0x20;
        const lo = this.pop();
        const hi = this.pop();
        this.PC = (hi << 8) | lo;
        return 6;
      }
      case 0x00: {
        this.PC = (this.PC + 1) & 0xffff;
        this.push(this.PC >> 8);
        this.push(this.PC & 0xff);
        this.push(this.P | 0x30);
        this.setFlag(0x04, true);
        this.PC = this.read16(0xfffe);
        return 7;
      }

      case 0x18: this.setFlag(0x01, false); return 2;
      case 0x38: this.setFlag(0x01, true);  return 2;
      case 0x58: this.setFlag(0x04, false); return 2;
      case 0x78: this.setFlag(0x04, true);  return 2;
      case 0xb8: this.setFlag(0x40, false); return 2;
      case 0xd8: this.setFlag(0x08, false); return 2;
      case 0xf8: this.setFlag(0x08, true);  return 2;
      case 0xea: return 2;

      default:
        return 2;
    }
  }
}