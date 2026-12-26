import { CAR_MAP, CARS } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { setupCanvas } from './world2d.js';

const TRACKS = {
  circuito: {
    name: 'Circuito SabroS', grass: '#2d6a4f', road: '#374151', curb: '#ef4444',
    pts: [{ x: 240, y: 150 }, { x: 760, y: 130 }, { x: 910, y: 280 }, { x: 780, y: 470 }, { x: 260, y: 490 }, { x: 110, y: 310 }]
  },
  costa: {
    name: 'Curvas de la Costa', grass: '#0284c7', road: '#475569', curb: '#fde047',
    pts: [{ x: 200, y: 140 }, { x: 520, y: 100 }, { x: 850, y: 170 }, { x: 900, y: 370 }, { x: 640, y: 490 }, { x: 380, y: 400 }, { x: 150, y: 470 }, { x: 110, y: 260 }]
  },
  desierto: {
    name: 'Rally del Desierto', grass: '#b45309', road: '#78350f', curb: '#fef3c7',
    pts: [{ x: 220, y: 130 }, { x: 790, y: 150 }, { x: 910, y: 330 }, { x: 700, y: 500 }, { x: 480, y: 380 }, { x: 230, y: 480 }, { x: 100, y: 290 }]
  }
};

function drawTopDownCar(ctx, x, y, ang, car, label, isMe) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const w = car.shape === 'truck' ? 42 : car.shape === 'mini' ? 28 : 34;
  const h = car.shape === 'truck' ? 21 : 18;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.roundRect(-w / 2 + 2, -h / 2 + 3, w, h, 5); ctx.fill();
  // Tires
  ctx.fillStyle = '#09090b';
  [[-w * 0.3, -h / 2 - 2], [w * 0.25, -h / 2 - 2], [-w * 0.3, h / 2 - 2], [w * 0.25, h / 2 - 2]].forEach(([tx, ty]) => {
    ctx.fillRect(tx - 4, ty, 8, 4);
  });
  // Body
  ctx.fillStyle = car.body;
  ctx.strokeStyle = isMe ? '#fff' : '#111827';
  ctx.lineWidth = isMe ? 2.5 : 1.5;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, car.shape === 'truck' ? 3 : 6); ctx.fill(); ctx.stroke();
  // Racing stripe / accent
  ctx.fillStyle = car.accent;
  ctx.fillRect(-w / 2 + 4, -2.5, w - 8, 5);
  // Windshield
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(2, -h / 2 + 3, 7, h - 6);
  // Headlights
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(w / 2 - 3, -h / 2 + 2, 3, 4);
  ctx.fillRect(w / 2 - 3, h / 2 - 6, 3, 4);
  ctx.restore();

  ctx.font = '900 11px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(label, x, y - 20);
  ctx.fillStyle = '#fff';
  ctx.fillText(label, x, y - 20);
}

