import { CHARACTERS, CARS, MODES, MODE_MAP, defaultConfigFor } from './data.js';
import { sfx } from './audio.js';
import { preloadSprites } from './sprites.js';
import { NetManager } from './net.js';
import { InputManager } from './input.js';
import { renderTopbar, renderHome, renderLobby, showResultsModal, hideModal, toast } from './ui.js';

preloadSprites();

import { createUnoMode } from './modes/uno.js';
import { createPartyMode } from './modes/party.js';
import { createEscapeMode } from './modes/escape.js';
import { createHideMode } from './modes/hide.js';
import { createParkourMode } from './modes/parkour.js';
import { createLabyrinthMode } from './modes/labyrinth.js';
import { createRaceMode } from './modes/race.js';
import { createWordMode } from './modes/word.js';

const MODE_FACTORIES = {
  uno: createUnoMode,
  party: createPartyMode,
  escape: createEscapeMode,
  hide: createHideMode,
  parkour: createParkourMode,
  labyrinth: createLabyrinthMode,
  race: createRaceMode,
  word: createWordMode
};

const BOT_NAMES = ['SabroBot', 'TemuBot', 'TurboBot', 'SigmaBot', 'PanaBot'];

class SabrosApp {
  constructor() {
    this.root = document.getElementById('screen-root');
    this.net = new NetManager();
    this.input = new InputManager();
    this.room = null;
    this.activeTab = 'mode';
    this.activeGame = null;
    this.netStatus = 'Listo';
    this.inGame = false;
    this.savedName = localStorage.getItem('sabros_name') || '';

    this.net.onStatus = (s) => {
      this.netStatus = s;
      const pill = document.getElementById('net-pill');
      if (pill) pill.textContent = s;
    };

    this.net.onPeerJoin = (pid, payload) => {
      if (!this.room || !this.net.isHost) return;
      if (this.inGame) {
        this.net.sendTo(pid, { type: 'join_denied', reason: 'La partida ya empezó.' });
        return;
      }
      if (this.room.players.length >= 4 && !this.room.players.find(p => p.id === pid)) {
        // Kick a bot if full? If there's a bot, replace it so friends can always join!
        const botIdx = this.room.players.findIndex(p => p.isBot);
        if (botIdx >= 0) this.room.players.splice(botIdx, 1);
        else {
          this.net.sendTo(pid, { type: 'join_denied', reason: 'La sala está llena (4/4).' });
          return;
        }
      }
      if (!this.room.players.find(p => p.id === pid)) {
        const charId = this.pickFreeChar();
        this.room.players.push({
          id: pid,
          name: (payload?.name || 'Amigo').slice(0, 16),
          charId,
          carId: CARS[Math.floor(Math.random() * CARS.length)].id,
          isBot: false
        });
        toast(`${payload?.name || 'Un amigo'} entró a la sala`, 'ok');
        sfx.select();
      }
      this.syncRoom();
    };

    this.net.onPeerLeave = (pid) => {
      if (!this.room) return;
      if (!this.net.isHost && pid === 'host') {
        toast('El host cerró la sala', 'error');
        this.leaveRoom();
        return;
      }
      if (this.net.isHost) {
        const idx = this.room.players.findIndex(p => p.id === pid);
        if (idx >= 0) {
          const gone = this.room.players[idx];
          this.room.players.splice(idx, 1);
          delete this.room.modeVotes?.[pid];
          delete this.room.cfgVotes?.[pid];
          toast(`${gone.name} salió de la sala`);
          if (!this.inGame) this.syncRoom();
        }
      }
    };

    this.net.onMessage = (fromId, msg) => this.handleNetMessage(fromId, msg);

    document.getElementById('btn-sound').onclick = () => {
      const on = sfx.toggle();
      document.getElementById('btn-sound').textContent = on ? '🔊' : '🔇';
      if (on) sfx.click();
    };
    document.getElementById('btn-leave').onclick = () => this.leaveRoom();
    document.getElementById('btn-home-brand').onclick = () => {
      if (this.room && !this.inGame) return;
      if (this.room) this.leaveRoom();
    };

    // Check invite link hash #room=XXXXXX
    const match = location.hash.match(/room=([A-Za-z0-9]{4,8})/);
    this.prefillCode = match ? match[1].toUpperCase() : '';
    this.render();
  }

  pickFreeChar() {
    const used = new Set((this.room?.players || []).map(p => p.charId));
    const free = CHARACTERS.find(c => !used.has(c.id));
    return free ? free.id : CHARACTERS[0].id;
  }

