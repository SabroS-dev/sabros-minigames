// Online Multiplayer Transport: PeerJS WebRTC P2P (works on GitHub Pages!) + BroadcastChannel fallback

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'sabros-mg-';

export function genRoomCode() {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return code;
}

export function genPlayerId() {
  return 'p_' + Math.random().toString(36).slice(2, 10);
}

export class NetManager {
  constructor() {
    this.peer = null;
    this.bc = null;
    this.isHost = false;
    this.roomCode = '';
    this.myId = sessionStorage.getItem('sabros_pid') || genPlayerId();
    sessionStorage.setItem('sabros_pid', this.myId);
    this.connections = new Map(); // peerId -> DataConnection (host only)
    this.hostConn = null;         // DataConnection (client only)
    this.transportMode = 'offline'; // 'peerjs' | 'local' | 'offline'
    this.onMessage = () => {};
    this.onPeerJoin = () => {};
    this.onPeerLeave = () => {};
    this.onStatus = () => {};
  }

  cleanup() {
    this.connections.forEach(c => { try { c.close(); } catch {} });
    this.connections.clear();
    if (this.hostConn) { try { this.hostConn.close(); } catch {} this.hostConn = null; }
    if (this.peer) { try { this.peer.destroy(); } catch {} this.peer = null; }
    if (this.bc) { try { this.bc.close(); } catch {} this.bc = null; }
    this.transportMode = 'offline';
  }

  _setupBroadcast(code) {
    if (!('BroadcastChannel' in window)) return;
    if (this.bc) { try { this.bc.close(); } catch {} }
    this.bc = new BroadcastChannel('sabros_room_' + code);
    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg._from === this.myId) return;
      if (msg._to && msg._to !== this.myId) return;
      if (msg.type === '_bc_join' && this.isHost) {
        this.onPeerJoin(msg._from, msg.payload);
      } else if (msg.type === '_bc_leave' && this.isHost) {
        this.onPeerLeave(msg._from);
      } else {
        this.onMessage(msg._from, msg);
      }
    };
  }

  host(code = genRoomCode()) {
    this.cleanup();
    this.isHost = true;
    this.roomCode = code.toUpperCase();
    this._setupBroadcast(this.roomCode);
    this.transportMode = 'local';
    this.onStatus('Sala creada (conectando online...)');

    return new Promise((resolve) => {
      if (typeof window.Peer !== 'function') {
        this.onStatus('Modo local/bots listo');
        return resolve({ code: this.roomCode, online: false });
      }
      let settled = false;
      const done = (online) => { if (!settled) { settled = true; resolve({ code: this.roomCode, online }); } };
      const timer = setTimeout(() => {
        this.onStatus('Sala local/tabs lista (red P2P lenta)');
        done(false);
      }, 4500);

      try {
        const peer = new window.Peer(PEER_PREFIX + this.roomCode, {
          debug: 0,
          config: {
            iceServers: [
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' }
            ]
          }
        });
        this.peer = peer;
        peer.on('open', () => {
          clearTimeout(timer);
          this.transportMode = 'peerjs';
          this.onStatus('Online P2P activo');
          done(true);
        });
        peer.on('connection', (conn) => {
          conn.on('open', () => {
            // Wait for hello packet to map conn to playerId
          });
          conn.on('data', (data) => {
            if (!data || typeof data !== 'object') return;
            if (data.type === '_hello' && data._from) {
              conn._sabrosPid = data._from;
              this.connections.set(data._from, conn);
              this.onPeerJoin(data._from, data.payload);
              return;
            }
            const sender = conn._sabrosPid || data._from;
            this.onMessage(sender, data);
          });
          conn.on('close', () => {
            if (conn._sabrosPid) {
              this.connections.delete(conn._sabrosPid);
              this.onPeerLeave(conn._sabrosPid);
            }
          });
        });
        peer.on('error', () => {
          clearTimeout(timer);
          this.onStatus('Modo local/bots listo');
          done(false);
        });
      } catch {
        clearTimeout(timer);
        done(false);
      }
    });
  }

  join(code, helloPayload) {
    this.cleanup();
    this.isHost = false;
    this.roomCode = code.trim().toUpperCase();
    this._setupBroadcast(this.roomCode);
    this.onStatus('Buscando sala ' + this.roomCode + '...');

    return new Promise((resolve) => {
      let settled = false;
      const done = (ok, mode, err) => {
        if (!settled) { settled = true; resolve({ ok, mode, err }); }
      };

      // Also announce on BroadcastChannel for instant same-browser testing
      const origOnMsg = this.onMessage;
      let bcGotState = false;
      if (this.bc) {
        const tempCheck = (from, msg) => {
          if (msg.type === 'room_state') {
            bcGotState = true;
            this.transportMode = 'local';
            this.onStatus('Conectado (local)');
            done(true, 'local');
          }
          origOnMsg(from, msg);
        };
        this.bc.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg._from === this.myId) return;
          if (msg._to && msg._to !== this.myId) return;
          tempCheck(msg._from, msg);
        };
        this.bc.postMessage({ type: '_bc_join', _from: this.myId, payload: helloPayload });
      }

      if (typeof window.Peer !== 'function') {
        setTimeout(() => {
          if (!bcGotState) done(false, 'offline', 'No se encontró la sala.');
        }, 1200);
        return;
      }

      const timer = setTimeout(() => {
        if (!bcGotState) done(false, 'offline', 'Tiempo agotado buscando la sala ' + this.roomCode);
      }, 6500);

      try {
        const peer = new window.Peer(undefined, {
          debug: 0,
          config: {
            iceServers: [
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' }
            ]
          }
        });
        this.peer = peer;
        peer.on('open', () => {
          const conn = peer.connect(PEER_PREFIX + this.roomCode, { reliable: true });
          this.hostConn = conn;
          conn.on('open', () => {
            clearTimeout(timer);
            this.transportMode = 'peerjs';
            this.onStatus('Conectado online');
            conn.send({ type: '_hello', _from: this.myId, payload: helloPayload });
            done(true, 'peerjs');
          });
          conn.on('data', (data) => {
            if (!data || typeof data !== 'object') return;
            this.onMessage('host', data);
          });
          conn.on('close', () => {
            this.onPeerLeave('host');
          });
          conn.on('error', () => {
            if (!bcGotState) {
              clearTimeout(timer);
              done(false, 'offline', 'No se pudo conectar al host.');
            }
          });
        });
        peer.on('error', () => {
          if (!bcGotState) {
            clearTimeout(timer);
            done(false, 'offline', 'Sala no encontrada o sin conexión P2P.');
          }
        });
      } catch {
        clearTimeout(timer);
        if (!bcGotState) done(false, 'offline', 'Error inicializando red P2P.');
      }
    });
  }

  sendToHost(msg) {
    if (this.isHost) return;
    const pkt = { ...msg, _from: this.myId };
    if (this.hostConn && this.hostConn.open) {
      try { this.hostConn.send(pkt); } catch {}
    } else if (this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
    }
  }

  sendTo(playerId, msg) {
    if (!this.isHost) return;
    const pkt = { ...msg, _from: this.myId, _to: playerId };
    const conn = this.connections.get(playerId);
    if (conn && conn.open) {
      try { conn.send(pkt); } catch {}
    }
    if (this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
    }
  }

  broadcast(msg) {
    if (!this.isHost) return;
    const pkt = { ...msg, _from: this.myId };
    this.connections.forEach(conn => {
      if (conn.open) {
        try { conn.send(pkt); } catch {}
      }
    });
    if (this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
    }
  }
}
