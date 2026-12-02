// SIMÓN — repite la secuencia de luces y sonidos. Cada ronda, una más.
import { game, text, bg } from '../../comun/kit.js';
const C = ['#39ff88', '#ff2a4d', '#ffd200', '#00f0ff'], NOTES = [329.6, 261.6, 220, 164.8];
let ac = null; function tone(i, dur = 0.3) { try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = NOTES[i] || 110; g.gain.setValueAtTime(0.12, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur); } catch (e) {} }
function L(S) { const r = Math.min(S.W, S.H - 70) * 0.42; return { r, x: S.W / 2, y: S.H / 2 + 16 }; }
function addStep(G) { G.seq.push(Math.random() * 4 | 0); G.show = 0; G.showT = 0.8; G.pos = 0; G.phase = 'show'; }
function press(G, api, i) { if (G.phase !== 'input') return; G.lit = i; G.litT = 0.25; tone(i);
  if (G.seq[G.pos] !== i) { tone(-1, 0.8); return api.end({ title: '¡FALLASTE!', sub: `Llegaste a ${G.seq.length - 1} de secuencia`, score: G.seq.length - 1 }); }
  G.pos++; if (G.pos === G.seq.length) { G.phase = 'wait'; G.waitT = 0.7; api.fx.ring(L(api.S).x, L(api.S).y, '#fff', 80); } }
game({
  id: 'simon', title: ['SI', 'MÓN'], sub: 'MIRA · ESCUCHA · REPITE', acc: '#39ff88',
  modes: [{ id: 'normal', name: 'NORMAL', desc: 'La secuencia crece de uno en uno', col: '#39ff88' }, { id: 'rapido', name: 'RÁPIDO', desc: 'Cada vez más deprisa', col: '#ffd200' }, { id: 'caos', name: 'CAOS', desc: 'La secuencia entera cambia cada ronda', col: '#ff2a4d' }],
  help: 'Clic en los colores o teclas <kbd>1 2 3 4</kbd>', touchHelp: 'Toca los colores en el mismo orden',
  start(m) { const G = { m, seq: [], lit: -1, litT: 0 }; addStep(G); G.showT = 1.2; return G; },
  pointer: { down(x, y, e, api) { const l = L(api.S), dx = x - l.x, dy = y - l.y, d = Math.hypot(dx, dy); if (d < l.r * 0.3 || d > l.r) return; press(api.G, api, (dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0)); } },
  update(dt, api) {
    const G = api.G; ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((k, i) => { if (api.input.hit(k)) press(G, api, i); });
    G.litT -= dt; if (G.litT <= 0) G.lit = -1;
    const sp = G.m === 'rapido' ? Math.max(0.18, 0.55 - G.seq.length * 0.03) : 0.5;
    if (G.phase === 'show') { G.showT -= dt; if (G.showT <= 0) { if (G.show < G.seq.length) { G.lit = G.seq[G.show]; G.litT = sp * 0.75; tone(G.lit, sp * 0.7); G.show++; G.showT = sp; } else { G.phase = 'input'; G.pos = 0; } } }
    if (G.phase === 'wait') { G.waitT -= dt; if (G.waitT <= 0) { if (G.m === 'caos') G.seq = G.seq.map(() => Math.random() * 4 | 0); addStep(G); } }
    api.hud(`RONDA ${G.seq.length} · ${G.phase === 'input' ? '<span style="color:#39ff88">TU TURNO</span>' : 'MIRA…'}`);
  },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#0f3a2a'); const G = api.G, l = L(S);
    for (let i = 0; i < 4; i++) { const a0 = [Math.PI, 1.5 * Math.PI, 0.5 * Math.PI, 0][i], on = G && G.lit === i;
      ctx.save(); ctx.beginPath(); ctx.arc(l.x, l.y, l.r, a0 + 0.04, a0 + Math.PI / 2 - 0.04); ctx.arc(l.x, l.y, l.r * 0.32, a0 + Math.PI / 2 - 0.1, a0 + 0.1, true); ctx.closePath();
      ctx.fillStyle = on ? C[i] : C[i] + '33'; if (on) { ctx.shadowColor = C[i]; ctx.shadowBlur = 50; } ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = C[i]; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = '#05010f'; ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 0.28, 0, 7); ctx.fill();
    text(ctx, G ? G.seq.length : '?', l.x, l.y, { size: l.r * 0.2, color: '#fff', glow: '#39ff88' });
    api.fx.draw(ctx);
  },
});
