// GEMAS — intercambia gemas vecinas para hacer líneas de 3 o más. Combos en cadena.
import { game, text, bg, rrect, glowDot } from '../../comun/kit.js';
const N = 8, COLS = ['#ff2a4d', '#ffd200', '#39ff88', '#00f0ff', '#9d4dff', '#ff8a1a'], SH = ['◆', '●', '▲', '■', '★', '⬢'];
const rand = () => Math.random() * COLS.length | 0;
function L(S) { const cs = Math.min(S.W * 0.94, S.H * 0.82) / N; return { cs, x: (S.W - cs * N) / 2, y: (S.H - cs * N) / 2 + 18 }; }
function find(b) { const m = new Set(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = b[y][x].v; if (x < N - 2 && v === b[y][x + 1].v && v === b[y][x + 2].v) { let k = x; while (k < N && b[y][k].v === v) m.add(y * N + k++); } if (y < N - 2 && v === b[y + 1][x].v && v === b[y + 2][x].v) { let k = y; while (k < N && b[k][x].v === v) m.add(k++ * N + x); } } return m; }
function anyMove(b) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) { if (x + dx >= N || y + dy >= N) continue; const sw = () => { const t = b[y][x].v; b[y][x].v = b[y + dy][x + dx].v; b[y + dy][x + dx].v = t; }; sw(); const ok = find(b).size; sw(); if (ok) return true; } return false; }
function fresh() { let b; do { b = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => ({ v: rand(), oy: 0 }))); while (find(b).size) find(b).forEach(i => { b[i / N | 0][i % N].v = rand(); }); } while (!anyMove(b)); return b; }
let sel = null, drag = null;
function trySwap(G, api, a, b) { if (G.busy > 0) return; const [ax, ay] = a, [bx, by] = b; if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return;
  const B = G.b, t = B[ay][ax]; B[ay][ax] = B[by][bx]; B[by][bx] = t;
  if (!find(B).size) { B[by][bx] = B[ay][ax]; B[ay][ax] = t; api.sfx.play('beep'); G.shake = 0.3; return; }
  G.moves--; G.combo = 0; resolve(G, api); }
function resolve(G, api) { const m = find(G.b); if (!m.size) { if (!anyMove(G.b)) { G.b = fresh(); api.big('SIN JUGADAS: NUEVO TABLERO', '#ffd200', 900); } if (G.m === 'jugadas' && G.moves <= 0) api.end({ title: '¡SE ACABARON!', sub: `${G.score} puntos`, score: G.score, win: true }); return; }
  G.combo++; const l = L(api.S); m.forEach(i => { const x = i % N, y = i / N | 0; api.fx.emit(l.x + (x + 0.5) * l.cs, l.y + (y + 0.5) * l.cs, 8, COLS[G.b[y][x].v], 200, 0.5, 4); G.b[y][x] = null; });
  G.score += m.size * 10 * G.combo; api.sfx.play(G.combo > 1 ? 'power' : 'coin'); if (G.combo > 1) api.big('COMBO x' + G.combo, '#ffd200', 600); if (G.m === 'reloj') G.time = Math.min(90, G.time + m.size * 0.4);
  for (let x = 0; x < N; x++) { let w = N - 1; for (let y = N - 1; y >= 0; y--) if (G.b[y][x]) { const g = G.b[y][x]; G.b[y][x] = null; g.oy += (w - y); G.b[w][x] = g; w--; } for (let y = w, k = 1; y >= 0; y--, k++) G.b[y][x] = { v: rand(), oy: w + 1 }; }
  G.busy = 0.32; G.pending = true; }
function cell(G, S, px, py) { const l = L(S); const x = Math.floor((px - l.x) / l.cs), y = Math.floor((py - l.y) / l.cs); return x >= 0 && y >= 0 && x < N && y < N ? [x, y] : null; }
game({
  id: 'gemas', title: ['GE', 'MAS'], sub: 'JUNTA TRES · HAZ COMBOS', acc: '#ff2bd6', song: { bpm: 100, root: 64, chords: [0, 9, 5, 7], minor: false },
  modes: [{ id: 'reloj', name: 'CONTRARRELOJ', desc: '60 segundos; cada línea suma tiempo', col: '#ff2bd6' }, { id: 'jugadas', name: '30 JUGADAS', desc: 'Piensa bien: solo tienes 30 movimientos', col: '#00f0ff' }],
  help: 'Haz clic en una gema y luego en una vecina, o arrástrala', touchHelp: 'Arrastra una gema hacia su vecina para cambiarlas',
  start(m) { return { m, b: fresh(), score: 0, combo: 0, moves: 30, time: 60, busy: 0, shake: 0 }; },
  pointer: { down(px, py, e, api) { const c = cell(api.G, api.S, px, py); if (!c) return; drag = { c, x: px, y: py }; if (sel && (sel[0] !== c[0] || sel[1] !== c[1])) { trySwap(api.G, api, sel, c); sel = null; drag = null; } else sel = c; },
    move(px, py, e, api) { if (!drag || !api.ptr.down) return; const dx = px - drag.x, dy = py - drag.y, l = L(api.S); if (Math.hypot(dx, dy) > l.cs * 0.4) { const [x, y] = drag.c; const to = Math.abs(dx) > Math.abs(dy) ? [x + Math.sign(dx), y] : [x, y + Math.sign(dy)]; if (to[0] >= 0 && to[1] >= 0 && to[0] < N && to[1] < N) trySwap(api.G, api, drag.c, to); drag = null; sel = null; } },
    up() { drag = null; } },
  update(dt, api) { const G = api.G; G.shake = Math.max(0, G.shake - dt);
    for (const row of G.b) for (const g of row) if (g && g.oy > 0) g.oy = Math.max(0, g.oy - dt * 12);
    if (G.busy > 0) { G.busy -= dt; if (G.busy <= 0 && G.pending) { G.pending = false; resolve(G, api); } }
    if (G.m === 'reloj') { G.time -= dt; if (G.time <= 0) return api.end({ title: '¡TIEMPO!', sub: `${G.score} puntos`, score: G.score, win: true }); }
    api.hud(`${G.score} · ${G.m === 'reloj' ? '⏱ ' + Math.ceil(G.time) + ' s' : G.moves + ' jugadas'}`); },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#3a0a3a'); const G = api.G; if (!G) return; const l = L(S), cs = l.cs, sh = G.shake > 0 ? Math.sin(t * 80) * 5 : 0;
    ctx.fillStyle = '#0d0524dd'; rrect(ctx, l.x - 8 + sh, l.y - 8, cs * N + 16, cs * N + 16, 16); ctx.fill();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = G.b[y][x]; if (!g) continue; const cx = l.x + (x + 0.5) * cs + sh, cy = l.y + (y + 0.5 - g.oy) * cs; if (cy < l.y - cs * 0.4) continue;
      const on = sel && sel[0] === x && sel[1] === y; glowDot(ctx, cx, cy, cs * (on ? 0.9 : 0.6), COLS[g.v], on ? 0.8 : 0.35);
      text(ctx, SH[g.v], cx, cy + 1, { size: cs * (on ? 0.72 : 0.62) * (1 + Math.sin(t * 4 + x + y) * 0.03), color: COLS[g.v], font: 'system-ui', weight: 700 }); }
    api.fx.draw(ctx);
  },
});
