// ESPEJOS — gira los espejos para que el láser toque todos los objetivos. Niveles generados con solución.
import { game, text, bg, glowDot, rrect } from '../../comun/kit.js';
// celdas: 0 vacío, 1 muro, 'M' espejo (rot 0 = '/', 1 = '\'), 'T' objetivo, 'L' emisor (dir)
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function trace(G) { const path = [], hitT = new Set(); let [x, y] = G.src, d = G.dir, guard = 0; path.push([x, y]);
  while (guard++ < 400) { x += DIRS[d][0]; y += DIRS[d][1]; if (x < 0 || y < 0 || x >= G.w || y >= G.h) { path.push([x, y]); break; } const c = G.c[y][x]; path.push([x, y]);
    if (c.t === 'W') break; if (c.t === 'T') hitT.add(x + ',' + y);
    if (c.t === 'M') { const slash = c.r === 0; d = slash ? [3, 2, 1, 0][d] : [1, 0, 3, 2][d]; } }
  return { path, hitT }; }
function gen(w, h, nT, nM) { for (let tries = 0; tries < 500; tries++) {
  const c = Array.from({ length: h }, () => Array.from({ length: w }, () => ({ t: 0 })));
  // construir un camino: desde el emisor en el borde izquierdo, girando en espejos
  let x = 0, y = Math.random() * h | 0, d = 0; const src = [x, y]; c[y][x] = { t: 'L' }; const mirrors = [], targets = [];
  let ok = true, steps = 0;
  while (mirrors.length < nM && steps++ < 200) { const run = 1 + (Math.random() * 3 | 0); for (let k = 0; k < run; k++) { x += DIRS[d][0]; y += DIRS[d][1]; if (x < 0 || y < 0 || x >= w || y >= h || c[y][x].t) { ok = false; break; } if (Math.random() < 0.35 && targets.length < nT) { c[y][x] = { t: 'T' }; targets.push([x, y]); } } if (!ok) break;
    const nx = x + DIRS[d][0], ny = y + DIRS[d][1]; if (nx < 0 || ny < 0 || nx >= w || ny >= h || c[ny][nx].t) { ok = false; break; } x = nx; y = ny;
    const nd = (d + (Math.random() < 0.5 ? 1 : 3)) % 4; const slash = ([3, 2, 1, 0][d] === nd); c[y][x] = { t: 'M', r: slash ? 0 : 1, sol: slash ? 0 : 1 }; mirrors.push([x, y]); d = nd; }
  if (!ok || mirrors.length < nM) continue;
  // tramo final con objetivo al final
  let fin = false; for (let k = 0; k < 4; k++) { const nx = x + DIRS[d][0], ny = y + DIRS[d][1]; if (nx < 0 || ny < 0 || nx >= w || ny >= h || c[ny][nx].t) break; x = nx; y = ny; fin = true; } if (!fin) continue;
  c[y][x] = { t: 'T' }; targets.push([x, y]); if (targets.length < Math.min(nT, 2)) continue;
  // muros de adorno y espejos señuelo en celdas libres que no estén en el camino
  const G = { w, h, c, src, dir: 0 }; const sol = trace(G); const onPath = new Set(sol.path.map(p => p + ''));
  if (targets.some(t => !sol.hitT.has(t + ''))) continue;
  for (let k = 0; k < w * h * 0.12; k++) { const xx = Math.random() * w | 0, yy = Math.random() * h | 0; if (!c[yy][xx].t && !onPath.has(xx + ',' + yy)) c[yy][xx] = Math.random() < 0.6 ? { t: 'W' } : { t: 'M', r: Math.random() * 2 | 0 }; }
  // desordenar espejos
  let changed = 0; for (const row of c) for (const q of row) if (q.t === 'M' && Math.random() < 0.75) { q.r ^= 1; changed++; } if (!changed) continue;
  G.targets = targets; if (trace(G).hitT.size === targets.length) continue; return G; }
  return null; }
