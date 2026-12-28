// Game Feel & FX Engine: Particles, Confetti, Dust, Shockwaves, Floating Text, Screen Shake

export class FXSystem {
  constructor() {
    this.particles = [];
    this.popups = [];
    this.rings = [];
    this.shake = 0;
  }

  addShake(amount) {
    this.shake = Math.min(22, Math.max(this.shake, amount));
  }

  burst(x, y, count = 14, opts = {}) {
    const {
      colors = ['#fde047', '#84cc16', '#38bdf8', '#fb7185'],
      speed = 160,
      size = 5,
      life = 0.65,
      gravity = 260,
      shape = 'circle'
    } = opts;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (gravity > 0 ? 45 : 0),
        size: size * (0.6 + Math.random() * 0.7),
        color: colors[i % colors.length],
        life, maxLife: life,
        gravity,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        shape
      });
    }
  }

  confetti(w, h, count = 45) {
    const colors = ['#a3e635', '#facc15', '#38bdf8', '#f87171', '#f472b6', '#ffffff'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * w,
        y: -15 - Math.random() * 60,
        vx: (Math.random() - 0.5) * 140,
        vy: 90 + Math.random() * 170,
        size: 6 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 2.2 + Math.random() * 1.1,
        maxLife: 3.3,
        gravity: 90,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        shape: 'rect'
      });
    }
  }

  dust(x, y, color = 'rgba(255,250,240,0.65)', count = 4) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 45,
        vy: -15 - Math.random() * 30,
        size: 4 + Math.random() * 4,
        color,
        life: 0.35 + Math.random() * 0.15,
        maxLife: 0.5,
        gravity: -20,
        rot: 0, vrot: 0,
        shape: 'circle'
      });
    }
  }

  ring(x, y, maxR = 80, color = '#a3e635', lineWidth = 4, life = 0.45) {
    this.rings.push({ x, y, r: 8, maxR, color, lineWidth, life, maxLife: life });
  }

  popup(x, y, text, color = '#fde047', size = 20) {
    this.popups.push({ x, y, vy: -58, text, color, size, life: 1.05, maxLife: 1.05 });
  }

  update(dt) {
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 36);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      const t = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * (1 - (1 - t) * (1 - t));
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) { this.popups.splice(i, 1); continue; }
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.25, dt);
    }
  }

  applyShake(ctx) {
    if (this.shake > 0.2) {
      const sx = (Math.random() - 0.5) * this.shake * 2;
      const sy = (Math.random() - 0.5) * this.shake * 2;
      ctx.translate(sx, sy);
    }
  }

  draw(ctx) {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const a = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * a;
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      const a = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `700 ${pop.size}px Fredoka, Nunito, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(7, 24, 28, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
}

export function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
