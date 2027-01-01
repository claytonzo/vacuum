// MOS 6502, documented opcodes. step() runs one instruction and returns its
// approximate cycle count (page-crossing penalties are ignored).
const C = 1, Z = 2, I = 4, D = 8, B = 16, U = 32, V = 64, N = 128;

export class CPU {
  constructor(read, write) {
    this.read = read;
    this.write = write;
    this.a = this.x = this.y = 0;
    this.sp = 0xfd;
    this.p = U | I;
    this.pc = 0;
  }

  fetch() { const v = this.read(this.pc); this.pc = (this.pc + 1) & 0xffff; return v; }
  word() { const lo = this.fetch(); return lo | (this.fetch() << 8); }
  push(v) { this.write(0x100 | this.sp, v); this.sp = (this.sp - 1) & 0xff; }
  pull() { this.sp = (this.sp + 1) & 0xff; return this.read(0x100 | this.sp); }
  flag(f, on) { this.p = on ? this.p | f : this.p & ~f; }
  nz(v) { v &= 0xff; this.flag(Z, v === 0); this.flag(N, v & 0x80); return v; }
  zpWord(a) { return this.read(a & 0xff) | (this.read((a + 1) & 0xff) << 8); }

  address(mode) {
    switch (mode) {
      case 'imm': { const a = this.pc; this.pc = (this.pc + 1) & 0xffff; return a; }
      case 'zp': return this.fetch();
      case 'zpx': return (this.fetch() + this.x) & 0xff;
      case 'zpy': return (this.fetch() + this.y) & 0xff;
      case 'abs': return this.word();
      case 'abx': return (this.word() + this.x) & 0xffff;
      case 'aby': return (this.word() + this.y) & 0xffff;
      case 'izx': return this.zpWord(this.fetch() + this.x);
      case 'izy': return (this.zpWord(this.fetch()) + this.y) & 0xffff;
      default: throw new Error(`mode ${mode}`);
    }
  }

  adc(m) {
    const carry = this.p & C;
    let sum = this.a + m + carry;
    this.flag(V, ~(this.a ^ m) & (this.a ^ sum) & 0x80);
    if (this.p & D) {
      let lo = (this.a & 15) + (m & 15) + carry;
      if (lo > 9) lo += 6;
      sum = (this.a & 0xf0) + (m & 0xf0) + (lo > 15 ? 16 : 0) + (lo & 15);
      if (sum > 0x9f) sum += 0x60;
    }
    this.flag(C, sum > 0xff);
    this.a = this.nz(sum);
  }

  sbc(m) {
    if (!(this.p & D)) return this.adc(m ^ 0xff);
    const borrow = this.p & C ? 0 : 1;
    const diff = this.a - m - borrow;
    let lo = (this.a & 15) - (m & 15) - borrow;
    let hi = (this.a >> 4) - (m >> 4);
    if (lo < 0) { lo -= 6; hi--; }
    if (hi < 0) hi -= 6;
    this.flag(V, (this.a ^ m) & (this.a ^ diff) & 0x80);
    this.flag(C, diff >= 0);
    this.nz(diff);
    this.a = ((hi << 4) | (lo & 15)) & 0xff;
  }

  compare(reg, m) { this.flag(C, reg >= m); this.nz(reg - m); }

  shift(op, v) {
    const carry = this.p & C;
    let r;
    if (op === 'asl') { this.flag(C, v & 0x80); r = v << 1; }
    else if (op === 'lsr') { this.flag(C, v & 1); r = v >> 1; }
    else if (op === 'rol') { this.flag(C, v & 0x80); r = (v << 1) | carry; }
    else { this.flag(C, v & 1); r = (v >> 1) | (carry << 7); }
    return this.nz(r);
  }

  branch(taken) {
    const offset = this.fetch();
    if (!taken) return 2;
    this.pc = (this.pc + (offset < 128 ? offset : offset - 256)) & 0xffff;
    return 3;
  }