  saveName(name) {
    this.savedName = name;
    localStorage.setItem('sabros_name', name);
  }

  async createRoom(name, fillBots = false) {
    this.saveName(name);
    this.room = {
      code: '',
      hostId: this.net.myId,
      mode: 'uno',
      config: defaultConfigFor('uno'),
      voteMode: false,
      voteConfig: false,
      modeVotes: {},
      cfgVotes: {},
      players: [
        {
          id: this.net.myId,
          name,
          charId: 'sabros',
          carId: 'twingo',
          isBot: false
        }
      ]
    };
    const res = await this.net.host();
    this.room.code = res.code;
    if (fillBots) {
      while (this.room.players.length < 4) this.addBotSilent();
    }
    history.replaceState(null, '', '#room=' + this.room.code);
    this.activeTab = 'mode';
    this.inGame = false;
    this.render();
    toast(`Sala ${this.room.code} lista`, 'ok');
  }

  async joinRoom(name, code) {
    this.saveName(name);
    toast(`Conectando a ${code}...`);
    const res = await this.net.join(code, { name });
    if (!res.ok) {
      toast(res.err || 'No se pudo entrar a la sala', 'error');
      this.net.cleanup();
      return;
    }
    history.replaceState(null, '', '#room=' + code);
    this.activeTab = 'chars';
    toast('¡Conectado! Elige tu personaje', 'ok');
  }

  addBotSilent() {
    if (!this.room || this.room.players.length >= 4) return;
    const usedNames = new Set(this.room.players.map(p => p.name));
    const bname = BOT_NAMES.find(n => !usedNames.has(n)) || `Bot${this.room.players.length}`;
    this.room.players.push({
      id: 'bot_' + Math.random().toString(36).slice(2, 7),
      name: bname,
      charId: this.pickFreeChar(),
      carId: CARS[Math.floor(Math.random() * CARS.length)].id,
      isBot: true
    });
  }

  syncRoom() {
    if (!this.room) return;
    // Enforce gordo rule (< 3 players disables gordo)
    if (this.room.mode === 'uno' && this.room.players.length < 3 && this.room.config.gordo) {
      this.room.config.gordo = false;
    }
    if (this.net.isHost) {
      this.net.broadcast({ type: 'room_state', room: this.room });
    }
    if (!this.inGame) this.render();
  }

  handleNetMessage(fromId, msg) {
    if (!msg || !msg.type) return;

    if (msg.type === 'join_denied') {
      toast(msg.reason || 'Acceso denegado', 'error');
      this.leaveRoom();
      return;
    }

    if (msg.type === 'room_state' && !this.net.isHost) {
      this.room = msg.room;
      if (!this.inGame) this.render();
      return;
    }

    if (msg.type === 'room_closed' && !this.net.isHost) {
      toast('El host cerró la sala', 'error');
      this.leaveRoom();
      return;
    }

    // Lobby actions (host authoritative)
    if (this.net.isHost && this.room) {
      if (msg.type === 'pick_char') {
        const taken = this.room.players.find(p => p.charId === msg.charId && p.id !== fromId);
        if (!taken) {
          const p = this.room.players.find(x => x.id === fromId);
          if (p) { p.charId = msg.charId; this.syncRoom(); }
        }
        return;
      }
      if (msg.type === 'pick_car') {
        const p = this.room.players.find(x => x.id === fromId);
        if (p) { p.carId = msg.carId; this.syncRoom(); }
        return;
      }
      if (msg.type === 'vote_mode' && this.room.voteMode) {
        this.room.modeVotes[fromId] = msg.modeId;
        this.syncRoom();
        return;
      }
      if (msg.type === 'vote_cfg' && this.room.voteConfig) {
        this.room.cfgVotes[fromId] = this.room.cfgVotes[fromId] || {};
        this.room.cfgVotes[fromId][msg.key] = msg.value;
        this.syncRoom();
        return;
      }
    }

    // Game launch / end
    if (msg.type === 'game_start' && !this.net.isHost) {
      this.room = msg.room;
      this.launchGame(msg.mode, msg.config);
      return;
    }
    if (msg.type === 'game_end' && !this.net.isHost) {
      this.showEndModal(msg.result);
      return;
    }
    if (msg.type === 'back_to_lobby' && !this.net.isHost) {
      this.stopGame();
      this.room = msg.room;
      this.render();
      return;
    }

    // In-game sync packets
    if (this.activeGame) {
      if (msg.type === 'game_snap' && !this.net.isHost) {
        this.activeGame.onRemoteSnapshot?.(msg.snap);
      } else if (msg.type === 'game_action' && this.net.isHost) {
        this.activeGame.onRemoteAction?.(fromId, msg.action);
      } else if (msg.type === 'game_input' && this.net.isHost) {
        this.activeGame.onRemoteInput?.(fromId, msg.input);
      }
    }
  }

