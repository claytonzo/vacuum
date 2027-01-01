import { createAtari, draw } from './atari.js';
import { createInput } from '../js/input.js';

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Space: 'fire', Enter: 'start', KeyP: 'pause' };
const ctx = document.getElementById('screen').getContext('2d');

let audio, voices;
function unlock() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  if (!audio) {
    audio = new Context();
    voices = [0, 1].map(() => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = 'square';
      gain.gain.value = 0;
      osc.connect(gain).connect(audio.destination);
      osc.start();
      return { osc, gain };
    });
  }
  if (audio.state === 'suspended') audio.resume();
}

// POKEY channels 1 and 2 as square waves
function sound(mem) {
  voices?.forEach(({ osc, gain }, i) => {
    const freq = mem[0xd200 + i * 2], control = mem[0xd201 + i * 2];
    const noisy = (control & 0xe0) === 0x20;
    osc.type = noisy ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(63337 / (2 * (freq + 1)) / (noisy ? 4 : 1), audio.currentTime);
    gain.gain.setValueAtTime(document.hidden ? 0 : (control & 15) / 15 * 0.08, audio.currentTime);
  });
}

const input = createInput({ keys: KEYS, onGesture: unlock });
const response = await fetch('vacuum.xex');
const atari = createAtari(new Uint8Array(await response.arrayBuffer()));

const TICK = 1000 / 50; // the original runs at PAL speed
let last = performance.now(), owed = 0, previous = {};
function loop(now) {
  owed = Math.min(owed + now - last, 200);
  last = now;
  while (owed >= TICK) {
    const held = input.read();
    const pressed = (a) => held[a] && !previous[a];
    atari.frame({
      stick: (held.up ? 1 : 0) | (held.down ? 2 : 0) | (held.left ? 4 : 0) | (held.right ? 8 : 0),
      fire: !!held.fire,
      key: pressed('start') ? 0x0c : pressed('pause') ? 0x0a : null,
    });
    previous = held;
    sound(atari.mem);
    owed -= TICK;
  }
  draw(ctx, atari.mem);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
