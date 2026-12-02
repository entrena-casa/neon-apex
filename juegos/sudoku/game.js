// SUDOKU NEÓN — generador con solución única, notas, pistas y errores marcados.
import { game, text, bg, rrect } from '../../comun/kit.js';
function solveCount(b, lim = 2) { const i = b.indexOf(0); if (i < 0) return 1; const r = i / 9 | 0, c = i % 9; let n = 0;
  for (let v = 1; v <= 9 && n < lim; v++) if (ok(b, r, c, v)) { b[i] = v; n += solveCount(b, lim - n); b[i] = 0; } return n; }
function ok(b, r, c, v) { for (let k = 0; k < 9; k++) if (b[r * 9 + k] === v || b[k * 9 + c] === v) return false; const br = r - r % 3, bc = c - c % 3; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (b[(br + y) * 9 + bc + x] === v) return false; return true; }
function fill(b) { const i = b.indexOf(0); if (i < 0) return true; const vs = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5); for (const v of vs) if (ok(b, i / 9 | 0, i % 9, v)) { b[i] = v; if (fill(b)) return true; b[i] = 0; } return false; }
function make(holes) { const sol = Array(81).fill(0); fill(sol); const p = sol.slice(); const idx = [...Array(81).keys()].sort(() => Math.random() - 0.5); let removed = 0;
  for (const i of idx) { if (removed >= holes) break; const v = p[i]; p[i] = 0; if (solveCount(p.slice()) !== 1) p[i] = v; else removed++; } return { sol, p }; }
const HOLES = { facil: 38, medio: 48, dificil: 56 };
function L(S) { const port = S.H > S.W * 1.1; const sz = Math.min(S.W * 0.96, (S.H - (port ? 170 : 70)) * (port ? 1 : 1), port ? 9e9 : S.W - 200); return { sz, cs: sz / 9, x: port ? (S.W - sz) / 2 : (S.W - sz - 150) / 2, y: port ? 56 : (S.H - sz) / 2 + 14, port }; }
function pad(l, S) { return l.port ? { x: (S.W - Math.min(S.W * 0.96, 460)) / 2, y: l.y + l.sz + 12, w: Math.min(S.W * 0.96, 460), cols: 6 } : { x: l.x + l.sz + 16, y: l.y, w: 130, cols: 2 }; }
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '✎', '⌫', '💡'];
function put(G, api, k) { if (G.sel < 0 || G.given[G.sel]) return; const i = G.sel;
  if (k === '✎') { G.notes = !G.notes; return; } if (k === '⌫') { G.b[i] = 0; G.n[i].clear(); return; }
  if (k === '💡') { if (G.b[i] === G.sol[i]) return; G.b[i] = G.sol[i]; G.hints++; api.sfx.play('power'); check(G, api); return; }
  const v = +k; if (G.notes) { G.n[i].has(v) ? G.n[i].delete(v) : G.n[i].add(v); api.sfx.play('click'); return; }
  G.b[i] = v; G.n[i].clear(); if (v !== G.sol[i]) { G.err++; api.sfx.play('hurt'); if (G.err >= 3 && G.m !== 'facil') return api.end({ title: '3 ERRORES', sub: 'Se acabó la partida' }); } else { api.sfx.play('pick');
    const r = i / 9 | 0, c = i % 9; for (let k2 = 0; k2 < 9; k2++) { G.n[r * 9 + k2].delete(v); G.n[k2 * 9 + c].delete(v); } } check(G, api); }