export function createRaceMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const W = 1020, H = 600;
  const track = TRACKS[config.track] || TRACKS.circuito;
  const totalLaps = parseInt(config.laps || '3', 10);
  const submode = config.submode || 'arcade'; // arcade | hybrid | sim
  const useItems = !!config.items && submode !== 'sim';
  let destroyed = false, rafId = null, lastT = performance.now(), netTick = 0;
  const remoteInputs = {};
  let sim = null;

  container.innerHTML = `
    <div class="game-stage">
      <div class="game-canvas-wrap">
        <canvas id="race-canvas"></canvas>
        <div class="game-hud" id="race-hud"></div>
      </div>
    </div>
  `;
  const canvas = document.getElementById('race-canvas');
  const hud = document.getElementById('race-hud');
  input.mountTouchControls(canvas.parentElement, {
    labelA: 'GAS', labelB: submode === 'sim' ? 'FRENO' : (useItems ? 'ITEM' : 'DRIFT'), showB: true
  });

  function initHost() {
    const cars = {};
    const start = track.pts[0];
    const next = track.pts[1];
    const initAng = Math.atan2(next.y - start.y, next.x - start.x);
    players.forEach((p, i) => {
      cars[p.id] = {
        id: p.id, name: p.name, charId: p.charId, carId: p.carId || CARS[0].id, isBot: !!p.isBot,
        x: start.x - i * 28, y: start.y + (i % 2 === 0 ? -16 : 16),
        vx: 0, vy: 0, ang: initAng, speed: 0,
        lap: 1, wp: 1, finished: false, finishTime: 0,
        item: null, boostT: 0, shieldT: 0, spinT: 0,
        fuel: 100, gripWear: 100
      };
    });
    const itemBoxes = useItems ? track.pts.filter((_, i) => i % 2 === 1).map((pt, i) => ({ id: i, x: pt.x, y: pt.y, cd: 0 })) : [];
    sim = { elapsed: 0, cars, itemBoxes, bananas: [] };
  }

  function finishRace() {
    const list = Object.values(sim.cars).sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return (b.lap * 100 + b.wp) - (a.lap * 100 + a.wp);
    });
    onFinish({
      title: `¡${list[0].name} ganó con su ${CAR_MAP[list[0].carId]?.name || 'carro'}!`,
      subtitle: `${track.name} • ${submode.toUpperCase()} • ${totalLaps} vueltas`,
      rankings: list.map(c => ({
        id: c.id, name: c.name, charId: c.charId,
        note: `🏎️ ${CAR_MAP[c.carId]?.name || ''}`,
        score: c.finished ? `${c.finishTime.toFixed(1)}s` : `V${c.lap}/${totalLaps}`
      }))
    });
  }

  function stepHost(dt) {
    if (!sim) return;
    sim.elapsed += dt;
    sim.itemBoxes.forEach(b => { if (b.cd > 0) b.cd -= dt; });

    Object.values(sim.cars).forEach(c => {
      if (c.finished) return;
      if (c.boostT > 0) c.boostT -= dt;
      if (c.shieldT > 0) c.shieldT -= dt;
      if (c.spinT > 0) { c.spinT -= dt; c.ang += dt * 8; c.speed *= 0.9; return; }

      const carDef = CAR_MAP[c.carId] || CARS[0];
      let inp = { x: 0, y: 0, a: false, b: false, bPress: false };
      if (c.id === myId) {
        inp = input.sample();
        // Auto-gas convenience if player only presses joystick/arrows upward in arcade
        if (submode === 'arcade' && inp.y < -0.25) inp.a = true;
      } else if (c.isBot) {
        const tgt = track.pts[c.wp % track.pts.length];
        const desired = Math.atan2(tgt.y - c.y, tgt.x - c.x);
        let diff = desired - c.ang;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        inp = { x: Math.max(-1, Math.min(1, diff * 2.4)), y: 0, a: true, b: c.item && Math.random() < 0.04, bPress: c.item && Math.random() < 0.04 };
      } else if (remoteInputs[c.id]) inp = remoteInputs[c.id];

      // Activate item or drift
      if ((inp.bPress || inp.b) && useItems && c.item) {
        if (c.item === 'turbo') { c.boostT = 1.6; sfx.boom(); }
        else if (c.item === 'shield') { c.shieldT = 3.5; sfx.coin(); }
        else if (c.item === 'banana') {
          sim.bananas.push({ x: c.x - Math.cos(c.ang) * 34, y: c.y - Math.sin(c.ang) * 34, ttl: 16 });
          sfx.card();
        }
        c.item = null;
      }

      const topSpd = 260 * carDef.speed * (c.boostT > 0 ? 1.48 : 1) * (submode === 'sim' ? (0.78 + 0.22 * (c.gripWear / 100)) : 1);
      const accel = 260 * carDef.accel;
      const steerRate = (submode === 'sim' ? 2.55 : 3.4) * carDef.grip;

      if (inp.a) c.speed = Math.min(topSpd, c.speed + accel * dt);
      else if (submode === 'sim' && inp.b) c.speed = Math.max(-80, c.speed - 320 * dt);
      else c.speed *= Math.pow(0.42, dt);

      if (Math.abs(c.speed) > 15) {
        c.ang += inp.x * steerRate * dt * (c.speed >= 0 ? 1 : -1);
      }

      // Sim inertia vs arcade snappy velocity
      const grip = submode === 'sim' ? 3.2 : (submode === 'hybrid' ? 5.5 : 10);
      const targetVx = Math.cos(c.ang) * c.speed;
      const targetVy = Math.sin(c.ang) * c.speed;
      c.vx += (targetVx - c.vx) * Math.min(1, grip * dt);
      c.vy += (targetVy - c.vy) * Math.min(1, grip * dt);

      c.x = Math.max(25, Math.min(W - 25, c.x + c.vx * dt));
      c.y = Math.max(25, Math.min(H - 25, c.y + c.vy * dt));

      if (submode === 'sim' && c.speed > 90) {
        c.fuel = Math.max(10, c.fuel - dt * 1.1);
        c.gripWear = Math.max(25, c.gripWear - Math.abs(inp.x) * dt * 2.2);
      }

      // Waypoint & lap tracking
      const tgt = track.pts[c.wp % track.pts.length];
      if (Math.hypot(c.x - tgt.x, c.y - tgt.y) < 92) {
        c.wp++;
        if (c.wp >= track.pts.length) {
          c.wp = 0;
          c.lap++;
          sfx.coin();
          if (c.lap > totalLaps) {
            c.finished = true;
            c.finishTime = sim.elapsed;
            sfx.win();
          }
        }
      }

      // Item boxes
      if (useItems) {
        sim.itemBoxes.forEach(b => {
          if (b.cd <= 0 && Math.hypot(c.x - b.x, c.y - b.y) < 28) {
            b.cd = 6;
            if (!c.item) {
              const items = ['turbo', 'shield', 'banana'];
              c.item = items[Math.floor(Math.random() * items.length)];
              sfx.select();
            }
          }
        });
      }

      // Bananas
      sim.bananas.forEach((bn, idx) => {
        bn.ttl -= dt;
        if (bn.ttl > 0 && Math.hypot(c.x - bn.x, c.y - bn.y) < 20) {
          if (c.shieldT <= 0) { c.spinT = 0.85; sfx.hit(); }
          sim.bananas.splice(idx, 1);
        }
      });
    });

    if (Object.values(sim.cars).every(c => c.finished) || sim.elapsed > 150) {
      finishRace();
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
      if (sim && netTick >= 0.05) { netTick = 0; net.broadcastSnap(sim); }
    } else {
      netTick += dt;
      if (netTick >= 0.05) { netTick = 0; net.sendInput(input.sample()); }
    }

    const { ctx, vw, vh } = setupCanvas(canvas);
    const scale = Math.min(vw / W, vh / H);
    const ox = (vw - W * scale) / 2;
    const oy = (vh - H * scale) / 2;

    ctx.fillStyle = track.grass;
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Draw closed track ribbon
    const drawLoop = (width, color, dash = []) => {
      ctx.beginPath();
      track.pts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.setLineDash(dash);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    drawLoop(102, track.curb, [20, 20]);
    drawLoop(90, track.road);
    drawLoop(3, 'rgba(255,255,255,0.45)', [16, 16]);

    // Start/finish checkered line
    const st = track.pts[0];
    ctx.fillStyle = '#fff';
    ctx.fillRect(st.x - 6, st.y - 45, 12, 90);
    ctx.fillStyle = '#111';
    for (let y = -45; y < 45; y += 15) ctx.fillRect(st.x - 6, st.y + y, 6, 8);

    if (sim) {
      sim.itemBoxes.forEach(b => {
        if (b.cd > 0) return;
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.roundRect(b.x - 13, b.y - 13, 26, 26, 6); ctx.fill();
        ctx.fillStyle = '#111'; ctx.font = '900 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('?', b.x, b.y);
      });
      sim.bananas.forEach(b => {
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🍌', b.x, b.y);
      });
      Object.values(sim.cars).forEach(c => {
        drawTopDownCar(ctx, c.x, c.y, c.ang, CAR_MAP[c.carId] || CARS[0], c.name, c.id === myId);
      });

      const me = sim.cars[myId];
      hud.innerHTML = `
        <div class="hud-pill">${escapeHtml(track.name)} • ${submode.toUpperCase()}</div>
        ${me ? `<div class="hud-pill ok">Vuelta ${Math.min(me.lap, totalLaps)}/${totalLaps} • ${Math.round(Math.abs(me.speed))} km/h</div>` : ''}
        ${me && useItems ? `<div class="hud-pill">Item: ${me.item === 'turbo' ? '🚀 Turbo' : me.item === 'shield' ? '🛡️ Escudo' : me.item === 'banana' ? '🍌 Plátano' : '—'}</div>` : ''}
        ${me && submode === 'sim' ? `<div class="hud-pill warn">🛞 ${Math.round(me.gripWear)}% • ⛽ ${Math.round(me.fuel)}%</div>` : ''}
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
