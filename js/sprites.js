// Cached SVG Character Sprites for crisp Canvas rendering across all game modes

import { CHARACTERS, CHAR_MAP } from './data.js';

const imgCache = new Map();
let preloadStarted = false;

export function preloadSprites() {
  if (preloadStarted) return;
  preloadStarted = true;
  for (const ch of CHARACTERS) {
    const img = new Image();
    img.decoding = 'async';
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ch.svg);
    imgCache.set(ch.id, img);
  }
}

export function getCharImage(charId) {
  preloadSprites();
  return imgCache.get(charId) || imgCache.get('sabros') || null;
}

/**
 * Draw a real character portrait on Canvas with squash/stretch, flip, glow, shadow, and optional badge.
 */
export function drawCharSprite(ctx, charId, x, y, size, opts = {}) {
  const ch = CHAR_MAP[charId] || CHARACTERS[0];
  const img = getCharImage(charId);
  const {
    flipX = false,
    squashX = 1,
    squashY = 1,
    tilt = 0,
    bob = 0,
    alpha = 1,
    ringColor = null,
    isMe = false,
    shadow = true,
    name = '',
    subBadge = '',
    emote = '',
    tint = null,
    radiusMode = true
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Ground contact shadow
  if (shadow) {
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.44, size * 0.36 * squashX, size * 0.14, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fill();
  }

  ctx.translate(x, y + bob);
  if (tilt) ctx.rotate(tilt);
  ctx.scale((flipX ? -1 : 1) * squashX, squashY);

  const half = size / 2;

  // Soft outer highlight ring for active player / role
  if (isMe || ringColor) {
    ctx.beginPath();
    ctx.arc(0, 0, half + 3.5, 0, Math.PI * 2);
    ctx.fillStyle = ringColor || '#a3e635';
    ctx.fill();
    ctx.lineWidth = isMe ? 2.5 : 1.5;
    ctx.strokeStyle = isMe ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.stroke();
  }

  // Clipped portrait
  ctx.save();
  if (radiusMode) {
    ctx.beginPath();
    ctx.arc(0, 0, half, 0, Math.PI * 2);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.roundRect(-half, -half, size, size, size * 0.24);
    ctx.clip();
  }
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(-half, -half, size, size);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, -half, -half, size, size);
  } else {
    ctx.fillStyle = ch.color;
    ctx.fillRect(-half, -half, size, size);
    ctx.fillStyle = '#111';
    ctx.font = `900 ${Math.round(size * 0.4)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.name.slice(0, 2).toUpperCase(), 0, 2);
  }
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(-half, -half, size, size);
  }
  ctx.restore();

  // Crisp comic outline
  ctx.beginPath();
  if (radiusMode) ctx.arc(0, 0, half, 0, Math.PI * 2);
  else ctx.roundRect(-half, -half, size, size, size * 0.24);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.restore();

  // Role badge (small pill at bottom-right)
  if (subBadge) {
    ctx.save();
    ctx.font = `${Math.max(12, Math.round(size * 0.34))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.beginPath();
    ctx.arc(x + half * 0.68, y + half * 0.62, Math.max(9, size * 0.21), 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillText(subBadge, x + half * 0.68, y + half * 0.64);
    ctx.restore();
  }

  // Emote bubble
  if (emote) {
    ctx.save();
    ctx.font = `900 ${Math.max(15, Math.round(size * 0.42))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emote, x, y - half - 22 + Math.sin(performance.now() * 0.01) * 3);
    ctx.restore();
  }

  // Crisp name tag
  if (name) {
    ctx.save();
    ctx.font = '800 11px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(7, 24, 28, 0.9)';
    ctx.strokeText(name, x, y - half - 6);
    ctx.fillStyle = isMe ? '#bef264' : '#ffffff';
    ctx.fillText(name, x, y - half - 6);
    ctx.restore();
  }
}

export function drawMiniToastCanvas(ctx, w, h, text, sub = '', color = '#a3e635') {
  if (!text) return;
  ctx.save();
  ctx.fillStyle = 'rgba(7, 24, 28, 0.78)';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 200, h * 0.16, 400, sub ? 72 : 52, 20);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.font = '700 26px Fredoka, sans-serif';
  ctx.fillStyle = '#fffaf0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h * 0.16 + (sub ? 26 : 26));
  if (sub) {
    ctx.font = '800 13px Nunito, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(sub, w / 2, h * 0.16 + 52);
  }
  ctx.restore();
}
