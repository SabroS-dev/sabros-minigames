import { CAR_MAP, CARS } from '../data.js';
import { sfx } from '../audio.js';
import { escapeHtml } from '../ui.js';
import { setupCanvas } from './world2d.js';
import { FXSystem } from '../fx.js';

const TRACKS = {
  circuito: {
    name: 'Circuito SabroS', bg1: '#15803d', bg2: '#166534', road: '#334155', curbA: '#ef4444', curbB: '#fff',
    ctrl: [{ x: 260, y: 120 }, { x: 760, y: 110 }, { x: 930, y: 290 }, { x: 770, y: 490 }, { x: 270, y: 500 }, { x: 105, y: 310 }],
    deco: [{ x: 520, y: 300, icon: '🏟️' }, { x: 75, y: 80, icon: '🌲' }, { x: 940, y: 85, icon: '🌲' }, { x: 80, y: 530, icon: '🌲' }, { x: 930, y: 520, icon: '🌲' }]
  },
  costa: {
    name: 'Curvas de la Costa', bg1: '#0284c7', bg2: '#0369a1', road: '#475569', curbA: '#fde047', curbB: '#0f172a',
    ctrl: [{ x: 220, y: 125 }, { x: 520, y: 95 }, { x: 865, y: 165 }, { x: 915, y: 375 }, { x: 640, y: 495 }, { x: 390, y: 385 }, { x: 165, y: 475 }, { x: 105, y: 265 }],
    deco: [{ x: 530, y: 260, icon: '⛵' }, { x: 85, y: 85, icon: '🌴' }, { x: 945, y: 95, icon: '🌴' }, { x: 320, y: 520, icon: '⛱️' }]
  },
  desierto: {
    name: 'Rally del Desierto', bg1: '#d97706', bg2: '#b45309', road: '#78350f', curbA: '#fef3c7', curbB: '#92400e',
    ctrl: [{ x: 230, y: 125 }, { x: 790, y: 140 }, { x: 915, y: 325 }, { x: 705, y: 500 }, { x: 485, y: 375 }, { x: 225, y: 485 }, { x: 105, y: 285 }],
    deco: [{ x: 510, y: 245, icon: '🌵' }, { x: 80, y: 80, icon: '🪨' }, { x: 940, y: 85, icon: '🌵' }, { x: 80, y: 525, icon: '🌵' }]
  }
};

// Smooth Catmull-Rom spline sampling for silky racing curves!
function sampleSpline(ctrl, segs = 14) {
  const pts = [];
  const n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n];
    const p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % n];
    const p3 = ctrl[(i + 2) % n];
    for (let j = 0; j < segs; j++) {
      const t = j / segs, t2 = t * t, t3 = t2 * t;
      pts.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
      });
    }
  }
  return pts;
}