  startGame(overrideMode = null) {
    if (!this.net.isHost || !this.room) return;
    if (this.room.voteMode && !overrideMode) {
      this.resolveModeVote();
    }
    if (this.room.voteConfig) {
      this.applyCfgVote();
    }
    const modeId = overrideMode || this.room.mode;
    const mode = MODE_MAP[modeId];
    if (!mode) return;
    if (this.room.players.length < mode.minPlayers) {
      while (this.room.players.length < mode.minPlayers) this.addBotSilent();
      toast(`Se agregaron bots para completar ${mode.minPlayers} jugadores`, 'ok');
    }
    if (modeId === 'uno' && this.room.players.length < 3) {
      this.room.config.gordo = false;
    }
    this.room.mode = modeId;
    this.net.broadcast({ type: 'game_start', room: this.room, mode: modeId, config: this.room.config });
    this.launchGame(modeId, this.room.config);
  }

  launchGame(modeId, config) {
    this.stopGame();
    hideModal();
    this.inGame = true;
    this.root.classList.add('game-active');
    this.root.innerHTML = '';
    this.renderTopbarNow();

    const factory = MODE_FACTORIES[modeId];
    if (!factory) {
      toast('Modo no encontrado', 'error');
      this.backToLobby();
      return;
    }
    sfx.select();
    this.activeGame = factory({
      container: this.root,
      players: this.room.players.map(p => ({ ...p })),
      config: { ...config },
      myId: this.net.myId,
      isHost: this.net.isHost,
      input: this.input,
      net: {
        broadcastSnap: (snap) => {
          if (this.net.isHost) this.net.broadcast({ type: 'game_snap', snap });
        },
        sendAction: (action) => {
          if (this.net.isHost) this.activeGame?.onRemoteAction?.(this.net.myId, action);
          else this.net.sendToHost({ type: 'game_action', action });
        },
        sendInput: (inp) => {
          if (!this.net.isHost) this.net.sendToHost({ type: 'game_input', input: inp });
        }
      },
      onFinish: (result) => {
        if (!this.net.isHost) return;
        this.net.broadcast({ type: 'game_end', result });
        this.showEndModal(result);
      }
    });
  }

  showEndModal(result) {
    sfx.win();
    showResultsModal({
      title: result.title || '¡Fin de la partida!',
      subtitle: result.subtitle || '',
      rankings: result.rankings || [],
      isHost: this.net.isHost,
      onReplay: () => this.startGame(this.room.mode),
      onLobby: () => this.backToLobby(),
      onClose: () => this.leaveRoom()
    });
  }

  backToLobby() {
    this.stopGame();
    hideModal();
    this.inGame = false;
    if (this.net.isHost && this.room) {
      this.net.broadcast({ type: 'back_to_lobby', room: this.room });
    }
    this.render();
  }

  stopGame() {
    this.input.unmountTouchControls();
    if (this.activeGame) {
      try { this.activeGame.destroy?.(); } catch {}
      this.activeGame = null;
    }
  }

  leaveRoom() {
    this.stopGame();
    hideModal();
    if (this.net.isHost && this.room) {
      this.net.broadcast({ type: 'room_closed' });
    }
    this.net.cleanup();
    this.room = null;
    this.inGame = false;
    history.replaceState(null, '', location.pathname + location.search);
    this.prefillCode = '';
    this.render();
  }

  resolveModeVote() {
    if (!this.room) return;
    const tally = {};
    Object.values(this.room.modeVotes || {}).forEach(m => { tally[m] = (tally[m] || 0) + 1; });
    const entries = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    if (entries.length > 0) {
      const winner = entries[0][0];
      if (winner !== this.room.mode) {
        this.room.mode = winner;
        this.room.config = defaultConfigFor(winner);
      }
      toast(`Ganó votación: ${MODE_MAP[winner]?.name || winner}`, 'ok');
    }
  }

