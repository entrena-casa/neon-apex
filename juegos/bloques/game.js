// ROMPEBLOQUES — pala, bola y ladrillos neón con mejoras.
import { game, text, bg, clamp, rnd, pick, glowDot } from '../../comun/kit.js';
const COLS = ['#00f0ff', '#ff2bd6', '#39ff88', '#ffd200', '#ff8a1a', '#9d4dff'];
const PW = { wide: ['#39ff88', 'ANCHA'], multi: ['#00f0ff', 'MULTIBOLA'], slow: ['#9d4dff', 'LENTA'], life: ['#ff2a4d', '+VIDA'], fire: ['#ff8a1a', 'FUEGO'] };
function level(n, chaos) {
  const b = [], rows = Math.min(5 + Math.floor(n / 2), 10);
  for (let r = 0; r < rows; r++) for (let c = 0; c < 10; c++) {
    const pat = chaos ? Math.random() < 0.8 : [(r + c) % 2 === 0 || r < 3, Math.abs(c - 4.5) < r * 0.8 + 1, (c % 3 !== 1) || r % 2 === 0, Math.sin(c * 0.8 + r) > -0.4][n % 4];
    if (!pat) continue;
    const hp = chaos ? 1 + Math.floor(Math.random() * Math.min(4, 1 + n / 2)) : 1 + Math.floor((rows - r) / 3 + n / 3) % 4;
    b.push({ c, r, hp, max: hp, steel: !chaos && n > 2 && r === 0 && c % 4 === 0 });
  }
  return b;
}
const F = S => { const w = Math.min(S.W * 0.96, S.H * 0.82), h = Math.min(S.H * 0.94, w * 1.3); return { x: (S.W - w) / 2, y: (S.H - h) / 2 + 10, w, h }; };
let px = 0.5;
function newBall(G) { G.balls.push({ x: G.p.x, y: 0.9, vx: rnd(-0.25, 0.25), vy: -0.62, stuck: true }); }
game({
  id: 'bloques', title: ['ROMPE', 'BLOQUES'], sub: 'ROMPE · REBOTA · MEJORA', acc: '#00f0ff', song: { bpm: 120, root: 57, chords: [0, 5, 7, 3], minor: true },
  modes: [{ id: 'clasico', name: 'CLÁSICO', desc: '12 niveles con patrones y ladrillos de acero', col: '#00f0ff' }, { id: 'caos', name: 'CAOS', desc: 'Niveles al azar sin fin. ¿Hasta dónde llegas?', col: '#ff2bd6' }],
  help: '<kbd>RATÓN</kbd> o <kbd>A D</kbd> mover · <kbd>ESPACIO</kbd> / clic lanzar · <kbd>P</kbd> pausa', touchHelp: 'Arrastra el dedo para mover la pala · toca para lanzar',
  start(m, api) { const G = { m, n: 0, lives: 3, score: 0, p: { x: 0.5, w: 0.18 }, balls: [], drops: [], b: level(0, m === 'caos'), wide: 0, slow: 0, fire: 0 }; newBall(G); px = 0.5; return G; },
  pointer: { move(x, y, e, api) { const f = F(api.S); px = clamp((x - f.x) / f.w, 0, 1); }, down(x, y, e, api) { const f = F(api.S); px = clamp((x - f.x) / f.w, 0, 1); api.G.balls.forEach(b => b.stuck = false); } },
  update(dt, api) {
    const G = api.G, I = api.input, S = api.S, f = F(S);
    if (Math.abs(I.x) > 0.05) px = clamp(px + I.x * dt * 1.4, 0, 1);
    if (I.aHit()) G.balls.forEach(b => b.stuck = false);
    const pw = G.p.w * (G.wide > 0 ? 1.6 : 1); G.p.x = clamp(px, pw / 2, 1 - pw / 2);
    G.wide -= dt; G.slow -= dt; G.fire -= dt;
    const bw = 1 / 10, bh = 0.035, top = 0.08, sp = G.slow > 0 ? 0.65 : 1 + Math.min(0.5, G.n * 0.05);
    for (let i = G.balls.length - 1; i >= 0; i--) {
      const b = G.balls[i];
      if (b.stuck) { b.x = G.p.x; b.y = 0.905; continue; }
      const steps = 4; for (let s = 0; s < steps; s++) {
        b.x += b.vx * sp * dt / steps; b.y += b.vy * sp * dt / steps;
        if (b.x < 0.01) { b.x = 0.01; b.vx = Math.abs(b.vx); api.sfx.play('bounce'); } if (b.x > 0.99) { b.x = 0.99; b.vx = -Math.abs(b.vx); api.sfx.play('bounce'); }
        if (b.y < 0.01) { b.y = 0.01; b.vy = Math.abs(b.vy); api.sfx.play('bounce'); }
        if (b.vy > 0 && b.y > 0.91 && b.y < 0.94 && Math.abs(b.x - G.p.x) < pw / 2 + 0.01) { const k = (b.x - G.p.x) / (pw / 2); const v = Math.hypot(b.vx, b.vy); b.vx = k * 0.55; b.vy = -Math.sqrt(Math.max(0.1, v * v - b.vx * b.vx)); api.sfx.play('hit'); api.fx.emit(f.x + b.x * f.w, f.y + 0.92 * f.h, 8, '#00f0ff', 120, 0.3, 3); }
        const c = Math.floor(b.x / bw), r = Math.floor((b.y - top) / bh);
        const k = G.b.findIndex(q => q.c === c && q.r === r);
        if (k >= 0) {
          const q = G.b[k];
          if (!(G.fire > 0)) { const cx = (c + 0.5) * bw, cy = top + (r + 0.5) * bh; if (Math.abs(b.x - cx) / bw > Math.abs(b.y - cy) / bh) b.vx = -b.vx; else b.vy = -b.vy; }
          if (!q.steel || G.fire > 0) q.hp--;
          const col = COLS[q.r % COLS.length]; api.fx.emit(f.x + (c + 0.5) * bw * f.w, f.y + (top + (r + 0.5) * bh) * f.h, q.hp <= 0 ? 18 : 6, col, 220, 0.5, 4);
          if (q.hp <= 0) { G.b.splice(k, 1); G.score += 10 * q.max; api.sfx.play('coin'); if (Math.random() < 0.16) G.drops.push({ x: (c + 0.5) * bw, y: top + r * bh, t: pick(Object.keys(PW)) }); }
          else api.sfx.play(q.steel ? 'hit' : 'beep');
          break;
        }
      }
      if (b.y > 1.02) G.balls.splice(i, 1);
    }
    for (let i = G.drops.length - 1; i >= 0; i--) { const d = G.drops[i]; d.y += 0.25 * dt;
      if (d.y > 0.9 && d.y < 0.95 && Math.abs(d.x - G.p.x) < pw / 2) { G.drops.splice(i, 1); api.sfx.play('power'); api.big(PW[d.t][1], PW[d.t][0], 700);
        if (d.t === 'wide') G.wide = 12; if (d.t === 'slow') G.slow = 10; if (d.t === 'fire') G.fire = 6; if (d.t === 'life') G.lives++;
        if (d.t === 'multi') G.balls.slice(0, 3).forEach(b => { G.balls.push({ ...b, vx: b.vx + 0.2, stuck: false }, { ...b, vx: b.vx - 0.2, stuck: false }); }); }
      else if (d.y > 1.05) G.drops.splice(i, 1); }
    if (!G.balls.length) { G.lives--; api.sfx.play('hurt'); if (G.lives <= 0) return api.end({ title: 'SIN BOLAS', sub: `Nivel ${G.n + 1} · ${G.score} puntos`, score: G.score }); newBall(G); }
    if (!G.b.some(q => !q.steel)) { G.n++; G.score += 200; if (G.m === 'clasico' && G.n >= 12) return api.end({ title: '¡COMPLETADO!', sub: `${G.score} puntos`, score: G.score, win: true }); api.big('NIVEL ' + (G.n + 1), '#39ff88'); api.sfx.play('go'); G.b = level(G.n, G.m === 'caos'); G.balls = []; G.drops = []; newBall(G); }
    api.hud(`<span style="color:#ff2a4d">${'♥'.repeat(Math.max(0, G.lives))}</span> · NIVEL ${G.n + 1} · ${G.score}`);
  },
  draw(ctx, S, t, api) {
    bg(ctx, S, t); const G = api.G; const f = F(S);
    ctx.strokeStyle = '#00f0ff55'; ctx.lineWidth = 2; ctx.strokeRect(f.x, f.y, f.w, f.h);
    if (!G) return;
    const bw = f.w / 10, bh = 0.035 * f.h, top = f.y + 0.08 * f.h;
    for (const q of G.b) { const col = q.steel ? '#aab' : COLS[q.r % COLS.length], x = f.x + q.c * bw, y = top + q.r * bh;
      ctx.globalAlpha = q.steel ? 0.9 : 0.35 + 0.65 * q.hp / q.max; ctx.fillStyle = col; ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff8'; ctx.lineWidth = 1; ctx.strokeRect(x + 3, y + 3, bw - 6, bh - 6); if (q.hp > 1 && !q.steel) text(ctx, q.hp, x + bw / 2, y + bh / 2, { size: bh * 0.55, color: '#05010f' }); }
    for (const d of G.drops) { const [c, n] = PW[d.t]; glowDot(ctx, f.x + d.x * f.w, f.y + d.y * f.h, 22, c, 0.8); text(ctx, n[0], f.x + d.x * f.w, f.y + d.y * f.h, { size: 13, color: '#fff' }); }
    const pw = G.p.w * (G.wide > 0 ? 1.6 : 1) * f.w, py = f.y + 0.92 * f.h;
    glowDot(ctx, f.x + G.p.x * f.w, py, pw * 0.6, '#00f0ff', 0.5); ctx.fillStyle = '#fff'; ctx.fillRect(f.x + G.p.x * f.w - pw / 2, py - 5, pw, 10); ctx.fillStyle = '#00f0ff'; ctx.fillRect(f.x + G.p.x * f.w - pw / 2, py - 2, pw, 4);
    for (const b of G.balls) { const x = f.x + b.x * f.w, y = f.y + b.y * f.h; glowDot(ctx, x, y, 26, G.fire > 0 ? '#ff8a1a' : '#ff2bd6', 0.9); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
    if (G.balls.some(b => b.stuck)) text(ctx, api.usingTouch() ? 'TOCA PARA LANZAR' : 'ESPACIO / CLIC PARA LANZAR', S.W / 2, f.y + f.h * 0.75, { size: 14, color: '#fff', glow: '#00f0ff' });
    api.fx.draw(ctx);
  },
});
