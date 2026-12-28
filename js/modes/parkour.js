import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { setupCanvas } from './world2d.js';
import { drawCharSprite } from '../sprites.js';
import { FXSystem } from '../fx.js';

const MAPS = {
  fabrica: {
    name: 'Fábrica de Limón', sky1: '#115e59', sky2: '#042f2e', plat: '#84cc16', platSide: '#4d7c0f', deco: 'gear',
    plats: [
      { x: 0, y: 470, w: 175, h: 42 },
      { x: 220, y: 430, w: 135, h: 28, trap: 'floor', coin: true },
      { x: 400, y: 380, w: 135, h: 28, trap: 'spikes' },
      { x: 580, y: 420, w: 120, h: 28, spring: true },
      { x: 730, y: 290, w: 140, h: 28, trap: 'fire', checkpoint: true },
      { x: 915, y: 340, w: 130, h: 28, trap: 'saw', coin: true },
      { x: 1090, y: 285, w: 130, h: 28, trap: 'floor' },
      { x: 1265, y: 245, w: 175, h: 42 }
    ],
    goal: { x: 1365, y: 195 }
  },
  volcan: {
    name: 'Puente Volcánico', sky1: '#7c2d12', sky2: '#1c0a0a', plat: '#f59e0b', platSide: '#92400e', deco: 'lava',
    plats: [
      { x: 0, y: 470, w: 165, h: 42 },
      { x: 210, y: 445, w: 130, h: 28, trap: 'spikes', coin: true },
      { x: 385, y: 390, w: 135, h: 28, trap: 'fire' },
      { x: 565, y: 350, w: 130, h: 28, trap: 'saw', checkpoint: true },
      { x: 740, y: 410, w: 115, h: 28, spring: true },
      { x: 900, y: 285, w: 135, h: 28, trap: 'floor', coin: true },
      { x: 1080, y: 335, w: 130, h: 28, trap: 'spikes' },
      { x: 1255, y: 265, w: 185, h: 42 }
    ],
    goal: { x: 1360, y: 215 }
  },
  torre: {
    name: 'Torre Neón', sky1: '#0f172a', sky2: '#020617', plat: '#38bdf8', platSide: '#0369a1', deco: 'city',
    plats: [
      { x: 0, y: 470, w: 165, h: 42 },
      { x: 205, y: 400, w: 130, h: 28, trap: 'floor', coin: true },
      { x: 375, y: 330, w: 130, h: 28, trap: 'spikes' },
      { x: 550, y: 410, w: 115, h: 28, spring: true },
      { x: 705, y: 265, w: 140, h: 28, trap: 'saw', checkpoint: true },
      { x: 895, y: 335, w: 130, h: 28, trap: 'fire', coin: true },
      { x: 1070, y: 270, w: 130, h: 28, trap: 'floor' },
      { x: 1250, y: 225, w: 190, h: 42 }
    ],
    goal: { x: 1360, y: 175 }
  }
};

const TRAP_INFO = {
  spikes: { label: 'Pinchos', icon: '▲' },
  fire: { label: 'Fuego', icon: '🔥' },
  floor: { label: 'Quitar piso', icon: '🕳️' },
  saw: { label: 'Sierra', icon: '⚙️' }
};

