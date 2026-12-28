import { CHAR_MAP } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { resolveCircleWalls, dist, setupCanvas, makeBotTarget } from './world2d.js';
import { drawCharSprite } from '../sprites.js';
import { FXSystem } from '../fx.js';

const HIDE_MAPS = {
  casa: {
    name: 'Casa', bg: '#6b4f3d', tile: '#7a5b47', wall: '#2a1d15', wallTop: '#4c3426',
    walls: [
      { x: 250, y: 0, w: 26, h: 215 }, { x: 250, y: 345, w: 26, h: 255 },
      { x: 520, y: 120, w: 26, h: 320 },
      { x: 760, y: 0, w: 26, h: 255 }, { x: 760, y: 385, w: 26, h: 215 }
    ],
    spots: [
      { x: 110, y: 110, icon: '🛏️' }, { x: 110, y: 490, icon: '🚪' }, { x: 400, y: 290, icon: '🛋️' },
      { x: 640, y: 120, icon: '🪴' }, { x: 640, y: 500, icon: '📦' }, { x: 900, y: 300, icon: '🧺' }
    ]
  },
  prision: {
    name: 'Prisión', bg: '#334155', tile: '#3e4e63', wall: '#171c22', wallTop: '#475569',
    walls: [
      { x: 180, y: 120, w: 120, h: 24 }, { x: 180, y: 440, w: 120, h: 24 },
      { x: 470, y: 0, w: 26, h: 210 }, { x: 470, y: 360, w: 26, h: 240 },
      { x: 700, y: 160, w: 140, h: 24 }, { x: 700, y: 420, w: 140, h: 24 }
    ],
    spots: [
      { x: 90, y: 90, icon: '🛏️' }, { x: 240, y: 290, icon: '📦' }, { x: 400, y: 520, icon: '🧺' },
      { x: 600, y: 90, icon: '🗄️' }, { x: 890, y: 290, icon: '📦' }, { x: 900, y: 510, icon: '🛢️' }
    ]
  },
  escuela: {
    name: 'Escuela', bg: '#4b5563', tile: '#566273', wall: '#1e293b', wallTop: '#64748b',
    walls: [
      { x: 220, y: 100, w: 24, h: 160 }, { x: 220, y: 340, w: 24, h: 160 },
      { x: 440, y: 200, w: 140, h: 24 }, { x: 440, y: 380, w: 140, h: 24 },
      { x: 740, y: 100, w: 24, h: 160 }, { x: 740, y: 340, w: 24, h: 160 }
    ],
    spots: [
      { x: 110, y: 180, icon: '🗄️' }, { x: 110, y: 420, icon: '🪑' }, { x: 510, y: 100, icon: '📚' },
      { x: 510, y: 500, icon: '🧺' }, { x: 880, y: 180, icon: '🗄️' }, { x: 880, y: 420, icon: '📦' }
    ]
  }
};

