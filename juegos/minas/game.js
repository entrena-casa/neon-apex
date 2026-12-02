// MINAS — descubre el tablero sin pisar ninguna mina. Clic: abrir · clic derecho / mantener: bandera.
import { game, text, bg, rrect } from '../../comun/kit.js';
const SIZES = { facil: [9, 9, 10], medio: [14, 12, 28], dificil: [20, 14, 55] };
const NC = ['', '#00f0ff', '#39ff88', '#ffd200', '#ff8a1a', '#ff2a4d', '#ff2bd6', '#9d4dff', '#fff'];
function lay(G, sx, sy) { const { w, h } = G; let n = G.mines; while (n) { const x = Math.random() * w | 0, y = Math.random() * h | 0; if (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1) continue; const c = G.c[y * w + x]; if (c.m) continue; c.m = true; n--; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = G.c[(y + dy) * w + x + dx]; if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && q.m) k++; } G.c[y * w + x].n = k; } G.laid = true; }
function open(G, x, y, api) { const { w, h } = G; if (x < 0 || y < 0 || x >= w || y >= h) return; const c = G.c[y * w + x]; if (c.o || c.f) return; c.o = true; G.opened++;
  if (c.m) { G.c.forEach(q => { if (q.m) q.o = true; }); api.fx.emit(...center(G, api.S, x, y), 60, '#ff2a4d', 400, 0.9, 5); api.sfx.play('boom'); return api.end({ title: '¡BUM!', sub: `Has pisado una mina en ${G.time.toFixed(1)} s`, score: null }); }
  if (!c.n) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) open(G, x + dx, y + dy, api); }
function L(G, S) { const cs = Math.floor(Math.min((S.W * 0.95) / G.w, (S.H * 0.84) / G.h)); return { cs, x: (S.W - cs * G.w) / 2, y: (S.H - cs * G.h) / 2 + 18 }; }
const center = (G, S, x, y) => { const l = L(G, S); return [l.x + (x + 0.5) * l.cs, l.y + (y + 0.5) * l.cs]; };
function cellAt(G, S, px, py) { const l = L(G, S); const x = Math.floor((px - l.x) / l.cs), y = Math.floor((py - l.y) / l.cs); return x >= 0 && y >= 0 && x < G.w && y < G.h ? [x, y] : null; }
let press = null;
function act(G, api, x, y, flag) { const c = G.c[y * G.w + x];
  if (flag) { if (!c.o) { c.f = !c.f; api.sfx.play('click'); } return; }
  if (c.o && c.n) { let f = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = G.c[(y + dy) * G.w + x + dx]; if (x + dx >= 0 && x + dx < G.w && y + dy >= 0 && y + dy < G.h && q.f) f++; } if (f === c.n) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) open(G, x + dx, y + dy, api); return; }
  if (!G.laid) lay(G, x, y); open(G, x, y, api); api.sfx.play('step');
  if (api.G && G.opened === G.w * G.h - G.mines && !G.done) { G.done = true; api.sfx.play('win'); api.end({ title: '¡TABLERO LIMPIO!', sub: `Tiempo: ${G.time.toFixed(1)} s`, score: Math.round(G.time * 10) / 10, win: true }); } }
game({
  id: 'minas', title: ['MI', 'NAS'], sub: 'DESCUBRE · DEDUCE · NO EXPLOTES', acc: '#ff2a4d', lowerIsBetter: true, fmt: v => v.toFixed(1) + ' s',
  modes: [{ id: 'facil', name: 'FÁCIL 9×9', desc: '10 minas', col: '#39ff88' }, { id: 'medio', name: 'MEDIO 14×12', desc: '28 minas', col: '#ffd200' }, { id: 'dificil', name: 'DIFÍCIL 20×14', desc: '55 minas', col: '#ff2a4d' }],
  help: '<kbd>CLIC</kbd> abrir · <kbd>CLIC DERECHO</kbd> bandera · clic en un número con sus banderas puestas abre alrededor', touchHelp: 'Toca para abrir · mantén pulsado para poner bandera',
  start(m) { const [w, h, mines] = SIZES[m]; return { w, h, mines, c: Array.from({ length: w * h }, () => ({})), laid: false, opened: 0, time: 0 }; },
  pointer: {
    down(x, y, e, api) { const G = api.G, c = cellAt(G, api.S, x, y); if (!c) return; if (e.button === 2) { act(G, api, ...c, true); press = null; return; } press = { c, t: performance.now(), done: false }; },
    up(x, y, e, api) { if (!press || press.done) { press = null; return; } act(api.G, api, ...press.c, false); press = null; },
  },
  update(dt, api) { const G = api.G; if (G.laid && !G.done) G.time += dt;
    if (press && !press.done && performance.now() - press.t > 380) { press.done = true; act(G, api, ...press.c, true); navigator.vibrate?.(20); }
    api.hud(`💣 ${G.mines - G.c.filter(c => c.f).length} · ⏱ ${G.time.toFixed(1)} s`); },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#3a0a1a'); const G = api.G; if (!G) return; const l = L(G, S), cs = l.cs;
    G.c.forEach((c, i) => { const x = l.x + (i % G.w) * cs, y = l.y + (i / G.w | 0) * cs;
      if (c.o) { ctx.fillStyle = c.m ? '#ff2a4d55' : '#ffffff0d'; ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2); if (c.m) text(ctx, '✹', x + cs / 2, y + cs / 2, { size: cs * 0.6, color: '#ff2a4d' }); else if (c.n) text(ctx, c.n, x + cs / 2, y + cs / 2 + 1, { size: cs * 0.55, color: NC[c.n], glow: NC[c.n] }); }
      else { ctx.fillStyle = '#2a1a5a'; rrect(ctx, x + 2, y + 2, cs - 4, cs - 4, cs * 0.18); ctx.fill(); ctx.strokeStyle = '#7c5cff66'; ctx.lineWidth = 1; ctx.stroke(); if (c.f) text(ctx, '⚑', x + cs / 2, y + cs / 2, { size: cs * 0.55, color: '#ffd200', glow: '#ffd200' }); } });
    api.fx.draw(ctx);
  },
});
addEventListener('contextmenu', e => { if (e.target.tagName === 'CANVAS') e.preventDefault(); });