function drawTopDownCar(ctx, x, y, ang, car, label, isMe, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const w = car.shape === 'truck' ? 46 : car.shape === 'mini' ? 30 : 38;
  const h = car.shape === 'truck' ? 23 : 20;

  // Boost flame exhaust!
  if (opts.boosting) {
    ctx.fillStyle = Math.random() > 0.5 ? '#fde047' : '#f97316';
    ctx.beginPath(); ctx.moveTo(-w / 2, -6); ctx.lineTo(-w / 2 - 22 - Math.random() * 10, 0); ctx.lineTo(-w / 2, 6); ctx.fill();
  }
  // Shield bubble!
  if (opts.shield) {
    ctx.beginPath(); ctx.arc(0, 0, w * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56,189,248,0.22)'; ctx.fill();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.stroke();
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.roundRect(-w / 2 + 3, -h / 2 + 4, w, h, 5); ctx.fill();

  // Tires (front slightly wider/visible)
  ctx.fillStyle = '#09090b';
  [[-w * 0.3, -h / 2 - 2.5], [w * 0.24, -h / 2 - 2.5], [-w * 0.3, h / 2 - 1.5], [w * 0.24, h / 2 - 1.5]].forEach(([tx, ty]) => {
    ctx.fillRect(tx - 4.5, ty, 9, 4.5);
  });

  // Main chassis
  ctx.fillStyle = car.body;
  ctx.strokeStyle = isMe ? '#fff' : '#0f172a';
  ctx.lineWidth = isMe ? 2.5 : 1.5;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, car.shape === 'truck' ? 3 : car.shape === 'super' ? 8 : 6);
  ctx.fill(); ctx.stroke();

  // Stripes / bed / roof details
  if (car.shape === 'truck') {
    ctx.fillStyle = '#334155'; ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w * 0.56, h - 4);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(w * 0.08, -h / 2 - 1, 3, 4); ctx.fillRect(w * 0.08, h / 2 - 3, 3, 4);
  } else if (car.shape === 'pickup') {
    ctx.fillStyle = '#1e293b'; ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w * 0.36, h - 6);
  } else {
    ctx.fillStyle = car.accent;
    ctx.fillRect(-w / 2 + 4, -2.5, w - 8, 5);
  }

  // Rear spoiler for supercars/muscle
  if (car.shape === 'super' || car.shape === 'muscle') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-w / 2 - 1, -h / 2 + 1, 4, h - 2);
  }

  // Windshield + glint
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(2, -h / 2 + 3.5, 8, h - 7);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(4, -h / 2 + 4.5, 2.5, h - 9);

  // Headlights & brake lights
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(w / 2 - 3, -h / 2 + 2, 3, 4.5);
  ctx.fillRect(w / 2 - 3, h / 2 - 6.5, 3, 4.5);
  if (opts.braking) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-w / 2 - 1, -h / 2 + 2, 3, 4);
    ctx.fillRect(-w / 2 - 1, h / 2 - 6, 3, 4);
  }
  ctx.restore();

  ctx.font = '900 11px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(label, x, y - 22);
  ctx.fillStyle = isMe ? '#bef264' : '#fff';
  ctx.fillText(label, x, y - 22);
}

