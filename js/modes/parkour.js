import { CHAR_MAP } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { setupCanvas } from './world2d.js';

const MAPS = {
  fabrica: {
    name: 'Fábrica de Limón', sky1: '#1c4f44', sky2: '#0f2d28', platColor: '#84cc16',
    plats: [
      { x: 0, y: 470, w: 190, h: 40 },
      { x: 240, y: 430, w: 150, h: 28, trap: 'floor' },
      { x: 440, y: 380, w: 150, h: 28, trap: 'spikes' },
      { x: 640, y: 410, w: 150, h: 28, trap: 'fire' },
      { x: 840, y: 350, w: 140, h: 28, trap: 'floor' },
      { x: 1030, y: 300, w: 170, h: 40 }
    ],
    goal: { x: 1120, y: 255 }
  },
  volcan: {
    name: 'Puente Volcánico', sky1: '#4c1d1d', sky2: '#1f0d0d', platColor: '#d97706',
    plats: [
      { x: 0, y: 470, w: 170, h: 40 },
      { x: 220, y: 450, w: 140, h: 26, trap: 'spikes' },
      { x: 410, y: 390, w: 140, h: 26, trap: 'fire' },
      { x: 600, y: 340, w: 140, h: 26, trap: 'floor' },
      { x: 790, y: 390, w: 140, h: 26, trap: 'spikes' },
      { x: 980, y: 310, w: 190, h: 40 }
    ],
    goal: { x: 1100, y: 265 }
  },
  torre: {
    name: 'Torre Neón', sky1: '#1e293b', sky2: '#0f172a', platColor: '#38bdf8',
    plats: [
      { x: 0, y: 470, w: 170, h: 40 },
      { x: 210, y: 400, w: 130, h: 26, trap: 'floor' },
      { x: 390, y: 330, w: 130, h: 26, trap: 'spikes' },
      { x: 570, y: 410, w: 140, h: 26, trap: 'fire' },
      { x: 760, y: 320, w: 140, h: 26, trap: 'floor' },
      { x: 960, y: 260, w: 200, h: 40 }
    ],
    goal: { x: 1090, y: 215 }
  }
};

const TRAP_INFO = {
  spikes: { label: 'Pinchos', icon: '▲' },
  fire: { label: 'Fuego', icon: '🔥' },
  floor: { label: 'Quitar piso', icon: '🕳️' }
};

