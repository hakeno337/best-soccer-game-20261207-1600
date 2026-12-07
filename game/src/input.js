// HARBOUR ROAR — input. One job: turn keyboard and mouse into semantic
// actions. The match reads this object each fixed step; it never reads
// events itself. Edge-triggered actions (pass, switch) are consumed once
// per press, so holding a key cannot spam them.

export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    sprint: false, shoot: false,
    passPressed: false, switchPressed: false,
    clickTarget: null, click: null, // { x, y } in canvas coords, consumed by screens.
    anyKey: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyK: 'shoot', KeyX: 'shoot',
};

export function bindInput(input, canvas, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) { gestured = true; if (onFirstGesture) onFirstGesture(); }
  };
  window.addEventListener('keydown', (e) => {
    gesture();
    const field = KEYMAP[e.code];
    if (field) { input[field] = true; e.preventDefault(); }
    if (e.code === 'KeyJ' || e.code === 'KeyZ') { input.passPressed = true; e.preventDefault(); }
    if (e.code === 'KeyL' || e.code === 'KeyC') { input.switchPressed = true; e.preventDefault(); }
    if (e.code === 'Enter' || e.code === 'Space') { input.anyKey = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
  });
  window.addEventListener('blur', () => {
    // A lost window must not leave a key stuck down.
    input.up = input.down = input.left = input.right = false;
    input.sprint = false;
    input.shoot = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    gesture();
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 1280;
    const y = ((e.clientY - r.top) / r.height) * 720;
    input.click = { x, y };
    input.clickTarget = { x, y };
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse = {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  });
}

// Consume the edge-triggered actions after the match has read them.
export function consumeEdges(input) {
  input.passPressed = false;
  input.switchPressed = false;
  input.anyKey = false;
  input.click = null;
  input.clickTarget = null;
}
