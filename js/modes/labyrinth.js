import { CHAR_MAP } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { resolveCircleWalls, dist, setupCanvas, makeBotTarget } from './world2d.js';
import { drawCharSprite } from '../sprites.js';
import { FXSystem } from '../fx.js';

function generateMaze(cols, rows, cell) {
  const walls = [];
  const grid = Array.from({ length: rows }, () => Array(cols).fill(1));
  const stack = [[1, 1]];
  grid[1][1] = 0;
  const dirs = [[0, -2], [2, 0], [0, 2], [-2, 0]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next = dirs
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === 1);
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = next[Math.floor(Math.random() * next.length)];
    grid[cy + dy / 2][cx + dx / 2] = 0;
    grid[ny][nx] = 0;
    stack.push([nx, ny]);
  }
  for (let i = 0; i < cols * 2; i++) {
    const rx = 1 + Math.floor(Math.random() * (cols - 2));
    const ry = 1 + Math.floor(Math.random() * (rows - 2));
    grid[ry][rx] = 0;
  }
  const open = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] === 1) walls.push({ x: x * cell, y: y * cell, w: cell, h: cell });
      else open.push({ x: x * cell + cell / 2, y: y * cell + cell / 2 });
    }
  }
  return { walls, open, W: cols * cell, H: rows * cell };
}

