// Unified Input Manager: Keyboard (PC) + Virtual Joystick & Action Buttons (Mobile)

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.joy = { x: 0, y: 0 };
    this.btnA = false;
    this.btnB = false;
    this.btnAPressed = false;
    this.btnBPressed = false;
    this.touchEl = null;
    this._onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') e.preventDefault();
      }
      if (!this.keys.has(k)) {
        if (k === ' ' || k === 'enter' || k === 'z') this.btnAPressed = true;
        if (k === 'e' || k === 'shift' || k === 'x') this.btnBPressed = true;
      }
      this.keys.add(k);
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
  }

  sample() {
    let x = this.joy.x;
    let y = this.joy.y;
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea';
    if (!typing) {
      if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
      if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    const a = this.btnA || (!typing && (this.keys.has(' ') || this.keys.has('z')));
    const b = this.btnB || (!typing && (this.keys.has('e') || this.keys.has('shift') || this.keys.has('x')));
    const aPress = this.btnAPressed;
    const bPress = this.btnBPressed;
    this.btnAPressed = false;
    this.btnBPressed = false;
    return { x, y, a, b, aPress, bPress };
  }

  mountTouchControls(container, { labelA = 'ACCIÓN', labelB = 'ITEM', showB = true, hideJoystick = false } = {}) {
    this.unmountTouchControls();
    const el = document.createElement('div');
    el.className = 'touch-controls';
    el.innerHTML = `
      ${hideJoystick ? '<div></div>' : '<div class="joystick-zone" data-joy><div class="joystick-knob" data-knob></div></div>'}
      <div class="touch-actions">
        ${showB ? `<button type="button" class="touch-btn secondary" data-btn="b">${labelB}</button>` : ''}
        <button type="button" class="touch-btn" data-btn="a">${labelA}</button>
      </div>
    `;
    container.appendChild(el);
    this.touchEl = el;

    const joyZone = el.querySelector('[data-joy]');
    const knob = el.querySelector('[data-knob]');
    if (joyZone && knob) {
      let activeId = null;
      const updateJoy = (clientX, clientY) => {
        const rect = joyZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = rect.width * 0.36;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        this.joy.x = dx / maxR;
        this.joy.y = dy / maxR;
      };
      const reset = () => {
        activeId = null;
        this.joy.x = 0;
        this.joy.y = 0;
        knob.style.transform = 'translate(-50%, -50%)';
      };
      joyZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        joyZone.setPointerCapture(e.pointerId);
        activeId = e.pointerId;
        updateJoy(e.clientX, e.clientY);
      });
      joyZone.addEventListener('pointermove', (e) => {
        if (e.pointerId === activeId) updateJoy(e.clientX, e.clientY);
      });
      joyZone.addEventListener('pointerup', (e) => { if (e.pointerId === activeId) reset(); });
      joyZone.addEventListener('pointercancel', (e) => { if (e.pointerId === activeId) reset(); });
    }

    el.querySelectorAll('[data-btn]').forEach(btn => {
      const which = btn.dataset.btn;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('pressed');
        if (which === 'a') { this.btnA = true; this.btnAPressed = true; }
        else { this.btnB = true; this.btnBPressed = true; }
      });
      const up = () => {
        btn.classList.remove('pressed');
        if (which === 'a') this.btnA = false;
        else this.btnB = false;
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
    });
  }

  unmountTouchControls() {
    if (this.touchEl) {
      this.touchEl.remove();
      this.touchEl = null;
    }
    this.joy.x = 0;
    this.joy.y = 0;
    this.btnA = false;
    this.btnB = false;
  }

  destroy() {
    this.unmountTouchControls();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }
}
