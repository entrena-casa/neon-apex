// INVASIÓN — matamarcianos vertical: oleadas, mejoras de arma y jefes.
import { game, text, bg, clamp, rnd, pick, glowDot, neon } from '../../comun/kit.js';
const EN = { drone: { hp: 1, r: 14, c: '#ff2bd6', pts: 50 }, tank: { hp: 4, r: 20, c: '#ff8a1a', pts: 150 }, zig: { hp: 2, r: 13, c: '#39ff88', pts: 100 } };
function wave(G, S) {
  G.w++; if (G.w % 5 === 0) { G.boss = { x: S.W / 2, y: -80, hp: 60 + G.w * 12, max: 60 + G.w * 12, t: 0 }; G.enemies.push(G.boss); api_big(G, 'JEFE', '#ff2a4d'); return; }
  const n = 6 + G.w * 2; for (let i = 0; i < n; i++) { const k = pick(G.w < 2 ? ['drone'] : G.w < 4 ? ['drone', 'zig'] : ['drone', 'zig', 'tank']); G.enemies.push({ k, ...EN[k], x: rnd(40, S.W - 40), y: -30 - i * 45, t: rnd(6), cd: rnd(1, 3) }); }
}
let api_big = () => {};
game({
  id: 'invasion', title: ['INVA', 'SIÓN'], sub: 'OLEADAS · MEJORAS · JEFES', acc: '#ff2bd6', song: { bpm: 150, root: 52, chords: [0, 0, 3, 5], minor: true },
  modes: [{ id: 'normal', name: 'NORMAL', desc: '3 vidas. Un jefe cada 5 oleadas', col: '#ff2bd6' }, { id: 'infierno', name: 'INFIERNO', desc: 'Una vida y el doble de balas', col: '#ff2a4d' }],
  help: '<kbd>WASD</kbd> / ratón mover · dispara solo · <kbd>ESPACIO</kbd> bomba', touchHelp: 'Arrastra para mover la nave (dispara sola) · BOMBA limpia la pantalla',
  touch: { left: 'none', buttons: [{ id: 'a', label: 'BOMBA', color: '#ffd200', right: 20, bottom: 30, size: 76 }] },
  start(m, api) { api_big = (G, t, c) => api.big(t, c, 1200); const S = api.S; const G = { m, s: { x: S.W / 2, y: S.H * 0.85, inv: 2, cd: 0 }, lv: 1, bombs: 2, shots: [], es: [], enemies: [], drops: [], lives: m === 'normal' ? 3 : 1, score: 0, w: 0, boss: null, flash: 0 }; wave(G, S); return G; },
  pointer: { move(x, y, e, api) { const G = api.G; if (G && (e.pointerType === 'mouse' || api.ptr.down)) { G.tx = x; G.ty = y - (e.pointerType === 'mouse' ? 0 : 60); } } },
  update(dt, api) {
    const G = api.G, S = api.S, I = api.input, s = G.s;
    if (G.tx != null) { s.x += (G.tx - s.x) * Math.min(1, dt * 14); s.y += (G.ty - s.y) * Math.min(1, dt * 14); }
    s.x = clamp(s.x + I.x * 460 * dt, 20, S.W - 20); s.y = clamp(s.y + I.y * 460 * dt, 60, S.H - 20); s.inv -= dt; s.cd -= dt;
    if (s.cd <= 0) { s.cd = 0.12; const L = G.lv; for (let k = 0; k < Math.min(5, L); k++) { const a = (k - (Math.min(5, L) - 1) / 2) * 0.12; G.shots.push({ x: s.x, y: s.y - 16, vx: Math.sin(a) * 700, vy: -Math.cos(a) * 700 }); } api.sfx.play('shoot'); }
    if (I.aHit() && G.bombs > 0) { G.bombs--; G.flash = 1; api.sfx.play('boom'); G.es = []; G.enemies.forEach(e => e.hp -= e === G.boss ? 25 : 99); }
    G.shots = G.shots.filter(b => (b.x += b.vx * dt, b.y += b.vy * dt) > -20);
    const rate = G.m === 'infierno' ? 2 : 1;
    for (const e of G.enemies) { e.t += dt;
      if (e === G.boss) { e.y += (120 - e.y) * dt; e.x = S.W / 2 + Math.sin(e.t * 0.7) * S.W * 0.3; e.cd = (e.cd || 1) - dt * rate; if (e.cd <= 0) { e.cd = 0.9; const n = 12; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + e.t; G.es.push({ x: e.x, y: e.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170 + 60 }); } api.sfx.play('laser'); } continue; }
      e.y += (e.k === 'tank' ? 45 : 75) * dt; if (e.k === 'zig') e.x += Math.sin(e.t * 3) * 160 * dt; e.cd -= dt * rate;
      if (e.cd <= 0 && e.y > 0) { e.cd = rnd(1.5, 3); const a = Math.atan2(s.y - e.y, s.x - e.x); G.es.push({ x: e.x, y: e.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220 }); } }
    for (const b of G.shots) for (const e of G.enemies) if (e.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < (e === G.boss ? 60 : e.r)) { e.hp--; b.y = -99; api.fx.emit(b.x, b.y + 99, 2, '#fff', 120, 0.2, 2); }
    for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i];
      if (e.hp <= 0) { G.enemies.splice(i, 1); api.fx.emit(e.x, e.y, e === G.boss ? 150 : 24, e === G.boss ? '#ff2a4d' : e.c, e === G.boss ? 500 : 260, 0.8, 4); api.sfx.play('boom'); G.score += e === G.boss ? 5000 : e.pts;
        if (e === G.boss) { G.boss = null; G.bombs++; api.big('¡JEFE DERROTADO!', '#ffd200'); } else if (Math.random() < 0.08) G.drops.push({ x: e.x, y: e.y, t: Math.random() < 0.7 ? 'P' : 'B' }); }
      else if (e.y > S.H + 40) { G.enemies.splice(i, 1); } }
    G.es = G.es.filter(b => { b.x += b.vx * dt; b.y += b.vy * dt; return b.y < S.H + 20 && b.y > -40 && b.x > -20 && b.x < S.W + 20; });
    const hurt = () => { if (s.inv > 0) return; G.lives--; s.inv = 2.5; G.lv = Math.max(1, G.lv - 1); api.sfx.play('hurt'); api.fx.emit(s.x, s.y, 40, '#00f0ff', 300, 0.7, 4); G.es = []; if (G.lives <= 0) api.end({ title: 'DERRIBADO', sub: `Oleada ${G.w} · ${G.score} puntos`, score: G.score }); };
    for (const b of G.es) if (Math.hypot(b.x - s.x, b.y - s.y) < 8) hurt();
    for (const e of G.enemies) if (Math.hypot(e.x - s.x, e.y - s.y) < (e === G.boss ? 60 : e.r + 10)) hurt();
    G.drops = G.drops.filter(d => { d.y += 90 * dt; if (Math.hypot(d.x - s.x, d.y - s.y) < 26) { if (d.t === 'P') { G.lv = Math.min(5, G.lv + 1); api.big('ARMA NV ' + G.lv, '#39ff88', 700); } else G.bombs++; api.sfx.play('power'); return false; } return d.y < S.H + 20; });
    if (!G.enemies.length) { G.score += 300; wave(G, S); if (!G.boss) api.big('OLEADA ' + G.w, '#ff2bd6', 900); }
    G.flash *= Math.exp(-4 * dt);
    api.hud(`<span style="color:#ff2a4d">${'♥'.repeat(Math.max(0, G.lives))}</span> · 💣${G.bombs} · OLEADA ${G.w} · ${G.score}`);
  },
  draw(ctx, S, t, api) {
    ctx.fillStyle = '#04010c'; ctx.fillRect(0, 0, S.W, S.H);
    for (let i = 0; i < 80; i++) { const y = ((i * 97 + t * (40 + (i % 3) * 60)) % (S.H + 10)); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.2 + (i % 3) * 0.2; ctx.fillRect((i * 173) % S.W, y, 1.5, 3 + (i % 3) * 2); } ctx.globalAlpha = 1;
    const G = api.G; if (!G) return;
    for (const d of G.drops) { glowDot(ctx, d.x, d.y, 22, d.t === 'P' ? '#39ff88' : '#ffd200'); text(ctx, d.t === 'P' ? 'P' : '💣', d.x, d.y, { size: 14 }); }
    for (const e of G.enemies) { if (e === G.boss) { neon(ctx, '#ff2a4d', 4, () => { ctx.moveTo(e.x - 70, e.y - 20); ctx.lineTo(e.x, e.y - 50); ctx.lineTo(e.x + 70, e.y - 20); ctx.lineTo(e.x + 50, e.y + 40); ctx.lineTo(e.x - 50, e.y + 40); ctx.closePath(); ctx.moveTo(e.x - 20, e.y); ctx.arc(e.x, e.y, 20, Math.PI, 3 * Math.PI); }); ctx.fillStyle = '#ff2a4d'; ctx.fillRect(S.W * 0.2, 46, S.W * 0.6 * e.hp / e.max, 8); ctx.strokeStyle = '#fff6'; ctx.strokeRect(S.W * 0.2, 46, S.W * 0.6, 8); continue; }
      neon(ctx, e.c, 2.5, () => { if (e.k === 'tank') { ctx.rect(e.x - e.r, e.y - e.r * 0.7, e.r * 2, e.r * 1.4); ctx.moveTo(e.x, e.y + e.r * 0.7); ctx.lineTo(e.x, e.y + e.r * 1.2); } else if (e.k === 'zig') { ctx.moveTo(e.x, e.y + e.r); ctx.lineTo(e.x - e.r, e.y - e.r); ctx.lineTo(e.x, e.y - e.r * 0.3); ctx.lineTo(e.x + e.r, e.y - e.r); ctx.closePath(); } else { ctx.arc(e.x, e.y, e.r * 0.6, 0, 7); ctx.moveTo(e.x - e.r, e.y); ctx.lineTo(e.x + e.r, e.y); } }); }
    for (const b of G.shots) { ctx.fillStyle = '#00f0ff'; ctx.fillRect(b.x - 1.5, b.y - 8, 3, 14); }
    for (const b of G.es) { glowDot(ctx, b.x, b.y, 12, '#ff2a4d'); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, 7); ctx.fill(); }
    const s = G.s; if (!(s.inv > 0 && Math.floor(t * 14) % 2)) { glowDot(ctx, s.x, s.y + 16, 26, '#ff8a1a', 0.7); neon(ctx, '#00f0ff', 2.5, () => { ctx.moveTo(s.x, s.y - 18); ctx.lineTo(s.x + 14, s.y + 12); ctx.lineTo(s.x, s.y + 6); ctx.lineTo(s.x - 14, s.y + 12); ctx.closePath(); }); }
    api.fx.draw(ctx);
    if (G.flash > 0.02) { ctx.fillStyle = '#fff'; ctx.globalAlpha = G.flash * 0.6; ctx.fillRect(0, 0, S.W, S.H); ctx.globalAlpha = 1; }
  },
});