const LV = n => [[6, 5, 2, 2], [7, 5, 2, 3], [7, 6, 3, 4], [8, 6, 3, 5], [8, 7, 3, 6], [9, 7, 4, 7], [9, 8, 4, 8], [10, 8, 4, 9]][Math.min(7, n)];
function L(G, S) { const cs = Math.min(S.W * 0.94 / G.w, (S.H - 110) / G.h); return { cs, x: (S.W - cs * G.w) / 2, y: (S.H - cs * G.h) / 2 + 14 }; }
function next(G0, n) { const [w, h, t, m] = LV(n); const G = gen(w, h, t, m); return Object.assign(G0, G, { n, moves: 0, win: 0, rot: {} }); }
game({
  id: 'espejos', title: ['ESPE', 'JOS'], sub: 'GIRA · REFLEJA · ILUMINA', acc: '#ff2bd6', song: { bpm: 80, root: 64, chords: [0, 5, 9, 4], minor: true },
  modes: [{ id: 'normal', name: 'AVENTURA', desc: 'Niveles cada vez más grandes; ¿cuántos superas?', col: '#ff2bd6' }, { id: 'reloj', name: 'CONTRARRELOJ', desc: '3 minutos: resuelve todos los que puedas', col: '#ffd200' }],
  help: 'Clic en un espejo para girarlo · el láser debe tocar todos los objetivos ◎', touchHelp: 'Toca un espejo para girarlo',
  start(m) { const G = { m, solved: 0, time: 180 }; next(G, 0); return G; },
  pointer: { down(px, py, e, api) { const G = api.G; if (G.win) return; const l = L(G, api.S); const x = Math.floor((px - l.x) / l.cs), y = Math.floor((py - l.y) / l.cs); if (x < 0 || y < 0 || x >= G.w || y >= G.h) return; const c = G.c[y][x]; if (c.t !== 'M') return;
    c.r ^= 1; G.rot[x + ',' + y] = 1; G.moves++; api.sfx.play('click');
    if (trace(G).hitT.size === G.targets.length) { G.win = 1.2; G.solved++; api.sfx.play('win'); api.big('¡CONSEGUIDO!', '#39ff88', 900); } } },
  update(dt, api) { const G = api.G; for (const k in G.rot) { G.rot[k] -= dt * 6; if (G.rot[k] <= 0) delete G.rot[k]; }
    if (G.win) { G.win -= dt; if (G.win <= 0) next(G, G.n + 1); }
    if (G.m === 'reloj') { G.time -= dt; if (G.time <= 0) return api.end({ title: '¡TIEMPO!', sub: `${G.solved} puzles resueltos`, score: G.solved, win: true }); }
    api.hud(`NIVEL ${G.n + 1} · ${G.m === 'reloj' ? '⏱ ' + Math.ceil(G.time) + ' s · ' : ''}RESUELTOS ${G.solved}`);
    if (G.m === 'normal') api.G.best = G.solved; },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#3a0a3a'); const G = api.G; if (!G) return; const l = L(G, S), cs = l.cs, X = x => l.x + (x + 0.5) * cs, Y = y => l.y + (y + 0.5) * cs;
    ctx.fillStyle = '#0d0524dd'; rrect(ctx, l.x - 6, l.y - 6, cs * G.w + 12, cs * G.h + 12, 12); ctx.fill();
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) { ctx.strokeStyle = '#ffffff0a'; ctx.strokeRect(l.x + x * cs, l.y + y * cs, cs, cs); }
    const tr = trace(G);
    ctx.save(); ctx.strokeStyle = '#ff2a4d'; ctx.lineWidth = 4; ctx.shadowColor = '#ff2a4d'; ctx.shadowBlur = 18; ctx.lineJoin = 'round'; ctx.beginPath(); tr.path.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) { const c = G.c[y][x], cx = X(x), cy = Y(y);
      if (c.t === 'W') { ctx.fillStyle = '#2a1a5a'; ctx.fillRect(cx - cs * 0.45, cy - cs * 0.45, cs * 0.9, cs * 0.9); ctx.strokeStyle = '#7c5cff'; ctx.strokeRect(cx - cs * 0.4, cy - cs * 0.4, cs * 0.8, cs * 0.8); }
      if (c.t === 'L') { glowDot(ctx, cx, cy, cs * 0.7, '#ff2a4d'); ctx.fillStyle = '#ff2a4d'; ctx.fillRect(cx - cs * 0.3, cy - cs * 0.2, cs * 0.6, cs * 0.4); }
      if (c.t === 'T') { const on = tr.hitT.has(x + ',' + y); glowDot(ctx, cx, cy, cs * (on ? 0.9 : 0.5), on ? '#39ff88' : '#ffd200', on ? 0.8 : 0.3); ctx.strokeStyle = on ? '#39ff88' : '#ffd200'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.28, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, cs * 0.12, 0, 7); ctx.stroke(); }
      if (c.t === 'M') { const a = (c.r ? Math.PI / 4 : -Math.PI / 4) + (G.rot[x + ',' + y] || 0) * Math.PI / 2 * (c.r ? -1 : 1); ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 12; ctx.fillStyle = '#00f0ff'; ctx.fillRect(-cs * 0.42, -3, cs * 0.84, 6); ctx.restore(); ctx.strokeStyle = '#00f0ff33'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.44, 0, 7); ctx.stroke(); } }
    api.fx.draw(ctx);
  },
});
