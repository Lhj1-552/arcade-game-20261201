// Void Harvest — keyboard and mouse input.
// One object owns every control: WASD / arrows move, the mouse aims,
// click or hold shoots, Space dashes, P pauses, R restarts, M mutes.
// Edge-triggered keys (dash, pause, restart, mute) are consumed once per
// press through `consume`, so holding a key never repeats the action.

import { VIEW } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: VIEW.width / 2, y: VIEW.height / 2 - 120, down: false };
    this._onKeyDown = (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    };
    this._onKeyUp = (event) => {
      this.keys.delete(event.code);
    };
    this._onMouseMove = (event) => {
      this.mouse.x = event.clientX;
      this.mouse.y = event.clientY;
      this._toLogical();
    };
    this._onMouseDown = (event) => {
      if (event.button !== 0) return;
      this.mouse.x = event.clientX;
      this.mouse.y = event.clientY;
      this._toLogical();
      this.mouse.down = true;
    };
    this._onMouseUp = (event) => {
      if (event.button !== 0) return;
      this.mouse.down = false;
    };
    this._onBlur = () => {
      this.keys.clear();
      this.mouse.down = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  // Convert the last client-space mouse position into logical 1280x720 space.
  _toLogical() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.mouse.x = ((this.mouse.x - rect.left) / rect.width) * VIEW.width;
    this.mouse.y = ((this.mouse.y - rect.top) / rect.height) * VIEW.height;
  }

  isDown(code) {
    return this.keys.has(code);
  }

  // True once for each physical press; the press is then forgotten.
  consume(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  moveX() {
    let x = 0;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    return x;
  }

  moveY() {
    let y = 0;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    return y;
  }

  get firing() {
    return this.mouse.down || this.isDown('KeyJ');
  }

  // Forget this frame's edge presses; called once per fixed step.
  endStep() {
    this.pressed.clear();
  }
}