  applyCfgVote() {
    if (!this.room) return;
    const mode = MODE_MAP[this.room.mode];
    if (!mode) return;
    mode.configs.forEach(c => {
      const counts = {};
      Object.values(this.room.cfgVotes || {}).forEach(obj => {
        if (obj && c.key in obj) {
          const v = String(obj[c.key]);
          counts[v] = (counts[v] || 0) + 1;
        }
      });
      const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      if (best) {
        this.room.config[c.key] = c.type === 'toggle' ? best[0] === 'true' : best[0];
      }
    });
  }

  copyInvite() {
    if (!this.room) return;
    const url = `${location.origin}${location.pathname}#room=${this.room.code}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(() => toast('Link copiado para Discord 📋', 'ok')).catch(() => toast(`Código: ${this.room.code}`, 'ok'));
    } else {
      toast(`Código: ${this.room.code}`, 'ok');
    }
    sfx.click();
  }

  renderTopbarNow() {
    renderTopbar(
      { room: this.room, netStatus: this.netStatus },
      { onCopyInvite: () => this.copyInvite() }
    );
  }

  render() {
    this.renderTopbarNow();
    if (!this.room) {
      renderHome(this.root, this.savedName, this.prefillCode, {
        onCreate: (name, bots) => this.createRoom(name, bots),
        onJoin: (name, code) => this.joinRoom(name, code)
      });
      return;
    }

    renderLobby(
      this.root,
      { room: this.room, myId: this.net.myId, isHost: this.net.isHost, activeTab: this.activeTab },
      {
        onCopyInvite: () => this.copyInvite(),
        onLeave: () => this.leaveRoom(),
        onStartGame: () => this.startGame(),
        onTab: (tab) => { this.activeTab = tab; this.render(); },
        onAddBot: () => { this.addBotSilent(); this.syncRoom(); },
        onFillBots: () => { while (this.room.players.length < 4) this.addBotSilent(); this.syncRoom(); },
        onRemoveBot: (id) => {
          this.room.players = this.room.players.filter(p => p.id !== id);
          this.syncRoom();
        },
        onPickChar: (charId) => {
          if (this.net.isHost) {
            const taken = this.room.players.find(p => p.charId === charId && p.id !== this.net.myId);
            if (taken) return toast('Ya lo eligió ' + taken.name, 'error');
            const me = this.room.players.find(p => p.id === this.net.myId);
            if (me) me.charId = charId;
            this.syncRoom();
          } else {
            this.net.sendToHost({ type: 'pick_char', charId });
          }
        },
        onPickCar: (carId) => {
          if (this.net.isHost) {
            const me = this.room.players.find(p => p.id === this.net.myId);
            if (me) me.carId = carId;
            this.syncRoom();
          } else {
            this.net.sendToHost({ type: 'pick_car', carId });
          }
        },
        onPickMode: (modeId) => {
          if (this.room.voteMode) {
            if (this.net.isHost) { this.room.modeVotes[this.net.myId] = modeId; this.syncRoom(); }
            else this.net.sendToHost({ type: 'vote_mode', modeId });
          } else if (this.net.isHost) {
            this.room.mode = modeId;
            this.room.config = defaultConfigFor(modeId);
            this.room.cfgVotes = {};
            this.syncRoom();
          }
        },
        onToggleVoteMode: () => {
          this.room.voteMode = !this.room.voteMode;
          this.room.modeVotes = {};
          this.syncRoom();
        },
        onToggleVoteCfg: () => {
          this.room.voteConfig = !this.room.voteConfig;
          this.room.cfgVotes = {};
          this.syncRoom();
        },
        onResolveModeVote: () => { this.resolveModeVote(); this.syncRoom(); },
        onApplyCfgVote: () => { this.applyCfgVote(); toast('Configuración fijada por votos', 'ok'); this.syncRoom(); },
        onConfigChange: (key, val) => {
          if (this.room.voteConfig && !this.net.isHost) {
            this.net.sendToHost({ type: 'vote_cfg', key, value: val });
          } else if (this.net.isHost) {
            this.room.config[key] = val;
            this.syncRoom();
          }
        },
        onVoteConfig: (key, val) => {
          if (this.net.isHost) {
            this.room.cfgVotes[this.net.myId] = this.room.cfgVotes[this.net.myId] || {};
            this.room.cfgVotes[this.net.myId][key] = val;
            this.syncRoom();
          } else {
            this.net.sendToHost({ type: 'vote_cfg', key, value: val });
          }
        }
      }
    );
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.sabrosApp = new SabrosApp();
});
