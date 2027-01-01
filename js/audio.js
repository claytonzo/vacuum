// Every sound is synthesised, so there are no audio files.
const MOTOR = { mini: 190, upright: 85, cyclone: 240, shop: 65 };
const IDS = ['mini', 'upright', 'cyclone', 'shop'];
// [start Hz, end Hz, seconds, wave, delay]
const EFFECTS = {
  pickup: [[520, 900, 0.07, 'square']],
  jump: [[240, 520, 0.14, 'square']],
  hit: [[300, 40, 0.5, 'sawtooth']],
  empty: [[600, 120, 0.3, 'triangle']],
  power: [[400, 400, 0.08, 'square'], [600, 600, 0.08, 'square', 0.08], [900, 900, 0.15, 'square', 0.16]],
  eat: [[900, 100, 0.35, 'sawtooth']],
  clog: [[120, 70, 0.4, 'sawtooth']],
  overheat: [[1200, 600, 0.4, 'square']],
  woof: [[180, 90, 0.09, 'sawtooth'], [180, 90, 0.09, 'sawtooth', 0.14]],
  meow: [[700, 950, 0.12, 'triangle'], [950, 500, 0.2, 'triangle', 0.12]],
  plop: [[200, 60, 0.18, 'sine']],
  slip: [[300, 900, 0.25, 'sine']],
  life: [[700, 1400, 0.3, 'square']],
  clear: [523, 659, 784, 1047].map((f, i) => [f, f, 0.16, 'square', i * 0.13]),
};

export function createAudio() {
  let ac, motor, motorGain, muted = false;

  function unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!ac) {
      ac = new Context();
      motor = ac.createOscillator();
      motor.type = 'sawtooth';
      const filter = ac.createBiquadFilter();
      filter.frequency.value = 600;
      motorGain = ac.createGain();
      motorGain.gain.value = 0;
      motor.connect(filter).connect(motorGain).connect(ac.destination);
      motor.start();
    }
    if (ac.state === 'suspended') ac.resume();
  }

  function tone([from, to, length, type, delay = 0]) {
    const at = ac.currentTime + delay;
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.07, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(ac.destination);
    osc.start(at);
    osc.stop(at + length);
  }

  return {
    unlock,
    toggleMute() { muted = !muted; },
    update(game) {
      if (!ac) return;
      const on = !muted && game.mode === 'play';
      const pitch = MOTOR[IDS[game.choice]] * (game.sucking ? 1.5 : 1) * (game.clog > 0 || game.muck > 0 ? 0.6 : 1);
      motor.frequency.setTargetAtTime(pitch, ac.currentTime, 0.05);
      motorGain.gain.setTargetAtTime(on ? (game.sucking ? 0.05 : 0.012) : 0, ac.currentTime, 0.03);
      if (!muted) for (const name of game.events) EFFECTS[name]?.forEach(tone);
    },
  };
}
