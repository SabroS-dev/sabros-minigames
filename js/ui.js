import { CHARACTERS, CHAR_MAP, CARS, CAR_MAP, carSVG, MODES, MODE_MAP } from './data.js';
import { sfx } from './audio.js';

export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, s => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[s]));
}

export function toast(msg, kind = '') {
  const wrap = document.getElementById('toast-container');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

export function renderTopbar(state, handlers) {
  const center = document.getElementById('topbar-center');
  const leaveBtn = document.getElementById('btn-leave');
  const soundBtn = document.getElementById('btn-sound');
  if (soundBtn) soundBtn.textContent = sfx.enabled ? '🔊' : '🔇';
  if (!center || !leaveBtn) return;

  if (!state.room) {
    center.innerHTML = '';
    leaveBtn.classList.add('hidden');
    return;
  }
  leaveBtn.classList.remove('hidden');
  const mode = MODE_MAP[state.room.mode];
  center.innerHTML = `
    <button class="room-chip" id="btn-copy-code" type="button" title="Copiar link de sala">
      📋 <span>${escapeHtml(state.room.code)}</span>
    </button>
    <span class="mode-chip">${mode ? mode.icon + ' ' + escapeHtml(mode.name) : ''}</span>
    <span class="mode-chip" id="net-pill">${escapeHtml(state.netStatus || 'Listo')}</span>
  `;
  const copyBtn = document.getElementById('btn-copy-code');
  if (copyBtn) copyBtn.onclick = handlers.onCopyInvite;
}

export function renderHome(root, savedName, prefillCode, handlers) {
  root.classList.remove('game-active');
  root.innerHTML = `
    <section class="home-screen">
      <div class="hero-card">
        <div class="hero-left">
          <div class="logo-lockup">
            <h1 class="logo-title">SabroS<br/><span>Minigames</span></h1>
            <p class="logo-sub">Party online hasta 4 jugadores para Discord, PC y teléfono. 8 modos locos, 11 personajes y 10 carros.</p>
          </div>
          <div class="cast-strip" aria-label="Personajes jugables">
            ${CHARACTERS.map(c => `<div class="cast-bubble" title="${escapeHtml(c.name)}">${c.svg}</div>`).join('')}
          </div>
        </div>

        <div class="play-card">
          <h2>Entrar a jugar</h2>
          <div>
            <label class="field-label" for="input-name">Tu apodo</label>
            <input id="input-name" class="text-input" type="text" maxlength="16" placeholder="Ej: SabroSPro" value="${escapeHtml(savedName)}" />
          </div>

          <button id="btn-create-room" class="btn btn-lime btn-lg btn-block" type="button">
            ✨ Crear Sala Online
          </button>

          <div class="divider-or">o únete con código</div>

          <div class="join-row">
            <input id="input-code" class="text-input code-input" type="text" maxlength="6" placeholder="ABC123" value="${escapeHtml(prefillCode)}" />
            <button id="btn-join-room" class="btn btn-sky" type="button">Unirse</button>
          </div>
          <button id="btn-quick-solo" class="btn btn-amber btn-sm btn-block" type="button">
            🤖 Jugar rápido vs Bots
          </button>
        </div>
      </div>

      <div class="modes-preview-grid">
        ${MODES.map(m => `
          <div class="mode-mini-card">
            <div class="mode-mini-icon">${m.icon}</div>
            <div>
              <strong>${escapeHtml(m.name)}</strong>
              <span>${escapeHtml(m.short)}</span>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;

  const getName = () => (document.getElementById('input-name')?.value || '').trim().slice(0, 16) || 'Jugador';
  document.getElementById('btn-create-room').onclick = () => { sfx.click(); handlers.onCreate(getName(), false); };
  document.getElementById('btn-quick-solo').onclick = () => { sfx.click(); handlers.onCreate(getName(), true); };
  document.getElementById('btn-join-room').onclick = () => {
    const code = (document.getElementById('input-code')?.value || '').trim().toUpperCase();
    if (code.length < 4) return toast('Escribe un código de sala válido', 'error');
    sfx.click();
    handlers.onJoin(getName(), code);
  };
  document.getElementById('input-code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('btn-join-room').click();
  });
}

