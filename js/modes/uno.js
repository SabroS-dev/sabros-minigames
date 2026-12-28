import { CHAR_MAP, CHARACTERS } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml, showCustomModal, hideModal } from '../ui.js';

const COLORS = ['red', 'blue', 'green', 'yellow'];
const COLOR_HEX = { red: '#ef4444', blue: '#0ea5e9', green: '#22c55e', yellow: '#eab308', wild: '#fff' };
const COLOR_NAME = { red: 'Rojo', blue: 'Azul', green: 'Verde', yellow: 'Amarillo' };

let uid = 1;
function makeDeck(chaos) {
  const deck = [];
  for (const color of COLORS) {
    deck.push({ id: uid++, color, value: '0' });
    for (let n = 1; n <= 9; n++) {
      deck.push({ id: uid++, color, value: String(n) });
      deck.push({ id: uid++, color, value: String(n) });
    }
    ['SKIP', 'REV', '+2'].forEach(v => {
      deck.push({ id: uid++, color, value: v });
      deck.push({ id: uid++, color, value: v });
    });
    if (chaos) deck.push({ id: uid++, color, value: '+6' });
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: uid++, color: 'wild', value: 'WILD' });
    deck.push({ id: uid++, color: 'wild', value: '+4' });
  }
  if (chaos) {
    deck.push({ id: uid++, color: 'wild', value: '+6' });
    deck.push({ id: uid++, color: 'wild', value: '+8' });
    deck.push({ id: uid++, color: 'wild', value: '+10' });
    deck.push({ id: uid++, color: 'wild', value: '+10' });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function drawValue(val) {
  if (val && val.startsWith('+')) return parseInt(val.slice(1), 10) || 0;
  return 0;
}

function cardLabel(v) {
  if (v === 'SKIP') return '⊘';
  if (v === 'REV') return '⇄';
  if (v === 'WILD') return '★';
  return v;
}

export function createUnoMode({ container, players, config, myId, isHost, net, onFinish }) {
  let state = null;
  let lastSnap = null;
  let botTimer = null;
  let gordoTimer = null;
  let destroyed = false;

  container.innerHTML = `<div class="uno-stage" id="uno-stage"></div>`;
  const stage = document.getElementById('uno-stage');

  function showBanner(text) {
    const el = document.createElement('div');
    el.className = 'uno-banner-pop';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function canPlay(card, top, activeColor, pendingDraw, ladder) {
    if (pendingDraw > 0) {
      if (!config.stacking) return false;
      return drawValue(card.value) > 0;
    }
    if (card.color === 'wild') return true;
    if (card.color === activeColor) return true;
    if (card.value === top.value) return true;
    if (ladder && /^\d+$/.test(card.value) && /^\d+$/.test(top.value) && card.color === activeColor) {
      return Math.abs(parseInt(card.value, 10) - parseInt(top.value, 10)) === 1;
    }
    return false;
  }

  function initHost() {
    const deck = makeDeck(!!config.chaos);
    const gordoEnabled = !!config.gordo && players.length >= 3;
    const gordoId = gordoEnabled ? players[Math.floor(Math.random() * players.length)].id : null;
    const activePlayers = players.filter(p => p.id !== gordoId);
    const startCards = parseInt(config.startCards || '7', 10);

    const hands = {};
    for (const p of players) {
      hands[p.id] = p.id === gordoId ? [] : deck.splice(0, startCards);
    }

    let firstIdx = deck.findIndex(c => c.color !== 'wild' && !c.value.startsWith('+'));
    if (firstIdx < 0) firstIdx = 0;
    const first = deck.splice(firstIdx, 1)[0];

    state = {
      deckCount: deck.length,
      discard: [first],
      activeColor: first.color,
      activeOrder: activePlayers.map(p => p.id),
      turnIdx: 0,
      dir: 1,
      pendingDraw: 0,
      hands,
      gordoId,
      gordoEaten: 0,
      gordoNextAt: Date.now() + 8000,
      thinkingId: null,
      eventSeq: 0,
      eventBanner: '',
      shakeTable: false,
      lastLog: gordoId
        ? `🍔 ${players.find(p => p.id === gordoId)?.name} es EL GORDO (come cartas)`
        : '¡Empieza la partida de Uno!'
    };
    state._deck = deck;
    broadcast();
    scheduleBot();
  }

  function refillDeck() {
    if (state._deck.length > 0) return;
    if (state.discard.length <= 1) { state._deck = makeDeck(!!config.chaos); return; }
    const top = state.discard.pop();
    const rest = state.discard.splice(0, state.discard.length);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    state._deck = rest;
    state.discard = [top];
  }

  function drawCards(pid, n) {
    for (let i = 0; i < n; i++) {
      refillDeck();
      if (state._deck.length > 0) state.hands[pid].push(state._deck.pop());
    }
  }

  function nextTurn(steps = 1) {
    const len = state.activeOrder.length;
    state.turnIdx = (state.turnIdx + state.dir * steps + len * 4) % len;
  }

  function currentPlayerId() {
    return state.activeOrder[state.turnIdx];
  }

  function triggerBanner(text, shake = false) {
    state.eventSeq++;
    state.eventBanner = text;
    state.shakeTable = shake;
  }

  function checkWinner(winnerId) {
    const winner = players.find(p => p.id === winnerId);
    const rankings = players
      .map(p => {
        if (p.id === state.gordoId) {
          return {
            id: p.id, name: p.name, charId: p.charId,
            note: 'El Gordo 🍔', score: `${state.gordoEaten} comidas`,
            _sort: state.gordoEaten * 10 - 1
          };
        }
        const left = state.hands[p.id]?.length || 0;
        return {
          id: p.id, name: p.name, charId: p.charId,
          note: p.id === winnerId ? '¡Ganador!' : `${left} cartas`,
          score: p.id === winnerId ? 'UNO!' : `${left}`,
          _sort: p.id === winnerId ? 9999 : 100 - left
        };
      })
      .sort((a, b) => b._sort - a._sort);
    onFinish({
      title: `¡${winner?.name || 'Alguien'} ganó el Uno!`,
      subtitle: state.gordoId ? `El Gordo se comió ${state.gordoEaten} cartas` : (config.chaos ? 'Modo Caos sobrevivido' : 'Partida clásica'),
      rankings
    });
  }

  function handleAction(fromId, action) {
    if (!isHost || !state) return;

    if (action.type === 'eat' && fromId === state.gordoId) {
      if (Date.now() < state.gordoNextAt) return;
      const targetId = action.targetId;
      const th = state.hands[targetId];
      if (!th || th.length === 0) return;
      const idx = Math.floor(Math.random() * th.length);
      const [eaten] = th.splice(idx, 1);
      state.gordoEaten++;
      state.gordoNextAt = Date.now() + 9500;
      const tp = players.find(p => p.id === targetId);
      state.lastLog = `🍔 ¡El Gordo devoró un ${eaten.value} de ${tp?.name}!`;
      triggerBanner(`🍔 ¡CHOMP!`, true);
      sfx.chomp();
      if (th.length === 0) { broadcast(); return checkWinner(targetId); }
      broadcast();
      return;
    }

    if (fromId !== currentPlayerId()) return;
    const hand = state.hands[fromId];
    const top = state.discard[state.discard.length - 1];
    state.thinkingId = null;

    if (action.type === 'draw') {
      const pn = players.find(p => p.id === fromId)?.name;
      if (state.pendingDraw > 0) {
        const n = state.pendingDraw;
        drawCards(fromId, n);
        state.pendingDraw = 0;
        state.lastLog = `💥 ${pn} se comió +${n} cartas`;
        triggerBanner(`+${n} CARTAS!`, true);
        sfx.boom();
        nextTurn(1);
      } else {
        drawCards(fromId, 1);
        state.lastLog = `${pn} robó 1 carta`;
        state.shakeTable = false;
        sfx.card();
        nextTurn(1);
      }
      broadcast();
      scheduleBot();
      return;
    }

    if (action.type === 'play') {
      const idx = hand.findIndex(c => c.id === action.cardId);
      if (idx < 0) return;
      const card = hand[idx];
      if (!canPlay(card, top, state.activeColor, state.pendingDraw, !!config.ladder)) return;

      hand.splice(idx, 1);
      state.discard.push(card);
      state.activeColor = card.color === 'wild' ? (COLORS.includes(action.chosenColor) ? action.chosenColor : 'red') : card.color;

      const pName = players.find(p => p.id === fromId)?.name;
      const dv = drawValue(card.value);
      let step = 1;
      state.shakeTable = false;

      if (dv > 0) {
        if (config.stacking) {
          state.pendingDraw += dv;
          state.lastLog = `🔥 ${pName} tiró ${card.value} (acumulado: +${state.pendingDraw})`;
          triggerBanner(dv >= 6 ? `CAOS ${card.value}!` : `${card.value}!`, true);
        } else {
          const victimIdx = (state.turnIdx + state.dir + state.activeOrder.length) % state.activeOrder.length;
          const victimId = state.activeOrder[victimIdx];
          drawCards(victimId, dv);
          state.lastLog = `💥 ${pName} castigó con ${card.value} a ${players.find(p => p.id === victimId)?.name}`;
          triggerBanner(`${card.value}!`, true);
          step = 2;
        }
        sfx.boom();
      } else if (card.value === 'SKIP') {
        state.lastLog = `⊘ ${pName} saltó al siguiente`;
        triggerBanner('¡SALTADO!', false);
        step = 2;
        sfx.card();
      } else if (card.value === 'REV') {
        state.dir *= -1;
        state.lastLog = `⇄ ${pName} cambió el sentido`;
        triggerBanner('⇄ REVERSA', false);
        if (state.activeOrder.length === 2) step = 2;
        sfx.card();
      } else {
        state.lastLog = `${pName} jugó ${COLOR_NAME[state.activeColor] || ''} ${card.value}`;
        sfx.card();
      }

      // Escalera chain bonus
      if (config.ladder && action.extraIds?.length) {
        let prev = card;
        let chained = 0;
        for (const eid of action.extraIds) {
          const ei = hand.findIndex(c => c.id === eid);
          if (ei < 0) continue;
          const ec = hand[ei];
          if (/^\d+$/.test(ec.value) && /^\d+$/.test(prev.value) && Math.abs(parseInt(ec.value) - parseInt(prev.value)) === 1 && ec.color === prev.color) {
            hand.splice(ei, 1);
            state.discard.push(ec);
            prev = ec;
            chained++;
          }
        }
        if (chained > 0) {
          state.lastLog = `🪜 ¡${pName} tiró ESCALERA de ${chained + 1} cartas!`;
          triggerBanner(`ESCALERA x${chained + 1}!`, true);
          sfx.star();
        }
      }

      if (hand.length === 1) {
        triggerBanner(`¡${pName}: UNO!`, false);
        sfx.unoCall();
      }

      if (hand.length === 0) {
        broadcast();
        return checkWinner(fromId);
      }

      nextTurn(step);
      broadcast();
      scheduleBot();
    }
  }

  function scheduleBot() {
    clearTimeout(botTimer);
    clearTimeout(gordoTimer);
    if (!isHost || destroyed || !state) return;

    // Bot El Gordo waits realistically before chomping
    if (state.gordoId && players.find(p => p.id === state.gordoId)?.isBot) {
      const wait = Math.max(4500, state.gordoNextAt - Date.now() + 1800);
      gordoTimer = setTimeout(() => {
        if (destroyed || !state) return;
        const targets = state.activeOrder.filter(id => state.hands[id]?.length > 1);
        if (targets.length > 0) {
          handleAction(state.gordoId, { type: 'eat', targetId: targets[Math.floor(Math.random() * targets.length)] });
        }
        scheduleBot();
      }, wait);
    }

    const curId = currentPlayerId();
    const cur = players.find(p => p.id === curId);
    if (!cur?.isBot) return;

    // Mark bot as visibly "thinking..." BEFORE it plays (natural 1.8s - 2.6s delay!)
    state.thinkingId = curId;
    broadcast();

    const thinkMs = 1750 + Math.floor(Math.random() * 850);
    botTimer = setTimeout(() => {
      if (destroyed || !state || currentPlayerId() !== curId) return;
      const hand = state.hands[curId] || [];
      const top = state.discard[state.discard.length - 1];
      const playable = hand.filter(c => canPlay(c, top, state.activeColor, state.pendingDraw, !!config.ladder));
      if (playable.length > 0) {
        const pick = playable.sort((a, b) => drawValue(b.value) - drawValue(a.value))[0];
        const color = pick.color === 'wild' ? COLORS[Math.floor(Math.random() * COLORS.length)] : pick.color;
        let extraIds = [];
        if (config.ladder && /^\d+$/.test(pick.value)) {
          let lastNum = parseInt(pick.value, 10);
          const rest = hand.filter(c => c.id !== pick.id && c.color === pick.color && /^\d+$/.test(c.value));
          let found = true;
          while (found) {
            const next = rest.find(c => !extraIds.includes(c.id) && Math.abs(parseInt(c.value, 10) - lastNum) === 1);
            if (next) { extraIds.push(next.id); lastNum = parseInt(next.value, 10); }
            else found = false;
          }
        }
        handleAction(curId, { type: 'play', cardId: pick.id, chosenColor: color, extraIds });
      } else {
        handleAction(curId, { type: 'draw' });
      }
    }, thinkMs);
  }

  function publicSnap() {
    return {
      deckCount: state._deck.length,
      top: state.discard[state.discard.length - 1],
      activeColor: state.activeColor,
      activeOrder: state.activeOrder,
      turnIdx: state.turnIdx,
      dir: state.dir,
      pendingDraw: state.pendingDraw,
      hands: state.hands,
      gordoId: state.gordoId,
      gordoEaten: state.gordoEaten,
      gordoNextAt: state.gordoNextAt,
      thinkingId: state.thinkingId,
      eventSeq: state.eventSeq,
      eventBanner: state.eventBanner,
      shakeTable: state.shakeTable,
      lastLog: state.lastLog
    };
  }

  let seenSeq = 0;
  let lastTopId = null;

  function broadcast() {
    const snap = publicSnap();
    lastSnap = snap;
    net.broadcastSnap(snap);
    render(snap);
  }

  function renderCard(card, playable = false, extraClass = '') {
    return `
      <div class="uno-card ${card.color} ${playable ? 'playable' : ''} ${extraClass}" data-card-id="${card.id}">
        <span class="uc-corner">${escapeHtml(cardLabel(card.value))}</span>
        <div class="uc-center">${escapeHtml(cardLabel(card.value))}</div>
        <span class="uc-corner br">${escapeHtml(cardLabel(card.value))}</span>
      </div>
    `;
  }

  function render(snap) {
    if (!snap || destroyed) return;
    if (snap.eventSeq > seenSeq) {
      seenSeq = snap.eventSeq;
      if (snap.eventBanner) showBanner(snap.eventBanner);
    }
    const isNewTop = snap.top?.id !== lastTopId;
    lastTopId = snap.top?.id;

    const isGordo = myId === snap.gordoId;
    const curId = snap.activeOrder[snap.turnIdx];
    const isMyTurn = curId === myId;
    const myHand = snap.hands[myId] || [];
    const cdLeft = Math.max(0, Math.ceil((snap.gordoNextAt - Date.now()) / 1000));

    const oppsHtml = players.filter(p => p.id !== myId).map(p => {
      const ch = CHAR_MAP[p.charId] || CHARACTERS[0];
      const count = snap.hands[p.id]?.length || 0;
      const isTurn = curId === p.id;
      const isThinking = snap.thinkingId === p.id;
      const isP_Gordo = p.id === snap.gordoId;
      return `
        <div class="uno-opp ${isTurn ? 'active' : ''} ${isThinking ? 'thinking' : ''} ${isP_Gordo ? 'fat-role' : ''}">
          ${ch.svg}
          <div>
            <div style="font-weight:900;font-size:13px">${escapeHtml(p.name)} ${isTurn ? '▶' : ''}</div>
            <div style="font-size:11.5px;color:var(--text-muted);font-weight:800">
              ${isP_Gordo ? `🍔 El Gordo (${snap.gordoEaten})` : isThinking ? 'pensando...' : `🃏 ${count} ${count === 1 ? '¡UNO!' : 'cartas'}`}
            </div>
            ${isGordo && !isP_Gordo && count > 0 ? `<button class="btn btn-amber btn-sm" style="padding:3px 8px;font-size:11px;margin-top:3px" data-eat="${p.id}" ${cdLeft > 0 ? 'disabled' : ''}>🍔 Comer ${cdLeft > 0 ? cdLeft + 's' : ''}</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    stage.innerHTML = `
      <div class="uno-opponents">${oppsHtml}</div>

      <div style="text-align:center">
        <div class="hud-pill" style="position:static">
          ${escapeHtml(snap.lastLog)}
          ${snap.pendingDraw > 0 ? `<span class="pill-tag" style="background:var(--coral);color:#fff;font-size:12px">ACUMULADO +${snap.pendingDraw}</span>` : ''}
        </div>
      </div>

      <div class="uno-center">
        <div class="uno-felt-ring ${isNewTop && snap.shakeTable ? 'shake' : ''}">
          <button class="uno-card back lg" id="uno-draw-btn" type="button" ${!isMyTurn || isGordo ? 'disabled' : ''} title="Robar carta">
            <div style="font-size:16px">ROBAR</div>
            <div style="font-size:12px;color:#fff">${snap.deckCount}</div>
          </button>
          <div>
            ${renderCard(snap.top, false, 'lg' + (isNewTop ? ' slam' : ''))}
            <div style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:7px;font-size:12.5px;font-weight:900">
              <span class="color-dot" style="background:${COLOR_HEX[snap.activeColor]}"></span>
              <span>${COLOR_NAME[snap.activeColor] || ''} • ${snap.dir === 1 ? '↻ Horario' : '↺ Antihorario'}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="uno-hand-wrap">
        <div class="uno-controls">
          ${isGordo
            ? `<span class="pill-tag pill-host" style="font-size:13px;padding:6px 14px">🍔 Eres EL GORDO — comiste ${snap.gordoEaten} cartas ${cdLeft > 0 ? `(recarga ${cdLeft}s)` : '(¡Toca Comer arriba!)'}</span>`
            : `<span class="pill-tag ${isMyTurn ? 'pill-you' : 'pill-bot'}" style="font-size:13px;padding:5px 12px">${isMyTurn ? '✨ TU TURNO' : 'Turno de ' + escapeHtml(players.find(p => p.id === curId)?.name || '') + (snap.thinkingId ? ' (pensando...)' : '')}</span>`
          }
          ${config.chaos ? '<span class="pill-tag" style="background:var(--coral);color:#fff">CAOS +10</span>' : ''}
          ${config.ladder ? '<span class="pill-tag" style="background:var(--teal);color:#042f2e">ESCALERA</span>' : ''}
          ${!isGordo && myHand.length === 1 ? '<span class="pill-tag uno-callout-btn" style="background:#facc15;color:#111;font-size:13px">¡TE QUEDA 1 — UNO!</span>' : ''}
          ${!isGordo && isMyTurn ? `<button class="btn btn-amber btn-sm" id="uno-draw-btn-2" type="button">${snap.pendingDraw > 0 ? `Robar +${snap.pendingDraw}` : 'Robar 1'}</button>` : ''}
        </div>
        ${!isGordo ? `
          <div class="uno-hand">
            ${myHand.map(c => {
              const ok = isMyTurn && canPlay(c, snap.top, snap.activeColor, snap.pendingDraw, !!config.ladder);
              return renderCard(c, ok, ok ? '' : 'dim');
            }).join('')}
          </div>
        ` : `<div style="text-align:center;font-weight:800;font-size:13px;color:var(--text-muted);padding:10px">Espera a que recargue tu mordida y cómete una carta de tus amigos arriba 👆</div>`}
      </div>
    `;

    const doDraw = () => { if (isMyTurn && !isGordo) net.sendAction({ type: 'draw' }); };
    const d1 = document.getElementById('uno-draw-btn');
    const d2 = document.getElementById('uno-draw-btn-2');
    if (d1) d1.onclick = doDraw;
    if (d2) d2.onclick = doDraw;

    stage.querySelectorAll('[data-eat]').forEach(btn => {
      btn.onclick = () => net.sendAction({ type: 'eat', targetId: btn.dataset.eat });
    });

    stage.querySelectorAll('.uno-hand .uno-card.playable').forEach(el => {
      el.onclick = () => {
        const cid = parseInt(el.dataset.cardId, 10);
        const card = myHand.find(c => c.id === cid);
        if (!card) return;
        if (card.color === 'wild') {
          showCustomModal(`
            <h2 style="margin:0;text-align:center;font-family:var(--font-display)">Elige el color</h2>
            <div class="uno-color-picker">
              <button class="uno-color-btn" style="background:#ef4444" data-c="red">Rojo</button>
              <button class="uno-color-btn" style="background:#0ea5e9" data-c="blue">Azul</button>
              <button class="uno-color-btn" style="background:#22c55e" data-c="green">Verde</button>
              <button class="uno-color-btn" style="background:#eab308;color:#111" data-c="yellow">Amarillo</button>
            </div>
          `);
          document.querySelectorAll('[data-c]').forEach(b => {
            b.onclick = () => {
              hideModal();
              net.sendAction({ type: 'play', cardId: cid, chosenColor: b.dataset.c });
            };
          });
        } else {
          let extraIds = [];
          if (config.ladder && /^\d+$/.test(card.value)) {
            let lastNum = parseInt(card.value, 10);
            const rest = myHand.filter(c => c.id !== cid && c.color === card.color && /^\d+$/.test(c.value));
            let found = true;
            while (found) {
              const next = rest.find(c => !extraIds.includes(c.id) && Math.abs(parseInt(c.value, 10) - lastNum) === 1);
              if (next) { extraIds.push(next.id); lastNum = parseInt(next.value, 10); }
              else found = false;
            }
          }
          net.sendAction({ type: 'play', cardId: cid, chosenColor: card.color, extraIds });
        }
      };
    });
  }

  const cdIv = setInterval(() => {
    if (destroyed) return;
    if (lastSnap && lastSnap.gordoId === myId) render(lastSnap);
  }, 1000);

  if (isHost) initHost();

  return {
    onRemoteAction(fromId, action) {
      handleAction(fromId, action);
    },
    onRemoteSnapshot(snap) {
      lastSnap = snap;
      render(snap);
    },
    destroy() {
      destroyed = true;
      clearTimeout(botTimer);
      clearTimeout(gordoTimer);
      clearInterval(cdIv);
      hideModal();
    }
  };
}