export function createLabyrinthMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const sizeMap = { small: [13, 9], med: [15, 11], big: [19, 13] };
  const [cols, rows] = sizeMap[config.size] || sizeMap.med;
  const CELL = 64;
  const totalTime = parseInt(config.duration || '120', 10);
  const keyNeed = parseInt(config.keys || '3', 10);
  const fx = new FXSystem();
  let destroyed = false, rafId = null, lastT = performance.now(), netTick = 0;
  const remoteInputs = {};
  let sim = null;

  container.innerHTML = `
    <div class="game-stage">
      <div class="game-canvas-wrap">
        <canvas id="lab-canvas"></canvas>
        <div class="game-hud" id="lab-hud"></div>
      </div>
    </div>
  `;
  const canvas = document.getElementById('lab-canvas');
  const hud = document.getElementById('lab-hud');
  input.mountTouchControls(canvas.parentElement, { labelA: 'DASH', labelB: '', showB: false });

  function initHost() {
    const maze = generateMaze(cols, rows, CELL);
    const monsterIdx = Math.floor(Math.random() * players.length);
    const open = maze.open;
    const keys = [];
    for (let i = 0; i < keyNeed; i++) {
      const pt = open[Math.floor(((i + 1) / (keyNeed + 2)) * open.length)];
      keys.push({ id: i, x: pt.x, y: pt.y, taken: false });
    }
    const exit = open[open.length - 1];
    const entities = {};
    players.forEach((p, i) => {
      const isBeast = i === monsterIdx;
      const pt = isBeast ? open[Math.floor(open.length / 2)] : open[Math.min(open.length - 1, i)];
      entities[p.id] = {
        id: p.id, name: p.name, charId: p.charId, isBot: !!p.isBot,
        color: isBeast ? '#991b1b' : (CHAR_MAP[p.charId]?.color || '#84cc16'),
        isBeast, x: pt.x, y: pt.y, flip: false, status: 'active',
        dashCd: 0, dashT: 0, slowT: 0,
        patrol: open[Math.floor(Math.random() * open.length)]
      };
    });
    sim = { W: maze.W, H: maze.H, walls: maze.walls, keys, exit, exitOpen: false, timeLeft: totalTime, entities };
    sim._open = open;
  }

  function finish(beastWin) {
    const rankings = Object.values(sim.entities).map(e => ({
      id: e.id, name: e.name, charId: e.charId,
      note: e.isBeast ? 'La Bestia 👹' : (e.status === 'escaped' ? 'Escapó 🏆' : 'Atrapado'),
      score: e.isBeast ? (beastWin ? 'WIN' : 'Cazador') : (e.status === 'escaped' ? 'LIBRE' : 'OUT'),
      _s: e.isBeast ? (beastWin ? 100 : 15) : (e.status === 'escaped' ? 100 : 5)
    })).sort((a, b) => b._s - a._s);
    onFinish({
      title: beastWin ? '¡La Bestia dominó el laberinto!' : '¡Escaparon del laberinto!',
      subtitle: `${sim.keys.filter(k => k.taken).length}/${keyNeed} llaves recolectadas`,
      rankings
    });
  }

  function stepHost(dt) {
    if (!sim) return;
    sim.timeLeft -= dt;
    const ents = Object.values(sim.entities);
    const survivors = ents.filter(e => !e.isBeast && e.status === 'active');

    ents.forEach(e => {
      if (e.status !== 'active') return;
      if (e.dashCd > 0) e.dashCd -= dt;
      if (e.dashT > 0) e.dashT -= dt;
      if (e.slowT > 0) e.slowT -= dt;

      let inp = { x: 0, y: 0, a: false };
      if (e.id === myId) inp = input.sample();
      else if (e.isBot) {
        if (e.isBeast) {
          const near = survivors.sort((a, b) => dist(e.x, e.y, a.x, a.y) - dist(e.x, e.y, b.x, b.y))[0];
          const goal = near && dist(e.x, e.y, near.x, near.y) < 360 ? near : e.patrol;
          if (goal === e.patrol && dist(e.x, e.y, e.patrol.x, e.patrol.y) < 40) {
            e.patrol = sim._open[Math.floor(Math.random() * sim._open.length)];
          }
          inp = { ...makeBotTarget(e.x, e.y, goal.x, goal.y), a: !!near && dist(e.x, e.y, near.x, near.y) < 165 };
        } else {
          const k = sim.keys.find(x => !x.taken);
          const goal = k || sim.exit;
          inp = { ...makeBotTarget(e.x, e.y, goal.x, goal.y), a: false };
        }
      } else if (remoteInputs[e.id]) inp = remoteInputs[e.id];

      if (inp.a && e.dashCd <= 0) {
        e.dashT = 0.28;
        e.dashCd = e.isBeast ? 3.2 : 4.0;
        if (e.isBeast) {
          fx.ring(e.x, e.y, 175, '#ef4444', 5, 0.55);
          fx.addShake(9); sfx.roar();
          survivors.forEach(s => { if (dist(e.x, e.y, s.x, s.y) < 165) s.slowT = 1.6; });
        } else {
          fx.dust(e.x, e.y + 12, '#a3e635', 6); sfx.jump();
        }
      }
      if (Math.abs(inp.x) > 0.1) e.flip = inp.x < 0;
      const spd = (e.isBeast ? 168 : 158) * (e.dashT > 0 ? 1.85 : 1) * (e.slowT > 0 ? 0.58 : 1);
      const p = resolveCircleWalls(e.x + inp.x * spd * dt, e.y + inp.y * spd * dt, 16, sim.walls, sim.W, sim.H);
      e.x = p.x; e.y = p.y;

      if (!e.isBeast) {
        sim.keys.forEach(k => {
          if (!k.taken && dist(e.x, e.y, k.x, k.y) < 30) {
            k.taken = true;
            fx.burst(k.x, k.y, 18, { colors: ['#fde047', '#fff'] });
            fx.popup(k.x, k.y - 24, '+1 🔑', '#fde047', 20);
            sfx.coin();
          }
        });
        sim.exitOpen = sim.keys.every(k => k.taken);
        if (sim.exitOpen && dist(e.x, e.y, sim.exit.x, sim.exit.y) < 34) {
          e.status = 'escaped';
          fx.confetti(sim.W, sim.H, 30); sfx.win();
        }
      } else {
        survivors.forEach(s => {
          if (dist(e.x, e.y, s.x, s.y) < 34) {
            s.status = 'caught';
            fx.burst(s.x, s.y, 18, { colors: ['#ef4444', '#f97316'] });
            fx.addShake(11); sfx.hit();
          }
        });
      }
    });

    const left = ents.filter(e => !e.isBeast && e.status === 'active');
    const esc = ents.filter(e => !e.isBeast && e.status === 'escaped');
    if (left.length === 0 || sim.timeLeft <= 0) { finish(esc.length === 0); sim = null; }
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
      if (sim && netTick >= 0.05) {
        netTick = 0;
        const { _open, ...pub } = sim;
        net.broadcastSnap(pub);
      }
    } else {
      netTick += dt;
      if (netTick >= 0.05) { netTick = 0; net.sendInput(input.sample()); }
    }

    const { ctx, vw, vh } = setupCanvas(canvas);
    ctx.fillStyle = '#070b10'; ctx.fillRect(0, 0, vw, vh);

    if (sim) {
      const scale = Math.min(vw / sim.W, vh / sim.H);
      const ox = (vw - sim.W * scale) / 2;
      const oy = (vh - sim.H * scale) / 2;
      ctx.save();
      ctx.translate(ox, oy); ctx.scale(scale, scale);
      fx.applyShake(ctx);

      // Stone dungeon floor
      ctx.fillStyle = '#1f2937'; ctx.fillRect(0, 0, sim.W, sim.H);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
      for (let x = 0; x <= sim.W; x += CELL) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, sim.H); ctx.stroke(); }
      for (let y = 0; y <= sim.H; y += CELL) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(sim.W, y); ctx.stroke(); }

      // Exit portal with glowing rune ring
      ctx.save();
      const pr = 26 + Math.sin(now * 0.008) * 3;
      const pg = ctx.createRadialGradient(sim.exit.x, sim.exit.y, 6, sim.exit.x, sim.exit.y, pr + 20);
      pg.addColorStop(0, sim.exitOpen ? 'rgba(132,204,22,0.8)' : 'rgba(239,68,68,0.5)');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(sim.exit.x, sim.exit.y, pr + 20, 0, Math.PI * 2); ctx.fill();
      ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sim.exitOpen ? '🚪' : '🔒', sim.exit.x, sim.exit.y);
      ctx.restore();

      // 3D beveled stone walls
      sim.walls.forEach(w => {
        ctx.fillStyle = '#090d16'; ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#1e293b'; ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, w.h - 10);
        ctx.fillStyle = '#334155'; ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, 6);
      });

      // Glowing keys
      sim.keys.forEach(k => {
        if (k.taken) return;
        const bob = Math.sin(now * 0.006 + k.id) * 4;
        const kg = ctx.createRadialGradient(k.x, k.y, 4, k.x, k.y, 34);
        kg.addColorStop(0, 'rgba(250,204,21,0.55)'); kg.addColorStop(1, 'rgba(250,204,21,0)');
        ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(k.x, k.y, 34, 0, Math.PI * 2); ctx.fill();
        ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🔑', k.x, k.y + bob);
      });

      // Entities with real SVG portraits!
      Object.values(sim.entities).forEach(e => {
        if (e.status !== 'active') return;
        drawCharSprite(ctx, e.charId, e.x, e.y, e.isBeast ? 48 : 36, {
          isMe: e.id === myId, flipX: e.flip,
          ringColor: e.isBeast ? '#ef4444' : '#84cc16',
          tint: e.isBeast ? 'rgba(185,28,28,0.28)' : null,
          subBadge: e.isBeast ? '👹' : '',
          emote: e.slowT > 0 ? '😱' : '',
          name: e.name
        });
      });

      // Torchlight glow + heartbeat vignette + compass arrow to next objective
      const me = sim.entities[myId];
      const beast = Object.values(sim.entities).find(e => e.isBeast);
      if (me && me.status === 'active') {
        if (!me.isBeast) {
          const tgt = sim.keys.find(k => !k.taken) || sim.exit;
          const a = Math.atan2(tgt.y - me.y, tgt.x - me.x);
          const ax = me.x + Math.cos(a) * 44, ay = me.y + Math.sin(a) * 44;
          ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
          ctx.fillStyle = sim.exitOpen ? '#84cc16' : '#fde047';
          ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        if (!me.isBeast && beast) {
          const d = dist(me.x, me.y, beast.x, beast.y);
          if (d < 240) {
            const pulse = 0.5 + 0.5 * Math.sin(now * 0.015);
            ctx.fillStyle = `rgba(220,38,38,${(1 - d / 240) * 0.34 * pulse})`;
            ctx.fillRect(0, 0, sim.W, sim.H);
          }
        }
      }

      fx.draw(ctx);
      ctx.restore();
      const got = sim.keys.filter(k => k.taken).length;
      hud.innerHTML = `
        <div class="hud-pill">⏱ ${Math.max(0, Math.ceil(sim.timeLeft))}s</div>
        <div class="hud-pill ${sim.exitOpen ? 'ok' : ''}">🔑 ${got}/${keyNeed} ${sim.exitOpen ? '• ¡PORTAL ABIERTO!' : ''}</div>
        <div class="hud-pill">${me?.isBeast ? `👹 LA BESTIA • Rugido ${me.dashCd > 0 ? Math.ceil(me.dashCd) + 's' : 'LISTO'}` : `🏃 Dash ${me?.dashCd > 0 ? Math.ceil(me.dashCd) + 's' : 'LISTO'}`}</div>
      `;
    }

    rafId = requestAnimationFrame(draw);
  }

  if (isHost) initHost();
  draw();

  return {
    onRemoteInput(fromId, inp) { remoteInputs[fromId] = inp; },
    onRemoteSnapshot(snap) { sim = snap; },
    destroy() { destroyed = true; cancelAnimationFrame(rafId); }
  };
}
