// 4 EN RAYA NEÓN — contra la máquina (minimax) o 2 jugadores.
import { game, text, bg, glowDot } from '../../comun/kit.js';
const W = 7, H = 6, C = ['#00f0ff', '#ff2bd6'];
function drop(b, c, p) { for (let r = H - 1; r >= 0; r--) if (!b[r][c]) { b[r][c] = p; return r; } return -1; }
function winner(b) { const D = [[0, 1], [1, 0], [1, 1], [1, -1]]; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const p = b[r][c]; if (!p) continue; for (const [dr, dc] of D) { const line = [[r, c]]; for (let k = 1; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= H || cc < 0 || cc >= W || b[rr][cc] !== p) break; line.push([rr, cc]); } if (line.length === 4) return { p, line }; } } return null; }
function score(b, p) { let s = 0; const q = 3 - p; for (let r = 0; r < H; r++) if (b[r][3] === p) s += 3;
  const D = [[0, 1], [1, 0], [1, 1], [1, -1]]; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr, dc] of D) { let a = 0, o = 0, ok = true; for (let k = 0; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= H || cc < 0 || cc >= W) { ok = false; break; } if (b[rr][cc] === p) a++; else if (b[rr][cc] === q) o++; } if (!ok) continue; if (a && !o) s += [0, 1, 5, 50, 1e5][a]; if (o && !a) s -= [0, 1, 6, 80, 1e5][o]; } return s; }
function minimax(b, d, al, be, max, p) { const w = winner(b); if (w) return w.p === p ? 1e6 + d : -1e6 - d; const moves = [3, 2, 4, 1, 5, 0, 6].filter(c => !b[0][c]); if (!moves.length) return 0; if (!d) return score(b, p);
  let best = max ? -Infinity : Infinity; for (const c of moves) { const r = drop(b, c, max ? p : 3 - p); const v = minimax(b, d - 1, al, be, !max, p); b[r][c] = 0; if (max) { best = Math.max(best, v); al = Math.max(al, v); } else { best = Math.min(best, v); be = Math.min(be, v); } if (al >= be) break; } return best; }
