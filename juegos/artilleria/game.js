// ARTILLERÍA — duelo de cañones sobre terreno destructible, con viento. Contra la máquina o 2 jugadores.
import { game, text, bg, clamp, rnd, glowDot } from '../../comun/kit.js';
const WPN = [{ n: 'BALA', r: 30, d: 34, c: '#ffd200' }, { n: 'TRIPLE', r: 20, d: 18, c: '#00f0ff', n3: true }, { n: 'MEGA', r: 55, d: 50, c: '#ff2a4d', lim: 2 }];
function terrain(W) { const h = new Float32Array(W); const a = rnd(6), b = rnd(6), c = rnd(6); for (let x = 0; x < W; x++) h[x] = 0.62 + Math.sin(x / W * 5 + a) * 0.08 + Math.sin(x / W * 11 + b) * 0.04 + Math.sin(x / W * 2 + c) * 0.08; return h; }
function newRound(G, S) { G.W = Math.max(400, Math.floor(S.W)); G.h = terrain(G.W); G.t = [{ x: G.W * rnd(0.08, 0.2), hp: 100, ang: -0.9, pow: 0.65, w: 0, mega: 2, c: '#00f0ff' }, { x: G.W * rnd(0.8, 0.92), hp: 100, ang: -Math.PI + 0.9, pow: 0.65, w: 0, mega: 2, c: '#ff2bd6' }]; G.turn = 0; G.shots = []; G.wind = rnd(-1, 1); G.think = 0; }
const gy = (G, S, x) => G.h[clamp(Math.floor(x), 0, G.W - 1)] * S.H;
function fire(G, api) { const T = G.t[G.turn], wp = WPN[T.w]; if (G.shots.length) return; if (wp.lim && T.mega <= 0) { api.toast('Sin megabombas'); return; } if (wp.lim) T.mega--;
  const S = api.S, v = T.pow * Math.min(S.H, S.W) * 1.45, y0 = gy(G, S, T.x) - 14, sp = wp.n3 ? [-0.06, 0, 0.06] : [0];
  for (const da of sp) G.shots.push({ x: T.x + Math.cos(T.ang) * 22, y: y0 + Math.sin(T.ang) * 22, vx: Math.cos(T.ang + da) * v, vy: Math.sin(T.ang + da) * v, wp, trail: [] }); api.sfx.play('shoot'); }
function boom(G, api, x, y, wp) { const S = api.S; for (let k = -wp.r; k <= wp.r; k++) { const xx = Math.floor(x + k); if (xx < 0 || xx >= G.W) continue; const depth = Math.sqrt(wp.r * wp.r - k * k), bottom = (y + depth) / S.H; if (G.h[xx] < bottom) G.h[xx] = Math.min(0.97, bottom); }
  api.fx.emit(x, y, 40, wp.c, 300, 0.7, 4); api.sfx.play('boom'); for (const T of G.t) { const d = Math.hypot(T.x - x, gy(G, S, T.x) - 8 - y); if (d < wp.r * 1.6) { T.hp -= Math.round(wp.d * (1 - d / (wp.r * 1.6)) + 4); api.fx.emit(T.x, gy(G, S, T.x) - 8, 20, T.c, 200, 0.5, 3); } } }
function aiAim(G, S) { const me = G.t[1], foe = G.t[0]; let best = null; for (let i = 0; i < 260; i++) { const ang = -Math.PI + rnd(0.3, 1.4), pow = rnd(0.3, 1), v = pow * Math.min(S.H, S.W) * 1.45; let x = me.x, y = gy(G, S, me.x) - 14, vx = Math.cos(ang) * v, vy = Math.sin(ang) * v;
  for (let s = 0; s < 400; s++) { const d = 1 / 60; vx += G.wind * 90 * d; vy += 620 * d; x += vx * d; y += vy * d; if (x < 0 || x > G.W || y > gy(G, S, x)) break; } const err = Math.abs(x - foe.x); if (!best || err < best.err) best = { ang, pow, err }; }
  const noise = G.m === 'facil' ? 0.12 : G.m === 'medio' ? 0.05 : 0.015; return { ang: best.ang + rnd(-noise, noise), pow: clamp(best.pow + rnd(-noise, noise), 0.2, 1) }; }
