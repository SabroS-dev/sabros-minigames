import { CHAR_MAP, CHARACTERS } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { resolveCircleWalls, dist, setupCanvas, drawAvatarToken, makeBotTarget } from './world2d.js';

const MAPS = {
  prision: {
    name: 'Prisión',
    bg: '#2c363f',
    wallColor: '#1a2026',
    floorLine: '#3d4a54',
    exitLabel: 'SALIDA',
    exit: { x: 930, y: 290, r: 34 },
    keys: [{ x: 200, y: 120, label: 'Tarjeta' }, { x: 520, y: 500, label: 'Llave' }],
    guards: [{ role: 'Policía', color: '#2563eb', badge: '👮' }, { role: 'Diddy', color: '#eab308', badge: '🕶️' }],
    runnerLabel: 'Prisionero',
    walls: [
      { x: 250, y: 0, w: 28, h: 210 }, { x: 250, y: 310, w: 28, h: 290 },
      { x: 480, y: 140, w: 28, h: 260 },
      { x: 700, y: 0, w: 28, h: 190 }, { x: 700, y: 360, w: 28, h: 240 },
      { x: 350, y: 220, w: 90, h: 28 }, { x: 540, y: 390, w: 120, h: 28 }
    ]
  },
  casa: {
    name: 'Casa (Fiesta)',
    bg: '#4a3d31',
    wallColor: '#261d17',
    floorLine: '#5c4d3e',
    exitLabel: 'FIESTA',
    exit: { x: 930, y: 300, r: 34 },
    keys: [{ x: 180, y: 490, label: 'Chaqueta' }, { x: 520, y: 110, label: 'Llaves' }],
    guards: [{ role: 'Mamá', color: '#ec4899', badge: '👩' }, { role: 'Papá', color: '#0284c7', badge: '👨' }],
    runnerLabel: 'Hijo',
    walls: [
      { x: 240, y: 120, w: 26, h: 360 },
      { x: 460, y: 0, w: 26, h: 220 }, { x: 460, y: 350, w: 26, h: 250 },
      { x: 680, y: 160, w: 26, h: 280 },
      { x: 320, y: 260, w: 95, h: 26 }, { x: 540, y: 240, w: 90, h: 26 }
    ]
  },
  latam: {
    name: 'LATAM (Darién → USA)',
    bg: '#23422c',
    wallColor: '#122618',
    floorLine: '#2d5739',
    exitLabel: 'USA 🇺🇸',
    exit: { x: 930, y: 300, r: 38 },
    keys: [{ x: 260, y: 140, label: 'Pasaporte' }, { x: 560, y: 470, label: 'Agua' }],
    guards: [{ role: 'Migración', color: '#0f766e', badge: '🛂' }],
    runnerLabel: 'Viajero',
    walls: [
      { x: 210, y: 210, w: 80, h: 170 },
      { x: 410, y: 40, w: 60, h: 220 },
      { x: 430, y: 380, w: 100, h: 140 },
      { x: 670, y: 0, w: 26, h: 220 }, { x: 670, y: 360, w: 26, h: 240 },
      { x: 760, y: 240, w: 50, h: 110 }
    ]
  }
};