export function createParkourMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const W = 1200, H = 560;
  const map = MAPS[config.map] || MAPS.fabrica;
  const maxLives = parseInt(config.lives || '3', 10);
  const trapCdMs = config.trapCd === 'fast' ? 2500 : config.trapCd === 'slow' ? 6500 : 4200;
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

  const trapperId = players[0].id; // Host starts or first player; randomized in initHost
  let localIsTrapper = false;

  function initHost() {
    const tIdx = Math.floor(Math.random() * players.length);
    const tid = players[tIdx].id;
    const runners = {};
    players.forEach((p, i) => {
      if (p.id === tid) return;
      runners[p.id] = {
        id: p.id, name: p.name, charId: p.charId, isBot: !!p.isBot,
        color: CHAR_MAP[p.charId]?.color || '#84cc16',
        x: 50 + (i % 3) * 32, y: 420, vx: 0, vy: 0, onGround: false,
        lives: maxLives, finished: false, dead: false
      };
    });
    sim = {
      trapperId: tid,
      timeLeft: 100,
      traps: map.plats.map((p, i) => p.trap ? { idx: i, type: p.trap, activeUntil: 0, cdUntil: 0 } : null).filter(Boolean),
      runners
    };
  }

  function triggerTrap(fromId, trapIdx) {
    if (!isHost || !sim || fromId !== sim.trapperId) return;
    const tr = sim.traps.find(t => t.idx === trapIdx);
    if (!tr || Date.now() < tr.cdUntil) return;
    tr.activeUntil = Date.now() + 1800;
    tr.cdUntil = Date.now() + trapCdMs;
    sfx.boom();
  }

  function finish(trapperWon) {
    const rlist = Object.values(sim.runners);
    const trapper = players.find(p => p.id === sim.trapperId);
    const rankings = [
      {
        id: trapper.id, name: trapper.name, charId: trapper.charId,
        note: 'Tramposo (Vigilancia) 🪤',
        score: trapperWon ? 'WIN' : 'Eliminó',
        _s: trapperWon ? 100 : 10
      },
      ...rlist.map(r => ({
        id: r.id, name: r.name, charId: r.charId,
        note: r.finished ? '¡Llegó a la meta! 🏆' : (r.dead ? 'Sin vidas' : 'En camino'),
        score: r.finished ? 'META' : (maxLives >= 999 ? '∞' : `❤️ ${r.lives}`),
        _s: r.finished ? 120 : r.x * 0.05
      }))
    ].sort((a, b) => b._s - a._s);
    onFinish({
      title: trapperWon ? `¡${trapper.name} trolleó a todos!` : '¡Los runners vencieron las trampas!',
      subtitle: `Mapa: ${map.name}`,
      rankings
    });
  }

  function stepHost(dt) {
    if (!sim) return;
    sim.timeLeft -= dt;
    const nowMs = Date.now();

    // Bot trapper fires traps strategically
    const trapperPlayer = players.find(p => p.id === sim.trapperId);
    if (trapperPlayer?.isBot) {
      sim.traps.forEach(tr => {
        if (nowMs < tr.cdUntil) return;
        const pl = map.plats[tr.idx];
        const nearRunner = Object.values(sim.runners).some(r => !r.dead && !r.finished && r.x > pl.x - 40 && r.x < pl.x + pl.w + 40);
        if (nearRunner && Math.random() < 0.08) triggerTrap(sim.trapperId, tr.idx);
      });
    }

    const rlist = Object.values(sim.runners);
    rlist.forEach(r => {
      if (r.dead || r.finished) return;
      let inp = { x: 0, y: 0, a: false };
      if (r.id === myId) inp = input.sample();
      else if (r.isBot) {
        inp = { x: 1, y: 0, a: r.onGround && Math.random() < 0.14 };
        // Jump near right edge of platform
        const curPlat = map.plats.find(p => r.x >= p.x && r.x <= p.x + p.w && Math.abs(r.y + 16 - p.y) < 12);
        if (curPlat && r.x > curPlat.x + curPlat.w - 38) inp.a = true;
      } else if (remoteInputs[r.id]) inp = remoteInputs[r.id];

      r.vx = inp.x * 235;
      if ((inp.a || inp.y < -0.5) && r.onGround) {
        r.vy = -510;
        r.onGround = false;
        sfx.jump();
      }
      r.vy += 1180 * dt;
      const prevY = r.y;
      r.x = Math.max(18, Math.min(W - 18, r.x + r.vx * dt));
      r.y += r.vy * dt;
      r.onGround = false;

      map.plats.forEach((p, idx) => {
        const tr = sim.traps.find(t => t.idx === idx);
        const floorGone = tr && tr.type === 'floor' && nowMs < tr.activeUntil;
        if (floorGone) return;
        if (r.x + 14 > p.x && r.x - 14 < p.x + p.w && prevY + 16 <= p.y + 10 && r.y + 16 >= p.y && r.vy >= 0) {
          r.y = p.y - 16;
          r.vy = 0;
          r.onGround = true;
          if (tr && (tr.type === 'spikes' || tr.type === 'fire') && nowMs < tr.activeUntil) {
            hurtRunner(r);
          }
        }
      });

      if (r.y > H + 30) hurtRunner(r);
      if (Math.hypot(r.x - map.goal.x, r.y - map.goal.y) < 42) {
        r.finished = true;
        sfx.win();
      }
    });

    const active = rlist.filter(r => !r.dead && !r.finished);
    const won = rlist.filter(r => r.finished);
    if (active.length === 0 || sim.timeLeft <= 0) {
      finish(won.length === 0);
      sim = null;
    }
  }

  function hurtRunner(r) {
    sfx.hit();
    if (maxLives < 999) r.lives--;
    if (r.lives <= 0 && maxLives < 999) {
      r.dead = true;
    } else {
      r.x = 60; r.y = 420; r.vx = 0; r.vy = 0;
    }
  }

  let lastTrapKey = '';
  function renderTrapBar() {
    if (!sim || myId !== sim.trapperId) {
      trapBar.classList.add('hidden');
      return;
    }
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
      if (!localIsTrapper) {
        input.mountTouchControls(canvas.parentElement, { labelA: 'SALTAR', labelB: '', showB: false });
      }
    }

    const { ctx, vw, vh } = setupCanvas(canvas);
    const scale = Math.min(vw / W, vh / H);
    const ox = (vw - W * scale) / 2;
    const oy = (vh - H * scale) / 2;

    const grad = ctx.createLinearGradient(0, 0, 0, vh);
    grad.addColorStop(0, map.sky1);
    grad.addColorStop(1, map.sky2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const nowMs = Date.now();
    // Danger floor indicator
    ctx.fillStyle = 'rgba(239,68,68,0.28)';
    ctx.fillRect(0, H - 18, W, 18);

    // Goal trophy
    ctx.font = '44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🏆', map.goal.x, map.goal.y);

    // Platforms & traps
    map.plats.forEach((p, idx) => {
      const tr = sim?.traps.find(t => t.idx === idx);
      const active = tr && nowMs < tr.activeUntil;
      if (active && tr.type === 'floor') {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.setLineDash([]);
        return;
      }
      ctx.fillStyle = map.platColor;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.fill();
      if (tr) {
        ctx.fillStyle = '#111827';
        ctx.font = '900 12px Nunito, sans-serif';
        ctx.fillText(`#${idx}`, p.x + p.w / 2, p.y + p.h / 2 + 1);
      }
      if (active && tr.type === 'spikes') {
        ctx.fillStyle = '#ef4444';
        for (let sx = p.x + 8; sx < p.x + p.w - 8; sx += 18) {
          ctx.beginPath();
          ctx.moveTo(sx, p.y); ctx.lineTo(sx + 8, p.y - 24); ctx.lineTo(sx + 16, p.y);
          ctx.fill();
        }
      }
      if (active && tr.type === 'fire') {
        ctx.font = '28px sans-serif';
        for (let sx = p.x + 20; sx < p.x + p.w - 10; sx += 30) {
          ctx.fillText('🔥', sx, p.y - 14);
        }
      }
    });

    if (sim) {
      Object.values(sim.runners).forEach(r => {
        if (r.dead) return;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 16, 0, Math.PI * 2);
        ctx.fillStyle = r.color;
        ctx.fill();
        ctx.lineWidth = r.id === myId ? 4 : 2.5;
        ctx.strokeStyle = r.id === myId ? '#fff' : '#111';
        ctx.stroke();
        ctx.fillStyle = '#111';
        ctx.font = '900 10px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(r.name.slice(0, 2).toUpperCase(), r.x, r.y + 3);
        ctx.fillStyle = '#fff';
        ctx.fillText(maxLives >= 999 ? '∞' : '❤️'.repeat(Math.min(5, r.lives)), r.x, r.y - 24);
      });

      const trapperName = players.find(p => p.id === sim.trapperId)?.name || '';
      hud.innerHTML = `
        <div class="hud-pill">${escapeHtml(map.name)} • ⏱ ${Math.max(0, Math.ceil(sim.timeLeft))}s</div>
        <div class="hud-pill ${localIsTrapper ? 'warn' : 'ok'}">${localIsTrapper ? '📹 SALA DE VIGILANCIA — Activa trampas abajo' : `🏃 Corre a la meta • Tramposo: ${escapeHtml(trapperName)}`}</div>
      `;
      if (localIsTrapper) renderTrapBar();
    }

    ctx.restore();
    rafId = requestAnimationFrame(draw);
  }

  if (isHost) initHost();
  draw();

  return {
    onRemoteInput(fromId, inp) { remoteInputs[fromId] = inp; },
    onRemoteAction(fromId, action) { if (action.type === 'trap') triggerTrap(fromId, action.idx); },
    onRemoteSnapshot(snap) { sim = snap; },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
    }
  };
}