export function createRaceMode({ container, players, config, myId, isHost, input, net, onFinish }) {
  const W = 1040, H = 600;
  const track = TRACKS[config.track] || TRACKS.circuito;
  const pts = sampleSpline(track.ctrl, 14);
  const totalLaps = parseInt(config.laps || '3', 10);
  const submode = config.submode || 'arcade';
  const useItems = !!config.items && submode !== 'sim';
  const fx = new FXSystem();
  const skidmarks = [];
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
    const start = pts[0], next = pts[2];
    const initAng = Math.atan2(next.y - start.y, next.x - start.x);
    players.forEach((p, i) => {
      cars[p.id] = {
        id: p.id, name: p.name, charId: p.charId, carId: p.carId || CARS[0].id, isBot: !!p.isBot,
        x: start.x - i * 32, y: start.y + (i % 2 === 0 ? -18 : 18),
        vx: 0, vy: 0, ang: initAng, speed: 0,
        lap: 1, wp: 4, finished: false, finishTime: 0,
        item: null, boostT: 0, shieldT: 0, spinT: 0, braking: false,
        fuel: 100, gripWear: 100
      };
    });
    const itemBoxes = useItems ? track.ctrl.filter((_, i) => i % 2 === 1).map((pt, i) => ({ id: i, x: pt.x, y: pt.y, cd: 0 })) : [];
    sim = { elapsed: 0, cars, itemBoxes, bananas: [] };
  }

  function rankList() {
    return Object.values(sim.cars).sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1; if (b.finished) return 1;
      return (b.lap * 1000 + b.wp) - (a.lap * 1000 + a.wp);
    });
  }

  function finishRace() {
    const list = rankList();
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
      if (c.spinT > 0) { c.spinT -= dt; c.ang += dt * 9; c.speed *= 0.88; return; }

      const carDef = CAR_MAP[c.carId] || CARS[0];
      let inp = { x: 0, y: 0, a: false, b: false, bPress: false };
      if (c.id === myId) {
        inp = input.sample();
        if (submode === 'arcade' && inp.y < -0.25) inp.a = true;
      } else if (c.isBot) {
        const tgt = pts[(c.wp + 3) % pts.length];
        const desired = Math.atan2(tgt.y - c.y, tgt.x - c.x);
        let diff = desired - c.ang;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        inp = { x: Math.max(-1, Math.min(1, diff * 2.5)), y: 0, a: true, b: c.item && Math.random() < 0.03, bPress: c.item && Math.random() < 0.03 };
      } else if (remoteInputs[c.id]) inp = remoteInputs[c.id];

      if ((inp.bPress || inp.b) && useItems && c.item) {
        if (c.item === 'turbo') { c.boostT = 1.65; fx.ring(c.x, c.y, 60, '#fde047', 4); sfx.boost(); }
        else if (c.item === 'shield') { c.shieldT = 3.8; sfx.coin(); }
        else if (c.item === 'banana') {
          sim.bananas.push({ x: c.x - Math.cos(c.ang) * 36, y: c.y - Math.sin(c.ang) * 36, ttl: 18 });
          sfx.card();
        }
        c.item = null;
      }

      c.braking = submode === 'sim' && inp.b;
      const topSpd = 270 * carDef.speed * (c.boostT > 0 ? 1.48 : 1) * (submode === 'sim' ? (0.78 + 0.22 * (c.gripWear / 100)) : 1);
      const accel = 285 * carDef.accel;
      const steerRate = (submode === 'sim' ? 2.6 : 3.5) * carDef.grip;

      if (inp.a) c.speed = Math.min(topSpd, c.speed + accel * dt);
      else if (c.braking) c.speed = Math.max(-80, c.speed - 340 * dt);
      else c.speed *= Math.pow(0.45, dt);

      if (Math.abs(c.speed) > 15) c.ang += inp.x * steerRate * dt * (c.speed >= 0 ? 1 : -1);

      const grip = submode === 'sim' ? 3.2 : (submode === 'hybrid' ? 5.6 : 10.5);
      c.vx += (Math.cos(c.ang) * c.speed - c.vx) * Math.min(1, grip * dt);
      c.vy += (Math.sin(c.ang) * c.speed - c.vy) * Math.min(1, grip * dt);
      c.x = Math.max(24, Math.min(W - 24, c.x + c.vx * dt));
      c.y = Math.max(24, Math.min(H - 24, c.y + c.vy * dt));

      // Skidmarks when drifting / turning hard!
      if (Math.abs(inp.x) > 0.55 && c.speed > 130) {
        skidmarks.push({ x: c.x, y: c.y, life: 4 });
        if (skidmarks.length > 260) skidmarks.shift();
        fx.dust(c.x, c.y, 'rgba(255,255,255,0.28)', 1);
      }

      if (submode === 'sim') {
        if (c.speed > 90) { c.fuel = Math.max(10, c.fuel - dt * 1.0); c.gripWear = Math.max(25, c.gripWear - Math.abs(inp.x) * dt * 2.0); }
        // Pit lane refuel/repair on start straight!
        if (Math.hypot(c.x - pts[0].x, c.y - pts[0].y) < 55) {
          c.fuel = Math.min(100, c.fuel + dt * 28);
          c.gripWear = Math.min(100, c.gripWear + dt * 28);
        }
      }

      const tgt = pts[c.wp % pts.length];
      if (Math.hypot(c.x - tgt.x, c.y - tgt.y) < 88) {
        c.wp += 4;
        if (c.wp >= pts.length) {
          c.wp %= pts.length;
          c.lap++;
          sfx.coin();
          if (c.lap > totalLaps) {
            c.finished = true; c.finishTime = sim.elapsed;
            fx.confetti(W, H, 40); sfx.win();
          }
        }
      }

      if (useItems) {
        sim.itemBoxes.forEach(b => {
          if (b.cd <= 0 && Math.hypot(c.x - b.x, c.y - b.y) < 30) {
            b.cd = 6;
            if (!c.item) {
              const items = ['turbo', 'shield', 'banana'];
              c.item = items[Math.floor(Math.random() * items.length)];
              fx.burst(b.x, b.y, 12, { colors: ['#fde047', '#fff'] }); sfx.select();
            }
          }
        });
      }

      sim.bananas.forEach((bn, idx) => {
        bn.ttl -= dt;
        if (bn.ttl > 0 && Math.hypot(c.x - bn.x, c.y - bn.y) < 22) {
          if (c.shieldT <= 0) { c.spinT = 0.85; fx.addShake(6); sfx.hit(); }
          sim.bananas.splice(idx, 1);
        }
      });
    });

    if (Object.values(sim.cars).every(c => c.finished) || sim.elapsed > 150) { finishRace(); sim = null; }
  }

  function draw() {
    if (destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    fx.update(dt);
    for (let i = skidmarks.length - 1; i >= 0; i--) { skidmarks[i].life -= dt; if (skidmarks[i].life <= 0) skidmarks.splice(i, 1); }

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

    const bg = ctx.createLinearGradient(0, 0, 0, vh);
    bg.addColorStop(0, track.bg1); bg.addColorStop(1, track.bg2);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(ox, oy); ctx.scale(scale, scale);
    fx.applyShake(ctx);

    // Smooth spline road & striped apex curbs!
    const drawLoop = (width, color, dash = []) => {
      ctx.beginPath();
      pts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
      ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
    };
    drawLoop(116, 'rgba(0,0,0,0.22)');
    drawLoop(106, track.curbB);
    drawLoop(106, track.curbA, [20, 20]);
    drawLoop(90, track.road);
    drawLoop(3, 'rgba(255,255,255,0.4)', [16, 16]);

    // Skidmarks
    skidmarks.forEach(s => {
      ctx.fillStyle = `rgba(15,23,42,${Math.min(0.45, s.life * 0.14)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, Math.PI * 2); ctx.fill();
    });

    // Environment props
    track.deco.forEach(d => {
      ctx.font = '44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d.icon, d.x, d.y);
    });

    // Start/finish line
    const st = pts[0];
    ctx.fillStyle = '#fff'; ctx.fillRect(st.x - 7, st.y - 46, 14, 92);
    ctx.fillStyle = '#111';
    for (let y = -46; y < 46; y += 16) ctx.fillRect(st.x - 7, st.y + y, 7, 8);

    if (sim) {
      sim.itemBoxes.forEach(b => {
        if (b.cd > 0) return;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(now * 0.004);
        ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(-14, -14, 28, 28, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#111'; ctx.font = '900 17px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 1); ctx.restore();
      });
      sim.bananas.forEach(b => { ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🍌', b.x, b.y); });

      Object.values(sim.cars).forEach(c => {
        drawTopDownCar(ctx, c.x, c.y, c.ang, CAR_MAP[c.carId] || CARS[0], c.name, c.id === myId, {
          boosting: c.boostT > 0, shield: c.shieldT > 0, braking: c.braking
        });
      });

      const ranked = rankList();
      const mePos = ranked.findIndex(c => c.id === myId) + 1;
      const me = sim.cars[myId];
      hud.innerHTML = `
        <div class="hud-pill">${escapeHtml(track.name)} • ${submode.toUpperCase()}</div>
        ${me ? `<div class="hud-pill ok">${mePos}°/${ranked.length} • V${Math.min(me.lap, totalLaps)}/${totalLaps} • ${Math.round(Math.abs(me.speed))} km/h</div>` : ''}
        ${me && useItems ? `<div class="hud-pill">Item: ${me.item === 'turbo' ? '🚀 Turbo' : me.item === 'shield' ? '🛡️ Escudo' : me.item === 'banana' ? '🍌 Plátano' : '—'}</div>` : ''}
        ${me && submode === 'sim' ? `<div class="hud-pill warn">🛞 ${Math.round(me.gripWear)}% • ⛽ ${Math.round(me.fuel)}%</div>` : ''}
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
