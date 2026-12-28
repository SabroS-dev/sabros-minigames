import { CHAR_MAP, CHARACTERS, pickWordRound } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml, toast } from '../ui.js';
import { setupCanvas } from './world2d.js';
import { drawCharSprite } from '../sprites.js';
import { FXSystem } from '../fx.js';

function norm(s) {
  return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function createWordMode({ container, players, config, myId, isHost, net, onFinish }) {
  const isWater = (config.submode || 'agua') === 'agua';
  const maxRounds = parseInt(config.rounds || '5', 10);
  const fx = new FXSystem();
  let destroyed = false, tickIv = null, botTimer = null, rafId = null, lastT = performance.now();
  let state = null;

  container.innerHTML = `<div class="word-stage" id="word-stage"></div>`;
  const stage = document.getElementById('word-stage');

  function startRound() {
    const r = pickWordRound(config.theme || 'mix');
    state.round++;
    state.theme = r.theme;
    state.prompt = r.prompt;
    state.valid = r.words.map(norm);
    state.used = [];
    state.submitted = {};
    state.endsAt = Date.now() + 22000;
    if (isWater) {
      state.waterLevel = Math.min(205, state.waterLevel + 32);
    }
    broadcast();
    scheduleBots();
  }

  function initHost() {
    state = {
      round: 0, theme: '', prompt: '', valid: [], used: [], submitted: {}, feed: [],
      waterLevel: 18, endsAt: 0,
      scores: Object.fromEntries(players.map(p => [p.id, 0])),
      blocks: Object.fromEntries(players.map(p => [p.id, []])),
      drowned: Object.fromEntries(players.map(p => [p.id, false]))
    };
    startRound();

    tickIv = setInterval(() => {
      if (destroyed || !state) return;
      const alive = players.filter(p => !state.drowned[p.id]);
      if (Date.now() >= state.endsAt || alive.every(p => state.submitted[p.id])) {
        if (isWater) {
          players.forEach(p => {
            if (state.drowned[p.id]) return;
            const towerH = (state.blocks[p.id]?.length || 0) * 14;
            if (towerH + 22 < state.waterLevel) {
              state.drowned[p.id] = true;
              state.feed.unshift(`🌊 ¡${p.name} se ahogó!`);
              sfx.splash();
            }
          });
        }
        const remain = players.filter(p => !state.drowned[p.id]);
        if (state.round >= maxRounds || (isWater && remain.length <= 1)) return finishGame();
        startRound();
      } else {
        const el = document.getElementById('word-timer');
        if (el) el.textContent = `⏱ ${Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000))}s`;
      }
    }, 500);
  }

  function submitWord(fromId, rawWord) {
    if (!isHost || !state || state.drowned[fromId] || state.submitted[fromId]) return;
    const w = norm(rawWord);
    if (w.length < 2) return;
    const p = players.find(x => x.id === fromId);
    if (!p) return;

    const exactMatch = state.valid.includes(w);
    if (state.used.includes(w)) {
      state.feed.unshift(`⚠️ ${p.name} repitió "${rawWord}"`);
      broadcast(); return;
    }

    state.used.push(w);
    state.submitted[fromId] = true;
    const pts = exactMatch ? w.length * 16 : w.length * 7;
    state.scores[fromId] += pts;

    if (isWater) {
      const letters = w.slice(0, 14).toUpperCase().split('');
      state.blocks[fromId].push(...letters);
      state.feed.unshift(`🧱 ${p.name}: "${rawWord.toUpperCase()}" (+${letters.length} bloques${exactMatch ? ' ★' : ''})`);
      if (exactMatch) sfx.star(); else sfx.blockDrop();
    } else {
      state.feed.unshift(`${exactMatch ? '⭐' : '💬'} ${p.name}: "${rawWord.toUpperCase()}" (+${pts} pts)`);
      if (exactMatch) sfx.star(); else sfx.select();
    }
    state.feed = state.feed.slice(0, 10);
    broadcast();
  }

  function scheduleBots() {
    clearTimeout(botTimer);
    if (!isHost || destroyed || !state) return;
    const waiting = players.filter(p => p.isBot && !state.drowned[p.id] && !state.submitted[p.id]);
    if (!waiting.length) return;
    // Natural human-like typing delay (2.6s - 4.8s)!
    botTimer = setTimeout(() => {
      if (destroyed || !state) return;
      const b = waiting[0];
      const pool = state.valid.filter(w => !state.used.includes(w));
      const word = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 'sabros';
      submitWord(b.id, word);
      scheduleBots();
    }, 2600 + Math.random() * 2200);
  }

  function finishGame() {
    clearInterval(tickIv);
    const rankings = players.map(p => ({
      id: p.id, name: p.name, charId: p.charId,
      note: isWater ? (state.drowned[p.id] ? 'Ahogado 🌊' : `Seco (${state.blocks[p.id].length} bloques)`) : 'Puntos',
      score: `${state.scores[p.id]} pts`,
      _s: (isWater && !state.drowned[p.id] ? 10000 : 0) + state.scores[p.id]
    })).sort((a, b) => b._s - a._s);
    onFinish({
      title: `¡${rankings[0].name} ganó ${isWater ? 'el Modo Agua' : 'Adivina la Palabra'}!`,
      subtitle: `${state.round} rondas completadas`,
      rankings
    });
  }

  let latestSnap = null;
  function broadcast() {
    const pub = { ...state };
    delete pub.valid;
    latestSnap = pub;
    net.broadcastSnap(pub);
    render(pub);
  }

  function drawWaterCanvas() {
    if (destroyed || !isWater) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    fx.update(dt);

    const canvas = document.getElementById('water-canvas');
    if (canvas && latestSnap) {
      const { ctx, vw, vh } = setupCanvas(canvas);
      // Sky gradient + sun rays
      const sky = ctx.createLinearGradient(0, 0, 0, vh);
      sky.addColorStop(0, '#0284c7'); sky.addColorStop(0.55, '#7dd3fc'); sky.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, vw, vh);
      // Sun
      ctx.fillStyle = 'rgba(253,224,71,0.85)';
      ctx.beginPath(); ctx.arc(vw * 0.86, 44, 28, 0, Math.PI * 2); ctx.fill();

      // Player towers + real SVG sprites!
      const colW = vw / players.length;
      const waterY = vh - (latestSnap.waterLevel / 240) * (vh * 0.85);
      players.forEach((p, idx) => {
        const cx = colW * (idx + 0.5);
        const letters = latestSnap.blocks[p.id] || [];
        const shown = letters.slice(-16);
        const brickH = 14;
        shown.forEach((chL, bi) => {
          const by = vh - (bi + 1) * brickH;
          ctx.fillStyle = bi % 2 === 0 ? '#f59e0b' : '#fbbf24';
          ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.roundRect(cx - 28, by, 56, brickH - 1, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#0f172a'; ctx.font = '900 10px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(chL, cx, by + brickH / 2 - 0.5);
        });
        const topY = vh - shown.length * brickH - 22;
        const drowned = !!latestSnap.drowned[p.id];
        const danger = !drowned && topY + 20 > waterY - 26;
        drawCharSprite(ctx, p.charId, cx, topY, 44, {
          isMe: p.id === myId,
          alpha: drowned ? 0.45 : 1,
          tilt: drowned ? 0.45 : 0,
          bob: drowned ? Math.sin(now * 0.008) * 5 : (danger ? Math.sin(now * 0.025) * 2 : 0),
          emote: drowned ? '💦' : danger ? '😰' : (latestSnap.submitted[p.id] ? '😎' : ''),
          name: `${p.name} (${letters.length})`
        });
      });

      // Animated double-wave ocean tide!
      const drawWave = (offset, amp, color, phase) => {
        ctx.beginPath();
        ctx.moveTo(0, vh);
        for (let x = 0; x <= vw; x += 18) {
          const wy = waterY + offset + Math.sin(x * 0.025 + now * 0.004 + phase) * amp;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(vw, vh); ctx.closePath();
        ctx.fillStyle = color; ctx.fill();
      };
      drawWave(-6, 6, 'rgba(56,189,248,0.45)', 0);
      drawWave(0, 7, 'rgba(2,132,199,0.72)', 1.8);
      fx.draw(ctx);
    }
    rafId = requestAnimationFrame(drawWaterCanvas);
  }

  function render(snap) {
    if (!snap || destroyed) return;
    latestSnap = snap;
    const prevInput = document.getElementById('word-input');
    const prevVal = prevInput ? prevInput.value : '';
    const hadFocus = prevInput && document.activeElement === prevInput;
    const left = Math.max(0, Math.ceil((snap.endsAt - Date.now()) / 1000));
    const done = !!snap.submitted[myId];
    const drowned = !!snap.drowned[myId];

    stage.innerHTML = `
      <div class="word-prompt-card">
        <div class="wp-theme">Ronda ${snap.round}/${maxRounds} • ${escapeHtml(snap.theme)} • <span id="word-timer">⏱ ${left}s</span> ${isWater ? '• 🌊 MODO AGUA' : ''}</div>
        <h2>${escapeHtml(snap.prompt)}</h2>
      </div>

      ${isWater ? `
        <div style="position:relative;height:270px;border-radius:20px;overflow:hidden;border:3px solid rgba(255,250,240,0.35);flex-shrink:0">
          <canvas id="water-canvas" style="width:100%;height:100%;display:block"></canvas>
        </div>
      ` : `
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
          ${players.map(p => `<div class="hud-pill ${snap.submitted[p.id] ? 'ok' : ''}">${escapeHtml(p.name)}: ${snap.scores[p.id]} pts ${snap.submitted[p.id] ? '✓' : ''}</div>`).join('')}
        </div>
      `}

      <form class="word-form" id="word-form">
        <input id="word-input" class="text-input" type="text" maxlength="24" autocomplete="off"
          placeholder="${drowned ? 'Te ahogaste, espera el final...' : done ? '¡Enviado! Esperando a los demás...' : isWater ? 'Escribe una palabra larga para apilar bloques...' : 'Escribe una palabra relacionada...'}"
          ${drowned || done ? 'disabled' : ''} />
        <button class="btn btn-lime" type="submit" ${drowned || done ? 'disabled' : ''}>Enviar</button>
      </form>

      <div class="word-feed">
        ${(snap.feed || []).map(line => `<div class="feed-row"><span>${escapeHtml(line)}</span></div>`).join('') || '<div class="feed-row"><span>¡Sé el primero en responder!</span></div>'}
      </div>
    `;

    const form = document.getElementById('word-form');
    const inp = document.getElementById('word-input');
    if (inp && prevVal && !done && !drowned) inp.value = prevVal;
    if (inp && hadFocus && !done && !drowned) inp.focus();
    if (form && inp && !done && !drowned) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const val = inp.value.trim();
        if (val.length < 2) return toast('Escribe al menos 2 letras', 'error');
        net.sendAction({ type: 'word', word: val });
        inp.value = '';
      };
    }
  }

  if (isHost) initHost();
  if (isWater) drawWaterCanvas();

  return {
    onRemoteAction(fromId, action) { if (action.type === 'word') submitWord(fromId, action.word); },
    onRemoteSnapshot(snap) { render(snap); },
    destroy() { destroyed = true; clearInterval(tickIv); clearTimeout(botTimer); cancelAnimationFrame(rafId); }
  };
}