function ai(b, lvl) { const moves = [3, 2, 4, 1, 5, 0, 6].filter(c => !b[0][c]); if (lvl === 'facil' && Math.random() < 0.4) return moves[Math.random() * moves.length | 0]; const d = { facil: 2, medio: 4, dificil: 6 }[lvl]; let bc = moves[0], bv = -Infinity; for (const c of moves) { const r = drop(b, c, 2); const v = minimax(b, d - 1, -Infinity, Infinity, false, 2); b[r][c] = 0; if (v > bv) { bv = v; bc = c; } } return bc; }
function L(S) { const cs = Math.min(S.W * 0.94 / W, (S.H - 120) / (H + 1)); return { cs, x: (S.W - cs * W) / 2, y: (S.H - cs * H) / 2 + cs * 0.4 }; }
function play(G, api, c) { if (G.over || G.anim || c < 0 || c >= W || G.b[0][c]) return; const r = drop(G.b, c, G.turn); G.anim = { c, r, y: -1, p: G.turn }; api.sfx.play('click'); }
game({
  id: 'raya', title: ['4 EN ', 'RAYA'], sub: 'CONECTA CUATRO FICHAS', acc: '#00f0ff', song: { bpm: 90, root: 57, chords: [0, 5, 3, 7], minor: true },
  modes: [{ id: 'facil', name: 'VS MÁQUINA · FÁCIL', col: '#39ff88' }, { id: 'medio', name: 'VS MÁQUINA · MEDIO', col: '#ffd200' }, { id: 'dificil', name: 'VS MÁQUINA · DIFÍCIL', desc: 'Piensa 6 jugadas por delante', col: '#ff2a4d' }, { id: '2p', name: '2 JUGADORES', desc: 'Por turnos en el mismo aparato', col: '#ff2bd6' }],
  help: 'Clic en una columna o teclas <kbd>1</kbd>-<kbd>7</kbd>', touchHelp: 'Toca una columna para soltar tu ficha',
  start(m) { return { m, b: Array.from({ length: H }, () => Array(W).fill(0)), turn: 1, hover: 3, over: null, anim: null, wins: 0 }; },
  pointer: { move(x, y, e, api) { const l = L(api.S); if (api.G) api.G.hover = Math.max(0, Math.min(W - 1, Math.floor((x - l.x) / l.cs))); },
    down(x, y, e, api) { const G = api.G; if (G.m !== '2p' && G.turn === 2) return; const l = L(api.S); play(G, api, Math.floor((x - l.x) / l.cs)); } },
  update(dt, api) {
    const G = api.G; for (let k = 1; k <= 7; k++) if (api.input.hit('Digit' + k) && (G.m === '2p' || G.turn === 1)) play(G, api, k - 1);
    if (api.input.hit('ArrowLeft')) G.hover = Math.max(0, G.hover - 1); if (api.input.hit('ArrowRight')) G.hover = Math.min(W - 1, G.hover + 1); if (api.input.aHit() && (G.m === '2p' || G.turn === 1)) play(G, api, G.hover);
    if (G.anim) { G.anim.y += dt * 14; if (G.anim.y >= G.anim.r) { G.anim = null; api.sfx.play('hit'); const w = winner(G.b), full = G.b[0].every(Boolean);
        if (w) { G.over = w; const l = L(api.S); w.line.forEach(([r, c]) => api.fx.emit(l.x + (c + 0.5) * l.cs, l.y + (r + 0.5) * l.cs, 20, C[w.p - 1], 220, 0.7, 4));
          setTimeout(() => api.end(G.m === '2p' ? { title: `¡GANA EL JUGADOR ${w.p}!`, win: true } : w.p === 1 ? { title: '¡HAS GANADO!', sub: 'Victoria contra la máquina', score: 1 + (api.best(G.m) || 0), win: true } : { title: 'GANA LA MÁQUINA', sub: 'Inténtalo otra vez' }), 900); }
        else if (full) { G.over = { p: 0 }; setTimeout(() => api.end({ title: 'EMPATE', sub: 'Tablero lleno' }), 600); }
        else { G.turn = 3 - G.turn; if (G.m !== '2p' && G.turn === 2) G.think = 0.45; } } }
    if (G.think > 0) { G.think -= dt; if (G.think <= 0) play(G, api, ai(G.b, G.m)); }
    api.hud(G.m === '2p' ? `TURNO <span style="color:${C[G.turn - 1]}">JUGADOR ${G.turn}</span>` : G.turn === 1 ? '<span style="color:#00f0ff">TU TURNO</span>' : '<span style="color:#ff2bd6">PENSANDO…</span>');
  },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#0a2a3a'); const G = api.G; if (!G) return; const l = L(S), cs = l.cs;
    if (!G.over && !G.anim && (G.m === '2p' || G.turn === 1)) { glowDot(ctx, l.x + (G.hover + 0.5) * cs, l.y - cs * 0.55, cs * 0.6, C[G.turn - 1], 0.7); ctx.fillStyle = C[G.turn - 1]; ctx.beginPath(); ctx.arc(l.x + (G.hover + 0.5) * cs, l.y - cs * 0.55, cs * 0.36, 0, 7); ctx.fill(); }
    const piece = (c, r, p, win) => { const x = l.x + (c + 0.5) * cs, y = l.y + (r + 0.5) * cs; if (win) glowDot(ctx, x, y, cs * (0.9 + Math.sin(t * 8) * 0.1), '#fff', 0.8); glowDot(ctx, x, y, cs * 0.7, C[p - 1], 0.5); ctx.fillStyle = C[p - 1]; ctx.beginPath(); ctx.arc(x, y, cs * 0.38, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, cs * 0.26, 0, 7); ctx.stroke(); };
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const p = G.b[r][c]; if (p && !(G.anim && G.anim.r === r && G.anim.c === c)) piece(c, r, p, G.over && G.over.line && G.over.line.some(([a, b]) => a === r && b === c)); }
    if (G.anim) piece(G.anim.c, G.anim.y, G.anim.p);
    ctx.strokeStyle = '#7c5cff'; ctx.lineWidth = 3; ctx.shadowColor = '#7c5cff'; ctx.shadowBlur = 12; ctx.strokeRect(l.x, l.y, cs * W, cs * H); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#7c5cff55'; ctx.lineWidth = 1.5; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { ctx.beginPath(); ctx.arc(l.x + (c + 0.5) * cs, l.y + (r + 0.5) * cs, cs * 0.4, 0, 7); ctx.stroke(); }
    api.fx.draw(ctx);
  },
});
