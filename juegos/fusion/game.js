// FUSIÓN — desliza el tablero y junta fichas iguales: 2+2=4, 4+4=8… ¡hasta 2048!
import { game, text, bg, rrect } from '../../comun/kit.js';
const COL = { 2: '#00f0ff', 4: '#39ff88', 8: '#ffd200', 16: '#ff8a1a', 32: '#ff2a4d', 64: '#ff2bd6', 128: '#9d4dff', 256: '#5a8aff', 512: '#00ffc8', 1024: '#fff36a', 2048: '#ffffff' };
function add(G) { const e = []; for (let i = 0; i < G.n * G.n; i++) if (!G.b[i]) e.push(i); if (!e.length) return; const i = e[Math.random() * e.length | 0]; G.b[i] = { v: Math.random() < 0.9 ? 2 : 4, id: G.uid++, born: 0, pop: 0 }; G.pos[G.b[i].id] = [i % G.n, i / G.n | 0]; }
function move(G, dir, api) {
  const n = G.n; let moved = false, gained = 0;
  for (let line = 0; line < n; line++) {
    const idx = []; for (let k = 0; k < n; k++) { const a = dir === 'L' ? [k, line] : dir === 'R' ? [n - 1 - k, line] : dir === 'U' ? [line, k] : [line, n - 1 - k]; idx.push(a[1] * n + a[0]); }
    const tiles = idx.map(i => G.b[i]).filter(Boolean), out = [];
    for (let k = 0; k < tiles.length; k++) { if (k + 1 < tiles.length && tiles[k].v === tiles[k + 1].v) { const v = tiles[k].v * 2; out.push({ v, id: G.uid++, pop: 1, born: 1, from: [tiles[k].id, tiles[k + 1].id] }); gained += v; k++; } else out.push(tiles[k]); }
    idx.forEach((i, k) => { const nt = out[k] || null; if ((G.b[i] && G.b[i].id) !== (nt && nt.id)) moved = true; G.b[i] = nt; });
  }
  if (!moved) return;
  G.b.forEach((t, i) => { if (!t) return; const p = [i % n, i / n | 0]; if (t.from) { t.from.forEach(f => { G.ghost.push({ v: t.v / 2, at: G.pos[f] || p, to: p, life: 0.12 }); }); G.pos[t.id] = p; delete t.from; } else G.pos[t.id] = G.pos[t.id] || p; t.to = p; });
  G.score += gained; G.moves++; api.sfx.play(gained ? 'coin' : 'step'); add(G);
  const mx = Math.max(...G.b.filter(Boolean).map(t => t.v)); if (mx >= 2048 && !G.won) { G.won = true; api.big('¡2048!', '#fff', 1500); api.sfx.play('win'); }
  const can = G.b.some((t, i) => !t || (i % n < n - 1 && G.b[i + 1] && G.b[i + 1].v === t.v) || (i + n < n * n && G.b[i + n] && G.b[i + n].v === t.v));
  if (!can) api.end({ title: 'SIN MOVIMIENTOS', sub: `Ficha más alta: ${mx} · ${G.score} puntos`, score: G.score, win: G.won });
}
game({
  id: 'fusion', title: ['FU', 'SIÓN'], sub: 'DESLIZA · JUNTA · LLEGA A 2048', acc: '#ffd200', song: { bpm: 92, root: 62, chords: [0, 5, 9, 7], minor: false },
  modes: [{ id: '4', name: 'CLÁSICO 4×4', desc: 'El de siempre: llega a la ficha 2048', col: '#ffd200' }, { id: '5', name: 'GRANDE 5×5', desc: 'Más espacio para combos enormes', col: '#39ff88' }, { id: '3', name: 'MINI 3×3', desc: 'Muy difícil: ¿llegas a 256?', col: '#ff2a4d' }],
  help: '<kbd>FLECHAS</kbd> / <kbd>WASD</kbd> deslizar · <kbd>P</kbd> pausa', touchHelp: 'Desliza el dedo en cualquier dirección',
  start(m) { const n = +m; const G = { n, b: Array(n * n).fill(null), pos: {}, ghost: [], uid: 1, score: 0, moves: 0, won: false }; add(G); add(G); return G; },
  swipe(d, api) { move(api.G, d, api); },
  update(dt, api) {
    const G = api.G, h = api.input.hit;
    if (h('ArrowLeft', 'KeyA')) move(G, 'L', api); else if (h('ArrowRight', 'KeyD')) move(G, 'R', api); else if (h('ArrowUp', 'KeyW')) move(G, 'U', api); else if (h('ArrowDown', 'KeyS')) move(G, 'D', api);
    for (const id in G.pos) { const t = G.b.find(q => q && q.id == id); if (!t) { delete G.pos[id]; continue; } const p = G.pos[id], to = t.to || p; p[0] += (to[0] - p[0]) * Math.min(1, dt * 18); p[1] += (to[1] - p[1]) * Math.min(1, dt * 18); }
    G.b.forEach(t => { if (t) { t.born = Math.min(1, t.born + dt * 6); t.pop = Math.max(0, t.pop - dt * 5); } });
    G.ghost = G.ghost.filter(g => (g.life -= dt) > 0);
    api.hud(`${G.score} PUNTOS · ${G.moves} movimientos`);
  },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#3a2a0a'); const G = api.G; if (!G) return;
    const sz = Math.min(S.W, S.H) * 0.82, x0 = (S.W - sz) / 2, y0 = (S.H - sz) / 2 + 12, c = sz / G.n, pad = c * 0.07;
    ctx.fillStyle = '#0d0524ee'; rrect(ctx, x0 - 8, y0 - 8, sz + 16, sz + 16, 18); ctx.fill(); ctx.strokeStyle = '#ffd20066'; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i < G.n * G.n; i++) { ctx.fillStyle = '#ffffff0a'; rrect(ctx, x0 + (i % G.n) * c + pad, y0 + (i / G.n | 0) * c + pad, c - pad * 2, c - pad * 2, 10); ctx.fill(); }
    const tile = (v, p, s = 1) => { const col = COL[v] || '#fff', w = (c - pad * 2) * s, x = x0 + p[0] * c + c / 2, y = y0 + p[1] * c + c / 2;
      ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 18; ctx.fillStyle = col + '33'; rrect(ctx, x - w / 2, y - w / 2, w, w, 10); ctx.fill(); ctx.restore(); ctx.strokeStyle = col; ctx.lineWidth = 3; rrect(ctx, x - w / 2, y - w / 2, w, w, 10); ctx.stroke();
      text(ctx, v, x, y + 2, { size: w * (v >= 1000 ? 0.26 : v >= 100 ? 0.32 : 0.4), color: '#fff', glow: col }); };
    G.ghost.forEach(g => tile(g.v, g.at));
    G.b.forEach(tl => { if (tl && G.pos[tl.id]) tile(tl.v, G.pos[tl.id], (0.4 + tl.born * 0.6) * (1 + tl.pop * 0.15)); });
  },
});
