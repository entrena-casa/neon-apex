// MINIGOLF NEÓN — 9 hoyos: arrastra hacia atrás para apuntar y suelta para golpear.
import { game, text, bg, clamp, glowDot, rrect } from '../../comun/kit.js';
// coordenadas en un campo de 100×60. w: muros [x,y,w,h]; h: agujeros negros (atraen) [x,y,r]; b: bumpers [x,y,r]; m: muro móvil
const HOLES = [
  { par: 2, s: [12, 30], g: [88, 30], w: [] },
  { par: 2, s: [12, 30], g: [88, 30], w: [[48, 0, 4, 38]] },
  { par: 3, s: [12, 50], g: [88, 10], w: [[30, 20, 4, 40], [64, 0, 4, 40]] },
  { par: 3, s: [12, 30], g: [88, 30], w: [], b: [[40, 22, 6], [40, 38, 6], [60, 30, 6]] },
  { par: 3, s: [12, 10], g: [12, 50], w: [[0, 28, 80, 4]] },
  { par: 3, s: [12, 30], g: [88, 30], w: [[48, 0, 4, 22], [48, 38, 4, 22]], h: [[70, 30, 5]] },
  { par: 4, s: [10, 52], g: [90, 8], w: [[22, 14, 4, 46], [44, 0, 4, 46], [66, 14, 4, 46]] },
  { par: 3, s: [12, 30], g: [88, 30], m: true, w: [] },
  { par: 4, s: [50, 52], g: [50, 30], w: [[30, 18, 40, 3], [30, 39, 40, 3], [30, 18, 3, 24], [67, 18, 3, 13]], b: [[18, 30, 5], [82, 30, 5]], h: [[50, 8, 4]] },
];
function L(S) { const k = Math.min(S.W * 0.95 / 100, (S.H - 80) / 60); return { k, x: (S.W - 100 * k) / 2, y: (S.H - 60 * k) / 2 + 16 }; }
function load(G) { const H = HOLES[G.i]; G.ball = { x: H.s[0], y: H.s[1], vx: 0, vy: 0 }; G.st = 0; G.sunk = 0; G.t = 0; }
function walls(G) { const H = HOLES[G.i], w = [...H.w]; if (H.m) w.push([48, 30 + Math.sin(G.t * 1.6) * 22 - 10, 4, 20]); return w; }
let aim = null;
game({
  landscape: true,
  id: 'golf', title: ['MINI', 'GOLF'], sub: '9 HOYOS · REBOTES · AGUJEROS NEGROS', acc: '#39ff88', lowerIsBetter: true, fmt: v => v + ' golpes', song: { bpm: 96, root: 60, chords: [0, 4, 5, 7], minor: false },
  modes: [{ id: 'solo', name: '9 HOYOS', desc: 'Haz el recorrido con los menos golpes posibles', col: '#39ff88' }, { id: '2p', name: '2 JUGADORES', desc: 'Por turnos en el mismo aparato', col: '#ffd200' }],
  help: 'Arrastra desde la bola hacia atrás y suelta · más lejos = más fuerza', touchHelp: 'Arrastra hacia atrás desde cualquier sitio y suelta',
  start(m) { const G = { m, i: 0, total: [0, 0], pl: 0, cards: [[], []] }; load(G); return G; },
  pointer: { down(x, y, e, api) { const G = api.G; if (Math.hypot(G.ball.vx, G.ball.vy) > 0.5 || G.sunk) return; aim = { x, y, cx: x, cy: y }; },
    move(x, y) { if (aim) { aim.cx = x; aim.cy = y; } },
    up(x, y, e, api) { if (!aim) return; const G = api.G, l = L(api.S), dx = (aim.x - aim.cx) / l.k, dy = (aim.y - aim.cy) / l.k, p = Math.min(1, Math.hypot(dx, dy) / 30); aim = null; if (p < 0.05) return;
      const a = Math.atan2(dy, dx); G.ball.vx = Math.cos(a) * p * 140; G.ball.vy = Math.sin(a) * p * 140; G.st++; api.sfx.play('hit'); } },
  update(dt, api) {
    const G = api.G, H = HOLES[G.i], b = G.ball; G.t += dt;
    if (G.sunk) { G.sunk -= dt; if (G.sunk <= 0) { G.cards[G.pl].push(G.st); G.total[G.pl] += G.st;
        if (G.m === '2p' && G.pl === 0) { G.pl = 1; load(G); api.big('TURNO J2', '#ff2bd6', 700); return; }
        G.pl = 0; G.i++; if (G.i >= HOLES.length) { if (G.m === '2p') { const [a, c] = G.total; return api.end({ title: a === c ? '¡EMPATE!' : `¡GANA EL JUGADOR ${a < c ? 1 : 2}!`, sub: `J1 ${a} · J2 ${c} golpes`, win: true }); } const par = HOLES.reduce((s, h) => s + h.par, 0); return api.end({ title: '¡RECORRIDO TERMINADO!', sub: `${G.total[0]} golpes (par ${par})`, score: G.total[0], win: true }); }
        load(G); api.big('HOYO ' + (G.i + 1), '#39ff88', 700); } return; }
    const W = walls(G);
    for (let s = 0; s < 4; s++) { const d = dt / 4;
      for (const [hx, hy, r] of H.h || []) { const dx = hx - b.x, dy = hy - b.y, dd = Math.hypot(dx, dy); if (dd < r * 3) { b.vx += dx / dd * 260 * d; b.vy += dy / dd * 260 * d; } if (dd < r * 0.5) { api.sfx.play('dark'); api.toast('¡Agujero negro! +1 golpe'); G.st++; b.x = H.s[0]; b.y = H.s[1]; b.vx = b.vy = 0; } }
      b.x += b.vx * d; b.y += b.vy * d;
      if (b.x < 1.2) { b.x = 1.2; b.vx = Math.abs(b.vx) * 0.8; } if (b.x > 98.8) { b.x = 98.8; b.vx = -Math.abs(b.vx) * 0.8; } if (b.y < 1.2) { b.y = 1.2; b.vy = Math.abs(b.vy) * 0.8; } if (b.y > 58.8) { b.y = 58.8; b.vy = -Math.abs(b.vy) * 0.8; }
      for (const [x, y, w, h] of W) { const cx = clamp(b.x, x, x + w), cy = clamp(b.y, y, y + h), dx = b.x - cx, dy = b.y - cy, dd = Math.hypot(dx, dy); if (dd < 1.2 && dd > 0) { const nx = dx / dd, ny = dy / dd, vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; api.sfx.play('bounce'); } b.x = cx + nx * 1.2; b.y = cy + ny * 1.2; } }
      for (const [x, y, r] of H.b || []) { const dx = b.x - x, dy = b.y - y, dd = Math.hypot(dx, dy); if (dd < r + 1.2) { const nx = dx / dd, ny = dy / dd, vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 2.4 * vn * nx; b.vy -= 2.4 * vn * ny; api.sfx.play('beep'); } b.x = x + nx * (r + 1.2); b.y = y + ny * (r + 1.2); } } }
    const f = Math.exp(-1.1 * dt); b.vx *= f; b.vy *= f; if (Math.hypot(b.vx, b.vy) < 1.2) b.vx = b.vy = 0;
    const gd = Math.hypot(b.x - H.g[0], b.y - H.g[1]);
    if (gd < 2 && Math.hypot(b.vx, b.vy) < 70) { b.x = H.g[0]; b.y = H.g[1]; b.vx = b.vy = 0; G.sunk = 1.1; const l = L(api.S); api.fx.emit(l.x + H.g[0] * l.k, l.y + H.g[1] * l.k, 40, '#39ff88', 260, 0.8, 4); api.sfx.play('goal');
      const r = G.st === 1 ? '¡HOYO EN UNO!' : G.st - H.par <= -2 ? '¡ÁGUILA!' : G.st - H.par === -1 ? '¡BIRDIE!' : G.st === H.par ? 'PAR' : '+' + (G.st - H.par); api.big(r, '#ffd200', 900); }
    api.hud(`${G.m === '2p' ? `<span style="color:${G.pl ? '#ff2bd6' : '#00f0ff'}">J${G.pl + 1}</span> · ` : ''}HOYO ${G.i + 1}/9 · PAR ${H.par} · GOLPES ${G.st} · TOTAL ${G.total[G.pl]}`);
  },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#0f3a2a'); const G = api.G; if (!G) return; const H = HOLES[G.i], l = L(S), k = l.k, X = x => l.x + x * k, Y = y => l.y + y * k;
    ctx.fillStyle = '#062a18'; rrect(ctx, l.x, l.y, 100 * k, 60 * k, 10); ctx.fill(); ctx.strokeStyle = '#39ff88'; ctx.lineWidth = 3; ctx.shadowColor = '#39ff88'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff08'; ctx.lineWidth = 1; for (let x = 10; x < 100; x += 10) { ctx.beginPath(); ctx.moveTo(X(x), Y(0)); ctx.lineTo(X(x), Y(60)); ctx.stroke(); }
    for (const [hx, hy, r] of H.h || []) { for (let q = 3; q > 0; q--) { ctx.strokeStyle = `rgba(157,77,255,${0.2 * q})`; ctx.beginPath(); ctx.arc(X(hx), Y(hy), r * k * q * (1 + Math.sin(t * 3 + q) * 0.05), 0, 7); ctx.stroke(); } ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(X(hx), Y(hy), r * k * 0.6, 0, 7); ctx.fill(); }
    for (const [x, y, w, h] of walls(G)) { ctx.fillStyle = '#ff2bd6'; ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 12; ctx.fillRect(X(x), Y(y), w * k, h * k); ctx.shadowBlur = 0; }
    for (const [x, y, r] of H.b || []) { glowDot(ctx, X(x), Y(y), r * k * 2, '#ffd200', 0.5); ctx.strokeStyle = '#ffd200'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(x), Y(y), r * k, 0, 7); ctx.stroke(); }
    glowDot(ctx, X(H.g[0]), Y(H.g[1]), 40, '#39ff88', 0.6); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(X(H.g[0]), Y(H.g[1]), 2.2 * k, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(H.g[0]), Y(H.g[1])); ctx.lineTo(X(H.g[0]), Y(H.g[1]) - 6 * k); ctx.stroke(); ctx.fillStyle = '#ff2a4d'; ctx.fillRect(X(H.g[0]), Y(H.g[1]) - 6 * k, 3 * k, 2 * k);
    const b = G.ball;
    if (aim) { const dx = (aim.x - aim.cx) / k, dy = (aim.y - aim.cy) / k, p = Math.min(1, Math.hypot(dx, dy) / 30), a = Math.atan2(dy, dx); ctx.setLineDash([6, 6]); ctx.strokeStyle = `hsl(${120 - p * 120},100%,60%)`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(b.x), Y(b.y)); ctx.lineTo(X(b.x + Math.cos(a) * p * 30), Y(b.y + Math.sin(a) * p * 30)); ctx.stroke(); ctx.setLineDash([]); text(ctx, Math.round(p * 100) + '%', X(b.x), Y(b.y) - 3 * k, { size: 13, color: '#fff' }); }
    if (!G.sunk) { glowDot(ctx, X(b.x), Y(b.y), 3 * k, '#fff', 0.6); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), 1.2 * k, 0, 7); ctx.fill(); }
    api.fx.draw(ctx);
  },
});