game({
  id: 'artilleria', title: ['ARTI', 'LLERÍA'], sub: 'ÁNGULO · FUERZA · VIENTO', acc: '#ff8a1a', song: { bpm: 100, root: 50, chords: [0, 3, 5, 0], minor: true },
  modes: [{ id: 'facil', name: 'VS MÁQUINA · RECLUTA', col: '#39ff88' }, { id: 'medio', name: 'VS MÁQUINA · SARGENTO', col: '#ffd200' }, { id: 'dificil', name: 'VS MÁQUINA · GENERAL', desc: 'Casi nunca falla', col: '#ff2a4d' }, { id: '2p', name: '2 JUGADORES', desc: 'Por turnos en el mismo aparato', col: '#ff2bd6' }],
  help: '<kbd>← →</kbd> ángulo · <kbd>↑ ↓</kbd> fuerza · <kbd>Q</kbd> arma · <kbd>ESPACIO</kbd> disparar · o arrastra desde tu tanque', touchHelp: 'Arrastra desde tu tanque para apuntar y suelta para disparar · ARMA cambia la munición',
  touch: { left: 'none', buttons: [{ id: 'b', label: 'ARMA', color: '#ffd200', right: 20, bottom: 30, size: 70 }] },
  start(m, api) { const G = { m, round: 1 }; newRound(G, api.S); return G; },
  pointer: { down(x, y, e, api) { const G = api.G; if (G.shots.length || (G.m !== '2p' && G.turn === 1)) return; G.drag = true; this.move(x, y, e, api); },
    move(x, y, e, api) { const G = api.G; if (!G || !G.drag) return; const T = G.t[G.turn], ty = gy(G, api.S, T.x) - 14, dx = T.x - x, dy = ty - y; T.ang = Math.atan2(dy, dx); if (T.ang > -0.05) T.ang = dx > 0 ? -0.05 : -Math.PI + 0.05; T.pow = clamp(Math.hypot(dx, dy) / (Math.min(api.S.W, api.S.H) * 0.35), 0.15, 1); },
    up(x, y, e, api) { const G = api.G; if (G.drag) { G.drag = false; fire(G, api); } } },
  update(dt, api) {
    const G = api.G, S = api.S, I = api.input, T = G.t[G.turn], human = G.m === '2p' || G.turn === 0;
    if (human && !G.shots.length) { if (I.down('ArrowLeft')) T.ang -= dt * 1.2; if (I.down('ArrowRight')) T.ang += dt * 1.2; T.ang = clamp(T.ang, -Math.PI + 0.05, -0.05); if (I.down('ArrowUp')) T.pow = Math.min(1, T.pow + dt * 0.5); if (I.down('ArrowDown')) T.pow = Math.max(0.15, T.pow - dt * 0.5);
      if (I.hit('KeyQ') || I.bHit()) { T.w = (T.w + 1) % WPN.length; api.sfx.play('click'); } if (I.aHit()) fire(G, api); }
    if (!human && !G.shots.length) { if (!G.think) { G.think = 1.1; G.plan = aiAim(G, S); } G.think -= dt; T.ang += (G.plan.ang - T.ang) * Math.min(1, dt * 4); T.pow += (G.plan.pow - T.pow) * Math.min(1, dt * 4); if (G.think <= 0) { G.think = 0; T.w = T.mega > 0 && Math.random() < 0.25 ? 2 : 0; fire(G, api); } }
    for (const T2 of G.t) { const g = gy(G, S, T2.x); T2.y = g; }
    for (let i = G.shots.length - 1; i >= 0; i--) { const s = G.shots[i]; for (let k = 0; k < 3; k++) { const d = dt / 3; s.vx += G.wind * 90 * d; s.vy += 620 * d; s.x += s.vx * d; s.y += s.vy * d;
        const hitT = G.t.find(q => Math.hypot(q.x - s.x, gy(G, S, q.x) - 8 - s.y) < 14); if (s.x < -50 || s.x > G.W + 50 || s.y > S.H) { G.shots.splice(i, 1); break; } if (hitT || s.y >= gy(G, S, s.x)) { boom(G, api, s.x, s.y, s.wp); G.shots.splice(i, 1); break; } }
      if (G.shots[i] === s) { s.trail.push([s.x, s.y]); if (s.trail.length > 30) s.trail.shift(); } }
    if (G.pending && !G.shots.length) { G.pending = false; const dead = G.t.findIndex(q => q.hp <= 0);
      if (dead >= 0) { const w = 1 - dead; return api.end(G.m === '2p' ? { title: `¡GANA EL JUGADOR ${w + 1}!`, win: true } : w === 0 ? { title: '¡VICTORIA!', sub: `Te quedó ${G.t[0].hp} de vida`, score: G.t[0].hp, win: true } : { title: 'DERROTA', sub: 'La máquina te ha volado' }); }
      G.turn = 1 - G.turn; G.wind = clamp(G.wind + rnd(-0.4, 0.4), -1, 1); api.sfx.play('beep'); }
    if (G.shots.length) G.pending = true;
    const wp = WPN[G.t[G.turn].w];
    api.hud(`<span style="color:#00f0ff">${Math.max(0, G.t[0].hp)}</span> · ${G.m === '2p' ? `TURNO J${G.turn + 1}` : G.turn ? 'MÁQUINA' : 'TU TURNO'} · ${wp.n}${wp.lim ? ' x' + G.t[G.turn].mega : ''} · VIENTO ${G.wind > 0 ? '→' : '←'}${Math.abs(G.wind * 10).toFixed(0)} · <span style="color:#ff2bd6">${Math.max(0, G.t[1].hp)}</span>`);
  },
  draw(ctx, S, t, api) {
    const sky = ctx.createLinearGradient(0, 0, 0, S.H); sky.addColorStop(0, '#05010f'); sky.addColorStop(1, '#3a1040'); ctx.fillStyle = sky; ctx.fillRect(0, 0, S.W, S.H);
    ctx.fillStyle = '#ff8a1a'; glowDot(ctx, S.W * 0.75, S.H * 0.25, 160, '#ff2bd6', 0.25); const G = api.G; if (!G) { bg(ctx, S, t, '#3a1a0a'); return; }
    ctx.beginPath(); ctx.moveTo(0, S.H); for (let x = 0; x < G.W; x += 2) ctx.lineTo(x, G.h[x] * S.H); ctx.lineTo(G.W, S.H); ctx.closePath(); const gr = ctx.createLinearGradient(0, S.H * 0.4, 0, S.H); gr.addColorStop(0, '#2a0f5a'); gr.addColorStop(1, '#0a0420'); ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = '#ff8a1a'; ctx.lineWidth = 2.5; ctx.shadowColor = '#ff8a1a'; ctx.shadowBlur = 10; ctx.beginPath(); for (let x = 0; x < G.W; x += 2) x ? ctx.lineTo(x, G.h[x] * S.H) : ctx.moveTo(0, G.h[0] * S.H); ctx.stroke(); ctx.shadowBlur = 0;
    G.t.forEach((T, i) => { const y = gy(G, S, T.x); glowDot(ctx, T.x, y - 8, 40, T.c, i === G.turn ? 0.6 : 0.25); ctx.fillStyle = T.c; ctx.beginPath(); ctx.arc(T.x, y - 6, 13, Math.PI, 0); ctx.fill(); ctx.fillRect(T.x - 17, y - 6, 34, 7);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(T.x, y - 12); ctx.lineTo(T.x + Math.cos(T.ang) * 24, y - 12 + Math.sin(T.ang) * 24); ctx.stroke();
      ctx.fillStyle = '#0008'; ctx.fillRect(T.x - 22, y - 38, 44, 6); ctx.fillStyle = T.hp > 40 ? '#39ff88' : '#ff2a4d'; ctx.fillRect(T.x - 22, y - 38, 44 * Math.max(0, T.hp) / 100, 6);
      if (i === G.turn && !G.shots.length) { ctx.setLineDash([4, 6]); ctx.strokeStyle = T.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(T.x, y - 12); ctx.lineTo(T.x + Math.cos(T.ang) * (30 + T.pow * 90), y - 12 + Math.sin(T.ang) * (30 + T.pow * 90)); ctx.stroke(); ctx.setLineDash([]); text(ctx, Math.round(T.pow * 100) + '%', T.x, y - 52, { size: 12, color: '#fff' }); } });
    for (const s of G.shots) { s.trail.forEach(([x, y], k) => { ctx.globalAlpha = k / 30 * 0.6; ctx.fillStyle = s.wp.c; ctx.fillRect(x - 2, y - 2, 4, 4); }); ctx.globalAlpha = 1; glowDot(ctx, s.x, s.y, 18, s.wp.c); }
    const wx = S.W / 2, wy = 60; ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + G.wind * 60, wy); ctx.lineTo(wx + G.wind * 60 - Math.sign(G.wind) * 8, wy - 6); ctx.moveTo(wx + G.wind * 60, wy); ctx.lineTo(wx + G.wind * 60 - Math.sign(G.wind) * 8, wy + 6); ctx.stroke();
    api.fx.draw(ctx);
  },
});
