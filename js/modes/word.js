import { CHAR_MAP, CHARACTERS, pickWordRound } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml, toast } from '../ui.js';

function norm(s) {
  return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function createWordMode({ container, players, config, myId, isHost, net, onFinish }) {
  const isWater = (config.submode || 'agua') === 'agua';
  const maxRounds = parseInt(config.rounds || '5', 10);
  let destroyed = false, tickIv = null, botTimer = null;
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
    state.endsAt = Date.now() + 20000;
    if (isWater) {
      state.waterLevel = Math.min(220, state.waterLevel + 32);
    }
    broadcast();
    scheduleBots();
  }

  function initHost() {
    state = {
      round: 0,
      theme: '',
      prompt: '',
      valid: [],
      used: [],
      submitted: {},
      feed: [],
      waterLevel: 12,
      endsAt: 0,
      scores: Object.fromEntries(players.map(p => [p.id, 0])),
      blocks: Object.fromEntries(players.map(p => [p.id, []])), // array of letters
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
            const towerH = (state.blocks[p.id]?.length || 0) * 15;
            if (towerH + 18 < state.waterLevel) {
              state.drowned[p.id] = true;
              state.feed.unshift(`🌊 ¡${p.name} se ahogó!`);
              sfx.splash();
            }
          });
        }
        const remain = players.filter(p => !state.drowned[p.id]);
        if (state.round >= maxRounds || (isWater && remain.length <= 1)) {
          return finishGame();
        }
        startRound();
      } else {
        const timerEl = document.getElementById('word-timer');
        if (timerEl) timerEl.textContent = `⏱ ${Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000))}s`;
      }
    }, 500);
  }

  function submitWord(fromId, rawWord) {
    if (!isHost || !state || state.drowned[fromId] || state.submitted[fromId]) return;
    const w = norm(rawWord);
    if (w.length < 2) return;
    const p = players.find(x => x.id === fromId);
    if (!p) return;

    // Accept words from the pack OR any creative word >= 3 letters (bonus points for pack matches!)
    const exactMatch = state.valid.includes(w);
    const alreadyUsed = state.used.includes(w);
    if (alreadyUsed) {
      state.feed.unshift(`⚠️ ${p.name} repitió "${rawWord}"`);
      broadcast();
      return;
    }

    state.used.push(w);
    state.submitted[fromId] = true;
    const pts = exactMatch ? w.length * 15 : w.length * 7;
    state.scores[fromId] += pts;

    if (isWater) {
      const letters = w.slice(0, 12).toUpperCase().split('');
      state.blocks[fromId].push(...letters);
      state.feed.unshift(`🧱 ${p.name}: "${rawWord.toUpperCase()}" (+${letters.length} bloques${exactMatch ? ' ★' : ''})`);
      sfx.coin();
    } else {
      state.feed.unshift(`${exactMatch ? '⭐' : '💬'} ${p.name}: "${rawWord.toUpperCase()}" (+${pts} pts)`);
      sfx.select();
    }
    state.feed = state.feed.slice(0, 10);
    broadcast();
  }

  function scheduleBots() {
    clearTimeout(botTimer);
    if (!isHost || destroyed || !state) return;
    const waiting = players.filter(p => p.isBot && !state.drowned[p.id] && !state.submitted[p.id]);
    if (!waiting.length) return;
    botTimer = setTimeout(() => {
      if (destroyed || !state) return;
      const b = waiting[0];
      const pool = state.valid.filter(w => !state.used.includes(w));
      const word = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 'sabros';
      submitWord(b.id, word);
      scheduleBots();
    }, 1800 + Math.random() * 2000);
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

  function broadcast() {
    const pub = { ...state };
    delete pub.valid;
    net.broadcastSnap(pub);
    render(pub);
  }

  function render(snap) {
    if (!snap || destroyed) return;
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
        <div class="water-arena">
          <div class="water-level" style="height:${snap.waterLevel}px"></div>
          ${players.map(p => {
            const ch = CHAR_MAP[p.charId] || CHARACTERS[0];
            const letters = snap.blocks[p.id] || [];
            const shown = letters.slice(-14);
            return `
              <div class="water-col">
                <div class="water-avatar ${snap.drowned[p.id] ? 'drowned' : ''}" title="${escapeHtml(p.name)}">${ch.svg}</div>
                <div class="letter-stack">
                  ${shown.map(chL => `<div class="letter-brick">${escapeHtml(chL)}</div>`).join('')}
                </div>
                <div style="font-size:10.5px;font-weight:900;color:#0f172a;background:rgba(255,255,255,0.75);padding:1px 6px;border-radius:6px;margin-top:2px">
                  ${escapeHtml(p.name)} (${letters.length})
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
          ${players.map(p => `
            <div class="hud-pill ${snap.submitted[p.id] ? 'ok' : ''}">
              ${escapeHtml(p.name)}: ${snap.scores[p.id]} pts ${snap.submitted[p.id] ? '✓' : ''}
            </div>
          `).join('')}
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

  return {
    onRemoteAction(fromId, action) {
      if (action.type === 'word') submitWord(fromId, action.word);
    },
    onRemoteSnapshot(snap) {
      render(snap);
    },
    destroy() {
      destroyed = true;
      clearInterval(tickIv);
      clearTimeout(botTimer);
    }
  };
}
