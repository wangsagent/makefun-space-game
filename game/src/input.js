// Keyboard and mouse input: held keys, one-shot presses, and click-to-fly targets.
// All keys are tracked by their lowercase code so WASD and arrows both work.

export function createInput() {
  return {
    keys: new Set(), // currently held keys, lowercased
    pressed: new Set(), // keys pressed since the last frame was consumed
    click: null, // {x, y} in canvas pixels, consumed by the game each frame
    clickWorld: null, // same click converted to world coordinates
  };
}

/** Wire listeners onto the window and the canvas. Returns the input object. */
export function bindInput(canvas, input) {
  const GAME_KEYS = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ']);

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (GAME_KEYS.has(key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** True once for a key pressed since the last consume. */
export function wasPressed(input, key) {
  return input.pressed.has(key.toLowerCase());
}

/** Clear the one-shot presses and click after a frame has used them. */
export function consumeFrameInput(input) {
  input.pressed.clear();
  input.click = null;
  input.clickWorld = null;
}