export function createEscapeMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const WORLD_W = 1000, WORLD_H = 600;
  const mapDef = MAPS[config.map] || MAPS.prision;
  const totalTime = parseInt(config.duration || '150', 10);
  let destroyed = false;
  let rafId = null;
  let lastT = performance.now();
  let netTick = 0;
  const remoteInputs = {};
  let sim = null;

  container.innerHTML = `
    <div class="game-stage">
      <div class="game-canvas-wrap">
        <canvas id="escape-canvas"></canvas>
        <div class="game-hud" id="escape-hud"></div>
      </div>
    </div>
  `;
  const canvas = document.getElementById('escape-canvas');
  const hud = document.getElementById('escape-hud');
  input.mountTouchControls(canvas.parentElement, { labelA: 'CORRER', labelB: 'SIGILO', showB: true });

  // Always fill virtual role NPCs if fewer than needed so Prisión always has Diddy + Policía, Casa has Mamá + Papá, LATAM has Migración!
  function buildRoster() {
    const actors = players.map(p => ({ ...p, isNpc: false }));
    const neededGuards = mapDef.guards.length;
    const assigned = [];
    for (let i = 0; i < neededGuards; i++) {
      const gDef = mapDef.guards[i];
      if (i < actors.length - 1) {
        assigned.push({ ...actors[i], role: gDef.role, isGuard: true, guardBadge: gDef.badge, guardColor: gDef.color });
      } else {
        assigned.push({
          id: 'npc_' + i, name: gDef.role, charId: gDef.role === 'Diddy' ? 'diddy' : 'einstein',
          isBot: true, isNpc: true, role: gDef.role, isGuard: true, guardBadge: gDef.badge, guardColor: gDef.color
        });
      }
    }
    const startIdx = Math.min(neededGuards, Math.max(0, actors.length - 1));
    for (let i = startIdx; i < actors.length; i++) {
      assigned.push({ ...actors[i], role: mapDef.runnerLabel, isGuard: false });
    }
    return assigned;
  }

  function initHost() {
    const roster = buildRoster();
    const entities = {};
    let gi = 0, ri = 0;
    roster.forEach(a => {
      const x = a.isGuard ? 610 + gi * 110 : 75;
      const y = a.isGuard ? 150 + gi * 180 : 120 + ri * 95;
      if (a.isGuard) gi++; else ri++;
      entities[a.id] = {
        id: a.id, name: a.name, charId: a.charId, isBot: !!a.isBot,
        role: a.role, isGuard: a.isGuard, badge: a.guardBadge || '', color: a.guardColor || (CHAR_MAP[a.charId]?.color || '#84cc16'),
        x, y, ang: a.isGuard ? Math.PI : 0, status: 'active', sneaking: false,
        patrolTarget: { x: 400 + Math.random() * 450, y: 120 + Math.random() * 380 }
      };
    });
    sim = {
      timeLeft: totalTime,
      keys: mapDef.keys.map((k, i) => ({ id: i, ...k, taken: false })),
      entities,
      exitOpen: false
    };
  }

  function finish(guardsWin, reason) {
    const list = Object.values(sim.entities);
    const rankings = list.map(e => ({
      id: e.id, name: e.name, charId: e.charId,
      note: e.isGuard ? e.role : (e.status === 'escaped' ? '¡Escapó! 🎉' : e.status === 'caught' ? 'Atrapado ⛓️' : 'Sin escapar'),
      score: e.status === 'escaped' ? 'LIBRE' : e.isGuard ? (guardsWin ? 'WIN' : 'Guardia') : 'OUT',
      _s: (e.status === 'escaped' ? 100 : 0) + (e.isGuard && guardsWin ? 90 : 0)
    })).sort((a, b) => b._s - a._s);
    onFinish({
      title: guardsWin ? `¡${mapDef.guards.map(g => g.role).join(' y ')} atraparon a todos!` : '¡Fuga exitosa!',
      subtitle: `${mapDef.name} • ${reason}`,
      rankings
    });
  }

  function stepHost(dt) {
    if (!sim) return;
    sim.timeLeft -= dt;
    const ents = Object.values(sim.entities);
    const runners = ents.filter(e => !e.isGuard);
    const activeRunners = runners.filter(e => e.status === 'active');

    ents.forEach(e => {
      if (e.status !== 'active') return;
      let inp = { x: 0, y: 0, a: false, b: false };
      if (e.id === myId) inp = input.sample();
      else if (e.isBot) {
        if (e.isGuard) {
          // Chase nearest visible active runner or patrol
          let target = e.patrolTarget;
          const near = activeRunners.find(r => dist(e.x, e.y, r.x, r.y) < (r.sneaking ? 115 : 220));
          if (near) target = { x: near.x, y: near.y };
          else if (dist(e.x, e.y, target.x, target.y) < 30) {
            e.patrolTarget = { x: 160 + Math.random() * 680, y: 80 + Math.random() * 440 };
            target = e.patrolTarget;
          }
          inp = { ...makeBotTarget(e.x, e.y, target.x, target.y), a: !!near, b: false };
        } else {
          const nextKey = sim.keys.find(k => !k.taken);
          const goal = nextKey ? { x: nextKey.x, y: nextKey.y } : mapDef.exit;
          inp = { ...makeBotTarget(e.x, e.y, goal.x, goal.y), a: false, b: false };
        }
      } else if (remoteInputs[e.id]) {
        inp = remoteInputs[e.id];
      }

      e.sneaking = !e.isGuard && inp.b;
      const baseSpeed = e.isGuard ? 158 : (e.sneaking ? 95 : inp.a ? 198 : 152);
      if (Math.hypot(inp.x, inp.y) > 0.1) e.ang = Math.atan2(inp.y, inp.x);
      const res = resolveCircleWalls(e.x + inp.x * baseSpeed * dt, e.y + inp.y * baseSpeed * dt, 18, mapDef.walls, WORLD_W, WORLD_H);
      e.x = res.x;
      e.y = res.y;

      if (!e.isGuard) {
        // Grab keys
        sim.keys.forEach(k => {
          if (!k.taken && dist(e.x, e.y, k.x, k.y) < 34) {
            k.taken = true;
            sfx.coin();
          }
        });
        sim.exitOpen = sim.keys.every(k => k.taken);
        // Escape!
        if (sim.exitOpen && dist(e.x, e.y, mapDef.exit.x, mapDef.exit.y) < mapDef.exit.r + 12) {
          e.status = 'escaped';
          sfx.win();
        }
      } else {
        // Catch runners
        activeRunners.forEach(r => {
          const catchRange = config.stealth && r.sneaking ? 26 : 36;
          if (dist(e.x, e.y, r.x, r.y) < catchRange) {
            r.status = 'caught';
            sfx.hit();
          }
        });
      }
    });

    const stillActive = runners.filter(e => e.status === 'active');
    const escaped = runners.filter(e => e.status === 'escaped');
    if (stillActive.length === 0 || sim.timeLeft <= 0) {
      finish(escaped.length === 0, escaped.length > 0 ? `${escaped.length} escaparon` : 'Nadie logró salir');
      sim = null;
    }
  }

  function draw() {
    if (destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    if (isHost) {
      stepHost(dt);
      netTick += dt;
      if (sim && netTick >= 0.05) {
        netTick = 0;
        net.broadcastSnap(sim);
      }
    } else {
      netTick += dt;
      if (netTick >= 0.05) {
        netTick = 0;
        net.sendInput(input.sample());
      }
    }

    const { ctx, vw, vh } = setupCanvas(canvas);
    const scale = Math.min(vw / WORLD_W, vh / WORLD_H);
    const ox = (vw - WORLD_W * scale) / 2;
    const oy = (vh - WORLD_H * scale) / 2;

    ctx.fillStyle = '#091f23';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Floor
    ctx.fillStyle = mapDef.bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.strokeStyle = mapDef.floorLine;
    ctx.lineWidth = 2;
    for (let x = 0; x <= WORLD_W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); ctx.stroke(); }
    for (let y = 0; y <= WORLD_H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke(); }

    // Exit zone
    ctx.beginPath();
    ctx.arc(mapDef.exit.x, mapDef.exit.y, mapDef.exit.r, 0, Math.PI * 2);
    ctx.fillStyle = sim?.exitOpen ? 'rgba(132,204,22,0.4)' : 'rgba(239,68,68,0.28)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = sim?.exitOpen ? '#84cc16' : '#ef4444';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 13px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(mapDef.exitLabel, mapDef.exit.x, mapDef.exit.y + 4);

    // Walls
    ctx.fillStyle = mapDef.wallColor;
    mapDef.walls.forEach(w => {
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    });

    if (sim) {
      // Keys / puzzle items
      sim.keys.forEach(k => {
        if (k.taken) return;
        ctx.beginPath();
        ctx.arc(k.x, k.y, 16 + Math.sin(now * 0.006) * 3, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.font = '900 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔑', k.x, k.y);
        ctx.font = '800 11px Nunito, sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(k.label, k.x, k.y + 26);
      });

      // Entities + Guard vision cones
      Object.values(sim.entities).forEach(e => {
        if (e.status !== 'active') return;
        if (e.isGuard) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.arc(e.x, e.y, 150, e.ang - 0.45, e.ang + 0.45);
          ctx.closePath();
          ctx.fillStyle = 'rgba(253,224,71,0.18)';
          ctx.fill();
          ctx.restore();
        }
        drawAvatarToken(ctx, e.x, e.y, 18, e.color, e.isGuard ? e.badge : e.name.slice(0, 2).toUpperCase(), {
          isMe: e.id === myId,
          alpha: e.sneaking ? 0.55 : 1,
          name: `${e.name} (${e.role})`,
          ringColor: e.isGuard ? '#ef4444' : '#84cc16'
        });
      });

      const me = sim.entities[myId];
      const takenCount = sim.keys.filter(k => k.taken).length;
      hud.innerHTML = `
        <div class="hud-pill">${escapeHtml(mapDef.name)} • ⏱ ${Math.max(0, Math.ceil(sim.timeLeft))}s</div>
        <div class="hud-pill ${sim.exitOpen ? 'ok' : ''}">🔑 ${takenCount}/${sim.keys.length} ${sim.exitOpen ? '• ¡CORRE A LA SALIDA!' : ''}</div>
        <div class="hud-pill">${me ? `Rol: ${escapeHtml(me.role)} ${me.status !== 'active' ? `(${me.status})` : ''}` : ''}</div>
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
