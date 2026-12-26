// Shared 2D top-down collision, camera, and drawing helpers for Escape, Hide & Seek, and Monster Labyrinth

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function resolveCircleWalls(x, y, r, walls, worldW, worldH) {
  x = clamp(x, r, worldW - r);
  y = clamp(y, r, worldH - r);
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const cx = clamp(x, w.x, w.x + w.w);
    const cy = clamp(y, w.y, w.y + w.h);
    const dx = x - cx;
    const dy = y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < r * r) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        x = cx + (dx / d) * r;
        y = cy + (dy / d) * r;
      } else {
        // Push out to nearest edge
        const left = Math.abs(x - w.x);
        const right = Math.abs(w.x + w.w - x);
        const top = Math.abs(y - w.y);
        const bottom = Math.abs(w.y + w.h - y);
        const m = Math.min(left, right, top, bottom);
        if (m === left) x = w.x - r;
        else if (m === right) x = w.x + w.w + r;
        else if (m === top) y = w.y - r;
        else y = w.y + w.h + r;
      }
    }
  }
  return { x, y };
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function setupCanvas(canvas) {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, vw: rect.width, vh: rect.height };
}

export function drawAvatarToken(ctx, x, y, r, color, label, opts = {}) {
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  // Shadow
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.72, r * 0.85, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fill();

  // Body circle
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = opts.isMe ? 4 : 2.5;
  ctx.strokeStyle = opts.ringColor || (opts.isMe ? '#ffffff' : '#111827');
  ctx.stroke();

  // Initials / role emoji
  ctx.fillStyle = opts.textColor || '#111827';
  ctx.font = `900 ${Math.round(r * 0.82)}px Nunito, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 1);

  if (opts.name) {
    ctx.font = '800 11px Nunito, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(opts.name, x, y - r - 8);
    ctx.fillText(opts.name, x, y - r - 8);
  }
  ctx.restore();
}

export function makeBotTarget(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { x: 0, y: 0 };
  return { x: dx / d, y: dy / d };
}
