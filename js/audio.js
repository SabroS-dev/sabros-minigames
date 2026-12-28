// Upgraded Web Audio Synthesizer — punchy multi-layered arcade SFX + noise bursts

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

  tone(freq = 440, dur = 0.08, type = 'triangle', vol = 0.14, slideTo = null, delay = 0) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.12, vol = 0.1, filterFreq = 1200) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  click() { this.tone(540, 0.045, 'triangle', 0.08, 720); }
  select() { this.tone(440, 0.07, 'sine', 0.1, 780); this.tone(660, 0.08, 'triangle', 0.06, 980, 0.04); }
  error() { this.tone(210, 0.18, 'sawtooth', 0.09, 115); }
  card() { this.noise(0.06, 0.08, 2200); this.tone(640, 0.055, 'triangle', 0.08, 340); }
  unoCall() {
    this.tone(587, 0.11, 'square', 0.09, 880);
    this.tone(880, 0.22, 'triangle', 0.14, 1174, 0.08);
  }
  chomp() {
    this.noise(0.08, 0.11, 700);
    this.tone(280, 0.08, 'square', 0.1, 130);
    this.tone(220, 0.11, 'square', 0.1, 95, 0.1);
  }
  boom() {
    this.noise(0.28, 0.18, 420);
    this.tone(160, 0.28, 'sawtooth', 0.14, 42);
    this.tone(95, 0.36, 'triangle', 0.16, 30, 0.04);
  }
  dice() {
    [0, 0.065, 0.13, 0.195, 0.26].forEach((d, i) => {
      this.tone(360 + i * 75, 0.045, 'square', 0.07, 540 + i * 45, d);
    });
  }
  hop() { this.tone(340, 0.09, 'sine', 0.1, 560); }
  jump() { this.tone(240, 0.13, 'sine', 0.12, 660); this.tone(420, 0.08, 'triangle', 0.06, 780, 0.02); }
  spring() { this.tone(220, 0.24, 'sine', 0.13, 980); this.tone(330, 0.2, 'triangle', 0.08, 1200, 0.05); }
  hit() { this.noise(0.11, 0.12, 650); this.tone(175, 0.15, 'sawtooth', 0.12, 60); }
  crack() { this.noise(0.07, 0.09, 2800); this.tone(520, 0.06, 'square', 0.05, 190); }
  laser() { this.tone(980, 0.14, 'sawtooth', 0.07, 210); }
  boost() { this.noise(0.22, 0.1, 1600); this.tone(280, 0.28, 'sawtooth', 0.09, 820); }
  coin() {
    this.tone(880, 0.075, 'sine', 0.11);
    this.tone(1318, 0.14, 'triangle', 0.11, null, 0.06);
  }
  star() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.1, null, i * 0.055));
  }
  splash() { this.noise(0.24, 0.14, 950); this.tone(420, 0.2, 'triangle', 0.11, 120); }
  countdown(go = false) {
    if (go) { this.tone(880, 0.18, 'triangle', 0.14); this.tone(1174, 0.28, 'square', 0.09, null, 0.05); }
    else this.tone(440, 0.11, 'triangle', 0.11);
  }
  win() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    notes.forEach((f, i) => this.tone(f, i === 5 ? 0.42 : 0.14, 'triangle', 0.12, null, times[i]));
  }
  tick() { this.tone(940, 0.028, 'square', 0.045); }
  whistle() { this.tone(1100, 0.12, 'sine', 0.08, 1650); this.tone(1450, 0.14, 'sine', 0.08, 1950, 0.14); }
  roar() { this.noise(0.42, 0.13, 310); this.tone(145, 0.48, 'sawtooth', 0.14, 58); }
  skid() { this.noise(0.08, 0.05, 1900); }
  blockDrop() { this.tone(300, 0.07, 'square', 0.07, 170); this.noise(0.05, 0.06, 900); }
}

export const sfx = new SoundFX();
