// CARRERA INFINITA — corre por la ciudad neón: salta, deslízate y coge monedas.
import { game, text, bg, clamp, rnd, pick, glowDot } from '../../comun/kit.js';
function spawn(G) { if (Math.random() < 0.07) G.pws.push({ x: 1.25, y: Math.random() < 0.5 ? 0.08 : 0.24, t: Math.random() < 0.5 ? 'escudo' : 'iman' }); const r = Math.random(); const t = r < 0.45 ? 'block' : r < 0.7 ? 'bar' : r < 0.85 ? 'gap' : 'double'; G.obs.push({ x: 1.15, t }); if (Math.random() < 0.6) { const h = t === 'bar' ? 0.02 : 0.18; for (let k = 0; k < 4; k++) G.coins.push({ x: 1.2 + k * 0.06, y: h + Math.sin(k) * 0.03 }); } }
game({
  id: 'runner', title: ['CARRERA ', 'INFINITA'], sub: 'CORRE · SALTA · DESLÍZATE', acc: '#39ff88', song: { bpm: 136, root: 57, chords: [0, 5, 7, 5], minor: false },
  modes: [{ id: 'normal', name: 'CIUDAD', desc: 'Velocidad que sube poco a poco', col: '#39ff88' }, { id: 'turbo', name: 'TURBO', desc: 'Empieza rápido y no perdona', col: '#ff2bd6' }],
  help: '<kbd>ESPACIO</kbd> / <kbd>↑</kbd> saltar (doble salto) · <kbd>↓</kbd> deslizarse', touchHelp: 'Toca arriba para saltar (dos veces = doble salto) · toca abajo o desliza hacia abajo para agacharte',
  start(m) { return { m, y: 0, vy: 0, jumps: 0, slide: 0, sp: m === 'turbo' ? 0.75 : 0.5, dist: 0, coins: [], obs: [], cn: 0, next: 1, run: 0, pws: [], shield: 0, magnet: 0 }; },
  pointer: { down(x, y, e, api) { if (y > api.S.H * 0.7) api.G.doSlide = true; else api.G.doJump = true; } },
  swipe(d, api) { if (d === 'D') api.G.doSlide = true; },
  update(dt, api) {
    const G = api.G, I = api.input;
    if (I.aHit() || I.hit('ArrowUp', 'KeyW')) G.doJump = true; if (I.hit('ArrowDown', 'KeyS')) G.doSlide = true;
    if (G.doJump) { G.doJump = false; if (G.jumps < 2) { G.vy = G.jumps ? 1.25 : 1.45; G.jumps++; G.slide = 0; api.sfx.play('jump'); } }
    if (G.doSlide) { G.doSlide = false; if (G.y > 0) G.vy = -2.2; G.slide = 0.7; api.sfx.play('dash'); }
    G.vy -= 4.2 * dt; G.y += G.vy * dt; if (G.y <= 0) { G.y = 0; G.vy = 0; G.jumps = 0; } G.slide -= dt;
    G.sp = Math.min(1.6, G.sp + dt * 0.012); G.dist += G.sp * dt * 100; G.run += dt * G.sp * 14;
    G.next -= G.sp * dt; if (G.next <= 0) { spawn(G); G.next = rnd(0.55, 1.1) * (1.2 - G.sp * 0.25); }
    for (const o of G.obs) o.x -= G.sp * dt; for (const c of G.coins) c.x -= G.sp * dt;
    for (const w of G.pws) w.x -= G.sp * dt; G.magnet -= dt;
    G.pws = G.pws.filter(w => { if (Math.abs(w.x - 0.2) < 0.04 && Math.abs(w.y - (G.y + 0.06)) < 0.15) { if (w.t === 'escudo') G.shield = 1; else G.magnet = 8; api.sfx.play('power'); api.big(w.t === 'escudo' ? 'ESCUDO' : 'IMÁN', w.t === 'escudo' ? '#00f0ff' : '#ffd200', 700); return false; } return w.x > -0.1; });
    if (G.magnet > 0) for (const c of G.coins) if (Math.abs(c.x - 0.2) < 0.3) { c.x += (0.2 - c.x) * Math.min(1, dt * 8); c.y += (G.y + 0.06 - c.y) * Math.min(1, dt * 8); }
    G.obs = G.obs.filter(o => o.x > -0.2); G.coins = G.coins.filter(c => c.x > -0.1 && !c.got);
    const px = 0.2, h = G.slide > 0 ? 0.06 : 0.12;
    for (const c of G.coins) if (Math.abs(c.x - px) < 0.03 && c.y > G.y - 0.03 && c.y < G.y + h + 0.03) { c.got = true; G.cn++; api.sfx.play('coin'); }
    for (const o of G.obs) { if (Math.abs(o.x - px) > 0.04) continue; let hitMe = false;
      if (o.t === 'block') hitMe = G.y < 0.1; if (o.t === 'double') hitMe = G.y < 0.2; if (o.t === 'bar') hitMe = G.slide <= 0 && G.y < 0.2; if (o.t === 'gap') hitMe = G.y <= 0.001 && Math.abs(o.x - px) < 0.025;
      if (hitMe && G.shield) { G.shield = 0; o.x = -1; api.sfx.play('boom'); api.fx.ring(api.S.W * 0.2, api.S.H * 0.7, '#00f0ff', 60); continue; }
      if (hitMe) { api.fx.emit(api.S.W * 0.2, api.S.H * 0.72, 40, '#39ff88', 300, 0.8, 4); api.sfx.play('hurt'); return api.end({ title: '¡TROPEZASTE!', sub: `${Math.floor(G.dist)} m · ${G.cn} monedas`, score: Math.floor(G.dist) + G.cn * 10 }); } }
    api.hud(`${Math.floor(G.dist)} m · 🪙 ${G.cn}${G.shield ? ' · 🛡' : ''}${G.magnet > 0 ? ' · 🧲 ' + Math.ceil(G.magnet) : ''}`);
  },
  draw(ctx, S, t, api) {
    const G = api.G; const gy = S.H * 0.75, U = Math.min(S.W, S.H * 1.6);
    const sky = ctx.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, '#05010f'); sky.addColorStop(1, '#3a0d4a'); ctx.fillStyle = sky; ctx.fillRect(0, 0, S.W, S.H);
    const off = G ? G.dist : t * 60;
    for (const [sp, col, hh] of [[0.2, '#12052e', 0.45], [0.5, '#1d0a45', 0.3]]) for (let i = 0; i < 14; i++) { const w = 90, x = ((i * w * 1.3 - off * sp * 3) % (S.W + w * 2) + S.W + w * 2) % (S.W + w * 2) - w, h = gy * (hh + ((i * 37) % 10) / 40); ctx.fillStyle = col; ctx.fillRect(x, gy - h, w, h); ctx.fillStyle = '#ffd20033'; for (let k = 0; k < 6; k++) ctx.fillRect(x + 12 + (k % 3) * 24, gy - h + 16 + (k / 3 | 0) * 30, 10, 10); }
    ctx.fillStyle = '#0a0320'; ctx.fillRect(0, gy, S.W, S.H - gy); ctx.strokeStyle = '#39ff88'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(S.W, gy); ctx.stroke();
    if (!G) return;
    const X = x => x * S.W, Y = y => gy - y * U;
    for (const o of G.obs) { const x = X(o.x);
      if (o.t === 'gap') { ctx.fillStyle = '#05010f'; ctx.fillRect(x - 0.025 * S.W, gy - 2, 0.05 * S.W, S.H); continue; }
      if (o.t === 'bar') { ctx.fillStyle = '#ff2bd6'; ctx.fillRect(x - 20, Y(0.2), 40, 8); ctx.fillRect(x - 20, Y(0.2), 4, Y(0.06) - Y(0.2)); ctx.fillRect(x + 16, Y(0.2), 4, Y(0.06) - Y(0.2)); glowDot(ctx, x, Y(0.2), 40, '#ff2bd6', 0.4); continue; }
      const hgt = o.t === 'double' ? 0.18 : 0.09; ctx.fillStyle = '#ff2a4d'; ctx.fillRect(x - 16, Y(hgt), 32, gy - Y(hgt)); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x - 16, Y(hgt), 32, gy - Y(hgt)); }
    for (const c of G.coins) { glowDot(ctx, X(c.x), Y(c.y + 0.03), 16, '#ffd200'); ctx.fillStyle = '#ffd200'; ctx.beginPath(); ctx.ellipse(X(c.x), Y(c.y + 0.03), 6 * Math.abs(Math.sin(t * 4 + c.x * 20)) + 1, 7, 0, 0, 7); ctx.fill(); }
    for (const w of G.pws) { const c = w.t === 'escudo' ? '#00f0ff' : '#ffd200'; glowDot(ctx, X(w.x), Y(w.y), 34, c); text(ctx, w.t === 'escudo' ? '🛡' : '🧲', X(w.x), Y(w.y), { size: 20, font: 'system-ui', weight: 400 }); }
    const px = X(0.2), py = Y(G.y), sl = G.slide > 0, lg = Math.sin(G.run) * 10;
    if (G.shield) { ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 3; ctx.globalAlpha = 0.5 + Math.sin(t * 8) * 0.2; ctx.beginPath(); ctx.arc(px, py - 32, 42, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    glowDot(ctx, px, py - 30, 50, '#39ff88', 0.4); ctx.strokeStyle = '#39ff88'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
    if (sl) { ctx.moveTo(px - 22, py - 8); ctx.lineTo(px + 18, py - 14); ctx.moveTo(px - 22, py - 8); ctx.lineTo(px - 34, py - 2); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px + 24, py - 18, 8, 0, 7); ctx.fill(); }
    else { ctx.moveTo(px, py - 22); ctx.lineTo(px - 2, py - 48); ctx.moveTo(px, py - 22); ctx.lineTo(px + lg, py); ctx.moveTo(px, py - 22); ctx.lineTo(px - lg, py); ctx.moveTo(px - 1, py - 42); ctx.lineTo(px + lg * 0.8 + 6, py - 30); ctx.moveTo(px - 1, py - 42); ctx.lineTo(px - lg * 0.8 - 6, py - 30); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - 2, py - 56, 8, 0, 7); ctx.fill(); }
    api.fx.draw(ctx);
  },
});
