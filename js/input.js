// Keyboard and on-screen buttons. A press shorter than one tick is still seen once.
const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  Space: 'jump', KeyX: 'suck', KeyZ: 'suck', Enter: 'start', KeyP: 'pause', Escape: 'pause',
};

export function createInput({ keys = KEYS, onGesture = () => {}, onMute = () => {} } = {}) {
  const held = new Map(), tapped = new Set();
  const press = (action, source) => {
    onGesture();
    held.set(source, action);
    tapped.add(action);
  };
  const release = (source) => held.delete(source);

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyM' && !e.repeat) onMute();
    const action = keys[e.code];
    if (!action) return;
    e.preventDefault();
    if (!e.repeat) press(action, e.code);
  });
  addEventListener('keyup', (e) => release(e.code));
  addEventListener('blur', () => held.clear());

  for (const button of document.querySelectorAll('[data-action]')) {
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      button.releasePointerCapture?.(e.pointerId);
      press(button.dataset.action, button);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => release(button));
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  return {
    read() {
      const state = {};
      for (const action of held.values()) state[action] = true;
      for (const action of tapped) state[action] = true;
      tapped.clear();
      return state;
    },
  };
}