export function createHideMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const W = 1000, H = 600;
  const map = HIDE_MAPS[config.map] || HIDE_MAPS.casa;
  const duration = parseInt(config.duration || '90', 10);
  const fx = new FXSystem();
  let destroyed = false, rafId = null, lastT = performance.now(), netTick = 0;
  const remoteInputs = {};
  let sim = null;

  container.innerHTML = `
    <div class="game-stage">
      <div class="game-canvas-wrap">
        <canvas id="hide-canvas"></canvas>
        <div class="game-hud" id="hide-hud"></div>
      </div>
    </div>
  `;
  const canvas = document.getElementById('hide-canvas');
  const hud = document.getElementById('hide-hud');
  input.mountTouchControls(canvas.parentElement, { labelA: 'CORRER', labelB: 'OCULTAR', showB: true });

  function initHost() {
    const seekerIdx = Math.floor(Math.random() * players.length);
    const entities = {};
    players.forEach((p, i) => {
      const isSeeker = i === seekerIdx;
      const spot = map.spots[i % map.spots.length];
      entities[p.id] = {
        id: p.id, name: p.name, charId: p.charId, isBot: !!p.isBot,
        color: CHAR_MAP[p.charId]?.color || '#84cc16',
        isSeeker, x: isSeeker ? 500 : spot.x, y: isSeeker ? 300 : spot.y,
        ang: 0, flip: false, hidden: false, found: false, tauntCd: 0, taunts: 0,
        target: { x: spot.x, y: spot.y }
      };
    });
    sim = { headstart: 8, timeLeft: duration, seekerId: players[seekerIdx].id, entities };
  }

  function finish(seekerWon) {
    const rankings = Object.values(sim.entities).map(e => ({
      id: e.id, name: e.name, charId: e.charId,
      note: e.isSeeker ? 'Buscador 👀' : (e.found ? 'Encontrado' : `¡Invisible! (${e.taunts} silbidos)`),
      score: e.isSeeker ? (seekerWon ? 'WIN' : 'Buscó') : (e.found ? `${e.taunts * 10} pts` : 'WIN'),
      _s: e.isSeeker ? (seekerWon ? 100 : 20) : (e.found ? 10 + e.taunts : 100 + e.taunts)
    })).sort((a, b) => b._s - a._s);
    onFinish({
      title: seekerWon ? '¡El buscador encontró a todos!' : '¡Los escondidos ganaron!',
      subtitle: `Mapa: ${map.name}`,
      rankings
    });
  }

  function stepHost(dt) {
    if (!sim) return;
    if (sim.headstart > 0) sim.headstart -= dt;
    else sim.timeLeft -= dt;

    const ents = Object.values(sim.entities);
    const hiders = ents.filter(e => !e.isSeeker && !e.found);

    ents.forEach(e => {
      if (e.found) return;
      if (e.tauntCd > 0) e.tauntCd -= dt;
      if (e.isSeeker && sim.headstart > 0) return;

      let inp = { x: 0, y: 0, a: false, b: false };
      if (e.id === myId) inp = input.sample();
      else if (e.isBot) {
        if (e.isSeeker) {
          const targetHider = hiders.find(h => dist(e.x, e.y, h.x, h.y) < (h.hidden ? 90 : 225));
          const goal = targetHider || e.target;
          if (!targetHider && dist(e.x, e.y, e.target.x, e.target.y) < 35) {
            e.target = map.spots[Math.floor(Math.random() * map.spots.length)];
          }
          inp = { ...makeBotTarget(e.x, e.y, goal.x, goal.y), a: !!targetHider, b: false };
        } else {
          const nearSpot = map.spots.reduce((best, s) => dist(e.x, e.y, s.x, s.y) < dist(e.x, e.y, best.x, best.y) ? s : best, map.spots[0]);
          const hideHere = dist(e.x, e.y, nearSpot.x, nearSpot.y) < 28;
          inp = hideHere ? { x: 0, y: 0, a: false, b: true } : { ...makeBotTarget(e.x, e.y, nearSpot.x, nearSpot.y), a: true, b: false };
        }
      } else if (remoteInputs[e.id]) inp = remoteInputs[e.id];

      const nearSpot = map.spots.some(s => dist(e.x, e.y, s.x, s.y) < 46);
      e.hidden = !e.isSeeker && inp.b && nearSpot;
      const spd = e.hidden ? 0 : (e.isSeeker ? 186 : inp.a ? 196 : 150);
      if (Math.hypot(inp.x, inp.y) > 0.1) {
        e.ang = Math.atan2(inp.y, inp.x);
        if (Math.abs(inp.x) > 0.1) e.flip = inp.x < 0;
      }
      const p = resolveCircleWalls(e.x + inp.x * spd * dt, e.y + inp.y * spd * dt, 18, map.walls, W, H);
      e.x = p.x; e.y = p.y;

      if (e.isSeeker && sim.headstart <= 0) {
        hiders.forEach(h => {
          if (dist(e.x, e.y, h.x, h.y) < (h.hidden ? 26 : 38)) {
            h.found = true;
            fx.burst(h.x, h.y, 18, { colors: ['#ef4444', '#fde047'] });
            fx.addShake(9); sfx.hit();
          }
        });
      }
    });

    const remain = ents.filter(e => !e.isSeeker && !e.found);
    if (remain.length === 0) { finish(true); sim = null; }
    else if (sim.timeLeft <= 0) { finish(false); sim = null; }
  }

  function handleAction(fromId, action) {
    if (!isHost || !sim) return;
    if (action.type === 'whistle') {
      const e = sim.entities[fromId];
      if (!e || e.isSeeker || e.found || e.tauntCd > 0) return;
      e.tauntCd = 4; e.taunts++;
      fx.ring(e.x, e.y, 140, '#fde047', 4, 0.7);
      fx.popup(e.x, e.y - 34, '♪ ¡Fiuuu!', '#fde047', 18);
      sfx.whistle();
    }
  }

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

    const { ctx, vw, vh } = setupCanvas(canvas);
    const scale = Math.min(vw / W, vh / H);
    const ox = (vw - W * scale) / 2;
    const oy = (vh - H * scale) / 2;

    ctx.fillStyle = '#071c20';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    fx.applyShake(ctx);

    // Checker floor
    ctx.fillStyle = map.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = map.tile;
    for (let y = 0; y < H; y += 50) for (let x = ((y / 50) % 2) * 50; x < W; x += 100) ctx.fillRect(x, y, 50, 50);

    // Hiding props
    map.spots.forEach(s => {
      ctx.fillStyle = 'rgba(245,158,11,0.22)';
      ctx.strokeStyle = 'rgba(251,191,36,0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(s.x - 26, s.y - 26, 52, 52, 12); ctx.fill(); ctx.stroke();
      ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.icon, s.x, s.y);
    });

    // 3D beveled walls
    map.walls.forEach(w => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(w.x + 5, w.y + 7, w.w, w.h);
      ctx.fillStyle = map.wall; ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = map.wallTop; ctx.fillRect(w.x, w.y, w.w, Math.min(8, w.h));
    });

    if (sim) {
      const me = sim.entities[myId];
      Object.values(sim.entities).forEach(e => {
        if (e.found) return;
        if (me?.isSeeker && !e.isSeeker && e.hidden && dist(me.x, me.y, e.x, e.y) > 95) return;
        drawCharSprite(ctx, e.charId, e.x, e.y, 40, {
          isMe: e.id === myId, flipX: e.flip, alpha: e.hidden ? 0.34 : 1,
          ringColor: e.isSeeker ? '#ef4444' : '#84cc16',
          subBadge: e.isSeeker ? '👀' : (e.hidden ? '🤫' : ''),
          name: e.name
        });
      });

      if (config.fog && me?.isSeeker) {
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, W, H);
        ctx.arc(me.x, me.y, 180, 0, Math.PI * 2, true);
        ctx.fillStyle = 'rgba(4,12,18,0.74)'; ctx.fill('evenodd');
        ctx.restore();
      }
      if (sim.headstart > 0 && me?.isSeeker) {
        ctx.fillStyle = 'rgba(0,0,0,0.82)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fde047'; ctx.font = '700 42px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`🙈 ¡Contando! ${Math.ceil(sim.headstart)}`, W / 2, H / 2);
      }

      const left = Object.values(sim.entities).filter(e => !e.isSeeker && !e.found).length;
      hud.innerHTML = `
        <div class="hud-pill">${escapeHtml(map.name)} • ${sim.headstart > 0 ? `¡Escóndete! ${Math.ceil(sim.headstart)}s` : `⏱ ${Math.max(0, Math.ceil(sim.timeLeft))}s`}</div>
        <div class="hud-pill">${me?.isSeeker ? 'Eres BUSCADOR 👀' : `<button class="btn btn-amber btn-sm" id="hide-whistle" type="button">♪ Silbar</button>`}</div>
        <div class="hud-pill ok">Escondidos: ${left}</div>
      `;
      const wb = document.getElementById('hide-whistle');
      if (wb) wb.onclick = () => net.sendAction({ type: 'whistle' });
    }

    fx.draw(ctx);
    ctx.restore();
    rafId = requestAnimationFrame(draw);
  }

  if (isHost) initHost();
  draw();

  return {
    onRemoteInput(fromId, inp) { remoteInputs[fromId] = inp; },
    onRemoteAction: handleAction,
    onRemoteSnapshot(snap) { sim = snap; },
    destroy() { destroyed = true; cancelAnimationFrame(rafId); }
  };
}
