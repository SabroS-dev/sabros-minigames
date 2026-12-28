import { CHAR_MAP } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { resolveCircleWalls, dist, setupCanvas, makeBotTarget } from './world2d.js';
import { drawCharSprite } from '../sprites.js';
import { FXSystem } from '../fx.js';

const MAPS = {
  prision: {
    name: 'Prisión de Máxima Seguridad',
    bg: '#334155', floorTile: '#3e4d60', wallColor: '#1e293b', wallTop: '#475569',
    exitLabel: 'SALIDA',
    exit: { x: 930, y: 295, r: 38 },
    keys: [{ x: 185, y: 115, label: 'Tarjeta' }, { x: 520, y: 505, label: 'Llave' }],
    guards: [{ role: 'Policía', color: '#2563eb', badge: '👮' }, { role: 'Diddy', color: '#eab308', badge: '🕶️' }],
    runnerLabel: 'Prisionero',
    props: [
      { x: 40, y: 40, w: 90, h: 42, color: '#64748b', icon: '🛏️' },
      { x: 40, y: 510, w: 90, h: 42, color: '#64748b', icon: '🛏️' },
      { x: 350, y: 460, w: 90, h: 55, color: '#475569', icon: '🍽️' }
    ],
    zones: [{ x: 170, y: 310, r: 36, label: 'Sombra' }, { x: 600, y: 120, r: 36, label: 'Sombra' }],
    mud: [],
    walls: [
      { x: 250, y: 0, w: 28, h: 205 }, { x: 250, y: 325, w: 28, h: 275 },
      { x: 480, y: 140, w: 28, h: 260 },
      { x: 700, y: 0, w: 28, h: 185 }, { x: 700, y: 375, w: 28, h: 225 },
      { x: 350, y: 220, w: 90, h: 28 }, { x: 540, y: 390, w: 120, h: 28 }
    ]
  },
  casa: {
    name: 'Casa (Fuga a la Fiesta)',
    bg: '#6d4c3d', floorTile: '#7c5746', wallColor: '#2e1d16', wallTop: '#4a3126',
    exitLabel: 'FIESTA 🎉',
    exit: { x: 930, y: 300, r: 38 },
    keys: [{ x: 175, y: 495, label: 'Chaqueta' }, { x: 540, y: 105, label: 'Llaves' }],
    guards: [{ role: 'Mamá', color: '#ec4899', badge: '👩' }, { role: 'Papá', color: '#0284c7', badge: '👨' }],
    runnerLabel: 'Hijo',
    props: [
      { x: 60, y: 45, w: 120, h: 65, color: '#be123c', icon: '🛏️' },
      { x: 310, y: 450, w: 110, h: 55, color: '#0369a1', icon: '🛋️' },
      { x: 560, y: 380, w: 95, h: 70, color: '#ca8a04', icon: '📺' }
    ],
    zones: [{ x: 155, y: 260, r: 36, label: 'Armario' }, { x: 760, y: 470, r: 36, label: 'Planta' }],
    mud: [],
    walls: [
      { x: 240, y: 120, w: 26, h: 360 },
      { x: 460, y: 0, w: 26, h: 215 }, { x: 460, y: 355, w: 26, h: 245 },
      { x: 680, y: 155, w: 26, h: 290 },
      { x: 320, y: 260, w: 95, h: 26 }, { x: 540, y: 240, w: 90, h: 26 }
    ]
  },
  latam: {
    name: 'LATAM (Darién → USA)',
    bg: '#1f4e2f', floorTile: '#265c38', wallColor: '#0f2b19', wallTop: '#166534',
    exitLabel: 'USA 🇺🇸',
    exit: { x: 930, y: 300, r: 42 },
    keys: [{ x: 260, y: 130, label: 'Pasaporte' }, { x: 565, y: 470, label: 'Agua' }],
    guards: [{ role: 'Migración', color: '#0f766e', badge: '🛂' }],
    runnerLabel: 'Viajero',
    props: [
      { x: 60, y: 480, w: 70, h: 60, color: '#14532d', icon: '🌳' },
      { x: 510, y: 80, w: 70, h: 60, color: '#14532d', icon: '🌴' },
      { x: 810, y: 70, w: 90, h: 50, color: '#1e3a8a', icon: '🗽' }
    ],
    zones: [{ x: 165, y: 290, r: 40, label: 'Selva' }, { x: 575, y: 280, r: 40, label: 'Arbusto' }],
    mud: [{ x: 305, y: 240, w: 90, h: 230 }], // Muddy river slows crossing!
    walls: [
      { x: 205, y: 205, w: 80, h: 170 },
      { x: 410, y: 40, w: 58, h: 215 },
      { x: 430, y: 385, w: 100, h: 135 },
      { x: 670, y: 0, w: 26, h: 215 }, { x: 670, y: 365, w: 26, h: 235 },
      { x: 760, y: 240, w: 48, h: 110 }
    ]
  }
};

