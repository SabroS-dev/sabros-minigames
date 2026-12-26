// Synthesized Web Audio sound effects — zero external files needed

class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  tone(freq = 440, dur = 0.08, type = 'triangle', vol = 0.14, slideTo = null) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  click() { this.tone(520, 0.045, 'triangle', 0.09, 680); }
  select() { this.tone(420, 0.07, 'sine', 0.11, 740); }
  error() { this.tone(200, 0.18, 'sawtooth', 0.09, 120); }
  card() { this.tone(680, 0.06, 'triangle', 0.1, 340); }
  chomp() {
    this.tone(280, 0.08, 'square', 0.1, 140);
    setTimeout(() => this.tone(220, 0.09, 'square', 0.1, 110), 90);
  }
  boom() {
    this.tone(150, 0.25, 'sawtooth', 0.14, 48);
    setTimeout(() => this.tone(95, 0.3, 'triangle', 0.15, 36), 60);
  }
  dice() {
    [0, 60, 120, 180].forEach((d, i) => {
      setTimeout(() => this.tone(360 + i * 70, 0.04, 'square', 0.07, 520 + i * 40), d);
    });
  }
  jump() { this.tone(260, 0.12, 'sine', 0.12, 620); }
  hit() { this.tone(160, 0.14, 'sawtooth', 0.12, 65); }
  coin() {
    this.tone(880, 0.07, 'sine', 0.1);
    setTimeout(() => this.tone(1174, 0.12, 'sine', 0.1), 65);
  }
  splash() { this.tone(420, 0.18, 'triangle', 0.11, 140); }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.18, 'triangle', 0.12), i * 110);
    });
  }
  tick() { this.tone(900, 0.025, 'square', 0.045); }
  roar() { this.tone(140, 0.45, 'sawtooth', 0.14, 62); }
}

export const sfx = new SoundFX();
