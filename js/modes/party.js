import { CHAR_MAP, CHARACTERS } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { setupCanvas } from './world2d.js';
import { drawCharSprite, drawMiniToastCanvas } from '../sprites.js';
import { FXSystem, easeOutBack } from '../fx.js';

const BOARD_LEN = 22;
const TILE_TYPES = [
  'start', 'blue', 'star', 'blue', 'event', 'red', 'star', 'blue',
  'dash', 'boss', 'star', 'blue', 'swap', 'red', 'star', 'event',
  'blue', 'dash', 'star', 'red', 'boss', 'finish'
];
const TILE_TOP = {
  start: '#84cc16', blue: '#0ea5e9', star: '#facc15', red: '#ef4444',
  event: '#a855f7', dash: '#14b8a6', swap: '#f97316', boss: '#dc2626', finish: '#f59e0b'
};
const TILE_SIDE = {
  start: '#4d7c0f', blue: '#0369a1', star: '#ca8a04', red: '#991b1b',
  event: '#6b21a8', dash: '#0f766e', swap: '#c2410c', boss: '#7f1d1d', finish: '#b45309'
};
const TILE_ICON = {
  start: '🏁', blue: '+1', star: '⭐', red: '-2',
  event: '❓', dash: '🚀', swap: '⇄', boss: '💀', finish: '👑'
};

const MINIGAME_LIST = [
  { id: 'stars', name: 'Lluvia de Estrellas', hint: 'Muévete • Atrapa ⭐ y esquiva 💣', btnA: 'DASH' },
  { id: 'crumble', name: 'Pisos que Caen', hint: '¡No pares de moverte! Salta huecos', btnA: 'SALTAR' },
  { id: 'laser', name: 'Ruleta Láser', hint: '¡SALTA los rayos rojos giratorios!', btnA: 'SALTAR' },
  { id: 'hurdles', name: 'Carrera de Vallas', hint: '¡Corre y SALTA vallas por monedas!', btnA: 'SALTAR' }
];

// Deterministic decorative palm trees & clouds around the island
const PALMS = [
  { x: 0.06, y: 0.19, s: 1.0 }, { x: 0.93, y: 0.21, s: 1.1 },
  { x: 0.22, y: 0.86, s: 0.95 }, { x: 0.78, y: 0.85, s: 1.05 },
  { x: 0.49, y: 0.14, s: 0.9 }, { x: 0.12, y: 0.80, s: 0.8 }
];