function check(G, api) { if (G.b.every((v, i) => v === G.sol[i])) api.end({ title: '¡RESUELTO!', sub: `${fmtT(G.time)} · ${G.err} errores · ${G.hints} pistas`, score: Math.round(G.time + G.hints * 30), win: true }); }
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
game({
  id: 'sudoku', title: ['SU', 'DOKU'], sub: 'LÓGICA PURA', acc: '#00f0ff', lowerIsBetter: true, fmt: fmtT, pauseOnBlur: true,
  modes: [{ id: 'facil', name: 'FÁCIL', desc: 'Errores ilimitados', col: '#39ff88' }, { id: 'medio', name: 'MEDIO', desc: 'Máximo 3 errores', col: '#ffd200' }, { id: 'dificil', name: 'DIFÍCIL', desc: 'Pocas pistas y máximo 3 errores', col: '#ff2a4d' }],
  help: 'Clic en una casilla y teclea 1-9 · <kbd>N</kbd> notas · <kbd>⌫</kbd> borrar · <kbd>H</kbd> pista', touchHelp: 'Toca una casilla y luego un número · ✎ para notas · 💡 pista',
  start(m) { const { sol, p } = make(HOLES[m]); return { m, sol, b: p.slice(), given: p.map(Boolean), n: Array.from({ length: 81 }, () => new Set()), sel: -1, notes: false, err: 0, hints: 0, time: 0 }; },
  pointer: { down(x, y, e, api) { const G = api.G, S = api.S, l = L(S); const cx = Math.floor((x - l.x) / l.cs), cy = Math.floor((y - l.y) / l.cs);
    if (cx >= 0 && cy >= 0 && cx < 9 && cy < 9) { G.sel = cy * 9 + cx; api.sfx.play('click'); return; }
    const P = pad(l, S), bw = P.w / P.cols, bh = l.port ? 50 : 52, k = Math.floor((x - P.x) / bw) + Math.floor((y - P.y) / bh) * P.cols; if (x > P.x && y > P.y && k >= 0 && k < 12 && x < P.x + P.w) put(G, api, KEYS[k]); } },
  update(dt, api) { const G = api.G, h = api.input.hit; G.time += dt;
    for (let v = 1; v <= 9; v++) if (h('Digit' + v, 'Numpad' + v)) put(G, api, String(v)); if (h('Backspace', 'Delete', 'Digit0')) put(G, api, '⌫'); if (h('KeyN')) put(G, api, '✎'); if (h('KeyH')) put(G, api, '💡');
    if (G.sel >= 0) { if (h('ArrowLeft')) G.sel = G.sel % 9 ? G.sel - 1 : G.sel; if (h('ArrowRight')) G.sel = G.sel % 9 < 8 ? G.sel + 1 : G.sel; if (h('ArrowUp')) G.sel = G.sel >= 9 ? G.sel - 9 : G.sel; if (h('ArrowDown')) G.sel = G.sel < 72 ? G.sel + 9 : G.sel; } else if (h('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown')) G.sel = 40;
    api.hud(`⏱ ${fmtT(G.time)} · ❌ ${G.err}${G.m === 'facil' ? '' : '/3'} · ${G.notes ? '<span style="color:#ffd200">NOTAS</span>' : ''}`); },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#0a2a3a'); const G = api.G; if (!G) return; const l = L(S), cs = l.cs, sv = G.sel >= 0 ? G.b[G.sel] : 0;
    ctx.fillStyle = '#0d0524ee'; ctx.fillRect(l.x, l.y, l.sz, l.sz);
    for (let i = 0; i < 81; i++) { const r = i / 9 | 0, c = i % 9, x = l.x + c * cs, y = l.y + r * cs, v = G.b[i];
      if (G.sel >= 0) { const sr = G.sel / 9 | 0, sc = G.sel % 9; if (i === G.sel) { ctx.fillStyle = '#00f0ff44'; ctx.fillRect(x, y, cs, cs); } else if (r === sr || c === sc || ((r / 3 | 0) === (sr / 3 | 0) && (c / 3 | 0) === (sc / 3 | 0))) { ctx.fillStyle = '#ffffff0c'; ctx.fillRect(x, y, cs, cs); } if (sv && v === sv && i !== G.sel) { ctx.fillStyle = '#ffd20022'; ctx.fillRect(x, y, cs, cs); } }
      if (v) text(ctx, v, x + cs / 2, y + cs / 2 + 1, { size: cs * 0.55, color: G.given[i] ? '#fff' : v === G.sol[i] ? '#00f0ff' : '#ff2a4d', weight: G.given[i] ? 900 : 700, glow: G.given[i] ? null : v === G.sol[i] ? '#00f0ff' : '#ff2a4d' });
      else for (const n of G.n[i]) text(ctx, n, x + ((n - 1) % 3 + 0.5) * cs / 3, y + (((n - 1) / 3 | 0) + 0.5) * cs / 3, { size: cs * 0.2, color: '#ffd200', font: 'system-ui', weight: 700 }); }
    for (let k = 0; k <= 9; k++) { ctx.strokeStyle = k % 3 ? '#ffffff22' : '#00f0ff'; ctx.lineWidth = k % 3 ? 1 : 2.5; ctx.beginPath(); ctx.moveTo(l.x + k * cs, l.y); ctx.lineTo(l.x + k * cs, l.y + l.sz); ctx.moveTo(l.x, l.y + k * cs); ctx.lineTo(l.x + l.sz, l.y + k * cs); ctx.stroke(); }
    const P = pad(l, S), bw = P.w / P.cols, bh = l.port ? 50 : 52;
    KEYS.forEach((k, j) => { const x = P.x + (j % P.cols) * bw, y = P.y + Math.floor(j / P.cols) * bh, on = k === '✎' && G.notes, cnt = +k ? G.b.filter((v, i) => v === +k && v === G.sol[i]).length : 0;
      ctx.fillStyle = on ? '#ffd20044' : '#0d0524'; rrect(ctx, x + 3, y + 3, bw - 6, bh - 6, 10); ctx.fill(); ctx.strokeStyle = on ? '#ffd200' : cnt >= 9 ? '#ffffff22' : '#00f0ff88'; ctx.lineWidth = 1.5; ctx.stroke();
      text(ctx, k, x + bw / 2, y + bh / 2 + 1, { size: 20, color: cnt >= 9 ? '#ffffff44' : '#fff', font: +k ? 'Orbitron' : 'system-ui' }); });
  },
});