export function renderLobby(root, state, handlers) {
  root.classList.remove('game-active');
  const { room, myId, isHost, activeTab } = state;
  const me = room.players.find(p => p.id === myId) || room.players[0];
  const takenChars = new Map();
  room.players.forEach(p => { if (p.charId) takenChars.set(p.charId, p); });

  const mode = MODE_MAP[room.mode] || MODES[0];
  const voteCounts = {};
  if (room.voteMode) {
    Object.values(room.modeVotes || {}).forEach(mid => {
      voteCounts[mid] = (voteCounts[mid] || 0) + 1;
    });
  }

  const configVoteCounts = (key, val) => {
    let n = 0;
    Object.values(room.cfgVotes || {}).forEach(obj => {
      if (obj && String(obj[key]) === String(val)) n++;
    });
    return n;
  };

  const slotsHtml = [];
  for (let i = 0; i < 4; i++) {
    const p = room.players[i];
    if (p) {
      const ch = CHAR_MAP[p.charId] || CHARACTERS[0];
      const car = CAR_MAP[p.carId] || CARS[0];
      slotsHtml.push(`
        <div class="player-slot ${p.id === myId ? 'is-me' : ''}">
          <div class="slot-avatar">${ch.svg}</div>
          <div style="min-width:0">
            <div class="slot-name">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.name)}</span>
              ${p.id === room.hostId ? '<span class="pill-tag pill-host">Host</span>' : ''}
              ${p.isBot ? '<span class="pill-tag pill-bot">Bot</span>' : ''}
              ${p.id === myId ? '<span class="pill-tag pill-you">Tú</span>' : ''}
            </div>
            <div class="slot-meta">${escapeHtml(ch.name)} • 🏎️ ${escapeHtml(car.name)}</div>
          </div>
          ${isHost && p.isBot ? `<button class="icon-btn danger" data-remove-bot="${escapeHtml(p.id)}" title="Quitar bot" type="button">−</button>` : '<div></div>'}
        </div>
      `);
    } else {
      slotsHtml.push(`
        <div class="player-slot empty">
          <span style="font-size:13px;font-weight:800;color:var(--text-muted)">Espacio libre (${i + 1}/4)</span>
          ${isHost ? `<button class="btn btn-sky btn-sm" data-add-bot="1" type="button">+ Bot</button>` : ''}
        </div>
      `);
    }
  }

  let tabBody = '';
  if (activeTab === 'chars') {
    tabBody = `
      <p style="margin:0 0 10px;font-size:13px;font-weight:700;color:var(--text-muted)">
        Solo apariencia — <strong style="color:var(--cream)">no se pueden repetir personajes</strong> entre jugadores.
      </p>
      <div class="char-grid">
        ${CHARACTERS.map(c => {
          const owner = takenChars.get(c.id);
          const isMine = owner && owner.id === myId;
          const isTaken = owner && owner.id !== myId;
          return `
            <button type="button" class="char-card ${isMine ? 'selected' : ''} ${isTaken ? 'taken' : ''}" data-pick-char="${c.id}" ${isTaken ? 'disabled' : ''}>
              ${isTaken ? `<span class="taken-badge">${escapeHtml(owner.name)}</span>` : ''}
              ${c.svg}
              <strong>${escapeHtml(c.name)}</strong>
              <small>${escapeHtml(c.desc)}</small>
            </button>
          `;
        }).join('')}
      </div>
    `;
  } else if (activeTab === 'cars') {
    tabBody = `
      <p style="margin:0 0 10px;font-size:13px;font-weight:700;color:var(--text-muted)">
        Solo se usan en el modo <strong style="color:var(--cream)">Race</strong> — estos <strong style="color:#fcd34d">sí se pueden repetir</strong>.
      </p>
      <div class="car-grid">
        ${CARS.map(c => `
          <button type="button" class="car-card ${me?.carId === c.id ? 'selected' : ''}" data-pick-car="${c.id}">
            ${carSVG(c)}
            <strong>${escapeHtml(c.name)}</strong>
            <span>${escapeHtml(c.tag)}</span>
          </button>
        `).join('')}
      </div>
    `;
  } else {
    const canVoteCfg = room.voteConfig;
    tabBody = `
      ${room.voteMode ? `
        <div class="vote-banner">
          <span>🗳️ <strong>Votación de modo activa</strong> — toca el modo que quieres jugar</span>
          ${isHost ? `<button class="btn btn-amber btn-sm" id="btn-resolve-mode-vote" type="button">Aplicar ganador</button>` : ''}
        </div>
      ` : ''}
      <div class="modes-grid">
        ${MODES.map(m => {
          const vc = voteCounts[m.id] || 0;
          const selected = room.mode === m.id;
          const myVote = room.modeVotes?.[myId] === m.id;
          return `
            <button type="button" class="mode-card ${selected ? 'selected' : ''}" data-pick-mode="${m.id}" ${!isHost && !room.voteMode ? 'disabled' : ''}>
              <div class="mc-top">
                <span>${m.icon}</span>
                ${room.voteMode && vc > 0 ? `<span class="vote-count">${vc} voto${vc > 1 ? 's' : ''}</span>` : ''}
                ${room.voteMode && myVote ? `<span class="pill-tag pill-you">Tu voto</span>` : ''}
              </div>
              <strong>${escapeHtml(m.name)}</strong>
              <small>${escapeHtml(m.short)}</small>
            </button>
          `;
        }).join('')}
      </div>

      <div class="panel" style="margin-top:12px;background:rgba(11,45,51,0.55)">
        <div class="panel-head" style="margin-bottom:6px">
          <h3 class="panel-title" style="font-size:16px">${mode.icon} Configuración: ${escapeHtml(mode.name)}</h3>
          ${isHost ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-sm ${room.voteMode ? 'btn-amber' : ''}" id="btn-toggle-vote-mode" type="button">
                🗳️ Votar modo: ${room.voteMode ? 'SÍ' : 'NO'}
              </button>
              <button class="btn btn-sm ${room.voteConfig ? 'btn-amber' : ''}" id="btn-toggle-vote-cfg" type="button">
                ⚙️ Votar config: ${room.voteConfig ? 'SÍ' : 'NO'}
              </button>
            </div>
          ` : ''}
        </div>
        ${canVoteCfg ? `<div class="vote-banner" style="margin-top:6px"><span>🗳️ Los jugadores pueden votar cada opción abajo</span>${isHost ? `<button class="btn btn-amber btn-sm" id="btn-apply-cfg-vote" type="button">Fijar votos</button>` : ''}</div>` : ''}
        <div class="config-grid">
          ${mode.configs.map(c => {
            const val = room.config[c.key] ?? c.default;
            const gordoBlocked = mode.id === 'uno' && c.key === 'gordo' && room.players.length < 3;
            if (c.type === 'toggle') {
              const vTrue = configVoteCounts(c.key, true);
              return `
                <div class="cfg-item" style="${gordoBlocked ? 'opacity:0.55' : ''}">
                  <label class="toggle-switch" data-cfg-toggle="${c.key}" ${(!isHost && !canVoteCfg) || gordoBlocked ? 'style="pointer-events:none"' : ''}>
                    <span>${escapeHtml(c.label)}${gordoBlocked ? ' (mín 3)' : ''}</span>
                    <span class="toggle-pill ${val ? 'on' : ''}"></span>
                  </label>
                  ${canVoteCfg ? `<small style="color:#fcd34d;font-weight:800">Votos SÍ: ${vTrue} • <button class="btn btn-sm" style="padding:2px 8px;font-size:11px" data-vote-cfg="${c.key}" data-vote-val="${!room.cfgVotes?.[myId]?.[c.key]}" type="button">${room.cfgVotes?.[myId]?.[c.key] ? 'Votaste SÍ' : 'Votar SÍ'}</button></small>` : ''}
                </div>
              `;
            }
            return `
              <div class="cfg-item">
                <label>${escapeHtml(c.label)}</label>
                <select data-cfg-select="${c.key}" ${!isHost && !canVoteCfg ? 'disabled' : ''}>
                  ${c.options.map(o => {
                    const vn = canVoteCfg ? ` (${configVoteCounts(c.key, o.v)}v)` : '';
                    return `<option value="${escapeHtml(o.v)}" ${String(val) === String(o.v) ? 'selected' : ''}>${escapeHtml(o.l + vn)}</option>`;
                  }).join('')}
                </select>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  root.innerHTML = `
    <section class="lobby-screen">
      <aside class="panel">
        <div class="room-code-box">
          <div>
            <div style="font-size:11px;font-weight:900;text-transform:uppercase;color:var(--text-muted)">Código de sala</div>
            <div class="room-code-big">${escapeHtml(room.code)}</div>
          </div>
          <button class="btn btn-cream btn-sm" id="btn-invite-discord" type="button">Copiar link</button>
        </div>

        <div class="panel-head">
          <h2 class="panel-title">Jugadores (${room.players.length}/4)</h2>
          ${isHost && room.players.length < 4 ? `<button class="btn btn-sky btn-sm" id="btn-fill-bots" type="button">Llenar bots</button>` : ''}
        </div>
        <div class="slots-list">${slotsHtml.join('')}</div>
      </aside>

      <div class="lobby-right">
        <div class="panel">
          <div class="lobby-tabs">
            <button type="button" class="tab-btn ${activeTab === 'mode' ? 'active' : ''}" data-tab="mode">🎮 Modo y Config</button>
            <button type="button" class="tab-btn ${activeTab === 'chars' ? 'active' : ''}" data-tab="chars">🧑 Personaje (${escapeHtml(CHAR_MAP[me?.charId]?.name || '')})</button>
            <button type="button" class="tab-btn ${activeTab === 'cars' ? 'active' : ''}" data-tab="cars">🏎️ Carro (${escapeHtml(CAR_MAP[me?.carId]?.name || '')})</button>
          </div>
          ${tabBody}
        </div>

        <div class="start-bar">
          <div>
            <strong style="font-family:var(--font-display);font-size:17px">${mode.icon} ${escapeHtml(mode.name)}</strong>
            <div style="font-size:12px;color:var(--text-muted);font-weight:700">
              ${room.players.length < mode.minPlayers ? `Necesitas al menos ${mode.minPlayers} jugadores (puedes agregar bots)` : 'Listo para iniciar la partida'}
            </div>
          </div>
          ${isHost ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-coral btn-sm" id="btn-close-room" type="button">Cerrar sala</button>
              <button class="btn btn-lime btn-lg" id="btn-start-game" type="button">🚀 ¡Empezar!</button>
            </div>
          ` : `<span class="pill-tag pill-host" style="font-size:13px;padding:7px 14px">Esperando al host...</span>`}
        </div>
      </div>
    </section>
  `;

  // Wire events
  document.getElementById('btn-invite-discord').onclick = handlers.onCopyInvite;
  const fillBtn = document.getElementById('btn-fill-bots');
  if (fillBtn) fillBtn.onclick = handlers.onFillBots;
  const closeBtn = document.getElementById('btn-close-room');
  if (closeBtn) closeBtn.onclick = handlers.onLeave;
  const startBtn = document.getElementById('btn-start-game');
  if (startBtn) startBtn.onclick = handlers.onStartGame;

  root.querySelectorAll('[data-add-bot]').forEach(el => { el.onclick = handlers.onAddBot; });
  root.querySelectorAll('[data-remove-bot]').forEach(el => {
    el.onclick = () => handlers.onRemoveBot(el.dataset.removeBot);
  });
  root.querySelectorAll('[data-tab]').forEach(el => {
    el.onclick = () => { sfx.click(); handlers.onTab(el.dataset.tab); };
  });
  root.querySelectorAll('[data-pick-char]').forEach(el => {
    el.onclick = () => { sfx.select(); handlers.onPickChar(el.dataset.pickChar); };
  });
  root.querySelectorAll('[data-pick-car]').forEach(el => {
    el.onclick = () => { sfx.select(); handlers.onPickCar(el.dataset.pickCar); };
  });
  root.querySelectorAll('[data-pick-mode]').forEach(el => {
    el.onclick = () => { sfx.click(); handlers.onPickMode(el.dataset.pickMode); };
  });

  const tvMode = document.getElementById('btn-toggle-vote-mode');
  if (tvMode) tvMode.onclick = handlers.onToggleVoteMode;
  const tvCfg = document.getElementById('btn-toggle-vote-cfg');
  if (tvCfg) tvCfg.onclick = handlers.onToggleVoteCfg;
  const resMode = document.getElementById('btn-resolve-mode-vote');
  if (resMode) resMode.onclick = handlers.onResolveModeVote;
  const appCfg = document.getElementById('btn-apply-cfg-vote');
  if (appCfg) appCfg.onclick = handlers.onApplyCfgVote;

  root.querySelectorAll('[data-cfg-toggle]').forEach(el => {
    el.onclick = () => {
      sfx.click();
      handlers.onConfigChange(el.dataset.cfgToggle, !room.config[el.dataset.cfgToggle]);
    };
  });
  root.querySelectorAll('[data-vote-cfg]').forEach(el => {
    el.onclick = () => {
      sfx.click();
      handlers.onVoteConfig(el.dataset.voteCfg, el.dataset.voteVal === 'true');
    };
  });
  root.querySelectorAll('[data-cfg-select]').forEach(el => {
    el.onchange = () => {
      if (room.voteConfig && !isHost) handlers.onVoteConfig(el.dataset.cfgSelect, el.value);
      else if (room.voteConfig && isHost) handlers.onVoteConfig(el.dataset.cfgSelect, el.value);
      else handlers.onConfigChange(el.dataset.cfgSelect, el.value);
    };
  });
}

export function showResultsModal({ title, subtitle, rankings, isHost, onReplay, onLobby, onClose }) {
  const modal = document.getElementById('modal-root');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.innerHTML = `
    <div class="modal-card">
      <div style="text-align:center">
        <div style="font-size:42px;line-height:1">🏆</div>
        <h2 style="margin:6px 0 2px;font-family:var(--font-display);font-size:26px">${escapeHtml(title)}</h2>
        <p style="margin:0;color:var(--ink-soft);font-weight:800;font-size:14px">${escapeHtml(subtitle || '')}</p>
      </div>
      <div class="results-podium">
        ${rankings.map((r, i) => {
          const ch = CHAR_MAP[r.charId] || CHARACTERS[0];
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
          return `
            <div class="result-row ${i === 0 ? 'rank-1' : ''}">
              <span style="font-size:20px;text-align:center">${medal}</span>
              ${ch.svg}
              <div>
                <div style="font-size:15px">${escapeHtml(r.name)}</div>
                <div style="font-size:11.5px;color:var(--ink-soft)">${escapeHtml(r.note || ch.name)}</div>
              </div>
              <span style="font-family:var(--font-display);font-size:16px">${escapeHtml(r.score ?? '')}</span>
            </div>
          `;
        }).join('')}
      </div>
      ${isHost ? `
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
          <button class="btn btn-lime" id="res-replay" type="button">🔁 Repetir</button>
          <button class="btn btn-sky" id="res-lobby" type="button">🎮 Elegir otro modo</button>
          <button class="btn btn-coral btn-sm" id="res-close" type="button">Cerrar sala</button>
        </div>
      ` : `<p style="text-align:center;font-weight:800;color:var(--ink-soft);margin:6px 0 0">Esperando decisión del host...</p>`}
    </div>
  `;
  const rb = document.getElementById('res-replay');
  if (rb) rb.onclick = () => { hideModal(); onReplay(); };
  const lb = document.getElementById('res-lobby');
  if (lb) lb.onclick = () => { hideModal(); onLobby(); };
  const cb = document.getElementById('res-close');
  if (cb) cb.onclick = () => { hideModal(); onClose(); };
}

export function showCustomModal(html) {
  const modal = document.getElementById('modal-root');
  if (!modal) return null;
  modal.classList.remove('hidden');
  modal.innerHTML = `<div class="modal-card">${html}</div>`;
  return modal;
}

export function hideModal() {
  const modal = document.getElementById('modal-root');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.innerHTML = '';
}
