// TORRE — apila bloques que se deslizan. Lo que sobresale se cae. Encaje perfecto = bonus.
import { game, text, bg, clamp, rnd, glowDot } from '../../comun/kit.js';
const HUE = i => `hsl(${(190 + i * 13) % 360},100%,60%)`;
function next(G) { const top = G.stack[G.stack.length - 1]; G.cur = { x: G.stack.length % 2 ? -0.6 : 0.6, w: top.w, dir: G.stack.length % 2 ? 1 : -1, y: G.stack.length }; G.speed = Math.min(1.9, 0.55 + G.stack.length * 0.035) * (G.m === 'rapido' ? 1.5 : 1); }
game({
  id: 'torre', title: ['TO', 'RRE'], sub: 'APILA · ENCAJA · SUBE', acc: '#39ff88', song: { bpm: 110, root: 60, chords: [0, 7, 9, 5], minor: false },
  modes: [{ id: 'normal', name: 'NORMAL', desc: 'Pulsa en el momento justo para apilar', col: '#39ff88' }, { id: 'rapido', name: 'RÁPIDO', desc: 'Los bloques van mucho más deprisa', col: '#ff2bd6' }],
  help: '<kbd>ESPACIO</kbd> / clic soltar bloque', touchHelp: 'Toca la pantalla para soltar el bloque',
  start(m) { const G = { m, stack: [{ x: 0, w: 0.5, y: 0 }], falling: [], cam: 0, combo: 0, score: 0, flash: 0 }; next(G); return G; },
  pointer: { down(x, y, e, api) { api.G.drop = true; } },
  update(dt, api) {
    const G = api.G; if (api.input.aHit()) G.drop = true;
    const c = G.cur; c.x += c.dir * G.speed * dt; if (c.x > 0.7) c.dir = -1; if (c.x < -0.7) c.dir = 1;
    if (G.drop) { G.drop = false; const top = G.stack[G.stack.length - 1], d = c.x - top.x, over = Math.abs(d);
      if (over >= c.w) { G.falling.push({ ...c, vy: 0 }); api.sfx.play('lose'); return api.end({ title: '¡SE CAYÓ!', sub: `Altura ${G.stack.length - 1} · ${G.score} puntos`, score: G.score }); }
      if (over < 0.012) { c.x = top.x; G.combo++; G.flash = 1; api.sfx.play('pick'); if (G.combo >= 3) { c.w = Math.min(0.5, c.w + 0.03); api.big('¡PERFECTO x' + G.combo + '!', '#ffd200', 600); } G.score += 10 + G.combo * 5; }
      else { G.combo = 0; const nw = c.w - over, cut = { y: c.y, w: over, x: c.x + Math.sign(d) * (nw / 2), vy: 0, vx: Math.sign(d) * 0.3 }; G.falling.push(cut); c.w = nw; c.x = top.x + d / 2; G.score += 10; api.sfx.play('hit'); }
      G.stack.push({ x: c.x, w: c.w, y: c.y }); api.fx.emit(api.S.W / 2, api.S.H * 0.5, 10, HUE(c.y), 200, 0.4, 3); next(G); }
    for (const f of G.falling) { f.vy += 2.5 * dt; f.y -= f.vy * dt * 8; f.x += (f.vx || 0) * dt; }
    G.falling = G.falling.filter(f => f.y > G.cam - 15);
    G.cam += (Math.max(0, G.stack.length - 6) - G.cam) * Math.min(1, dt * 4); G.flash *= Math.exp(-5 * dt);
    api.hud(`ALTURA ${G.stack.length - 1} · ${G.score}${G.combo > 1 ? ` · <span style="color:#ffd200">PERFECTO x${G.combo}</span>` : ''}`);
  },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#0f3a2a'); const G = api.G; if (!G) return;
    const unit = Math.min(S.W * 0.9, S.H * 0.8), bh = unit * 0.07, base = S.H * 0.85, cx = S.W / 2;
    const Y = y => base - (y - G.cam) * bh;
    const box = (b, col, a = 1) => { const w = b.w * unit, x = cx + b.x * unit - w / 2, y = Y(b.y) - bh; ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(x, y, w, bh - 2); ctx.fillStyle = '#ffffff55'; ctx.fillRect(x, y, w, 4); ctx.globalAlpha = 1; };
    G.stack.forEach((b, i) => { if (Y(b.y) < S.H + bh) box(b, HUE(i)); });
    G.falling.forEach(f => box(f, '#ff2a4d', 0.7));
    if (api.G.cur && api.G.stack) { box(G.cur, HUE(G.cur.y)); glowDot(ctx, cx + G.cur.x * unit, Y(G.cur.y) - bh / 2, G.cur.w * unit * 0.6, HUE(G.cur.y), 0.35 + G.flash * 0.6); }
    api.fx.draw(ctx);
  },
});
