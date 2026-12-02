// AIR HOCKEY NEÓN — mazo contra mazo. A 7 goles. Contra la máquina o 2 jugadores en la misma pantalla.
import { game, text, bg, clamp, glowDot } from '../../comun/kit.js';
const R = 0.045, PR = 0.03, WIN = 7;
function F(S) { const vert = S.H > S.W; const w = vert ? Math.min(S.W * 0.94, S.H * 0.55) : Math.min(S.W * 0.94, S.H * 1.6); const h = vert ? Math.min(S.H * 0.88, w * 1.8) : Math.min(S.H * 0.84, w * 0.56); return { vert, x: (S.W - w) / 2, y: (S.H - h) / 2 + 10, w, h }; }
// coordenadas lógicas: campo 1 (largo) × 0.6 (ancho); jugador 1 en u<0.5
const toS = (f, u, v) => f.vert ? [f.x + v / 0.6 * f.w, f.y + (1 - u) * f.h] : [f.x + u * f.w, f.y + v / 0.6 * f.h];
const toL = (f, x, y) => f.vert ? [1 - (y - f.y) / f.h, (x - f.x) / f.w * 0.6] : [(x - f.x) / f.w, (y - f.y) / f.h * 0.6];
const fingers = new Map();
function reset(G, toward) { G.puck = { u: 0.5 + toward * 0.12, v: 0.3, vu: 0, vv: 0 }; G.wait = 0.6; }
game({
  id: 'hockey', title: ['AIR ', 'HOCKEY'], sub: 'A 7 GOLES', acc: '#ff2bd6', song: { bpm: 132, root: 52, chords: [0, 5, 3, 7], minor: true },
  modes: [{ id: 'cpu', name: 'VS MÁQUINA', col: '#00f0ff' }, { id: 'pro', name: 'VS MÁQUINA PRO', desc: 'Defiende y ataca de verdad', col: '#ff2a4d' }, { id: '2p', name: '2 JUGADORES', desc: 'Un dedo cada uno en su mitad (o ratón contra flechas)', col: '#ffd200' }],
  help: 'Mueve tu mazo con el ratón o <kbd>WASD</kbd> · jugador 2 con <kbd>FLECHAS</kbd>', touchHelp: 'Arrastra tu mazo con el dedo dentro de tu mitad',
  start(m) { const G = { m, p: [{ u: 0.12, v: 0.3, pu: 0.12, pv: 0.3 }, { u: 0.88, v: 0.3, pu: 0.88, pv: 0.3 }], s: [0, 0] }; reset(G, 1); return G; },
  pointer: { down(x, y, e, api) { const f = F(api.S), [u] = toL(f, x, y); fingers.set(e.pointerId, api.G.m === '2p' && u > 0.5 ? 1 : 0); this.move(x, y, e, api); },
    move(x, y, e, api) { const G = api.G; if (!G) return; let side = fingers.get(e.pointerId); if (side == null) { if (e.pointerType !== 'mouse') return; side = 0; } const f = F(api.S), [u, v] = toL(f, x, y); G.p[side].tu = u; G.p[side].tv = v; },
    up(x, y, e) { fingers.delete(e.pointerId); } },
  update(dt, api) {
    const G = api.G, I = api.input, D = I.down, P = G.p;
    const kb = (p, dx, dy) => { if (dx || dy) { p.tu = (p.tu ?? p.u) + dx * dt * 1.2; p.tv = (p.tv ?? p.v) + dy * dt * 1.2; } };
    kb(P[0], (D('KeyD') ? 1 : 0) - (D('KeyA') ? 1 : 0), (D('KeyS') ? 1 : 0) - (D('KeyW') ? 1 : 0));
    if (G.m === '2p') kb(P[1], (D('ArrowRight') ? 1 : 0) - (D('ArrowLeft') ? 1 : 0), (D('ArrowDown') ? 1 : 0) - (D('ArrowUp') ? 1 : 0));
    else { const pk = G.puck, pro = G.m === 'pro', home = { u: 0.9, v: clamp(pk.v, 0.15, 0.45) }; let tu, tv;
      if (pk.u > 0.5) { tu = pk.u + 0.04; tv = pk.v + (pro ? (pk.v - 0.3) * 0.15 : 0); if (pro && pk.vu > 0.2) { tu = home.u; tv = pk.v; } } else { tu = home.u; tv = pro ? pk.v : 0.3 + (pk.v - 0.3) * 0.5; }
      const sp = pro ? 1.5 : 0.8, du = tu - P[1].u, dv = tv - P[1].v, dd = Math.hypot(du, dv); if (dd > 0.001) { const s = Math.min(dd, sp * dt); P[1].tu = P[1].u + du / dd * s; P[1].tv = P[1].v + dv / dd * s; } }
    P.forEach((p, i) => { p.pu = p.u; p.pv = p.v; if (p.tu != null) { p.u = clamp(p.tu, i ? 0.5 + R : R, i ? 1 - R : 0.5 - R); p.v = clamp(p.tv, R, 0.6 - R); p.tu = p.u; p.tv = p.v; } p.vu = (p.u - p.pu) / dt; p.vv = (p.v - p.pv) / dt; });
    if (G.wait > 0) { G.wait -= dt; return; }
    const k = G.puck;
    for (let s = 0; s < 5; s++) { const d = dt / 5; k.u += k.vu * d; k.v += k.vv * d;
      if (k.v < PR) { k.v = PR; k.vv = Math.abs(k.vv); api.sfx.play('bounce'); } if (k.v > 0.6 - PR) { k.v = 0.6 - PR; k.vv = -Math.abs(k.vv); api.sfx.play('bounce'); }
      const inGoal = Math.abs(k.v - 0.3) < 0.1;
      if (!inGoal) { if (k.u < PR) { k.u = PR; k.vu = Math.abs(k.vu); api.sfx.play('bounce'); } if (k.u > 1 - PR) { k.u = 1 - PR; k.vu = -Math.abs(k.vu); api.sfx.play('bounce'); } }
      for (const p of P) { const du = k.u - p.u, dv = k.v - p.v, dd = Math.hypot(du, dv); if (dd < R + PR && dd > 0) { const nu = du / dd, nv = dv / dd; k.u = p.u + nu * (R + PR); k.v = p.v + nv * (R + PR); const rel = (k.vu - p.vu) * nu + (k.vv - p.vv) * nv; if (rel < 0) { k.vu -= 1.9 * rel * nu; k.vv -= 1.9 * rel * nv; api.sfx.play('hit'); const f = F(api.S); api.fx.emit(...toS(f, k.u, k.v), 10, '#fff', 200, 0.3, 3); } } } }
    const sp = Math.hypot(k.vu, k.vv); if (sp > 3) { k.vu *= 3 / sp; k.vv *= 3 / sp; } k.vu *= Math.exp(-0.25 * dt); k.vv *= Math.exp(-0.25 * dt);
    if (k.u < -0.02 || k.u > 1.02) { const w = k.u < 0 ? 1 : 0; G.s[w]++; api.sfx.play('goal'); const f = F(api.S); api.fx.emit(...toS(f, k.u < 0 ? 0 : 1, 0.3), 60, w ? '#ff2bd6' : '#00f0ff', 400, 0.9, 5); api.big('¡GOL!', w ? '#ff2bd6' : '#00f0ff', 700);
      if (G.s[w] >= WIN) { const you = w === 0; return api.end({ title: G.m === '2p' ? `¡GANA EL JUGADOR ${w + 1}!` : you ? '¡HAS GANADO!' : 'GANA LA MÁQUINA', sub: `${G.s[0]} - ${G.s[1]}`, score: G.m === '2p' || !you ? null : 100 - G.s[1] * 10, win: you || G.m === '2p' }); }
      reset(G, w ? -1 : 1); }
    api.hud(`<span style="color:#00f0ff">${G.s[0]}</span> · <span style="color:#ff2bd6">${G.s[1]}</span>`);
  },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#3a0a3a'); const G = api.G; if (!G) return; const f = F(S), sc = f.vert ? f.w / 0.6 : f.w;
    ctx.fillStyle = '#0a0424ee'; ctx.fillRect(f.x, f.y, f.w, f.h); ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 3; ctx.strokeRect(f.x, f.y, f.w, f.h);
    const line = (u1, v1, u2, v2, c) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(...toS(f, u1, v1)); ctx.lineTo(...toS(f, u2, v2)); ctx.stroke(); };
    ctx.lineWidth = 2; line(0.5, 0, 0.5, 0.6, '#ffffff33'); ctx.beginPath(); ctx.arc(...toS(f, 0.5, 0.3), 0.08 * sc, 0, 7); ctx.stroke();
    ctx.lineWidth = 8; ctx.shadowBlur = 16; ctx.shadowColor = '#00f0ff'; line(0, 0.2, 0, 0.4, '#00f0ff'); ctx.shadowColor = '#ff2bd6'; line(1, 0.2, 1, 0.4, '#ff2bd6'); ctx.shadowBlur = 0;
    G.p.forEach((p, i) => { const [x, y] = toS(f, p.u, p.v), c = i ? '#ff2bd6' : '#00f0ff'; glowDot(ctx, x, y, R * sc * 2.4, c, 0.6); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, R * sc, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, R * sc * 0.4, 0, 7); ctx.fill(); });
    const [px, py] = toS(f, G.puck.u, G.puck.v); glowDot(ctx, px, py, PR * sc * 3, '#ffd200'); ctx.fillStyle = '#ffd200'; ctx.beginPath(); ctx.arc(px, py, PR * sc, 0, 7); ctx.fill();
    api.fx.draw(ctx);
  },
});
