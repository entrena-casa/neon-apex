// MEMORIA — da la vuelta a las cartas y encuentra todas las parejas.
import { game, text, bg, rrect, pick } from '../../comun/kit.js';
const ICONS = ['🚀', '👾', '⚡', '🎧', '🌙', '💎', '🔥', '🌈', '🎮', '🛸', '🍕', '🐉', '⭐', '🎲', '🧊', '🌵', '🍩', '🦊'];
const MODES = { '4': [4, 3], '6': [6, 4], '8': [8, 4], duelo: [6, 4] };
function L(G, S) { const cs = Math.min((S.W * 0.95) / G.w, (S.H * 0.82) / G.h); return { cs, x: (S.W - cs * G.w) / 2, y: (S.H - cs * G.h) / 2 + 20 }; }
game({
  id: 'memoria', title: ['MEMO', 'RIA'], sub: 'ENCUENTRA LAS PAREJAS', acc: '#9d4dff', lowerIsBetter: true, fmt: v => v + ' jugadas',
  modes: [{ id: '4', name: 'FÁCIL · 12 CARTAS', col: '#39ff88' }, { id: '6', name: 'MEDIO · 24 CARTAS', col: '#ffd200' }, { id: '8', name: 'DIFÍCIL · 32 CARTAS', col: '#ff2a4d' }, { id: 'duelo', name: 'DUELO 2 JUGADORES', desc: 'Por turnos en el mismo aparato: si aciertas, repites', col: '#00f0ff' }],
  help: 'Haz clic en dos cartas para darles la vuelta', touchHelp: 'Toca dos cartas para darles la vuelta',
  start(m) { const [w, h] = MODES[m], n = w * h / 2, ic = [...ICONS].sort(() => Math.random() - 0.5).slice(0, n), deck = [...ic, ...ic].sort(() => Math.random() - 0.5);
    return { m, w, h, c: deck.map(v => ({ v, up: 0, open: false, done: false })), sel: [], moves: 0, lock: 0, pl: 0, pts: [0, 0], time: 0 }; },
  pointer: { down(px, py, e, api) { const G = api.G; if (G.lock > 0) return; const l = L(G, api.S); const x = Math.floor((px - l.x) / l.cs), y = Math.floor((py - l.y) / l.cs); if (x < 0 || y < 0 || x >= G.w || y >= G.h) return;
    const c = G.c[y * G.w + x]; if (c.open || c.done) return; c.open = true; G.sel.push(c); api.sfx.play('click');
    if (G.sel.length === 2) { G.moves++; const [a, b] = G.sel;
      if (a.v === b.v) { a.done = b.done = true; G.sel = []; G.pts[G.pl]++; api.sfx.play('coin'); const [cx, cy] = [l.x + (x + 0.5) * l.cs, l.y + (y + 0.5) * l.cs]; api.fx.emit(cx, cy, 24, '#9d4dff', 220, 0.6, 4);
        if (G.c.every(q => q.done)) { if (G.m === 'duelo') { const w = G.pts[0] === G.pts[1] ? -1 : G.pts[0] > G.pts[1] ? 0 : 1; api.end({ title: w < 0 ? '¡EMPATE!' : `¡GANA EL JUGADOR ${w + 1}!`, sub: `${G.pts[0]} - ${G.pts[1]} parejas`, win: true }); } else api.end({ title: '¡TODAS!', sub: `${G.moves} jugadas · ${G.time.toFixed(0)} s`, score: G.moves, win: true }); } }
      else { G.lock = 0.9; api.sfx.play('beep'); } } } },
  update(dt, api) { const G = api.G; G.time += dt;
    if (G.lock > 0) { G.lock -= dt; if (G.lock <= 0) { G.sel.forEach(c => c.open = false); G.sel = []; if (G.m === 'duelo') G.pl = 1 - G.pl; } }
    G.c.forEach(c => { c.up += ((c.open || c.done ? 1 : 0) - c.up) * Math.min(1, dt * 12); });
    api.hud(G.m === 'duelo' ? `<span style="color:${G.pl ? '#888' : '#00f0ff'}">J1 ${G.pts[0]}</span> · <span style="color:${G.pl ? '#ff2bd6' : '#888'}">J2 ${G.pts[1]}</span> · TURNO J${G.pl + 1}` : `${G.moves} jugadas · ${G.time.toFixed(0)} s`); },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#2a0f5a'); const G = api.G; if (!G) return; const l = L(G, S), cs = l.cs, p = cs * 0.08;
    G.c.forEach((c, i) => { const cx = l.x + (i % G.w + 0.5) * cs, cy = l.y + ((i / G.w | 0) + 0.5) * cs, sx = Math.abs(Math.cos(c.up * Math.PI)), face = c.up > 0.5, w = (cs - p * 2) * sx, h = cs - p * 2;
      ctx.save(); if (c.done) { ctx.shadowColor = '#9d4dff'; ctx.shadowBlur = 16; }
      ctx.fillStyle = face ? (c.done ? '#2a1450' : '#1a0d3a') : '#ff2bd6'; rrect(ctx, cx - w / 2, cy - h / 2, w, h, cs * 0.12); ctx.fill(); ctx.restore();
      ctx.strokeStyle = face ? '#9d4dff' : '#ffffff88'; ctx.lineWidth = 2; rrect(ctx, cx - w / 2, cy - h / 2, w, h, cs * 0.12); ctx.stroke();
      if (face && sx > 0.2) { ctx.save(); ctx.translate(cx, cy); ctx.scale(sx, 1); text(ctx, c.v, 0, 2, { size: cs * 0.48, font: 'system-ui', weight: 400 }); ctx.restore(); }
      else if (sx > 0.2) text(ctx, '✦', cx, cy, { size: cs * 0.3, color: '#ffffffaa' }); });
    api.fx.draw(ctx);
  },
});