  step() {
    const at = this.pc, opcode = this.fetch(), entry = TABLE[opcode];
    if (!entry) throw new Error(`unknown opcode ${opcode.toString(16)} at ${at.toString(16)}`);
    const [op, mode, cycles] = entry;
    if (mode === 'rel') {
      const tests = { bpl: !(this.p & N), bmi: this.p & N, bvc: !(this.p & V), bvs: this.p & V, bcc: !(this.p & C), bcs: this.p & C, bne: !(this.p & Z), beq: this.p & Z };
      return this.branch(tests[op]);
    }
    if (mode === 'acc') { this.a = this.shift(op, this.a); return cycles; }
    const a = mode && mode !== 'ind' ? this.address(mode) : 0;
    switch (op) {
      case 'lda': this.a = this.nz(this.read(a)); break;
      case 'ldx': this.x = this.nz(this.read(a)); break;
      case 'ldy': this.y = this.nz(this.read(a)); break;
      case 'sta': this.write(a, this.a); break;
      case 'stx': this.write(a, this.x); break;
      case 'sty': this.write(a, this.y); break;
      case 'adc': this.adc(this.read(a)); break;
      case 'sbc': this.sbc(this.read(a)); break;
      case 'and': this.a = this.nz(this.a & this.read(a)); break;
      case 'ora': this.a = this.nz(this.a | this.read(a)); break;
      case 'eor': this.a = this.nz(this.a ^ this.read(a)); break;
      case 'cmp': this.compare(this.a, this.read(a)); break;
      case 'cpx': this.compare(this.x, this.read(a)); break;
      case 'cpy': this.compare(this.y, this.read(a)); break;
      case 'bit': { const m = this.read(a); this.flag(Z, !(this.a & m)); this.flag(N, m & 0x80); this.flag(V, m & 0x40); break; }
      case 'asl': case 'lsr': case 'rol': case 'ror': this.write(a, this.shift(op, this.read(a))); break;
      case 'inc': this.write(a, this.nz(this.read(a) + 1)); break;
      case 'dec': this.write(a, this.nz(this.read(a) - 1)); break;
      case 'inx': this.x = this.nz(this.x + 1); break;
      case 'iny': this.y = this.nz(this.y + 1); break;
      case 'dex': this.x = this.nz(this.x - 1); break;
      case 'dey': this.y = this.nz(this.y - 1); break;
      case 'tax': this.x = this.nz(this.a); break;
      case 'tay': this.y = this.nz(this.a); break;
      case 'txa': this.a = this.nz(this.x); break;
      case 'tya': this.a = this.nz(this.y); break;
      case 'tsx': this.x = this.nz(this.sp); break;
      case 'txs': this.sp = this.x; break;
      case 'pha': this.push(this.a); break;
      case 'pla': this.a = this.nz(this.pull()); break;
      case 'php': this.push(this.p | B | U); break;
      case 'plp': this.p = (this.pull() | U) & ~B; break;
      case 'clc': this.flag(C, 0); break;
      case 'sec': this.flag(C, 1); break;
      case 'cli': this.flag(I, 0); break;
      case 'sei': this.flag(I, 1); break;
      case 'cld': this.flag(D, 0); break;
      case 'sed': this.flag(D, 1); break;
      case 'clv': this.flag(V, 0); break;
      case 'nop': break;
      case 'jmp': {
        if (mode !== 'ind') { this.pc = a; break; }
        const p = this.word(); // includes the page wrap bug
        this.pc = this.read(p) | (this.read((p & 0xff00) | ((p + 1) & 0xff)) << 8);
        break;
      }
      case 'jsr': {
        const ret = (this.pc - 1) & 0xffff;
        this.push(ret >> 8);
        this.push(ret & 0xff);
        this.pc = a;
        break;
      }
      case 'rts': { const lo = this.pull(); this.pc = ((lo | (this.pull() << 8)) + 1) & 0xffff; break; }
      case 'rti': { this.p = (this.pull() | U) & ~B; const lo = this.pull(); this.pc = lo | (this.pull() << 8); break; }
      default: throw new Error(`unimplemented ${op}`);
    }
    return cycles;
  }
}

const TABLE = [];
const CYCLES = { imm: 2, zp: 3, zpx: 4, zpy: 4, abs: 4, abx: 4, aby: 4, izx: 6, izy: 5 };
function group(op, codes, extra = 0) {
  for (const [mode, code] of Object.entries(codes)) TABLE[code] = [op, mode, (CYCLES[mode] ?? 2) + extra];
}
const alu = (op, base) => group(op, { izx: base + 1, zp: base + 5, imm: base + 9, abs: base + 13, izy: base + 17, zpx: base + 21, aby: base + 25, abx: base + 29 });
alu('ora', 0x00); alu('and', 0x20); alu('eor', 0x40); alu('adc', 0x60); alu('lda', 0xa0); alu('cmp', 0xc0); alu('sbc', 0xe0);
group('sta', { izx: 0x81, zp: 0x85, abs: 0x8d, izy: 0x91, zpx: 0x95, aby: 0x99, abx: 0x9d });
for (const [op, base] of [['asl', 0x00], ['rol', 0x20], ['lsr', 0x40], ['ror', 0x60]]) {
  group(op, { zp: base + 0x06, abs: base + 0x0e, zpx: base + 0x16, abx: base + 0x1e }, 2);
  TABLE[base + 0x0a] = [op, 'acc', 2];
}
group('dec', { zp: 0xc6, abs: 0xce, zpx: 0xd6, abx: 0xde }, 2);
group('inc', { zp: 0xe6, abs: 0xee, zpx: 0xf6, abx: 0xfe }, 2);
group('ldx', { imm: 0xa2, zp: 0xa6, abs: 0xae, zpy: 0xb6, aby: 0xbe });
group('ldy', { imm: 0xa0, zp: 0xa4, abs: 0xac, zpx: 0xb4, abx: 0xbc });
group('stx', { zp: 0x86, abs: 0x8e, zpy: 0x96 });
group('sty', { zp: 0x84, abs: 0x8c, zpx: 0x94 });
group('cpx', { imm: 0xe0, zp: 0xe4, abs: 0xec });
group('cpy', { imm: 0xc0, zp: 0xc4, abs: 0xcc });
group('bit', { zp: 0x24, abs: 0x2c });
['bpl', 'bmi', 'bvc', 'bvs', 'bcc', 'bcs', 'bne', 'beq'].forEach((op, i) => { TABLE[0x10 + i * 0x20] = [op, 'rel', 2]; });
const implied = {
  0x18: 'clc', 0x38: 'sec', 0x58: 'cli', 0x78: 'sei', 0xb8: 'clv', 0xd8: 'cld', 0xf8: 'sed',
  0xaa: 'tax', 0x8a: 'txa', 0xa8: 'tay', 0x98: 'tya', 0xba: 'tsx', 0x9a: 'txs',
  0xe8: 'inx', 0xc8: 'iny', 0xca: 'dex', 0x88: 'dey', 0xea: 'nop',
  0x48: 'pha', 0x68: 'pla', 0x08: 'php', 0x28: 'plp', 0x60: 'rts', 0x40: 'rti',
};
for (const [code, op] of Object.entries(implied)) TABLE[code] = [op, null, op === 'rts' || op === 'rti' ? 6 : 2];
TABLE[0x4c] = ['jmp', 'abs', 3];
TABLE[0x6c] = ['jmp', 'ind', 5];
TABLE[0x20] = ['jsr', 'abs', 6];
