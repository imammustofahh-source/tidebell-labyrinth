// Keyboard and mouse input. Movement is WASD/arrows with Shift to sprint;
// the mouse can steer by holding and pointing (the keeper walks toward the
// cursor), click chart nodes, and drive every menu. One-shot key presses are
// queued as actions so screens can react exactly once per press.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.actions = [];
    this.mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.actions.push(key);
      }
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
    const toCanvas = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
        y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
      };
    };
    this.canvas.addEventListener('mousemove', (event) => {
      const pos = toCanvas(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
    });
    this.canvas.addEventListener('mousedown', (event) => {
      const pos = toCanvas(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.mouse.clickX = pos.x;
      this.mouse.clickY = pos.y;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    this.canvas.addEventListener('touchstart', (event) => {
      const touch = event.touches[0];
      if (!touch) return;
      const pos = toCanvas(touch);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.mouse.clickX = pos.x;
      this.mouse.clickY = pos.y;
      event.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener('touchmove', (event) => {
      const touch = event.touches[0];
      if (!touch) return;
      const pos = toCanvas(touch);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      event.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener('touchend', () => {
      this.mouse.down = false;
    });
  }

  takeActions() {
    const actions = this.actions;
    this.actions = [];
    return actions;
  }

  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  movement(playerScreenPos) {
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) moveY -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveY += 1;
    if (moveX === 0 && moveY === 0 && this.mouse.down && playerScreenPos) {
      const dx = this.mouse.x - playerScreenPos.x;
      const dy = this.mouse.y - playerScreenPos.y;
      if (Math.hypot(dx, dy) > 26) {
        moveX = dx;
        moveY = dy;
      }
    }
    return {
      moveX,
      moveY,
      sprint: this.keys.has('shift'),
    };
  }
}

export const KEY_HELP = [
  ['W A S D / Arrows', 'Walk the corridors'],
  ['Shift', 'Sprint (the tide notices, but so be it)'],
  ['Mouse hold', 'Walk toward the cursor'],
  ['E', 'Ring a bell you stand beside (also automatic)'],
  ['M', 'District chart'],
  ['P / Esc', 'Pause'],
  ['H', 'Help'],
  ['O', 'Settings'],
  ['Enter', 'Confirm / next maze'],
  ['R', 'Retry the maze'],
];