export function createParkourMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const W = 1440, H = 560;
  const map = MAPS[config.map] || MAPS.fabrica;
  const maxLives = parseInt(config.lives || '3', 10);
  const trapCdMs = config.trapCd === 'fast' ? 2400 : config.trapCd === 'slow' ? 6200 : 4000;
  const fx = new FXSystem();
  let destroyed = false, rafId = null, lastT = performance.now(), netTick = 0;
  const remoteInputs = {};
  let sim = null;

  container.innerHTML = `
    <div class="game-stage">
      <div class="game-canvas-wrap">
        <canvas id="pk-canvas"></canvas>
        <div class="game-hud" id="pk-hud"></div>
      </div>
      <div class="trap-bar hidden" id="trap-bar"></div>
    </div>
  `;
  const canvas = document.getElementById('pk-canvas');
  const hud = document.getElementById('pk-hud');
  const trapBar = document.getElementById('trap-bar');

  let localIsTrapper = false;

  function initHost() {
    const tIdx = Math.floor(Math.random() * players.length);
    const tid = players[tIdx].id;
    const runners = {};
    players.forEach((p, i) => {
      if (p.id === tid) return;
      runners[p.id] = {
        id: p.id, name: p.name, charId: p.charId, isBot: !!p.isBot,
        x: 55 + (i % 3) * 32, y: 425, vx: 0, vy: 0, onGround: false, flip: false,
        cpX: 55, cpY: 425, coins: 0,
        lives: maxLives, finished: false, dead: false
      };
    });
    sim = {
      trapperId: tid,
      timeLeft: 110,
      coins: map.plats.map((p, i) => p.coin ? { idx: i, x: p.x + p.w / 2, y: p.y - 34, taken: false } : null).filter(Boolean),
      traps: map.plats.map((p, i) => p.trap ? { idx: i, type: p.trap, activeUntil: 0, cdUntil: 0 } : null).filter(Boolean),
      runners
    };
  }

  function triggerTrap(fromId, trapIdx) {
    if (!isHost || !sim || fromId !== sim.trapperId) return;
    const tr = sim.traps.find(t => t.idx === trapIdx);
    if (!tr || Date.now() < tr.cdUntil) return;
    tr.activeUntil = Date.now() + 2000;
    tr.cdUntil = Date.now() + trapCdMs;
    const pl = map.plats[trapIdx];
    fx.burst(pl.x + pl.w / 2, pl.y, 16, { colors: ['#ef4444', '#facc15', '#fff'] });
    fx.addShake(7);
    sfx.boom();
  }

  function finish(trapperWon) {
    const rlist = Object.values(sim.runners);
    const trapper = players.find(p => p.id === sim.trapperId);
    const rankings = [
      {
        id: trapper.id, name: trapper.name, charId: trapper.charId,
        note: 'Tramposo (CCTV) 🪤',
        score: trapperWon ? 'WIN' : 'Trolleó',
        _s: trapperWon ? 105 : 15
      },
      ...rlist.map(r => ({
        id: r.id, name: r.name, charId: r.charId,
        note: r.finished ? `¡Meta! (🪙 ${r.coins})` : (r.dead ? 'Sin vidas' : 'En camino'),
        score: r.finished ? 'META' : (maxLives >= 999 ? '∞' : `❤️ ${r.lives}`),
        _s: r.finished ? 130 + r.coins * 5 : r.x * 0.05 + r.coins
      }))
    ].sort((a, b) => b._s - a._s);
    onFinish({
      title: trapperWon ? `¡${trapper.name} trolleó a todos!` : '¡Vencieron las trampas!',
      subtitle: `Mapa: ${map.name}`,
      rankings
    });
  }

  function hurtRunner(r) {
    fx.burst(r.x, r.y, 16, { colors: ['#ef4444', '#fde047'] });
    fx.addShake(9); sfx.hit();
    if (maxLives < 999) r.lives--;
    if (r.lives <= 0 && maxLives < 999) r.dead = true;
    else { r.x = r.cpX; r.y = r.cpY; r.vx = 0; r.vy = 0; }
  }

  function stepHost(dt) {
    if (!sim) return;
    sim.timeLeft -= dt;
    const nowMs = Date.now();

    // Bot trapper watches runners with realistic cooldowns
    const trapperPlayer = players.find(p => p.id === sim.trapperId);
    if (trapperPlayer?.isBot) {
      sim.traps.forEach(tr => {
        if (nowMs < tr.cdUntil) return;
        const pl = map.plats[tr.idx];
        const nearRunner = Object.values(sim.runners).some(r => !r.dead && !r.finished && r.x > pl.x - 30 && r.x < pl.x + pl.w + 30);
        if (nearRunner && Math.random() < 0.055) triggerTrap(sim.trapperId, tr.idx);
      });
    }

    const rlist = Object.values(sim.runners);
    rlist.forEach(r => {
      if (r.dead || r.finished) return;
      let inp = { x: 0, y: 0, a: false };
      if (r.id === myId) inp = input.sample();
      else if (r.isBot) {
        const curPlat = map.plats.find(p => r.x >= p.x && r.x <= p.x + p.w && Math.abs(r.y + 18 - p.y) < 14);
        inp = { x: 0.92, y: 0, a: false };
        if (curPlat && r.x > curPlat.x + curPlat.w - 38) inp.a = true;
      } else if (remoteInputs[r.id]) inp = remoteInputs[r.id];

      r.vx = inp.x * 248;
      if (Math.abs(inp.x) > 0.1) r.flip = inp.x < 0;
      if ((inp.a || inp.y < -0.5) && r.onGround) {
        r.vy = -535; r.onGround = false;
        fx.dust(r.x, r.y + 18, '#fffaf0', 5); sfx.jump();
      }
      r.vy += 1200 * dt;
      const prevY = r.y;
      r.x = Math.max(20, Math.min(W - 20, r.x + r.vx * dt));
      r.y += r.vy * dt;
      r.onGround = false;

      map.plats.forEach((p, idx) => {
        const tr = sim.traps.find(t => t.idx === idx);
        const active = tr && nowMs < tr.activeUntil;
        if (active && tr.type === 'floor') return;

        if (r.x + 15 > p.x && r.x - 15 < p.x + p.w && prevY + 18 <= p.y + 12 && r.y + 18 >= p.y && r.vy >= 0) {
          r.y = p.y - 18;
          r.vy = 0;
          r.onGround = true;
          if (p.checkpoint) { r.cpX = p.x + p.w / 2; r.cpY = p.y - 40; }
          if (p.spring) {
            r.vy = -720; r.onGround = false;
            fx.ring(p.x + p.w / 2, p.y, 60, '#fde047', 4);
            sfx.spring();
          }
          if (active && (tr.type === 'spikes' || tr.type === 'fire' || tr.type === 'saw')) {
            hurtRunner(r);
          }
        }
      });

      sim.coins.forEach(c => {
        if (!c.taken && Math.hypot(r.x - c.x, r.y - c.y) < 30) {
          c.taken = true; r.coins++;
          fx.burst(c.x, c.y, 10, { colors: ['#fde047', '#fff'] }); sfx.coin();
        }
      });

      if (r.y > H + 30) hurtRunner(r);
      if (Math.hypot(r.x - map.goal.x, r.y - map.goal.y) < 48) {
        r.finished = true;
        fx.confetti(W, H, 35); sfx.win();
      }
    });

    const active = rlist.filter(r => !r.dead && !r.finished);
    const won = rlist.filter(r => r.finished);
    if (active.length === 0 || sim.timeLeft <= 0) { finish(won.length === 0); sim = null; }
  }

  let lastTrapKey = '';
  function renderTrapBar() {
    if (!sim || myId !== sim.trapperId) { trapBar.classList.add('hidden'); return; }
    trapBar.classList.remove('hidden');
    const nowMs = Date.now();
    const key = sim.traps.map(tr => `${tr.idx}:${Math.max(0, Math.ceil((tr.cdUntil - nowMs) / 1000))}`).join('|');
    if (key === lastTrapKey) return;
    lastTrapKey = key;
    trapBar.innerHTML = sim.traps.map(tr => {
      const info = TRAP_INFO[tr.type] || { label: 'Trampa', icon: '⚡' };
      const cd = Math.max(0, Math.ceil((tr.cdUntil - nowMs) / 1000));
      return `<button class="btn btn-coral btn-sm" data-trap="${tr.idx}" ${cd > 0 ? 'disabled' : ''}>${info.icon} #${tr.idx} ${info.label} ${cd > 0 ? `(${cd}s)` : ''}</button>`;
    }).join('');
    trapBar.querySelectorAll('[data-trap]').forEach(btn => {
      btn.onclick = () => net.sendAction({ type: 'trap', idx: parseInt(btn.dataset.trap, 10) });
    });
  }

  let controlsMounted = false;
  function draw() {
    if (destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    fx.update(dt);

    if (isHost) {
      stepHost(dt);
      netTick += dt;
      if (sim && netTick >= 0.05) { netTick = 0; net.broadcastSnap(sim); }
    } else {
      netTick += dt;
      if (netTick >= 0.05) { netTick = 0; net.sendInput(input.sample()); }
    }

    if (sim && !controlsMounted) {
      controlsMounted = true;
      localIsTrapper = myId === sim.trapperId;
      if (!localIsTrapper) input.mountTouchControls(canvas.parentElement, { labelA: 'SALTAR', labelB: '', showB: false });
    }

    const { ctx, vw, vh } = setupCanvas(canvas);
    const scale = Math.min(vw / W, vh / H);
    const ox = (vw - W * scale) / 2;
    const oy = (vh - H * scale) / 2;

    const grad = ctx.createLinearGradient(0, 0, 0, vh);
    grad.addColorStop(0, map.sky1); grad.addColorStop(1, map.sky2);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(ox, oy); ctx.scale(scale, scale);
    fx.applyShake(ctx);

    // Parallax themed background decorations
    if (map.deco === 'gear') {
      ctx.fillStyle = 'rgba(163,230,53,0.08)';
      [260, 720, 1180].forEach((gx, i) => {
        ctx.save(); ctx.translate(gx, 220 + (i % 2) * 80); ctx.rotate(now * 0.0007 * (i % 2 === 0 ? 1 : -1));
        for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-14, -76, 28, 30); }
        ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
    } else if (map.deco === 'lava') {
      ctx.fillStyle = 'rgba(239,68,68,0.45)';
      ctx.fillRect(0, H - 30, W, 30);
      for (let i = 0; i < 18; i++) {
        const lx = (i * 89 + now * 0.02) % W;
        const ly = H - 20 - ((i * 53 + now * 0.06) % 240);
        ctx.fillStyle = 'rgba(253,224,71,0.5)';
        ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(56,189,248,0.08)';
      for (let x = 0; x < W; x += 120) ctx.fillRect(x, 120 + (x * 17) % 160, 88, H);
    }

    // Trophy finish
    ctx.font = '50px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🏆', map.goal.x, map.goal.y + Math.sin(now * 0.006) * 4);

    const nowMs = Date.now();
    map.plats.forEach((p, idx) => {
      const tr = sim?.traps.find(t => t.idx === idx);
      const active = tr && nowMs < tr.activeUntil;
      if (active && tr.type === 'floor') {
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.setLineDash([7, 7]);
        ctx.strokeRect(p.x, p.y, p.w, p.h); ctx.setLineDash([]);
        return;
      }
      // 3D platform bevel
      ctx.fillStyle = map.platSide;
      ctx.beginPath(); ctx.roundRect(p.x, p.y + 7, p.w, p.h, 9); ctx.fill();
      ctx.fillStyle = map.plat;
      ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();

      if (p.checkpoint) {
        ctx.font = '24px sans-serif'; ctx.fillText('🚩', p.x + p.w - 22, p.y - 16);
      }
      if (p.spring) {
        ctx.fillStyle = '#facc15'; ctx.fillRect(p.x + p.w / 2 - 22, p.y - 10, 44, 10);
        ctx.font = '18px sans-serif'; ctx.fillText('🚀', p.x + p.w / 2, p.y - 14);
      }
      if (tr) {
        ctx.fillStyle = '#0f172a'; ctx.font = '900 13px Nunito, sans-serif';
        ctx.fillText(`#${idx}`, p.x + p.w / 2, p.y + p.h / 2 + 1);
      }
      if (active && tr.type === 'spikes') {
        ctx.fillStyle = '#ef4444';
        for (let sx = p.x + 8; sx < p.x + p.w - 10; sx += 18) {
          ctx.beginPath(); ctx.moveTo(sx, p.y); ctx.lineTo(sx + 8, p.y - 26); ctx.lineTo(sx + 16, p.y); ctx.fill();
        }
      }
      if (active && tr.type === 'fire') {
        ctx.font = '30px sans-serif';
        for (let sx = p.x + 20; sx < p.x + p.w - 10; sx += 28) ctx.fillText('🔥', sx, p.y - 14 + Math.sin(now * 0.02 + sx) * 3);
      }
      if (active && tr.type === 'saw') {
        const sx = p.x + p.w / 2 + Math.sin(now * 0.01) * (p.w * 0.38);
        ctx.save(); ctx.translate(sx, p.y - 12); ctx.rotate(now * 0.02);
        ctx.font = '34px sans-serif'; ctx.fillText('⚙️', 0, 0); ctx.restore();
      }
    });

    if (sim) {
      sim.coins.forEach(c => {
        if (c.taken) return;
        ctx.font = '24px sans-serif'; ctx.fillText('🪙', c.x, c.y + Math.sin(now * 0.008 + c.idx) * 4);
      });
      Object.values(sim.runners).forEach(r => {
        if (r.dead) return;
        drawCharSprite(ctx, r.charId, r.x, r.y, 40, {
          isMe: r.id === myId, flipX: r.flip, name: r.name,
          emote: maxLives >= 999 ? '∞' : (r.lives <= 1 ? '😰' : '')
        });
      });

      // CCTV Surveillance overlay for Trapper!
      if (localIsTrapper) {
        ctx.fillStyle = 'rgba(0,255,160,0.035)';
        for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
        ctx.strokeStyle = 'rgba(239,68,68,0.6)'; ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, W - 20, H - 20);
        ctx.fillStyle = '#ef4444'; ctx.font = '900 16px monospace'; ctx.textAlign = 'left';
        ctx.fillText('● REC CAM-01', 28, 36);
      }

      const trapperName = players.find(p => p.id === sim.trapperId)?.name || '';
      hud.innerHTML = `
        <div class="hud-pill">${escapeHtml(map.name)} • ⏱ ${Math.max(0, Math.ceil(sim.timeLeft))}s</div>
        <div class="hud-pill ${localIsTrapper ? 'warn' : 'ok'}">${localIsTrapper ? '📹 SALA DE VIGILANCIA — Activa trampas' : `🏃 Corre • Tramposo: ${escapeHtml(trapperName)}`}</div>
      `;
      if (localIsTrapper) renderTrapBar();
    }

    fx.draw(ctx);
    ctx.restore();
    rafId = requestAnimationFrame(draw);
  }

  if (isHost) initHost();
  draw();

  return {
    onRemoteInput(fromId, inp) { remoteInputs[fromId] = inp; },
    onRemoteAction(fromId, action) { if (action.type === 'trap') triggerTrap(fromId, action.idx); },
    onRemoteSnapshot(snap) { sim = snap; },
    destroy() { destroyed = true; cancelAnimationFrame(rafId); }
  };
}
