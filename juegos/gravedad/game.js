// GRAVEDAD — un solo botón: invierte la gravedad para esquivar el túnel.
import { game, text, bg, clamp, rnd, glowDot } from '../../comun/kit.js';
function seg(G, x) { const last = G.segs[G.segs.length - 1]; const gap = Math.max(0.32, 0.55 - G.dist / 9000) * (G.m === 'dificil' ? 0.85 : 1); let mid = clamp(last.mid + rnd(-0.12, 0.12), gap / 2 + 0.05, 0.95 - gap / 2); const s = { x, w: 0.08, mid, gap, spike: Math.random() < 0.18 + G.dist / 40000 ? (Math.random() < 0.5 ? 'top' : 'bot') : null, gem: Math.random() < 0.15 }; G.segs.push(s); }
game({
  id: 'gravedad', title: ['GRAVE', 'DAD'], sub: 'UN BOTÓN · MIL OBSTÁCULOS', acc: '#ffd200', song: { bpm: 140, root: 57, chords: [0, -4, -2, 3], minor: true },
  modes: [{ id: 'normal', name: 'NORMAL', desc: 'El túnel se estrecha poco a poco', col: '#ffd200' }, { id: 'dificil', name: 'DIFÍCIL', desc: 'Más rápido, más estrecho, más pinchos', col: '#ff2a4d' }],
  help: '<kbd>ESPACIO</kbd> / clic invierte la gravedad', touchHelp: 'Toca para invertir la gravedad',
  start(m) { const G = { m, y: 0.5, vy: 0, g: 1, dist: 0, gems: 0, segs: [{ x: 0, w: 0.08, mid: 0.5, gap: 0.6 }], trail: [] }; for (let x = 0.08; x < 1.4; x += 0.08) seg(G, x); return G; },
  pointer: { down(x, y, e, api) { api.G.flip = true; } },
  update(dt, api) {
    const G = api.G; if (api.input.aHit()) G.flip = true;
    if (G.flip) { G.flip = false; G.g *= -1; api.sfx.play('jump'); }
    const sp = (0.42 + G.dist / 20000) * (G.m === 'dificil' ? 1.3 : 1);
    G.vy = clamp(G.vy + G.g * 2.6 * dt, -1.1, 1.1); G.y += G.vy * dt;
    for (const s of G.segs) s.x -= sp * dt; G.dist += sp * dt * 1000;
    while (G.segs[0].x + G.segs[0].w < 0) G.segs.shift();
    while (G.segs[G.segs.length - 1].x < 1.4) seg(G, G.segs[G.segs.length - 1].x + 0.08);
    const px = 0.25, s = G.segs.find(q => px >= q.x && px < q.x + q.w);
    G.trail.unshift(G.y); if (G.trail.length > 14) G.trail.pop();
    if (s) { const top = s.mid - s.gap / 2, bot = s.mid + s.gap / 2; let die = G.y < top + 0.02 || G.y > bot - 0.02;
      if (s.spike === 'top' && G.y < top + 0.09) die = true; if (s.spike === 'bot' && G.y > bot - 0.09) die = true;
      if (s.gem && Math.abs(G.y - s.mid) < 0.06) { s.gem = false; G.gems++; api.sfx.play('coin'); }
      if (die) { api.fx.emit(api.S.W * 0.25, G.y * api.S.H, 50, '#ffd200', 300, 0.9, 4); return api.end({ title: '¡CHOCASTE!', sub: `${Math.floor(G.dist / 10)} m · ${G.gems} gemas`, score: Math.floor(G.dist / 10) + G.gems * 25 }); } }
    api.hud(`${Math.floor(G.dist / 10)} m · 💎 ${G.gems}`);
  },
  draw(ctx, S, t, api) {
    ctx.fillStyle = '#05010f'; ctx.fillRect(0, 0, S.W, S.H); const G = api.G; if (!G) { bg(ctx, S, t, '#3a2a0a'); return; }
    for (const s of G.segs) { const x = s.x * S.W, w = s.w * S.W + 1, top = (s.mid - s.gap / 2) * S.H, bot = (s.mid + s.gap / 2) * S.H;
      ctx.fillStyle = '#1a0a3a'; ctx.fillRect(x, 0, w, top); ctx.fillRect(x, bot, w, S.H - bot);
      ctx.fillStyle = '#ffd200'; ctx.fillRect(x, top - 3, w, 3); ctx.fillRect(x, bot, w, 3);
      if (s.spike) { ctx.fillStyle = '#ff2a4d'; ctx.beginPath(); for (let k = 0; k < 3; k++) { const sx = x + k * w / 3; if (s.spike === 'top') { ctx.moveTo(sx, top); ctx.lineTo(sx + w / 6, top + 0.07 * S.H); ctx.lineTo(sx + w / 3, top); } else { ctx.moveTo(sx, bot); ctx.lineTo(sx + w / 6, bot - 0.07 * S.H); ctx.lineTo(sx + w / 3, bot); } } ctx.fill(); }
      if (s.gem) { glowDot(ctx, x + w / 2, s.mid * S.H, 18, '#00f0ff'); text(ctx, '◆', x + w / 2, s.mid * S.H, { size: 16, color: '#fff' }); } }
    G.trail.forEach((y, k) => { ctx.globalAlpha = (1 - k / 14) * 0.5; ctx.fillStyle = '#ffd200'; ctx.fillRect(S.W * 0.25 - k * 6 - 5, y * S.H - 5, 10, 10); }); ctx.globalAlpha = 1;
    glowDot(ctx, S.W * 0.25, G.y * S.H, 34, '#ffd200'); ctx.save(); ctx.translate(S.W * 0.25, G.y * S.H); ctx.rotate(t * 6 * G.g); ctx.fillStyle = '#fff'; ctx.fillRect(-9, -9, 18, 18); ctx.restore();
    api.fx.draw(ctx);
  },
});
