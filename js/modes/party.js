import { CHAR_MAP, CHARACTERS } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';

const BOARD_LEN = 22;
const TILE_TYPES = [
  'start', 'blue', 'star', 'blue', 'event', 'red', 'star', 'blue',
  'dash', 'boss', 'star', 'blue', 'swap', 'red', 'star', 'event',
  'blue', 'dash', 'star', 'red', 'boss', 'finish'
];

const TILE_COLOR = {
  start: '#84cc16', blue: '#0ea5e9', star: '#facc15', red: '#ef4444',
  event: '#a855f7', dash: '#14b8a6', swap: '#f97316', boss: '#991b1b', finish: '#f59e0b'
};
const TILE_ICON = {
  start: '🏁', blue: '+1', star: '⭐', red: '-2',
  event: '❓', dash: '🚀', swap: '⇄', boss: '💀', finish: '👑'
};

export function createPartyMode({ container, players, config, myId, isHost, net, onFinish }) {
  const maxRounds = parseInt(config.rounds || '6', 10);
  let destroyed = false;
  let botTimer = null;
  let miniTimer = null;
  let state = null;
  let rafId = null;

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
  const ctx = canvas.getContext('2d');
  const hud = document.getElementById('party-hud');
  const bar = document.getElementById('party-bar');

  // Precompute winding tile coordinates (normalized 0..1)
  const tilePts = [];
  for (let i = 0; i < BOARD_LEN; i++) {
    const t = i / (BOARD_LEN - 1);
    const x = 0.08 + t * 0.84;
    const y = 0.5 + Math.sin(t * Math.PI * 3.1) * 0.28;
    tilePts.push({ x, y });
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function initHost() {
    state = {
      round: 1,
      turnIdx: 0,
      phase: 'roll', // 'roll' | 'minigame'
      lastDice: null,
      log: '¡Tira el dado para avanzar!',
      positions: Object.fromEntries(players.map(p => [p.id, 0])),
      stars: Object.fromEntries(players.map(p => [p.id, 5])),
      mini: null
    };
    broadcast();
    scheduleBot();
  }

  function broadcast() {
    net.broadcastSnap(state);
    renderUI();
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
      subtitle: `${maxRounds} rondas completadas`,
      rankings
    });
  }

  function applyTileEffect(pid, pos) {
    const type = TILE_TYPES[pos];
    const pName = players.find(p => p.id === pid)?.name || '';
    if (type === 'blue') { state.stars[pid] += 1; state.log = `${pName} ganó +1 ⭐`; sfx.coin(); }
    else if (type === 'star') { state.stars[pid] += 3; state.log = `¡${pName} halló +3 ⭐!`; sfx.coin(); }
    else if (type === 'red') { state.stars[pid] = Math.max(0, state.stars[pid] - 2); state.log = `${pName} perdió -2 ⭐`; sfx.hit(); }
    else if (type === 'dash') {
      state.positions[pid] = Math.min(BOARD_LEN - 1, pos + 2);
      state.stars[pid] += 2;
      state.log = `🚀 ${pName} saltó +2 casillas y +2 ⭐`;
      sfx.jump();
    } else if (type === 'swap' && config.events) {
      const others = players.filter(p => p.id !== pid);
      if (others.length) {
        const other = others[Math.floor(Math.random() * others.length)];
        const tmp = state.stars[pid];
        state.stars[pid] = state.stars[other.id];
        state.stars[other.id] = tmp;
        state.log = `⇄ ¡${pName} cambió estrellas con ${other.name}!`;
        sfx.boom();
      }
    } else if (type === 'boss' && config.events) {
      const win = Math.random() > 0.4;
      if (win) { state.stars[pid] += 4; state.log = `💀 ${pName} venció al Jefe! +4 ⭐`; sfx.win(); }
      else { state.stars[pid] = Math.max(0, state.stars[pid] - 3); state.log = `💀 El Jefe aplastó a ${pName}! -3 ⭐`; sfx.boom(); }
    } else if (type === 'event' && config.events) {
      const bonus = Math.random() > 0.5 ? 2 : -1;
      state.stars[pid] = Math.max(0, state.stars[pid] + bonus);
      state.log = `❓ Evento sorpresa para ${pName}: ${bonus > 0 ? '+2' : '-1'} ⭐`;
      sfx.select();
    } else if (type === 'finish') {
      state.stars[pid] += 6;
      state.positions[pid] = 0;
      state.log = `👑 ¡${pName} dio la vuelta y ganó +6 ⭐!`;
      sfx.win();
    }
  }

  function startMinigame() {
    state.phase = 'minigame';
    const taps = Object.fromEntries(players.map(p => [p.id, 0]));
    state.mini = { name: '¡Aplasta el botón! (5s)', taps, endsAt: Date.now() + 5200 };
    state.log = '🎮 ¡MINIJUEGO! Toca rápido para ganar +4 ⭐';
    broadcast();

    clearInterval(miniTimer);
    miniTimer = setInterval(() => {
      if (destroyed || !state || state.phase !== 'minigame') return clearInterval(miniTimer);
      // Bots tap realistically
      players.forEach(p => {
        if (p.isBot && Math.random() < 0.72) state.mini.taps[p.id]++;
      });
      if (Date.now() >= state.mini.endsAt) {
        clearInterval(miniTimer);
        const winner = [...players].sort((a, b) => state.mini.taps[b.id] - state.mini.taps[a.id])[0];
        state.stars[winner.id] += 4;
        state.log = `🏆 ${winner.name} ganó el minijuego (+4 ⭐)!`;
        state.phase = 'roll';
        state.mini = null;
        state.round++;
        sfx.win();
        if (state.round > maxRounds) {
          broadcast();
          return finishGame();
        }
        broadcast();
        scheduleBot();
      } else {
        broadcast();
      }
    }, 280);
  }

  function handleAction(fromId, action) {
    if (!isHost || !state) return;
    if (action.type === 'tap' && state.phase === 'minigame' && state.mini) {
      state.mini.taps[fromId] = (state.mini.taps[fromId] || 0) + 1;
      sfx.tick();
      return;
    }
    if (action.type === 'roll' && state.phase === 'roll') {
      const curId = players[state.turnIdx].id;
      if (fromId !== curId) return;
      const roll = 1 + Math.floor(Math.random() * 6);
      state.lastDice = roll;
      sfx.dice();
      let pos = state.positions[curId] + roll;
      if (pos >= BOARD_LEN - 1) pos = BOARD_LEN - 1;
      state.positions[curId] = pos;
      applyTileEffect(curId, pos);

      state.turnIdx++;
      if (state.turnIdx >= players.length) {
        state.turnIdx = 0;
        if (config.minigames) {
          broadcast();
          return startMinigame();
        } else {
          state.round++;
          if (state.round > maxRounds) {
            broadcast();
            return finishGame();
          }
        }
      }
      broadcast();
      scheduleBot();
    }
  }

  function scheduleBot() {
    clearTimeout(botTimer);
    if (!isHost || destroyed || !state || state.phase !== 'roll') return;
    const cur = players[state.turnIdx];
    if (!cur?.isBot) return;
    botTimer = setTimeout(() => {
      if (!destroyed && state && state.phase === 'roll') handleAction(cur.id, { type: 'roll' });
    }, 1050);
  }

  function renderUI() {
    if (!state) return;
    const cur = players[state.turnIdx];
    const isMyTurn = cur?.id === myId && state.phase === 'roll';
    const miniLeft = state.mini ? Math.max(0, Math.ceil((state.mini.endsAt - Date.now()) / 1000)) : 0;

    hud.innerHTML = `
      <div class="hud-pill">Ronda ${Math.min(state.round, maxRounds)}/${maxRounds} • ${escapeHtml(state.log)}</div>
      <div class="hud-pill">
        ${state.phase === 'minigame'
          ? `<button class="btn btn-amber btn-sm" id="party-tap-btn" type="button">🔥 ¡PULSA! (${state.mini.taps[myId] || 0}) • ${miniLeft}s</button>`
          : isMyTurn
            ? `<button class="btn btn-lime btn-sm" id="party-roll-btn" type="button">🎲 Tirar Dado</button>`
            : `<span>Turno: ${escapeHtml(cur?.name || '')} ${state.lastDice ? `(🎲 ${state.lastDice})` : ''}</span>`
        }
      </div>
    `;
    const rb = document.getElementById('party-roll-btn');
    if (rb) rb.onclick = () => net.sendAction({ type: 'roll' });
    const tb = document.getElementById('party-tap-btn');
    if (tb) tb.onclick = () => net.sendAction({ type: 'tap' });

    bar.innerHTML = players.map((p, i) => {
      const ch = CHAR_MAP[p.charId] || CHARACTERS[0];
      return `
        <div class="party-pcard ${i === state.turnIdx && state.phase === 'roll' ? 'active' : ''}">
          ${ch.svg}
          <div>
            <div>${escapeHtml(p.name)}</div>
            <div style="color:#fde047">⭐ ${state.stars[p.id]} ${state.phase === 'minigame' ? `• 🔥${state.mini.taps[p.id] || 0}` : ''}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function draw() {
    if (destroyed) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    // Board background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f5c5e');
    bg.addColorStop(1, '#09343b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Connecting path
    ctx.strokeStyle = 'rgba(255,250,240,0.35)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    tilePts.forEach((pt, i) => {
      const x = pt.x * w, y = pt.y * h;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw tiles
    tilePts.forEach((pt, i) => {
      const x = pt.x * w, y = pt.y * h;
      const type = TILE_TYPES[i];
      ctx.beginPath();
      ctx.arc(x, y, Math.min(24, w * 0.032), 0, Math.PI * 2);
      ctx.fillStyle = TILE_COLOR[type] || '#0ea5e9';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fffaf0';
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = `900 ${Math.max(10, Math.min(14, w * 0.017))}px Nunito, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(TILE_ICON[type] || String(i + 1), x, y);
    });

    // Draw player tokens
    if (state) {
      players.forEach((p, idx) => {
        const pos = state.positions[p.id] || 0;
        const pt = tilePts[pos] || tilePts[0];
        const ox = ((idx % 2) - 0.5) * 20;
        const oy = (Math.floor(idx / 2) - 0.5) * 20 - 18;
        const x = pt.x * w + ox;
        const y = pt.y * h + oy + (idx === state.turnIdx ? Math.sin(Date.now() * 0.008) * 4 : 0);
        const ch = CHAR_MAP[p.charId] || CHARACTERS[0];

        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fillStyle = ch.color;
        ctx.fill();
        ctx.lineWidth = p.id === myId ? 4 : 2.5;
        ctx.strokeStyle = p.id === myId ? '#fff' : '#111827';
        ctx.stroke();

        ctx.fillStyle = '#111827';
        ctx.font = '900 11px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.name.slice(0, 2).toUpperCase(), x, y);
      });
    }

    rafId = requestAnimationFrame(draw);
  }

  if (isHost) initHost();
  draw();

  return {
    onRemoteAction: handleAction,
    onRemoteSnapshot(snap) {
      state = snap;
      renderUI();
    },
    destroy() {
      destroyed = true;
      clearTimeout(botTimer);
      clearInterval(miniTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    }
  };
}
