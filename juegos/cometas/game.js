// COMETAS — nave neón contra asteroides que se parten y ovnis que disparan.
import { game, text, bg, rnd, pick, glowDot, neon, wrapA } from '../../comun/kit.js';
const wrap = (o, S) => { if (o.x < -40) o.x += S.W + 80; if (o.x > S.W + 40) o.x -= S.W + 80; if (o.y < -40) o.y += S.H + 80; if (o.y > S.H + 40) o.y -= S.H + 80; };
function rock(x, y, size, S) { const n = 9 + (Math.random() * 4 | 0), pts = []; for (let i = 0; i < n; i++) pts.push(0.7 + Math.random() * 0.35); const a = rnd(6.28), v = rnd(30, 70) * (4 - size) * 0.6; return { x, y, size, r: size * 16 + 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: 0, vr: rnd(-1, 1), pts, col: pick(['#00f0ff', '#ff2bd6', '#9d4dff', '#39ff88']) }; }
function wave(G, S) { const n = 3 + G.wave; for (let i = 0; i < n; i++) { let x, y; do { x = rnd(S.W); y = rnd(S.H); } while (Math.hypot(x - G.s.x, y - G.s.y) < 200); G.rocks.push(rock(x, y, 3, S)); } }
game({
  id: 'cometas', title: ['COME', 'TAS'], sub: 'DISPARA · ESQUIVA · SOBREVIVE', acc: '#9d4dff', song: { bpm: 128, root: 50, chords: [0, 3, -2, 5], minor: true },
  modes: [{ id: 'clasico', name: 'CLÁSICO', desc: '3 vidas, oleadas cada vez más grandes y ovnis', col: '#9d4dff' }, { id: 'reloj', name: 'CONTRARRELOJ', desc: '2 minutos para hacer todos los puntos que puedas', col: '#ffd200' }],
  help: '<kbd>A D</kbd> girar · <kbd>W</kbd> acelerar · <kbd>ESPACIO</kbd> disparar · <kbd>SHIFT</kbd> hiperespacio', touchHelp: 'Joystick: apunta y acelera · FUEGO dispara · SALTO te teletransporta',
  touch: { left: 'stick', buttons: [{ id: 'a', label: 'FUEGO', color: '#ff2bd6', right: 24, bottom: 40, size: 92 }, { id: 'b', label: 'SALTO', color: '#00f0ff', right: 130, bottom: 30, size: 66 }] },
  start(m, api) { const S = api.S; const G = { m, s: { x: S.W / 2, y: S.H / 2, vx: 0, vy: 0, a: -Math.PI / 2, inv: 2, cd: 0 }, rocks: [], shots: [], ufo: null, eshots: [], lives: 3, score: 0, wave: 0, time: 120, ufoT: 15, pws: [], tri: 0, sh: 0 }; wave(G, S); return G; },
  update(dt, api) {
    const G = api.G, S = api.S, I = api.input, s = G.s;
    let thrust = false;
    if (I.touch.la) { const m = Math.hypot(I.x, I.y); if (m > 0.3) { s.a += wrapA(Math.atan2(I.y, I.x) - s.a) * Math.min(1, dt * 10); thrust = m > 0.6; } }
    else { s.a += I.x * dt * 4.5; thrust = I.y < -0.3; }
    if (thrust) { s.vx += Math.cos(s.a) * 420 * dt; s.vy += Math.sin(s.a) * 420 * dt; if (Math.random() < 0.6) api.fx.emit(s.x - Math.cos(s.a) * 14, s.y - Math.sin(s.a) * 14, 1, '#ff8a1a', 120, 0.3, 3, 0.6, s.a + Math.PI); }
    const k = Math.exp(-0.6 * dt); s.vx *= k; s.vy *= k; const sp = Math.hypot(s.vx, s.vy); if (sp > 420) { s.vx *= 420 / sp; s.vy *= 420 / sp; }
    s.x += s.vx * dt; s.y += s.vy * dt; wrap(s, S); s.inv -= dt; s.cd -= dt;
    if ((I.a() || I.aHit()) && s.cd <= 0) { s.cd = 0.18; for (const da of G.tri > 0 ? [-0.18, 0, 0.18] : [0]) { const a = s.a + da; G.shots.push({ x: s.x + Math.cos(a) * 16, y: s.y + Math.sin(a) * 16, vx: Math.cos(a) * 620 + s.vx, vy: Math.sin(a) * 620 + s.vy, life: 0.9 }); } api.sfx.play('shoot'); }
    if (I.bHit()) { api.fx.ring(s.x, s.y, '#00f0ff', 50); s.x = rnd(S.W); s.y = rnd(S.H); s.vx = s.vy = 0; s.inv = 0.6; api.sfx.play('dash'); api.fx.ring(s.x, s.y, '#00f0ff', 50); }
    for (const a of [G.shots, G.eshots]) for (let i = a.length - 1; i >= 0; i--) { const b = a[i]; b.x += b.vx * dt; b.y += b.vy * dt; wrap(b, S); b.life -= dt; if (b.life <= 0) a.splice(i, 1); }
    for (const r of G.rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; wrap(r, S); }
    // ovni
    G.ufoT -= dt; if (!G.ufo && G.ufoT <= 0) { G.ufo = { x: -30, y: rnd(60, S.H - 60), vx: 110, cd: 1.5, hp: 3 }; G.ufoT = rnd(18, 28); }
    if (G.ufo) { const u = G.ufo; u.x += u.vx * dt; u.y += Math.sin(u.x / 60) * 60 * dt; u.cd -= dt; if (u.cd <= 0) { u.cd = 1.2; const a = Math.atan2(s.y - u.y, s.x - u.x) + rnd(-0.25, 0.25); G.eshots.push({ x: u.x, y: u.y, vx: Math.cos(a) * 280, vy: Math.sin(a) * 280, life: 2 }); api.sfx.play('laser'); } if (u.x > S.W + 40) G.ufo = null; }
    // choques
    for (let i = G.shots.length - 1; i >= 0; i--) { const b = G.shots[i];
      if (G.ufo && Math.hypot(b.x - G.ufo.x, b.y - G.ufo.y) < 22) { G.shots.splice(i, 1); if (--G.ufo.hp <= 0) { api.fx.emit(G.ufo.x, G.ufo.y, 50, '#ffd200', 300, 0.8, 4); G.score += 1000; api.sfx.play('boom'); api.big('+1000', '#ffd200', 700); G.ufo = null; } continue; }
      for (let j = G.rocks.length - 1; j >= 0; j--) { const r = G.rocks[j]; if (Math.hypot(b.x - r.x, b.y - r.y) < r.r) { G.shots.splice(i, 1); G.rocks.splice(j, 1); G.score += [0, 100, 50, 20][r.size]; api.fx.emit(r.x, r.y, 14 + r.size * 6, r.col, 220, 0.6, 3); api.sfx.play(r.size > 1 ? 'boom' : 'hit'); if (Math.random() < 0.05) G.pws.push({ x: r.x, y: r.y, t: Math.random() < 0.5 ? 'tri' : 'sh', life: 9 }); if (r.size > 1) for (let q = 0; q < 2; q++) G.rocks.push(rock(r.x, r.y, r.size - 1, S)); break; } } }
    G.tri -= dt; G.sh -= dt;
    G.pws = G.pws.filter(w => { w.life -= dt; if (Math.hypot(w.x - s.x, w.y - s.y) < 26) { if (w.t === 'tri') G.tri = 12; else G.sh = 10; api.sfx.play('power'); api.big(w.t === 'tri' ? 'DISPARO TRIPLE' : 'ESCUDO', w.t === 'tri' ? '#ff2bd6' : '#00f0ff', 700); return false; } return w.life > 0; });
    const dead = () => { if (s.inv > 0 || G.sh > 0) return; api.fx.emit(s.x, s.y, 60, '#00f0ff', 320, 1, 4); api.sfx.play('hurt'); if (G.m === 'clasico') { G.lives--; if (G.lives <= 0) return api.end({ title: 'NAVE DESTRUIDA', sub: `Oleada ${G.wave + 1} · ${G.score} puntos`, score: G.score }); } else G.score = Math.max(0, G.score - 300); s.x = S.W / 2; s.y = S.H / 2; s.vx = s.vy = 0; s.inv = 2.5; };
    for (const r of G.rocks) if (Math.hypot(s.x - r.x, s.y - r.y) < r.r + 9) dead();
    for (let i = G.eshots.length - 1; i >= 0; i--) if (Math.hypot(s.x - G.eshots[i].x, s.y - G.eshots[i].y) < 12) { G.eshots.splice(i, 1); dead(); }
    if (!G.rocks.length) { G.wave++; api.big('OLEADA ' + (G.wave + 1), '#9d4dff'); api.sfx.play('go'); wave(G, S); }
    if (G.m === 'reloj') { G.time -= dt; if (G.time <= 0) return api.end({ title: '¡TIEMPO!', sub: `${G.score} puntos`, score: G.score, win: true }); }
    api.hud(`${G.m === 'clasico' ? `<span style="color:#ff2a4d">${'♥'.repeat(G.lives)}</span>` : '⏱ ' + Math.ceil(G.time) + 's'} · OLEADA ${G.wave + 1} · ${G.score}${G.tri > 0 ? ' · ⁂' : ''}${G.sh > 0 ? ' · 🛡' : ''}`);
  },
  draw(ctx, S, t, api) {
    ctx.fillStyle = '#04010c'; ctx.fillRect(0, 0, S.W, S.H);
    for (let i = 0; i < 90; i++) { ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.2 + (i % 5) * 0.12; ctx.fillRect((i * 173) % S.W, (i * 97 + i * i) % S.H, 1.5, 1.5); } ctx.globalAlpha = 1;
    const G = api.G; if (!G) { bg(ctx, S, t, '#2a0f5a'); return; }
    for (const r of G.rocks) neon(ctx, r.col, 2.5, () => { r.pts.forEach((p, i) => { const a = r.rot + i / r.pts.length * 6.283; const x = r.x + Math.cos(a) * r.r * p, y = r.y + Math.sin(a) * r.r * p; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); });
    for (const b of G.shots) { glowDot(ctx, b.x, b.y, 10, '#ff2bd6'); ctx.fillStyle = '#fff'; ctx.fillRect(b.x - 2, b.y - 2, 4, 4); }
    for (const b of G.eshots) { glowDot(ctx, b.x, b.y, 12, '#ffd200'); ctx.fillStyle = '#fff'; ctx.fillRect(b.x - 2, b.y - 2, 4, 4); }
    if (G.ufo) { const u = G.ufo; neon(ctx, '#ffd200', 2.5, () => { ctx.ellipse(u.x, u.y, 22, 8, 0, 0, 7); ctx.moveTo(u.x + 10, u.y - 5); ctx.ellipse(u.x, u.y - 6, 10, 7, 0, Math.PI, 0); }); }
    for (const w of G.pws) { const c = w.t === 'tri' ? '#ff2bd6' : '#00f0ff'; if (w.life > 2 || Math.floor(t * 8) % 2) { glowDot(ctx, w.x, w.y, 30, c); text(ctx, w.t === 'tri' ? '⁂' : '🛡', w.x, w.y, { size: 18, font: 'system-ui', weight: 700 }); } }
    if (G.sh > 0) { ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 2; ctx.globalAlpha = G.sh < 2 ? (Math.floor(t * 8) % 2 ? 0.8 : 0.2) : 0.7; ctx.beginPath(); ctx.arc(G.s.x, G.s.y, 26, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    const s = G.s; if (!(s.inv > 0 && Math.floor(t * 12) % 2)) neon(ctx, '#00f0ff', 2.5, () => { const p = (d, r) => [s.x + Math.cos(s.a + d) * r, s.y + Math.sin(s.a + d) * r]; ctx.moveTo(...p(0, 16)); ctx.lineTo(...p(2.5, 12)); ctx.lineTo(...p(Math.PI, 5)); ctx.lineTo(...p(-2.5, 12)); ctx.closePath(); });
    api.fx.draw(ctx);
  },
});
