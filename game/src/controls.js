// Emberwild — keyboard and mouse input, kept as plain state the rules read.
// Movement: WASD or arrows. E: gather / chop the nearest node. Space: swing
// the axe. 1/2/3: craft. F: eat a berry. G: eat meat. P or Escape: pause.
// Enter or click: start / restart from a menu screen.
export function makeControls(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: cleared by the loop each step
  let mouse = { x: 0, y: 0, clicked: false };

  const watch = (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(code);
    keys.add(code);
  };

  window.addEventListener('keydown', watch);
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); pressed.clear(); });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.clicked = true;
  });

  return {
    // Held-down movement as a unit vector (or zero).
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    // True once for the step in which the key went down.
    tapped(code) {
      return pressed.has(code);
    },
    anyTap() {
      return pressed.size > 0;
    },
    mouseAt() {
      return { x: mouse.x, y: mouse.y, clicked: mouse.clicked };
    },
    // Called by the loop after each step: edges live exactly one step.
    clearEdges() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
