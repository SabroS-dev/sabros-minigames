import { CHAR_MAP } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { resolveCircleWalls, dist, setupCanvas, drawAvatarToken, makeBotTarget } from './world2d.js';

const HIDE_MAPS = {
  casa: {
    name: 'Casa', bg: '#504235', wall: '#281e17',
    walls: [
      { x: 250, y: 0, w: 26, h: 220 }, { x: 250, y: 340, w: 26, h: 260 },
      { x: 520, y: 120, w: 26, h: 320 },
      { x: 760, y: 0, w: 26, h: 260 }, { x: 760, y: 380, w: 26, h: 220 }
    ],
    spots: [{ x: 110, y: 110 }, { x: 110, y: 490 }, { x: 400, y: 290 }, { x: 640, y: 120 }, { x: 640, y: 500 }, { x: 900, y: 300 }]
  },
  prision: {
    name: 'Prisión', bg: '#303942', wall: '#171c22',
    walls: [
      { x: 180, y: 120, w: 120, h: 24 }, { x: 180, y: 440, w: 120, h: 24 },
      { x: 470, y: 0, w: 26, h: 210 }, { x: 470, y: 360, w: 26, h: 240 },
      { x: 700, y: 160, w: 140, h: 24 }, { x: 700, y: 420, w: 140, h: 24 }
    ],
    spots: [{ x: 90, y: 90 }, { x: 240, y: 290 }, { x: 400, y: 520 }, { x: 600, y: 90 }, { x: 890, y: 290 }, { x: 900, y: 510 }]
  },
  escuela: {
    name: 'Escuela', bg: '#475569', wall: '#1e293b',
    walls: [
      { x: 220, y: 100, w: 24, h: 160 }, { x: 220, y: 340, w: 24, h: 160 },
      { x: 440, y: 200, w: 140, h: 24 }, { x: 440, y: 380, w: 140, h: 24 },
      { x: 740, y: 100, w: 24, h: 160 }, { x: 740, y: 340, w: 24, h: 160 }
    ],
    spots: [{ x: 110, y: 180 }, { x: 110, y: 420 }, { x: 510, y: 100 }, { x: 510, y: 500 }, { x: 880, y: 180 }, { x: 880, y: 420 }]
  }
};

export function createHideMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const W = 1000, H = 600;
  const map = HIDE_MAPS[config.map] || HIDE_MAPS.casa;
  const duration = parseInt(config.duration || '90', 10);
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
        ang: 0, hidden: false, found: false,
        target: { x: spot.x, y: spot.y }
      };
    });
    sim = { headstart: 8, timeLeft: duration, seekerId: players[seekerIdx].id, entities };
  }

  function finish(seekerWon) {
    const rankings = Object.values(sim.entities).map(e => ({
      id: e.id, name: e.name, charId: e.charId,
      note: e.isSeeker ? 'Buscador 👀' : (e.found ? 'Encontrado' : '¡Invisible! 🏆'),
      score: e.isSeeker ? (seekerWon ? 'WIN' : 'Buscó') : (e.found ? 'OUT' : 'WIN'),
      _s: e.isSeeker ? (seekerWon ? 100 : 20) : (e.found ? 10 : 100)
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
      if (e.isSeeker && sim.headstart > 0) return;

      let inp = { x: 0, y: 0, a: false, b: false };
      if (e.id === myId) inp = input.sample();
      else if (e.isBot) {
        if (e.isSeeker) {
          const targetHider = hiders.find(h => dist(e.x, e.y, h.x, h.y) < (h.hidden ? 90 : 220));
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
      } else if (remoteInputs[e.id]) {
        inp = remoteInputs[e.id];
      }

      const nearSpot = map.spots.some(s => dist(e.x, e.y, s.x, s.y) < 42);
      e.hidden = !e.isSeeker && inp.b && nearSpot;
      const spd = e.hidden ? 0 : (e.isSeeker ? 185 : inp.a ? 190 : 150);
      if (Math.hypot(inp.x, inp.y) > 0.1) e.ang = Math.atan2(inp.y, inp.x);
      const p = resolveCircleWalls(e.x + inp.x * spd * dt, e.y + inp.y * spd * dt, 18, map.walls, W, H);
      e.x = p.x; e.y = p.y;

      if (e.isSeeker && sim.headstart <= 0) {
        hiders.forEach(h => {
          if (dist(e.x, e.y, h.x, h.y) < (h.hidden ? 26 : 36)) {
            h.found = true;
            sfx.hit();
          }
        });
      }
    });

    const remain = ents.filter(e => !e.isSeeker && !e.found);
    if (remain.length === 0) { finish(true); sim = null; }
    else if (sim.timeLeft <= 0) { finish(false); sim = null; }
  }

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

    const { ctx, vw, vh } = setupCanvas(canvas);
    const scale = Math.min(vw / W, vh / H);
    const ox = (vw - W * scale) / 2;
    const oy = (vh - H * scale) / 2;

    ctx.fillStyle = '#091f23';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.fillStyle = map.bg;
    ctx.fillRect(0, 0, W, H);

    // Hiding spots (closets/boxes)
    map.spots.forEach(s => {
      ctx.fillStyle = 'rgba(245,158,11,0.28)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(s.x - 24, s.y - 24, 48, 48, 10);
      ctx.fill(); ctx.stroke();
      ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('📦', s.x, s.y);
    });

    // Walls
    ctx.fillStyle = map.wall;
    map.walls.forEach(w => ctx.fillRect(w.x, w.y, w.w, w.h));

    if (sim) {
      const me = sim.entities[myId];
      Object.values(sim.entities).forEach(e => {
        if (e.found) return;
        // Seeker cannot see hidden players from far away
        if (me?.isSeeker && !e.isSeeker && e.hidden && dist(me.x, me.y, e.x, e.y) > 95) return;
        drawAvatarToken(ctx, e.x, e.y, 18, e.isSeeker ? '#ef4444' : e.color, e.isSeeker ? '👀' : e.name.slice(0, 2).toUpperCase(), {
          isMe: e.id === myId, alpha: e.hidden ? 0.35 : 1, name: e.name,
          ringColor: e.isSeeker ? '#ef4444' : '#84cc16'
        });
      });

      // Fog of war for seeker if enabled
      if (config.fog && me?.isSeeker) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.arc(me.x, me.y, 175, 0, Math.PI * 2, true);
        ctx.fillStyle = 'rgba(0,0,0,0.68)';
        ctx.fill('evenodd');
        ctx.restore();
      }

      const left = Object.values(sim.entities).filter(e => !e.isSeeker && !e.found).length;
      hud.innerHTML = `
        <div class="hud-pill">${escapeHtml(map.name)} • ${sim.headstart > 0 ? `¡Escóndete! ${Math.ceil(sim.headstart)}s` : `⏱ ${Math.max(0, Math.ceil(sim.timeLeft))}s`}</div>
        <div class="hud-pill">${me?.isSeeker ? 'Eres BUSCADOR 👀' : 'Mantén OCULTAR cerca de una 📦'}</div>
        <div class="hud-pill ok">Escondidos: ${left}</div>
      `;
    }

    ctx.restore();
    rafId = requestAnimationFrame(draw);
  }

  if (isHost) initHost();
  draw();

  return {
    onRemoteInput(fromId, inp) { remoteInputs[fromId] = inp; },
    onRemoteSnapshot(snap) { sim = snap; },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
    }
  };
}