export function createPartyMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const maxRounds = parseInt(config.rounds || '6', 10);
  const fx = new FXSystem();
  const remoteInputs = {};
  let destroyed = false, rafId = null, lastT = performance.now(), netTick = 0;
  let state = null;
  let botTimer = null;
  let mgIdx = 0;

  // Smooth local visual hopping state (renders smooth hops even on clients!)
  const visualPos = Object.fromEntries(players.map(p => [p.id, { tile: 0, hopT: 0, hopping: false }]));

  container.innerHTML = `
    <div class="game-stage">
      <div class="game-canvas-wrap">
        <canvas id="party-canvas"></canvas>
        <div class="game-hud" id="party-hud"></div>
      </div>
      <div class="party-bar" id="party-bar"></div>
    </div>
  `;
  const canvas = document.getElementById('party-canvas');
  const hud = document.getElementById('party-hud');
  const bar = document.getElementById('party-bar');

  const W = 1040, H = 560;
  const tilePts = [];
  for (let i = 0; i < BOARD_LEN; i++) {
    const t = i / (BOARD_LEN - 1);
    tilePts.push({
      x: 110 + t * (W - 220),
      y: H * 0.53 + Math.sin(t * Math.PI * 3.1) * 142
    });
  }

  function initHost() {
    state = {
      round: 1,
      turnIdx: 0,
      phase: 'wait_roll', // wait_roll | dice_pop | moving | effect | mg_intro | mg_play | mg_result
      phaseTimer: 0,
      diceValue: 1,
      diceRollerId: null,
      moveTarget: 0,
      movePlayerId: null,
      moveStepTimer: 0,
      log: '¡Tira el dado para comenzar!',
      banner: '',
      bannerSub: '',
      bannerColor: '#a3e635',
      positions: Object.fromEntries(players.map(p => [p.id, 0])),
      stars: Object.fromEntries(players.map(p => [p.id, 5])),
      mg: null
    };
    broadcast();
    scheduleBotRoll();
  }

  function broadcast() {
    if (!isHost || !state) return;
    net.broadcastSnap(state);
    renderUI();
  }

  function mountControlsForMini(mgId) {
    const def = MINIGAME_LIST.find(m => m.id === mgId) || MINIGAME_LIST[0];
    input.mountTouchControls(canvas.parentElement, { labelA: def.btnA, labelB: '', showB: false });
  }

  function scheduleBotRoll() {
    clearTimeout(botTimer);
    if (!isHost || destroyed || !state || state.phase !== 'wait_roll') return;
    const cur = players[state.turnIdx];
    if (!cur?.isBot) return;
    state.log = `🤖 ${cur.name} está pensando su tirada...`;
    broadcast();
    // Human-like thinking pause (1.6s - 2.3s) — never instant skip!
    botTimer = setTimeout(() => {
      if (!destroyed && state && state.phase === 'wait_roll') {
        handleAction(cur.id, { type: 'roll' });
      }
    }, 1650 + Math.random() * 650);
  }

  function handleAction(fromId, action) {
    if (!isHost || !state) return;
    if (action.type === 'roll' && state.phase === 'wait_roll') {
      const cur = players[state.turnIdx];
      if (!cur || fromId !== cur.id) return;
      const roll = 1 + Math.floor(Math.random() * 6);
      state.diceValue = roll;
      state.diceRollerId = cur.id;
      state.phase = 'dice_pop';
      state.phaseTimer = 1.05; // Let everyone clearly watch the rolled number!
      state.log = `🎲 ¡${cur.name} sacó un ${roll}!`;
      sfx.dice();
      broadcast();
    }
  }

  function applyTileEffect(pid, pos) {
    const type = TILE_TYPES[pos];
    const pName = players.find(p => p.id === pid)?.name || '';
    const pt = tilePts[pos] || tilePts[0];
    state.banner = '';
    state.bannerSub = '';
    if (type === 'blue') {
      state.stars[pid] += 1; state.log = `${pName} ganó +1 ⭐`;
      fx.popup(pt.x, pt.y - 36, '+1 ⭐', '#38bdf8', 22); sfx.coin();
    } else if (type === 'star') {
      state.stars[pid] += 3; state.log = `⭐ ¡${pName} halló +3 Estrellas!`;
      state.banner = '+3 ⭐'; state.bannerSub = pName; state.bannerColor = '#facc15';
      fx.burst(pt.x, pt.y - 20, 22, { colors: ['#fde047', '#fff', '#f59e0b'] });
      sfx.star();
    } else if (type === 'red') {
      state.stars[pid] = Math.max(0, state.stars[pid] - 2); state.log = `💥 ${pName} perdió -2 ⭐`;
      fx.popup(pt.x, pt.y - 36, '-2 ⭐', '#f87171', 22); fx.addShake(7); sfx.hit();
    } else if (type === 'dash') {
      state.positions[pid] = Math.min(BOARD_LEN - 1, pos + 2);
      state.stars[pid] += 2;
      state.log = `🚀 ¡${pName} turbo +2 casillas y +2 ⭐!`;
      fx.ring(pt.x, pt.y, 70, '#2dd4bf', 5); sfx.boost();
    } else if (type === 'swap' && config.events) {
      const others = players.filter(p => p.id !== pid);
      if (others.length) {
        const other = others[Math.floor(Math.random() * others.length)];
        const tmp = state.stars[pid];
        state.stars[pid] = state.stars[other.id];
        state.stars[other.id] = tmp;
        state.log = `⇄ ¡${pName} intercambió estrellas con ${other.name}!`;
        state.banner = '¡INTERCAMBIO!'; state.bannerSub = `${pName} ⇄ ${other.name}`; state.bannerColor = '#fb923c';
        fx.addShake(8); sfx.boom();
      }
    } else if (type === 'boss' && config.events) {
      const win = Math.random() > 0.38;
      if (win) {
        state.stars[pid] += 4; state.log = `💀 ¡${pName} derrotó al Jefe! +4 ⭐`;
        state.banner = '¡JEFE VENCIDO!'; state.bannerSub = `${pName} gana +4 ⭐`; state.bannerColor = '#a3e635';
        fx.confetti(W, H, 35); sfx.win();
      } else {
        state.stars[pid] = Math.max(0, state.stars[pid] - 3); state.log = `💀 ¡El Jefe aplastó a ${pName}! -3 ⭐`;
        state.banner = '¡APLASTADO!'; state.bannerSub = `${pName} pierde -3 ⭐`; state.bannerColor = '#ef4444';
        fx.addShake(14); sfx.boom();
      }
    } else if (type === 'event' && config.events) {
      const bonus = Math.random() > 0.45 ? 2 : -1;
      state.stars[pid] = Math.max(0, state.stars[pid] + bonus);
      state.log = `❓ Ruleta sorpresa para ${pName}: ${bonus > 0 ? '+2' : '-1'} ⭐`;
      fx.popup(pt.x, pt.y - 36, bonus > 0 ? '+2 ⭐' : '-1 ⭐', bonus > 0 ? '#c084fc' : '#f87171', 22);
      sfx.select();
    } else if (type === 'finish') {
      state.stars[pid] += 6;
      state.positions[pid] = 0;
      state.log = `👑 ¡${pName} completó la vuelta! +6 ⭐`;
      state.banner = '👑 ¡VUELTA!'; state.bannerSub = `${pName} +6 ⭐`; state.bannerColor = '#facc15';
      fx.confetti(W, H, 50); sfx.win();
    }
  }

  // ===== REAL PLAYABLE MARIO PARTY MINIGAMES =====
  function setupMinigame() {
    const def = MINIGAME_LIST[mgIdx % MINIGAME_LIST.length];
    mgIdx++;
    const mg = {
      id: def.id, name: def.name, hint: def.hint,
      countdown: 3.1, lastSec: 4,
      timeLeft: def.id === 'hurdles' ? 16 : 15,
      players: {},
      items: [],
      tiles: [],
      lasers: [],
      hurdles: [],
      winnerId: null
    };

    if (def.id === 'stars') {
      players.forEach((p, i) => {
        mg.players[p.id] = {
          id: p.id, name: p.name, charId: p.charId, isBot: !!p.isBot,
          x: 200 + i * 200, y: H - 86, vx: 0, score: 0, stun: 0, dashCd: 0, dashT: 0, flip: false
        };
      });
    } else if (def.id === 'crumble') {
      const cols = 8, rows = 5, tw = 86, th = 64;
      const sx = (W - cols * tw) / 2, sy = 128;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          mg.tiles.push({ id: r * cols + c, x: sx + c * tw, y: sy + r * th, w: tw - 6, h: th - 6, state: 0, timer: 0 });
        }
      }
      players.forEach((p, i) => {
        mg.players[p.id] = {
          id: p.id, name: p.name, charId: p.charId, isBot: !!p.isBot,
          x: sx + (1.5 + (i % 2) * 4) * tw, y: sy + (1.2 + Math.floor(i / 2) * 2.2) * th,
          z: 0, vz: 0, alive: true, aliveTime: 0, score: 0, flip: false
        };
      });
    } else if (def.id === 'laser') {
      const cx = W / 2, cy = H * 0.54;
      mg.lasers = [
        { ang: 0, speed: 1.55, low: true },
        { ang: Math.PI, speed: -0.95, low: true }
      ];
      players.forEach((p, i) => {
        const a = (i / players.length) * Math.PI * 2;
        mg.players[p.id] = {
          id: p.id, name: p.name, charId: p.charId, isBot: !!p.isBot,
          x: cx + Math.cos(a) * 120, y: cy + Math.sin(a) * 120,
          z: 0, vz: 0, alive: true, score: 0, hitCd: 0, flip: false
        };
      });
    } else if (def.id === 'hurdles') {
      const laneH = 78;
      const topY = 165;
      for (let x = 420; x < 2450; x += 260 + Math.floor(Math.random() * 90)) {
        mg.hurdles.push({ x, h: 36, coin: Math.random() > 0.35 });
      }
      players.forEach((p, i) => {
        mg.players[p.id] = {
          id: p.id, name: p.name, charId: p.charId, isBot: !!p.isBot,
          laneY: topY + i * laneH, x: 90, z: 0, vz: 0, speed: 0,
          score: 0, stun: 0, finished: false, finishTime: 99, flip: false
        };
      });
    }

    state.mg = mg;
    state.phase = 'mg_intro';
    state.phaseTimer = 0;
    state.banner = `🎮 ${def.name}`;
    state.bannerSub = def.hint;
    state.bannerColor = '#38bdf8';
    state.log = `Minijuego: ${def.name}`;
    mountControlsForMini(def.id);
    broadcast();
  }

  function stepMinigameHost(dt) {
    const mg = state.mg;
    if (!mg) return;

    if (state.phase === 'mg_intro') {
      mg.countdown -= dt;
      const sec = Math.ceil(mg.countdown);
      if (sec < mg.lastSec && sec >= 0) {
        mg.lastSec = sec;
        sfx.countdown(sec === 0);
      }
      if (mg.countdown <= 0) {
        state.phase = 'mg_play';
        state.banner = '';
        state.bannerSub = '';
      }
      return;
    }

    mg.timeLeft -= dt;
    const pList = Object.values(mg.players);

    if (mg.id === 'stars') {
      // Spawn stars, diamond stars, and bombs
      if (Math.random() < dt * 2.8) {
        const r = Math.random();
        const kind = r < 0.24 ? 'bomb' : r < 0.36 ? 'diamond' : 'star';
        mg.items.push({
          x: 70 + Math.random() * (W - 140), y: -25,
          vy: (kind === 'diamond' ? 245 : kind === 'bomb' ? 210 : 175) + Math.random() * 80,
          kind, rot: Math.random() * 6
        });
      }
      for (let i = mg.items.length - 1; i >= 0; i--) {
        const it = mg.items[i];
        it.y += it.vy * dt;
        it.rot += dt * 3;
        if (it.y > H + 30) { mg.items.splice(i, 1); continue; }
        for (const p of pList) {
          if (Math.hypot(p.x - it.x, p.y - it.y) < 40) {
            if (it.kind === 'bomb') {
              p.score = Math.max(0, p.score - 2); p.stun = 0.75;
              fx.burst(it.x, it.y, 14, { colors: ['#ef4444', '#f97316', '#111'] });
              fx.popup(p.x, p.y - 36, '-2 💣', '#f87171', 20);
              fx.addShake(9); sfx.boom();
            } else {
              const val = it.kind === 'diamond' ? 3 : 1;
              p.score += val;
              fx.burst(it.x, it.y, 10, { colors: it.kind === 'diamond' ? ['#38bdf8', '#fff'] : ['#fde047', '#fff'] });
              fx.popup(p.x, p.y - 36, `+${val}`, it.kind === 'diamond' ? '#38bdf8' : '#fde047', 22);
              if (val === 3) sfx.star(); else sfx.coin();
            }
            mg.items.splice(i, 1);
            break;
          }
        }
      }
      pList.forEach(p => {
        if (p.stun > 0) { p.stun -= dt; return; }
        if (p.dashCd > 0) p.dashCd -= dt;
        if (p.dashT > 0) p.dashT -= dt;
        let inp = getActorInput(p, () => {
          const good = mg.items.filter(it => it.kind !== 'bomb' && it.y < p.y + 10);
          const bomb = mg.items.find(it => it.kind === 'bomb' && Math.abs(it.x - p.x) < 55 && it.y > p.y - 160 && it.y < p.y);
          if (bomb) return { x: p.x < bomb.x ? -1 : 1, a: true };
          if (!good.length) return { x: 0, a: false };
          const best = good.sort((a, b) => (Math.abs(a.x - p.x) - a.y * 0.4) - (Math.abs(b.x - p.x) - b.y * 0.4))[0];
          const dx = best.x - p.x;
          return { x: Math.abs(dx) < 12 ? 0 : Math.sign(dx) * 0.92, a: Math.abs(dx) > 150 };
        });
        if (inp.a && p.dashCd <= 0) { p.dashT = 0.22; p.dashCd = 1.6; sfx.jump(); fx.dust(p.x, p.y + 20, '#fff', 5); }
        const spd = p.dashT > 0 ? 540 : 310;
        p.x = Math.max(46, Math.min(W - 46, p.x + inp.x * spd * dt));
        if (Math.abs(inp.x) > 0.1) p.flip = inp.x < 0;
      });
      if (mg.timeLeft <= 0) finishMinigame(pList.sort((a, b) => b.score - a.score)[0]);
    } else if (mg.id === 'crumble') {
      mg.tiles.forEach(t => {
        if (t.state === 1) {
          t.timer -= dt;
          if (t.timer <= 0) { t.state = 2; sfx.crack(); fx.burst(t.x + t.w / 2, t.y + t.h / 2, 8, { colors: ['#fbbf24', '#ef4444'] }); }
        }
      });
      pList.forEach(p => {
        if (!p.alive) return;
        p.aliveTime += dt;
        p.score = Math.floor(p.aliveTime * 10);
        let inp = getActorInput(p, () => {
          const safe = mg.tiles.filter(t => t.state === 0);
          const pool = safe.length ? safe : mg.tiles.filter(t => t.state < 2);
          if (!pool.length) return { x: 0, y: 0, a: false };
          const curTile = mg.tiles.find(t => p.x >= t.x && p.x <= t.x + t.w && p.y >= t.y && p.y <= t.y + t.h);
          if (!curTile || curTile.state === 1) {
            const best = pool.sort((a, b) => Math.hypot(a.x + a.w / 2 - p.x, a.y + a.h / 2 - p.y) - Math.hypot(b.x + b.w / 2 - p.x, b.y + b.h / 2 - p.y))[0];
            const dx = best.x + best.w / 2 - p.x, dy = best.y + best.h / 2 - p.y;
            const d = Math.hypot(dx, dy) || 1;
            return { x: (dx / d) * 0.9, y: (dy / d) * 0.9, a: !curTile && p.z === 0 };
          }
          return { x: Math.sin(performance.now() * 0.002 + p.x) * 0.35, y: Math.cos(performance.now() * 0.002 + p.y) * 0.35, a: false };
        });
        if (inp.a && p.z === 0) { p.vz = 260; sfx.jump(); }
        p.vz -= 780 * dt;
        p.z = Math.max(0, p.z + p.vz * dt);
        if (p.z === 0) p.vz = 0;

        p.x += inp.x * 215 * dt;
        p.y += inp.y * 215 * dt;
        if (Math.abs(inp.x) > 0.1) p.flip = inp.x < 0;

        if (p.z <= 2) {
          const under = mg.tiles.find(t => t.state < 2 && p.x >= t.x - 4 && p.x <= t.x + t.w + 4 && p.y >= t.y - 4 && p.y <= t.y + t.h + 4);
          if (!under) {
            p.alive = false;
            sfx.splash(); sfx.hit();
            fx.burst(p.x, p.y, 16, { colors: ['#38bdf8', '#e0f2fe', '#0284c7'] });
            fx.popup(p.x, p.y, '¡CAÍSTE!', '#f87171', 20);
          } else if (under.state === 0) {
            under.state = 1;
            under.timer = 0.85;
          }
        }
      });
      const alive = pList.filter(p => p.alive);
      if (alive.length <= 1 || mg.timeLeft <= 0) {
        finishMinigame(pList.sort((a, b) => (b.alive ? 9999 : b.aliveTime) - (a.alive ? 9999 : a.aliveTime))[0]);
      }
    } else if (mg.id === 'laser') {
      const cx = W / 2, cy = H * 0.54, arenaR = 205;
      mg.lasers.forEach((l, i) => {
        const accel = 1 + (15 - mg.timeLeft) * 0.085;
        l.ang += l.speed * accel * dt;
      });
      pList.forEach(p => {
        if (!p.alive) return;
        if (p.hitCd > 0) p.hitCd -= dt;
        p.score = Math.floor((15 - mg.timeLeft) * 10);
        let inp = getActorInput(p, () => {
          const pa = Math.atan2(p.y - cy, p.x - cx);
          const danger = mg.lasers.some(l => {
            let diff = Math.abs(((pa - l.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            return diff < 0.35;
          });
          return { x: Math.cos(pa + 1.5) * 0.45, y: Math.sin(pa + 1.5) * 0.45, a: danger && p.z === 0 };
        });
        if (inp.a && p.z === 0) { p.vz = 320; sfx.jump(); fx.dust(p.x, p.y + 18, '#fff', 4); }
        p.vz -= 860 * dt;
        p.z = Math.max(0, p.z + p.vz * dt);
        if (p.z === 0) p.vz = 0;

        p.x += inp.x * 200 * dt;
        p.y += inp.y * 200 * dt;
        const dx = p.x - cx, dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        if (d > arenaR - 22) { p.x = cx + (dx / d) * (arenaR - 22); p.y = cy + (dy / d) * (arenaR - 22); }
        if (Math.abs(inp.x) > 0.1) p.flip = inp.x < 0;

        // Check laser beam collision (jumping clears the beam!)
        if (p.z < 20 && p.hitCd <= 0) {
          for (const l of mg.lasers) {
            const lx = Math.cos(l.ang), ly = Math.sin(l.ang);
            const proj = (p.x - cx) * lx + (p.y - cy) * ly;
            if (proj > 12 && proj < arenaR) {
              const perp = Math.abs((p.x - cx) * -ly + (p.y - cy) * lx);
              if (perp < 16) {
                p.alive = false;
                sfx.laser(); sfx.hit(); fx.addShake(11);
                fx.burst(p.x, p.y, 18, { colors: ['#ef4444', '#fde047', '#fff'] });
                fx.popup(p.x, p.y - 30, '¡ZAP!', '#ef4444', 24);
                break;
              }
            }
          }
        }
      });
      const alive = pList.filter(p => p.alive);
      if (alive.length <= 1 || mg.timeLeft <= 0) {
        finishMinigame(pList.sort((a, b) => (b.alive ? 9999 : b.score) - (a.alive ? 9999 : a.score))[0]);
      }
    } else if (mg.id === 'hurdles') {
      const FINISH_X = 2560;
      pList.forEach(p => {
        if (p.finished) return;
        if (p.stun > 0) { p.stun -= dt; p.speed *= 0.9; }
        let inp = getActorInput(p, () => {
          const nextH = mg.hurdles.find(h => h.x > p.x + 8 && h.x < p.x + 95);
          return { x: 1, y: 0, a: !!nextH && p.z === 0 };
        });
        if (inp.a && p.z === 0) { p.vz = 390; sfx.jump(); fx.dust(p.x, p.laneY + 18, '#fef08a', 4); }
        p.vz -= 1050 * dt;
        p.z = Math.max(0, p.z + p.vz * dt);
        if (p.z === 0) p.vz = 0;

        if (p.stun <= 0) {
          const targetSpd = inp.x > 0.1 ? 265 : 135;
          p.speed += (targetSpd - p.speed) * Math.min(1, dt * 6);
        }
        p.x += p.speed * dt;
        p.score = Math.floor(p.x / 10);

        // Hurdle collision
        mg.hurdles.forEach(h => {
          if (Math.abs(p.x - h.x) < 18) {
            if (p.z < h.h - 6 && p.stun <= 0) {
              p.stun = 0.45; p.speed = 65; sfx.hit(); fx.addShake(5);
            } else if (h.coin && p.z >= h.h - 6) {
              p.score += 15;
              sfx.coin();
            }
          }
        });

        if (p.x >= FINISH_X) {
          p.finished = true;
          p.finishTime = 16 - mg.timeLeft;
          sfx.win();
        }
      });
      const anyFin = pList.some(p => p.finished);
      if (anyFin || mg.timeLeft <= 0) {
        const win = pList.sort((a, b) => (a.finished ? a.finishTime : 999 - a.x * 0.1) - (b.finished ? b.finishTime : 999 - b.x * 0.1))[0];
        finishMinigame(win);
      }
    }
  }

  function getActorInput(p, botFn) {
    if (p.id === myId) return input.sample();
    if (p.isBot) return botFn();
    return remoteInputs[p.id] || { x: 0, y: 0, a: false };
  }

  function finishMinigame(winner) {
    if (!winner) winner = players[0];
    state.mg.winnerId = winner.id;
    state.stars[winner.id] += 5;
    state.phase = 'mg_result';
    state.phaseTimer = 3.1;
    state.banner = `🏆 ¡${winner.name}!`;
    state.bannerSub = `Ganó ${state.mg.name} (+5 ⭐)`;
    state.bannerColor = '#facc15';
    state.log = `🏆 ${winner.name} ganó +5 ⭐ en ${state.mg.name}!`;
    input.unmountTouchControls();
    fx.confetti(W, H, 55);
    sfx.win();
    broadcast();
  }

  function finishGame() {
    const rankings = players
      .map(p => ({
        id: p.id, name: p.name, charId: p.charId,
        note: `Casilla ${state.positions[p.id] + 1}/${BOARD_LEN}`,
        score: `⭐ ${state.stars[p.id]}`,
        _s: state.stars[p.id] * 100 + state.positions[p.id]
      }))
      .sort((a, b) => b._s - a._s);
    onFinish({
      title: `¡${rankings[0].name} es la Estrella Party!`,
      subtitle: `${maxRounds} rondas + minijuegos reales`,
      rankings
    });
  }

  function stepHost(dt) {
    if (!state) return;
    if (state.phase === 'dice_pop') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        const pid = state.diceRollerId;
        state.movePlayerId = pid;
        state.moveTarget = Math.min(BOARD_LEN - 1, state.positions[pid] + state.diceValue);
        state.moveStepTimer = 0.05;
        state.phase = 'moving';
      }
    } else if (state.phase === 'moving') {
      state.moveStepTimer -= dt;
      if (state.moveStepTimer <= 0) {
        const pid = state.movePlayerId;
        if (state.positions[pid] < state.moveTarget) {
          state.positions[pid]++;
          state.moveStepTimer = 0.34; // Smooth crisp tile-by-tile hops!
          const pt = tilePts[state.positions[pid]];
          if (pt) fx.dust(pt.x, pt.y + 8, '#fffaf0', 5);
          sfx.hop();
        } else {
          applyTileEffect(pid, state.positions[pid]);
          state.phase = 'effect';
          state.phaseTimer = 1.65;
          broadcast();
        }
      }
    } else if (state.phase === 'effect') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.banner = ''; state.bannerSub = '';
        state.turnIdx++;
        if (state.turnIdx >= players.length) {
          state.turnIdx = 0;
          if (config.minigames) return setupMinigame();
          state.round++;
          if (state.round > maxRounds) return finishGame();
        }
        state.phase = 'wait_roll';
        scheduleBotRoll();
        broadcast();
      }
    } else if (state.phase === 'mg_intro' || state.phase === 'mg_play') {
      stepMinigameHost(dt);
    } else if (state.phase === 'mg_result') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.mg = null;
        state.banner = ''; state.bannerSub = '';
        state.round++;
        if (state.round > maxRounds) return finishGame();
        state.phase = 'wait_roll';
        scheduleBotRoll();
        broadcast();
      }
    }
  }

  function renderUI() {
    if (!state) return;
    const cur = players[state.turnIdx];
    const isMyRoll = cur?.id === myId && state.phase === 'wait_roll';

    hud.innerHTML = `
      <div class="hud-pill">Ronda ${Math.min(state.round, maxRounds)}/${maxRounds} • ${escapeHtml(state.log)}</div>
      <div class="hud-pill ${isMyRoll ? 'ok' : ''}">
        ${state.mg
          ? `🎮 ${escapeHtml(state.mg.name)} • ⏱ ${Math.max(0, Math.ceil(state.mg.timeLeft))}s`
          : isMyRoll
            ? `<button class="btn btn-lime btn-sm" id="party-roll-btn" type="button">🎲 ¡Tirar Dado!</button>`
            : state.phase === 'dice_pop'
              ? `🎲 ¡Sacó ${state.diceValue}!`
              : `Turno: ${escapeHtml(cur?.name || '')}`
        }
      </div>
    `;
    const rb = document.getElementById('party-roll-btn');
    if (rb) rb.onclick = () => net.sendAction({ type: 'roll' });

    bar.innerHTML = players.map((p, i) => {
      const ch = CHAR_MAP[p.charId] || CHARACTERS[0];
      const mgScore = state.mg?.players?.[p.id]?.score;
      return `
        <div class="party-pcard ${i === state.turnIdx && !state.mg ? 'active' : ''}">
          ${ch.svg}
          <div>
            <div>${escapeHtml(p.name)}</div>
            <div style="color:#fde047">⭐ ${state.stars[p.id]}${mgScore != null ? ` • 🎮 ${mgScore}` : ''}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function drawBoard(ctx, now) {
    // Lush tropical ocean + island background
    const ocean = ctx.createLinearGradient(0, 0, 0, H);
    ocean.addColorStop(0, '#0ea5e9');
    ocean.addColorStop(1, '#0369a1');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, W, H);

    // Animated ocean waves
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    for (let y = 30; y < H; y += 54) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) {
        const wy = y + Math.sin(x * 0.02 + now * 0.002 + y) * 5;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Island sand & grass
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.roundRect(44, 52, W - 88, H - 104, 96);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.roundRect(62, 68, W - 124, H - 136, 84);
    ctx.fill();

    // Grass texture tufts
    ctx.fillStyle = 'rgba(21,128,61,0.35)';
    for (let i = 0; i < 28; i++) {
      const gx = 95 + (i * 97) % (W - 190);
      const gy = 95 + (i * 61) % (H - 190);
      ctx.beginPath(); ctx.ellipse(gx, gy, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Winding wooden bridge path
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    tilePts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y + 4); else ctx.lineTo(pt.x, pt.y + 4); });
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 14;
    ctx.beginPath();
    tilePts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
    ctx.stroke();

    // 3D-rimmed board tiles
    tilePts.forEach((pt, i) => {
      const type = TILE_TYPES[i];
      // Side rim (3D depth)
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + 6, 26, 20, 0, 0, Math.PI * 2);
      ctx.fillStyle = TILE_SIDE[type] || '#0369a1';
      ctx.fill();
      // Top surface
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, 26, 20, 0, 0, Math.PI * 2);
      ctx.fillStyle = TILE_TOP[type] || '#0ea5e9';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fffaf0';
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = '900 13px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(TILE_ICON[type] || String(i + 1), pt.x, pt.y);
    });

    // Decorative palm trees
    PALMS.forEach(p => {
      const px = p.x * W, py = p.y * H, s = p.s;
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(4, 14, 20 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = `${Math.round(38 * s)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🌴', 0, Math.sin(now * 0.002 + px) * 2);
      ctx.restore();
    });

    // Player sprites (real SVG portraits!) with smooth hop interpolation
    players.forEach((p, idx) => {
      const vp = visualPos[p.id] || { tile: 0, hopT: 0 };
      const targetTile = state.positions[p.id] || 0;
      if (vp.tile !== targetTile) {
        const dir = targetTile > vp.tile ? 1 : -1;
        vp.hopT += 0.095;
        if (vp.hopT >= 1) { vp.tile += dir; vp.hopT = 0; }
      } else {
        vp.hopT = 0;
      }
      const nextTile = Math.max(0, Math.min(BOARD_LEN - 1, vp.tile + (targetTile > vp.tile ? 1 : targetTile < vp.tile ? -1 : 0)));
      const a = tilePts[vp.tile] || tilePts[0];
      const b = tilePts[nextTile] || a;
      const t = vp.hopT;
      const ox = ((idx % 2) - 0.5) * 26;
      const oy = (Math.floor(idx / 2) - 0.5) * 20 - 16;
      const px = a.x + (b.x - a.x) * t + ox;
      const py = a.y + (b.y - a.y) * t + oy - Math.sin(t * Math.PI) * 28;
      const isTurn = idx === state.turnIdx;

      drawCharSprite(ctx, p.charId, px, py, 44, {
        isMe: p.id === myId,
        ringColor: isTurn ? '#fde047' : null,
        bob: isTurn ? Math.sin(now * 0.008) * 3 : 0,
        name: p.name,
        emote: isTurn && state.phase === 'wait_roll' ? (p.isBot ? '💭' : '🎲') : ''
      });

      // Animated Dice Block hovering above active roller!
      if (isTurn && (state.phase === 'wait_roll' || state.phase === 'dice_pop')) {
        const dieVal = state.phase === 'dice_pop' ? state.diceValue : (1 + Math.floor(now / 95) % 6);
        const dy = py - 58 + (state.phase === 'dice_pop' ? -14 : Math.sin(now * 0.009) * 5);
        ctx.save();
        ctx.translate(px, dy);
        if (state.phase === 'dice_pop') ctx.scale(1.22, 1.22);
        ctx.fillStyle = state.phase === 'dice_pop' ? '#fde047' : '#fffaf0';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(-18, -18, 36, 36, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 22px Fredoka, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(dieVal), 0, 1);
        ctx.restore();
      }
    });
  }

  function drawMinigame(ctx, now) {
    const mg = state.mg;
    if (mg.id === 'stars') {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0f2942'); sky.addColorStop(1, '#1e4b6e');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      // Twinkling stars BG
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 40; i++) {
        const sx = (i * 89) % W, sy = (i * 53) % (H - 90);
        ctx.fillRect(sx, sy, 2.5, 2.5);
      }
      // Floor
      ctx.fillStyle = '#84cc16'; ctx.fillRect(0, H - 56, W, 16);
      ctx.fillStyle = '#78350f'; ctx.fillRect(0, H - 40, W, 40);
      // Falling items
      mg.items.forEach(it => {
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
        ctx.font = '32px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(it.kind === 'bomb' ? '💣' : it.kind === 'diamond' ? '💎' : '⭐', 0, 0);
        ctx.restore();
      });
      Object.values(mg.players).forEach(p => {
        drawCharSprite(ctx, p.charId, p.x, p.y, 50, {
          isMe: p.id === myId, flipX: p.flip, name: `${p.name} (${p.score})`,
          emote: p.stun > 0 ? '💫' : ''
        });
      });
    } else if (mg.id === 'crumble') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0284c7'); bg.addColorStop(1, '#082f49');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      mg.tiles.forEach(t => {
        if (t.state === 2) return;
        ctx.fillStyle = t.state === 1 ? '#b45309' : '#0f766e';
        ctx.beginPath(); ctx.roundRect(t.x, t.y + 8, t.w, t.h, 10); ctx.fill();
        ctx.fillStyle = t.state === 1 ? (Math.sin(now * 0.04) > 0 ? '#facc15' : '#ef4444') : '#2dd4bf';
        ctx.beginPath(); ctx.roundRect(t.x, t.y, t.w, t.h, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
      });
      Object.values(mg.players).forEach(p => {
        if (!p.alive) return;
        drawCharSprite(ctx, p.charId, p.x, p.y - p.z * 0.55, 42, {
          isMe: p.id === myId, flipX: p.flip, name: p.name
        });
      });
    } else if (mg.id === 'laser') {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.54, arenaR = 205;
      ctx.beginPath(); ctx.arc(cx, cy, arenaR + 12, 0, Math.PI * 2);
      ctx.fillStyle = '#334155'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, arenaR, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b'; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#38bdf8'; ctx.stroke();
      // Rotating laser beams
      mg.lasers.forEach(l => {
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(l.ang);
        ctx.fillStyle = 'rgba(239,68,68,0.35)';
        ctx.fillRect(0, -14, arenaR, 28);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(0, -5, arenaR, 10);
        ctx.restore();
      });
      // Center hub
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();

      Object.values(mg.players).forEach(p => {
        if (!p.alive) return;
        drawCharSprite(ctx, p.charId, p.x, p.y - p.z * 0.7, 42, {
          isMe: p.id === myId, flipX: p.flip, name: p.name
        });
      });
    } else if (mg.id === 'hurdles') {
      const me = mg.players[myId] || Object.values(mg.players)[0];
      const camX = Math.max(0, (me?.x || 0) - 260);
      ctx.fillStyle = '#0ea5e9'; ctx.fillRect(0, 0, W, 130);
      ctx.fillStyle = '#15803d'; ctx.fillRect(0, 130, W, H - 130);
      // Track lanes
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#b91c1c';
        ctx.fillRect(0, 145 + i * 78, W, 68);
      }
      ctx.save(); ctx.translate(-camX, 0);
      // Finish line
      ctx.fillStyle = '#fff'; ctx.fillRect(2560, 135, 16, 330);
      ctx.fillStyle = '#111';
      for (let y = 135; y < 465; y += 22) ctx.fillRect(2560, y, 8, 11);
      // Hurdles
      mg.hurdles.forEach(h => {
        for (let i = 0; i < 4; i++) {
          const ly = 195 + i * 78;
          ctx.fillStyle = '#fffaf0';
          ctx.fillRect(h.x - 6, ly - h.h, 12, h.h);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(h.x - 8, ly - h.h, 16, 8);
          if (h.coin) { ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🪙', h.x, ly - h.h - 28); }
        }
      });
      Object.values(mg.players).forEach(p => {
        drawCharSprite(ctx, p.charId, p.x, p.laneY - p.z * 0.85, 46, {
          isMe: p.id === myId, name: p.name, emote: p.stun > 0 ? '💫' : ''
        });
      });
      ctx.restore();
    }

    if (state.phase === 'mg_intro' && mg.countdown > 0) {
      drawMiniToastCanvas(ctx, W, H, `${mg.countdown > 0.6 ? Math.ceil(mg.countdown) : '¡YA!'}`, mg.hint, '#facc15');
    }
  }

  let lastMgId = null;
  function draw() {
    if (destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    fx.update(dt);

    if (isHost) {
      stepHost(dt);
      netTick += dt;
      if (state && netTick >= 0.05) { netTick = 0; broadcast(); }
    } else if (state?.mg && state.phase === 'mg_play') {
      netTick += dt;
      if (netTick >= 0.05) { netTick = 0; net.sendInput(input.sample()); }
    }

    // Mount/unmount touch controls on clients cleanly when minigames start/end
    if (state) {
      const curMg = state.mg && (state.phase === 'mg_intro' || state.phase === 'mg_play') ? state.mg.id : null;
      if (curMg !== lastMgId) {
        lastMgId = curMg;
        if (curMg) mountControlsForMini(curMg);
        else input.unmountTouchControls();
      }
    }

    const { ctx, vw, vh } = setupCanvas(canvas);
    const scale = Math.min(vw / W, vh / H);
    const ox = (vw - W * scale) / 2;
    const oy = (vh - H * scale) / 2;
    ctx.fillStyle = '#072227';
    ctx.fillRect(0, 0, vw, vh);

    if (state) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      fx.applyShake(ctx);
      if (state.mg) drawMinigame(ctx, now);
      else drawBoard(ctx, now);
      fx.draw(ctx);
      if (state.banner) drawMiniToastCanvas(ctx, W, H, state.banner, state.bannerSub, state.bannerColor);
      ctx.restore();
    }

    rafId = requestAnimationFrame(draw);
  }

  if (isHost) initHost();
  draw();

  return {
    onRemoteAction: handleAction,
    onRemoteInput(fromId, inp) { remoteInputs[fromId] = inp; },
    onRemoteSnapshot(snap) { state = snap; renderUI(); },
    destroy() {
      destroyed = true;
      clearTimeout(botTimer);
      cancelAnimationFrame(rafId);
      input.unmountTouchControls();
    }
  };
}
