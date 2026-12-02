// PING NEÓN — tenis de mesa neón: contra la máquina o 2 jugadores en el mismo aparato.
import { game, text, bg, clamp, rnd, glowDot } from '../../comun/kit.js';
const WIN = 7;
function serve(G, dir) { G.ball = { x: 0.5, y: 0.5, vx: 0.42 * dir, vy: rnd(-0.25, 0.25), sp: 1 }; G.wait = 0.8; }
const touches = new Map();
game({
  landscape: true,
  id: 'ping', title: ['PING ', 'NEÓN'], sub: 'TENIS DE MESA · A 7 PUNTOS', acc: '#00f0ff', song: { bpm: 124, root: 55, chords: [0, 3, 5, 3], minor: true },
  modes: [{ id: 'facil', name: 'VS MÁQUINA · FÁCIL', col: '#39ff88' }, { id: 'dificil', name: 'VS MÁQUINA · DIFÍCIL', col: '#ff2a4d' }, { id: '2p', name: '2 JUGADORES', desc: 'En el mismo aparato: W/S contra ↑/↓, o un dedo cada uno', col: '#ffd200' }],
  help: '<kbd>W S</kbd> o ratón (jugador 1) · <kbd>↑ ↓</kbd> jugador 2', touchHelp: 'Arrastra tu pala con el dedo (en 2 jugadores, cada uno en su lado)',
  start(m) { const G = { m, p: [0.5, 0.5], s: [0, 0], ball: null, wait: 0, trail: [] }; serve(G, Math.random() < 0.5 ? 1 : -1); return G; },
  pointer: {
    down(x, y, e, api) { touches.set(e.pointerId, x < api.S.W / 2 ? 0 : 1); this.move(x, y, e, api); },
    move(x, y, e, api) { const G = api.G; if (!G) return; let side = touches.get(e.pointerId); if (side == null) { if (e.pointerType !== 'mouse') return; side = 0; } if (side === 1 && G.m !== '2p') side = 0; const f = F(api.S); G.p[side] = clamp((y - f.y) / f.h, 0.1, 0.9); },
    up(x, y, e) { touches.delete(e.pointerId); },
  },
  update(dt, api) {
    const G = api.G, D = api.input.down;
    G.p[0] = clamp(G.p[0] + ((D('KeyS') ? 1 : 0) - (D('KeyW') ? 1 : 0) + (G.m !== '2p' ? api.input.y * (api.input.touch.la ? 1 : 0) : 0)) * dt * 1.3, 0.1, 0.9);
    if (G.m === '2p') G.p[1] = clamp(G.p[1] + ((D('ArrowDown') ? 1 : 0) - (D('ArrowUp') ? 1 : 0)) * dt * 1.3, 0.1, 0.9);
    else if (G.m !== '2p') { if (D('ArrowDown')) G.p[0] = clamp(G.p[0] + dt * 1.3, 0.1, 0.9); if (D('ArrowUp')) G.p[0] = clamp(G.p[0] - dt * 1.3, 0.1, 0.9);
      const b = G.ball, hard = G.m === 'dificil', target = b.vx > 0 ? b.y + (hard ? b.vy * (0.95 - b.x) / Math.max(0.1, b.vx) * 0.6 : 0) : 0.5; G.p[1] += clamp(target - G.p[1], -1, 1) * dt * (hard ? 6 : 3.2); G.p[1] = clamp(G.p[1], 0.1, 0.9); }
    if (G.wait > 0) { G.wait -= dt; return; }
    const b = G.ball, ph = 0.2, steps = 3;
    for (let s = 0; s < steps; s++) {
      b.x += b.vx * b.sp * dt / steps; b.y += b.vy * b.sp * dt / steps;
      if (b.y < 0.02 || b.y > 0.98) { b.vy = -b.vy; b.y = clamp(b.y, 0.02, 0.98); api.sfx.play('bounce'); }
      for (const side of [0, 1]) { const px = side ? 0.96 : 0.04; if ((side ? b.vx > 0 : b.vx < 0) && Math.abs(b.x - px) < 0.015 && Math.abs(b.y - G.p[side]) < ph / 2 + 0.015) {
        b.vx = -b.vx; b.vy = (b.y - G.p[side]) / (ph / 2) * 0.5; b.sp = Math.min(2.6, b.sp + 0.07); api.sfx.play('hit'); const f = F(api.S); api.fx.emit(f.x + px * f.w, f.y + b.y * f.h, 14, side ? '#ff2bd6' : '#00f0ff', 220, 0.4, 3); } }
    }
    G.trail.unshift([b.x, b.y]); if (G.trail.length > 12) G.trail.pop();
    if (b.x < -0.02 || b.x > 1.02) { const w = b.x < 0 ? 1 : 0; G.s[w]++; api.sfx.play('goal'); api.big(G.s[0] + ' - ' + G.s[1], w ? '#ff2bd6' : '#00f0ff', 700);
      if (G.s[w] >= WIN) { const you = w === 0; return api.end({ title: G.m === '2p' ? `¡GANA EL JUGADOR ${w + 1}!` : you ? '¡HAS GANADO!' : 'HA GANADO LA MÁQUINA', sub: `${G.s[0]} - ${G.s[1]}`, score: G.m === '2p' ? null : (you ? 100 + (WIN - G.s[1]) * 10 : G.s[0]), win: G.m === '2p' || you }); }
      serve(G, w ? 1 : -1); G.trail = []; }
    api.hud(`<span style="color:#00f0ff">${G.s[0]}</span> · <span style="color:#ff2bd6">${G.s[1]}</span>`);
  },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#0a2a3a'); const G = api.G; if (!G) return; const f = F(S);
    ctx.strokeStyle = '#ffffff33'; ctx.lineWidth = 2; ctx.strokeRect(f.x, f.y, f.w, f.h); ctx.setLineDash([10, 12]); ctx.beginPath(); ctx.moveTo(f.x + f.w / 2, f.y); ctx.lineTo(f.x + f.w / 2, f.y + f.h); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, G.s[0], f.x + f.w * 0.25, f.y + f.h * 0.15, { size: f.h * 0.14, color: '#00f0ff33' }); text(ctx, G.s[1], f.x + f.w * 0.75, f.y + f.h * 0.15, { size: f.h * 0.14, color: '#ff2bd633' });
    for (const side of [0, 1]) { const x = f.x + (side ? 0.96 : 0.04) * f.w, y = f.y + G.p[side] * f.h, h = 0.2 * f.h, c = side ? '#ff2bd6' : '#00f0ff'; glowDot(ctx, x, y, h * 0.6, c, 0.5); ctx.fillStyle = c; ctx.fillRect(x - 5, y - h / 2, 10, h); ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, y - h / 2 + 4, 4, h - 8); }
    G.trail.forEach(([x, y], k) => { ctx.globalAlpha = (1 - k / 12) * 0.5; ctx.fillStyle = '#ffd200'; ctx.beginPath(); ctx.arc(f.x + x * f.w, f.y + y * f.h, 8 - k * 0.5, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
    const b = G.ball; glowDot(ctx, f.x + b.x * f.w, f.y + b.y * f.h, 30, '#ffd200'); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x + b.x * f.w, f.y + b.y * f.h, 8, 0, 7); ctx.fill();
    api.fx.draw(ctx);
  },
});
function F(S) { const w = Math.min(S.W * 0.96, S.H * 1.7), h = Math.min(S.H * 0.86, w * 0.6); return { x: (S.W - w) / 2, y: (S.H - h) / 2 + 14, w, h }; }