export function createEscapeMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const WORLD_W = 1000, WORLD_H = 600;
  const mapDef = MAPS[config.map] || MAPS.prision;
  const totalTime = parseInt(config.duration || '150', 10);
  const fx = new FXSystem();
  let destroyed = false, rafId = null, lastT = performance.now(), netTick = 0;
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
      const x = a.isGuard ? 600 + gi * 115 : 75;
      const y = a.isGuard ? 150 + gi * 185 : 130 + ri * 95;
      if (a.isGuard) gi++; else ri++;
      entities[a.id] = {
        id: a.id, name: a.name, charId: a.charId, isBot: !!a.isBot,
        role: a.role, isGuard: a.isGuard, badge: a.guardBadge || '',
        color: a.guardColor || (CHAR_MAP[a.charId]?.color || '#84cc16'),
        x, y, ang: a.isGuard ? Math.PI : 0, flip: false, status: 'active', sneaking: false, sprinting: false,
        alert: false, dustCd: 0,
        patrolTarget: { x: 380 + Math.random() * 440, y: 120 + Math.random() * 360 }
      };
    });
    sim = {
      timeLeft: totalTime,
      keys: mapDef.keys.map((k, i) => ({ id: i, ...k, taken: false })),
      entities,
      unlockProgress: 0, // Hold near exit to unlock (0..1)!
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
      title: guardsWin ? `¡${mapDef.guards.map(g => g.role).join(' y ')} frustraron la fuga!` : '¡Fuga épica completada!',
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
    const allKeys = sim.keys.every(k => k.taken);

    ents.forEach(e => {
      if (e.status !== 'active') return;
      let inp = { x: 0, y: 0, a: false, b: false };
      if (e.id === myId) inp = input.sample();
      else if (e.isBot) {
        if (e.isGuard) {
          const near = activeRunners.find(r => {
            const inShadow = mapDef.zones.some(z => dist(r.x, r.y, z.x, z.y) < z.r);
            const detectR = r.sprinting ? 290 : (r.sneaking || inShadow) ? 95 : 210;
            return dist(e.x, e.y, r.x, r.y) < detectR;
          });
          e.alert = !!near;
          let target = near ? { x: near.x, y: near.y } : e.patrolTarget;
          if (!near && dist(e.x, e.y, target.x, target.y) < 30) {
            e.patrolTarget = { x: 160 + Math.random() * 680, y: 80 + Math.random() * 440 };
            target = e.patrolTarget;
          }
          inp = { ...makeBotTarget(e.x, e.y, target.x, target.y), a: !!near, b: false };
        } else {
          const nextKey = sim.keys.find(k => !k.taken);
          const goal = nextKey || mapDef.exit;
          inp = { ...makeBotTarget(e.x, e.y, goal.x, goal.y), a: false, b: false };
        }
      } else if (remoteInputs[e.id]) inp = remoteInputs[e.id];

      const inMud = mapDef.mud.some(m => e.x >= m.x && e.x <= m.x + m.w && e.y >= m.y && e.y <= m.y + m.h);
      e.sneaking = !e.isGuard && inp.b;
      e.sprinting = !e.isGuard && inp.a && !e.sneaking && Math.hypot(inp.x, inp.y) > 0.2;
      const baseSpeed = (e.isGuard ? (e.alert ? 174 : 138) : (e.sneaking ? 98 : e.sprinting ? 202 : 152)) * (inMud ? 0.58 : 1);
      if (Math.hypot(inp.x, inp.y) > 0.1) {
        e.ang = Math.atan2(inp.y, inp.x);
        if (Math.abs(inp.x) > 0.1) e.flip = inp.x < 0;
        e.dustCd -= dt;
        if (e.dustCd <= 0) {
          e.dustCd = e.sprinting ? 0.12 : 0.28;
          fx.dust(e.x, e.y + 18, inMud ? 'rgba(120,53,15,0.6)' : 'rgba(255,250,240,0.4)', 2);
          if (e.sprinting) fx.ring(e.x, e.y, 64, 'rgba(253,224,71,0.35)', 2, 0.35);
        }
      }

      const res = resolveCircleWalls(e.x + inp.x * baseSpeed * dt, e.y + inp.y * baseSpeed * dt, 18, mapDef.walls, WORLD_W, WORLD_H);
      e.x = res.x; e.y = res.y;

      if (!e.isGuard) {
        sim.keys.forEach(k => {
          if (!k.taken && dist(e.x, e.y, k.x, k.y) < 36) {
            k.taken = true;
            fx.burst(k.x, k.y, 18, { colors: ['#fde047', '#fff'] });
            fx.popup(k.x, k.y - 26, `+ ${k.label}!`, '#fde047', 18);
            sfx.coin();
          }
        });
        if (allKeys && !sim.exitOpen && dist(e.x, e.y, mapDef.exit.x, mapDef.exit.y) < mapDef.exit.r + 22) {
          sim.unlockProgress = Math.min(1, sim.unlockProgress + dt * 0.58);
          if (sim.unlockProgress >= 1) {
            sim.exitOpen = true;
            fx.ring(mapDef.exit.x, mapDef.exit.y, 120, '#84cc16', 6);
            sfx.star();
          }
        }
        if (sim.exitOpen && dist(e.x, e.y, mapDef.exit.x, mapDef.exit.y) < mapDef.exit.r + 14) {
          e.status = 'escaped';
          fx.confetti(WORLD_W, WORLD_H, 30);
          sfx.win();
        }
      } else {
        activeRunners.forEach(r => {
          const inShadow = mapDef.zones.some(z => dist(r.x, r.y, z.x, z.y) < z.r);
          const catchR = config.stealth && (r.sneaking || inShadow) ? 26 : 38;
          if (dist(e.x, e.y, r.x, r.y) < catchR) {
            r.status = 'caught';
            fx.burst(r.x, r.y, 14, { colors: ['#ef4444', '#fff'] });
            fx.addShake(8);
            sfx.hit();
          }
        });
      }
    });

    const stillActive = runners.filter(e => e.status === 'active');
    const escaped = runners.filter(e => e.status === 'escaped');
    if (stillActive.length === 0 || sim.timeLeft <= 0) {
      finish(escaped.length === 0, escaped.length > 0 ? `${escaped.length} escaparon` : 'Todos atrapados');
      sim = null;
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
    const scale = Math.min(vw / WORLD_W, vh / WORLD_H);
    const ox = (vw - WORLD_W * scale) / 2;
    const oy = (vh - WORLD_H * scale) / 2;

    ctx.fillStyle = '#071c20';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    fx.applyShake(ctx);

    // Textured floor
    ctx.fillStyle = mapDef.bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = mapDef.floorTile;
    for (let y = 0; y < WORLD_H; y += 50) {
      for (let x = ((y / 50) % 2) * 50; x < WORLD_W; x += 100) {
        ctx.fillRect(x, y, 50, 50);
      }
    }

    // Mud / river (Darién)
    mapDef.mud.forEach(m => {
      ctx.fillStyle = '#5c4033';
      ctx.beginPath(); ctx.roundRect(m.x, m.y, m.w, m.h, 24); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      for (let yy = m.y + 20; yy < m.y + m.h; yy += 38) {
        ctx.beginPath(); ctx.moveTo(m.x + 14, yy + Math.sin(now * 0.003 + yy) * 4); ctx.lineTo(m.x + m.w - 14, yy); ctx.stroke();
      }
    });

    // Stealth shadow / bush zones
    mapDef.zones.forEach(z => {
      ctx.fillStyle = 'rgba(15,23,42,0.48)';
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(163,230,53,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '800 10px Nunito, sans-serif'; ctx.fillStyle = '#dcfca6'; ctx.textAlign = 'center';
      ctx.fillText(z.label, z.x, z.y + z.r + 12);
    });

    // Decorative props
    mapDef.props.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 10); ctx.fill();
      ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.icon, p.x + p.w / 2, p.y + p.h / 2);
    });

    // Exit gate with unlock ring
    ctx.beginPath(); ctx.arc(mapDef.exit.x, mapDef.exit.y, mapDef.exit.r, 0, Math.PI * 2);
    ctx.fillStyle = sim?.exitOpen ? 'rgba(132,204,22,0.45)' : 'rgba(239,68,68,0.28)';
    ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = sim?.exitOpen ? '#84cc16' : '#ef4444'; ctx.stroke();
    if (sim && sim.unlockProgress > 0 && !sim.exitOpen) {
      ctx.beginPath();
      ctx.arc(mapDef.exit.x, mapDef.exit.y, mapDef.exit.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sim.unlockProgress);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 6; ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.font = '900 13px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(mapDef.exitLabel, mapDef.exit.x, mapDef.exit.y + 4);

    // 3D beveled walls
    mapDef.walls.forEach(w => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(w.x + 5, w.y + 7, w.w, w.h);
      ctx.fillStyle = mapDef.wallColor;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = mapDef.wallTop;
      ctx.fillRect(w.x, w.y, w.w, Math.min(8, w.h));
    });

    if (sim) {
      sim.keys.forEach(k => {
        if (k.taken) return;
        const bob = Math.sin(now * 0.006 + k.id) * 4;
        ctx.beginPath(); ctx.arc(k.x, k.y + bob, 18, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250,204,21,0.3)'; ctx.fill();
        ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🔑', k.x, k.y + bob);
        ctx.font = '800 11px Nunito, sans-serif'; ctx.fillStyle = '#fef08a';
        ctx.fillText(k.label, k.x, k.y + 28);
      });

      Object.values(sim.entities).forEach(e => {
        if (e.status !== 'active') return;
        if (e.isGuard) {
          const g = ctx.createRadialGradient(e.x, e.y, 12, e.x, e.y, 165);
          g.addColorStop(0, e.alert ? 'rgba(239,68,68,0.42)' : 'rgba(253,224,71,0.32)');
          g.addColorStop(1, 'rgba(253,224,71,0)');
          ctx.beginPath(); ctx.moveTo(e.x, e.y);
          ctx.arc(e.x, e.y, 165, e.ang - 0.45, e.ang + 0.45);
          ctx.closePath(); ctx.fillStyle = g; ctx.fill();
        }
        drawCharSprite(ctx, e.charId, e.x, e.y, 40, {
          isMe: e.id === myId, flipX: e.flip,
          alpha: e.sneaking ? 0.58 : 1,
          ringColor: e.isGuard ? e.color : '#84cc16',
          subBadge: e.isGuard ? e.badge : '',
          emote: e.isGuard && e.alert ? '❗' : '',
          name: `${e.name} (${e.role})`
        });
      });

      const me = sim.entities[myId];
      const takenCount = sim.keys.filter(k => k.taken).length;
      hud.innerHTML = `
        <div class="hud-pill">${escapeHtml(mapDef.name)} • ⏱ ${Math.max(0, Math.ceil(sim.timeLeft))}s</div>
        <div class="hud-pill ${sim.exitOpen ? 'ok' : ''}">🔑 ${takenCount}/${sim.keys.length} ${sim.exitOpen ? '• ¡SALIDA ABIERTA!' : takenCount === sim.keys.length ? '• ¡Quédate en la puerta para abrir!' : ''}</div>
        <div class="hud-pill">${me ? `${escapeHtml(me.role)} ${me.status !== 'active' ? `(${me.status})` : ''}` : ''}</div>
      `;
    }

    fx.draw(ctx);
    ctx.restore();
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
