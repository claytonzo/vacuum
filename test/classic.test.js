import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAtari } from '../classic/atari.js';

const xex = readFileSync(new URL('../classic/vacuum.xex', import.meta.url));
// zero page variables from classic/vacuum.asm
const STATE = 0x80, LIVES = 0x81, PX = 0x88, PY = 0x89;

const boot = () => {
  const atari = createAtari(xex, () => 0x21);
  const run = (n, input) => { for (let i = 0; i < n; i++) atari.frame(input); };
  run(5);
  return { atari, mem: atari.mem, run };
};

test('the original boots to its title and starts on Return', () => {
  const { atari, mem, run } = boot();
  assert.equal(mem[STATE], 0);
  atari.frame({ key: 0x0c });
  run(2);
  assert.deepEqual([mem[STATE], mem[LIVES], mem[PY]], [1, 3, 0xd6]);
});

test('the original responds to the joystick, once per frame', () => {
  const { atari, mem, run } = boot();
  atari.frame({ key: 0x0c });
  run(1);
  const x = mem[PX];
  run(20, { stick: 4 });
  assert.equal(mem[PX], x - 20);
});

test('the monster eventually ends the original game', () => {
  const { atari, mem, run } = boot();
  atari.frame({ key: 0x0c });
  run(6000);
  assert.deepEqual([mem[STATE], mem[LIVES]], [4, 0]);
});
