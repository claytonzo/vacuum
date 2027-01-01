// Just enough of an Atari 8-bit to run vacuum.xex: a 6502, the OS shadow
// registers the game reads, ANTIC modes 2 and $A, player/missile graphics
// and POKEY's registers. No Atari ROMs are used.
import { CPU } from './cpu.js';

const CYCLES_PER_FRAME = 35568; // PAL

export function createAtari(xex, random = () => Math.floor(Math.random() * 256)) {
  const mem = new Uint8Array(65536);
  let i = 0;
  while (i < xex.length) {
    if (xex[i] === 0xff && xex[i + 1] === 0xff) i += 2;
    const start = xex[i] | (xex[i + 1] << 8), end = xex[i + 2] | (xex[i + 3] << 8);
    i += 4;
    for (let a = start; a <= end; a++) mem[a] = xex[i++];
  }

  const cpu = new CPU(
    (a) => (a === 0xd20a ? random() : mem[a]),
    (a, v) => { mem[a] = v; },
  );
  cpu.pc = mem[0x2e0] | (mem[0x2e1] << 8);
  mem[0x278] = 15; // stick centred
  mem[0x284] = 1; // trigger up
  mem[0x2fc] = 0xff; // no key
  mem[0xd01f] = 7; // console keys up

  return {
    mem,
    // stick: bits 1 up, 2 down, 4 left, 8 right
    frame({ stick = 0, fire = false, key = null } = {}) {
      mem[0x278] = 15 & ~stick;
      mem[0x284] = fire ? 0 : 1;
      if (key !== null) mem[0x2fc] = key;
      mem[0x14] = (mem[0x14] + 1) & 0xff; // the vertical blank clock
      for (let used = 0; used < CYCLES_PER_FRAME;) used += cpu.step();
    },
  };
}

// The Atari colour bytes the game uses, sampled from the atari800 PAL palette
const PALETTE = {
  0x0e: '#d4d4d4', 0x16: '#714a1b', 0x2e: '#f5c5b5', 0x38: '#a85a50',
  0x52: '#3b065a', 0x5e: '#eac0ff', 0x84: '#1b386e', 0xff: '#f5cd9a',
};
export const colour = (value) => PALETTE[value] ?? '#888';

const SCALE = 1.5; // 320 Atari pixels onto the 480 wide canvas

export function draw(ctx, mem) {
  const colors = [0x2c8, 0x2c4, 0x2c5, 0x2c6].map((a) => colour(mem[a])); // background, PF0, PF1, PF2
  const box = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x * SCALE, y * SCALE, w * SCALE, h * SCALE);
  };
  box(0, 0, 320, 224, colors[0]);

  let list = mem[0x230] | (mem[0x231] << 8), memory = 0, y = 0;
  ctx.font = `bold ${8 * SCALE}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let n = 0; n < 200 && y < 224; n++) {
    const op = mem[list++], mode = op & 15;
    if (mode === 0) { y += ((op >> 4) & 7) + 1; continue; }
    if (mode === 1) break;
    if (op & 0x40) {
      memory = mem[list] | (mem[list + 1] << 8);
      list += 2;
    }
    if (mode === 2) { // 40 columns of text
      box(0, y, 320, 8, colors[3]);
      ctx.fillStyle = colour((mem[0x2c6] & 0xf0) | (mem[0x2c5] & 0x0f));
      for (let col = 0; col < 40; col++) {
        const code = mem[memory++] & 127;
        const ch = String.fromCharCode(code < 64 ? code + 32 : code);
        if (ch !== ' ') ctx.fillText(ch, (col * 8 + 4) * SCALE, y * SCALE);
      }
      y += 8;
    } else { // mode $A: 80 pixels, 4 colours
      for (let col = 0; col < 20; col++) {
        const byte = mem[memory++];
        for (let px = 0; px < 4; px++) {
          const value = (byte >> (6 - px * 2)) & 3;
          if (value) box(col * 16 + px * 4, y, 4, 4, colors[value]);
        }
      }
      y += 4;
    }
  }

  // player/missile graphics, single line resolution; display starts on scan line 8
  const base = mem[0xd407] << 8;
  const object = (address, hpos, bits, shift, width, c) => {
    if (!hpos) return;
    for (let line = 8; line < 232; line++) {
      const data = mem[address + line] >> shift;
      for (let bit = 0; bit < bits; bit++) {
        if (data & (1 << (bits - 1 - bit))) box((hpos - 48) * 2 + bit * width, line - 8, width, 1, c);
      }
    }
  };
  const dirt = colour(mem[0x2c7]); // "fifth player": missiles use COLOR3
  object(base + 0x300, mem[0xd004], 2, 0, 4, dirt);
  object(base + 0x300, mem[0xd005], 2, 2, 4, dirt);
  object(base + 0x500, mem[0xd001], 8, 0, 2, colour(mem[0x2c1]));
  object(base + 0x400, mem[0xd000], 8, 0, 2, colour(mem[0x2c0]));
}
