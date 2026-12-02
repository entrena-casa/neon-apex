// TORRES NEÓN — defensa: coloca torres junto al camino, mejóralas y aguanta 20 oleadas.
import { game, text, bg, rrect, clamp, glowDot } from '../../comun/kit.js';
const GW = 16, GH = 9;
const MAPS = { valle: [[0, 2], [5, 2], [5, 6], [10, 6], [10, 1], [13, 1], [13, 7], [15, 7]], espiral: [[0, 1], [14, 1], [14, 7], [2, 7], [2, 4], [11, 4]] };
const TT = { laser: { n: 'LÁSER', c: '#00f0ff', cost: 40, rng: 2.3, rate: 0.35, dmg: 6 }, canon: { n: 'CAÑÓN', c: '#ff8a1a', cost: 70, rng: 2.6, rate: 1.1, dmg: 22, splash: 1 }, hielo: { n: 'HIELO', c: '#9d4dff', cost: 55, rng: 2, rate: 0.6, dmg: 2, slow: 0.5 } };
function pathCells(wp) { const cells = new Set(); for (let i = 0; i < wp.length - 1; i++) { let [x, y] = wp[i]; const [tx, ty] = wp[i + 1]; while (x !== tx || y !== ty) { cells.add(x + ',' + y); x += Math.sign(tx - x); y += Math.sign(ty - y); } cells.add(tx + ',' + ty); } return cells; }
function L(S) { const cs = Math.min(S.W * 0.98 / GW, (S.H - 110) / GH); return { cs, x: (S.W - cs * GW) / 2, y: 46 }; }
function spawnWave(G) { const n = 6 + G.wave * 2, hp = 18 * Math.pow(1.22, G.wave), boss = G.wave % 5 === 4; for (let i = 0; i < n; i++) G.queue.push({ hp: boss && i === n - 1 ? hp * 12 : hp, sp: (i % 4 === 3 ? 1.7 : 1) * (1 + G.wave * 0.03), boss: boss && i === n - 1, delay: i * 0.75 }); G.wave++; G.inWave = true; }
game({
  landscape: true,
  id: 'torres', title: ['TORRES ', 'NEÓN'], sub: 'COLOCA · MEJORA · DEFIENDE', acc: '#39ff88', song: { bpm: 112, root: 55, chords: [0, 3, -2, -4], minor: true }, animateEnd: false,
  modes: [{ id: 'valle', name: 'EL VALLE', desc: 'Camino largo en zigzag. Para empezar', col: '#39ff88' }, { id: 'espiral', name: 'LA ESPIRAL', desc: 'Camino corto: hay que colocar muy bien', col: '#ff2a4d' }],
  help: 'Elige torre abajo y haz clic junto al camino · clic en una torre para mejorarla · <kbd>ESPACIO</kbd> siguiente oleada', touchHelp: 'Elige torre abajo y toca junto al camino · toca una torre para mejorarla',
  start(m) { const wp = MAPS[m]; return { wp, path: pathCells(wp), towers: [], en: [], shots: [], queue: [], money: 120, lives: 20, wave: 0, inWave: false, sel: 'laser', t: 0, info: null }; },
  pointer: { down(px, py, e, api) { const G = api.G, S = api.S, l = L(S);
    const bw = Math.min(150, S.W / 4.3), by = S.H - 58; if (py > by) { const keys = [...Object.keys(TT), 'go']; const i = Math.floor((px - (S.W - bw * 4) / 2) / bw); if (i >= 0 && i < 4) { if (keys[i] === 'go') { if (!G.inWave) spawnWave(G); } else G.sel = keys[i]; api.sfx.play('click'); } return; }
    const x = Math.floor((px - l.x) / l.cs), y = Math.floor((py - l.y) / l.cs); if (x < 0 || y < 0 || x >= GW || y >= GH) return;
    const tw = G.towers.find(q => q.x === x && q.y === y);
    if (tw) { const cost = Math.round(TT[tw.k].cost * 0.8 * tw.lv); if (tw.lv < 4 && G.money >= cost) { G.money -= cost; tw.lv++; api.sfx.play('power'); api.fx.ring(l.x + (x + 0.5) * l.cs, l.y + (y + 0.5) * l.cs, TT[tw.k].c, 40); } else api.toast(tw.lv >= 4 ? 'Nivel máximo' : `Mejora: ${cost} 💰`); return; }
    if (G.path.has(x + ',' + y)) return; const T = TT[G.sel]; if (G.money < T.cost) { api.toast('Te faltan ' + (T.cost - G.money) + ' 💰'); return; }
    G.money -= T.cost; G.towers.push({ x, y, k: G.sel, lv: 1, cd: 0, a: 0 }); api.sfx.play('hit'); } },
  update(dt, api) {
    const G = api.G, S = api.S, l = L(S); G.t += dt;
    if (api.input.aHit() && !G.inWave) spawnWave(G);
    // salida de enemigos
    for (const q of G.queue) q.delay -= dt; while (G.queue.length && G.queue[0].delay <= 0) { const q = G.queue.shift(); G.en.push({ ...q, max: q.hp, seg: 0, f: 0, slow: 0 }); }
    for (let i = G.en.length - 1; i >= 0; i--) { const e = G.en[i]; e.slow -= dt; let move = e.sp * 1.6 * dt * (e.slow > 0 ? 0.5 : 1);
      while (move > 0 && e.seg < G.wp.length - 1) { const [ax, ay] = G.wp[e.seg], [bx, by] = G.wp[e.seg + 1], len = Math.hypot(bx - ax, by - ay); const rem = (1 - e.f) * len; if (move >= rem) { move -= rem; e.seg++; e.f = 0; } else { e.f += move / len; move = 0; } }
      const [ax, ay] = G.wp[e.seg], [bx, by] = G.wp[Math.min(e.seg + 1, G.wp.length - 1)]; e.x = ax + (bx - ax) * e.f; e.y = ay + (by - ay) * e.f;
      if (e.seg >= G.wp.length - 1) { G.en.splice(i, 1); G.lives -= e.boss ? 5 : 1; api.sfx.play('hurt'); if (G.lives <= 0) return api.end({ title: 'TE HAN INVADIDO', sub: `Aguantaste ${G.wave - 1} oleadas`, score: G.wave - 1 }); } }
    for (const tw of G.towers) { const T = TT[tw.k]; tw.cd -= dt; if (tw.cd > 0) continue; const rng = T.rng + (tw.lv - 1) * 0.3;
      let best = null; for (const e of G.en) { const d = Math.hypot(e.x - tw.x, e.y - tw.y); if (d <= rng && (!best || e.seg + e.f > best.seg + best.f)) best = e; }
      if (!best) continue; tw.cd = T.rate / (1 + (tw.lv - 1) * 0.25); tw.a = Math.atan2(best.y - tw.y, best.x - tw.x); const dmg = T.dmg * (1 + (tw.lv - 1) * 0.7);
      if (T.splash) { for (const e of G.en) if (Math.hypot(e.x - best.x, e.y - best.y) < T.splash) e.hp -= dmg; api.fx.emit(l.x + (best.x + 0.5) * l.cs, l.y + (best.y + 0.5) * l.cs, 16, T.c, 200, 0.4, 4); api.sfx.play('boom'); } else best.hp -= dmg;
      if (T.slow) best.slow = 1.5; G.shots.push({ x: tw.x, y: tw.y, tx: best.x, ty: best.y, c: T.c, life: 0.12 }); if (tw.k === 'laser') api.sfx.play('laser'); }
    for (let i = G.en.length - 1; i >= 0; i--) if (G.en[i].hp <= 0) { const e = G.en[i]; G.money += e.boss ? 60 : 6 + G.wave; api.fx.emit(l.x + (e.x + 0.5) * l.cs, l.y + (e.y + 0.5) * l.cs, e.boss ? 60 : 12, e.boss ? '#ff2a4d' : '#ff2bd6', 200, 0.5, 3); G.en.splice(i, 1); api.sfx.play('coin'); }
    G.shots = G.shots.filter(s => (s.life -= dt) > 0);
    if (G.inWave && !G.queue.length && !G.en.length) { G.inWave = false; G.money += 25 + G.wave * 5; if (G.wave >= 20) return api.end({ title: '¡VICTORIA!', sub: `20 oleadas con ${G.lives} vidas`, score: 20 + G.lives, win: true }); api.big('OLEADA SUPERADA', '#39ff88', 800); }
    api.hud(`<span style="color:#ff2a4d">♥ ${G.lives}</span> · 💰 ${G.money} · OLEADA ${G.wave}/20`);
  },
  draw(ctx, S, t, api) {
    ctx.fillStyle = '#05010f'; ctx.fillRect(0, 0, S.W, S.H); const G = api.G; if (!G) { bg(ctx, S, t, '#0f3a2a'); return; } const l = L(S), cs = l.cs;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const p = G.path.has(x + ',' + y); ctx.fillStyle = p ? '#1d0a45' : (x + y) % 2 ? '#0a1a14' : '#0c1f18'; ctx.fillRect(l.x + x * cs, l.y + y * cs, cs, cs); }
    ctx.strokeStyle = '#ff2bd655'; ctx.lineWidth = cs * 0.12; ctx.beginPath(); G.wp.forEach(([x, y], i) => i ? ctx.lineTo(l.x + (x + 0.5) * cs, l.y + (y + 0.5) * cs) : ctx.moveTo(l.x + (x + 0.5) * cs, l.y + (y + 0.5) * cs)); ctx.stroke();
    for (const tw of G.towers) { const T = TT[tw.k], cx = l.x + (tw.x + 0.5) * cs, cy = l.y + (tw.y + 0.5) * cs; glowDot(ctx, cx, cy, cs * 0.8, T.c, 0.35); ctx.fillStyle = '#05010f'; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.36, 0, 7); ctx.fill(); ctx.strokeStyle = T.c; ctx.lineWidth = 3; ctx.stroke();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(tw.a); ctx.fillStyle = T.c; ctx.fillRect(0, -cs * 0.07, cs * 0.42, cs * 0.14); ctx.restore(); for (let k = 0; k < tw.lv; k++) { ctx.fillStyle = '#ffd200'; ctx.fillRect(cx - cs * 0.3 + k * cs * 0.16, cy + cs * 0.3, cs * 0.1, cs * 0.08); } }
    for (const e of G.en) { const cx = l.x + (e.x + 0.5) * cs, cy = l.y + (e.y + 0.5) * cs, r = cs * (e.boss ? 0.38 : 0.22); glowDot(ctx, cx, cy, r * 2.4, e.slow > 0 ? '#9d4dff' : '#ff2bd6', 0.6); ctx.fillStyle = e.boss ? '#ff2a4d' : '#ff2bd6'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.fillStyle = '#39ff88'; ctx.fillRect(cx - r, cy - r - 7, 2 * r * Math.max(0, e.hp / e.max), 4); }
    for (const s of G.shots) { ctx.strokeStyle = s.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(l.x + (s.x + 0.5) * cs, l.y + (s.y + 0.5) * cs); ctx.lineTo(l.x + (s.tx + 0.5) * cs, l.y + (s.ty + 0.5) * cs); ctx.stroke(); }
    // barra de torres
    const bw = Math.min(150, S.W / 4.3), bx0 = (S.W - bw * 4) / 2, by = S.H - 58;
    [...Object.entries(TT), ['go', { n: G.inWave ? 'EN CURSO' : '▶ OLEADA', c: '#ffd200', cost: '' }]].forEach(([k, T], i) => { const x = bx0 + i * bw + 4, on = G.sel === k; ctx.fillStyle = on ? T.c + '44' : '#0d0524'; rrect(ctx, x, by, bw - 8, 50, 10); ctx.fill(); ctx.strokeStyle = T.c; ctx.lineWidth = on ? 3 : 1.5; ctx.stroke();
      text(ctx, T.n, x + (bw - 8) / 2, by + 18, { size: 12, color: T.c }); if (T.cost) text(ctx, T.cost + ' 💰', x + (bw - 8) / 2, by + 36, { size: 11, color: G.money >= T.cost ? '#fff' : '#ff2a4d', font: 'system-ui', weight: 700 }); });
    api.fx.draw(ctx);
  },
});
