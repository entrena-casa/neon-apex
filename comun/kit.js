// Neon Arcade — base común para juegos: menú con modos, pausa, fin de partida con récord,
// entrada unificada (teclado, mando, táctil, ratón) y HUD. Cada juego solo aporta su lógica.
import { $, clamp, store, toast, big, setupCanvas, loop, down, hit, pad, touchControls, goFull, sfx, Particles, backButton, isTouch, usingTouch } from './lib.js';
export * from './lib.js';
import * as C from './cuentas.js';

export function game(cfg) {
  document.documentElement.style.setProperty('--acc', cfg.acc || '#00f0ff');
  const cv = document.createElement('canvas'); cv.className = 'game'; cv.id = 'c'; document.body.prepend(cv);
  const S = setupCanvas(cv), ctx = S.ctx, fx = new Particles(cfg.particles || 700);
  backButton();
  const ui = document.createElement('div');
  const [t1, t2] = cfg.title;
  ui.innerHTML = `
  <div class="overlay" id="menu"><h1 class="title">${t1}<span>${t2 || ''}</span></h1><p class="sub">${cfg.sub || ''}</p>
    <div class="kms" id="kModes"></div>
    ${cfg.help ? `<div class="hint keysonly">${cfg.help}</div>` : ''}${cfg.touchHelp ? `<div class="hint touchonly">${cfg.touchHelp}</div>` : ''}</div>
  <div class="overlay hidden" id="over"><h2 class="h" id="oT"></h2><p class="sub" id="oS"></p><div class="kbest" id="oB"></div><div class="krank" id="oR"></div>
    <div class="row"><button class="btn small" id="oMenu">MENÚ</button><button class="btn pink" id="oAgain">OTRA VEZ</button></div></div>
  <div class="overlay hidden" id="pause"><h2 class="h">PAUSA</h2><div class="col"><button class="btn" id="pRes">SEGUIR</button><button class="btn small" id="pRe">REINICIAR</button><button class="btn small" id="pMenu">MENÚ</button></div></div>
  <div class="khud hidden" id="kHud"></div><button class="kpause hidden" id="kPause" aria-label="Pausa">II</button><div class="krot" id="kRot"><div><b>📱</b>GIRA EL MÓVIL<br><small style="font-family:system-ui;letter-spacing:0;font-weight:400;color:#bbb">Este juego se ve mejor en horizontal</small></div></div>`;
  document.body.appendChild(ui);
  if (!document.getElementById('kitcss')) {
    const st = document.createElement('style'); st.id = 'kitcss';
    st.textContent = `.kms{display:flex;flex-direction:column;gap:10px;width:min(520px,94vw);margin:6px 0}
.kms button{display:flex;justify-content:space-between;align-items:center;gap:12px;text-align:left;padding:14px 16px;border-radius:14px;border:2px solid color-mix(in srgb,var(--c) 50%,#3b2a6a);background:var(--panel);color:#fff;font-weight:900;letter-spacing:2px;font-size:15px;transition:transform .12s,box-shadow .12s}
.kms button:hover,.kms button:focus-visible{transform:scale(1.03);box-shadow:0 0 20px var(--c);outline:none}
.kms button b{color:var(--c);text-shadow:0 0 10px var(--c)}.kms button small{display:block;font-family:system-ui,sans-serif;font-weight:400;letter-spacing:0;font-size:12px;color:var(--dim);margin-top:3px}
.kms button span{color:var(--gold);font-size:11px;letter-spacing:1px;white-space:nowrap}
.krank{width:min(420px,92vw);margin:-4px 0 16px;font-family:system-ui,sans-serif;font-size:13px;text-align:left}.krank:empty{display:none}.krank h4{font-family:Orbitron;font-size:11px;letter-spacing:3px;color:var(--acc);margin:0 0 6px;text-align:center}.krank .r{display:grid;grid-template-columns:28px 1fr auto;gap:8px;padding:5px 10px;border-radius:8px;background:#ffffff08;margin-bottom:3px}.krank .r.me{background:color-mix(in srgb,var(--acc) 25%,transparent);outline:1px solid var(--acc)}.krank .r b{color:var(--gold)}
.kbest{font-size:13px;letter-spacing:2px;color:var(--gold);margin:-6px 0 16px}
.khud{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:12;pointer-events:none;font-weight:900;font-size:clamp(12px,2.4vw,17px);letter-spacing:2px;text-align:center;text-shadow:0 0 10px var(--acc),0 2px 0 #000;white-space:nowrap}
@media (max-width:600px){.khud{top:58px;font-size:12px;letter-spacing:1px;white-space:normal;width:94vw}}
.krot{position:fixed;inset:0;z-index:60;display:none;place-items:center;text-align:center;background:#05010ff2;color:#fff;font-weight:900;letter-spacing:3px;padding:20px}.krot b{display:block;font-size:64px;animation:krot 1.6s ease-in-out infinite;color:var(--acc);text-shadow:0 0 20px var(--acc)}@keyframes krot{50%{transform:rotate(90deg)}}
.kpause{position:fixed;right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));z-index:31;width:44px;height:44px;border-radius:12px;border:1.5px solid #ffffff55;background:#0008;color:#fff;font-weight:900;font-size:14px}`;
    document.head.appendChild(st);
  }
  const touch = touchControls(cfg.touch || { left: 'none' });
  let G = null, mode = null, screen = 'menu', pauseKey = 0;
  const bestKey = m => `${cfg.id}.best.${m}`;
  const getBest = m => store.get(bestKey(m), null);
  function renderMenu() {
    const el = $('kModes'); el.innerHTML = '';
    for (const m of cfg.modes) {
      const b = document.createElement('button'); b.style.setProperty('--c', m.col || cfg.acc);
      const bs = getBest(m.id), locked = m.locked && m.locked();
      b.disabled = !!locked;
      b.innerHTML = `<div><b>${m.name}</b><small>${locked ? '🔒 ' + locked : m.desc || ''}</small></div><span>${bs != null ? (cfg.lowerIsBetter ? '⏱ ' : '★ ') + fmt(bs) : ''}</span>`;
      b.onclick = () => start(m.id); el.appendChild(b);
    }
  }
  const fmt = v => cfg.fmt ? cfg.fmt(v) : String(v);
  function show(id) {
    for (const s of ['menu', 'over', 'pause']) $(s).classList.toggle('hidden', s !== id);
    screen = id || 'play'; touch.show(!id); $('kHud').classList.toggle('hidden', !!id); $('kPause').classList.toggle('hidden', !!id);
  }
  function start(m) {
    sfx.ensure(); goFull(); mode = m; fx.p.length = 0; show(null);
    G = cfg.start(m, api) || {};
    if (cfg.song) sfx.music(typeof cfg.song === 'function' ? cfg.song(m) : cfg.song);
  }
  function end({ title = 'FIN', sub = '', score = null, win = false } = {}) {
    if (screen !== 'play') return;
    sfx.music(null); sfx.play(win ? 'win' : 'lose');
    let rec = '';
    if (score != null && (score > 0 || cfg.lowerIsBetter)) {
      const b = getBest(mode), better = b == null || (cfg.lowerIsBetter ? score < b : score > b);
      if (better && (!cfg.lowerIsBetter || win)) { store.set(bestKey(mode), score); rec = '¡NUEVO RÉCORD! ' + fmt(score); }
      else if (b != null) rec = 'Récord: ' + fmt(b);
    }
    $('oT').textContent = title; $('oS').textContent = sub; $('oB').textContent = rec; $('oR').innerHTML = '';
    if (C.logged() && cfg.online !== false) {
      const m = mode, lower = !!cfg.lowerIsBetter, ok = score != null && (score > 0 || lower) && (!lower || win);
      (ok ? C.call('/scores', { method: 'POST', body: { game: cfg.id, mode: m, score, lower } }) : Promise.resolve()).catch(() => {})
        .then(() => C.call(`/scores?game=${encodeURIComponent(cfg.id)}&mode=${encodeURIComponent(m)}&lower=${lower ? 1 : 0}`)).then(d => {
          if (!d || !d.top || !d.top.length || mode !== m) return; const me = C.me()?.name;
          $('oR').innerHTML = `<h4>🏆 RANKING ONLINE</h4>` + d.top.map((r, i) => `<div class="r${r.name === me ? ' me' : ''}"><b>${i + 1}</b><span style="color:${C.esc(r.color)}">${C.esc(r.name)}</span><span>${fmt(r.score)}</span></div>`).join('') + (d.pos > 10 ? `<div class="r me"><b>${d.pos}</b><span>Tú</span><span>${fmt(d.mine)}</span></div>` : '');
        }).catch(() => {});
    }
    screen = 'ending'; touch.show(false);
    setTimeout(() => { show('over'); renderMenu(); }, 650);
  }
  // entrada unificada
  const input = {
    get x() { let v = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0); const g = pad(); if (g && g.lx) v = g.lx; if (touch.la) v = touch.lx; return clamp(v, -1, 1); },
    get y() { let v = (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0); const g = pad(); if (g && g.ly) v = g.ly; if (touch.la) v = touch.ly; return clamp(v, -1, 1); },
    get rx() { return touch.ra ? touch.rx : (pad()?.rx || 0); }, get ry() { return touch.ra ? touch.ry : (pad()?.ry || 0); },
    a() { return down('Space', 'Enter') || !!touch.btn.a || !!pad()?.a || ptr.down && cfg.pointerIsA; },
    aHit() { let r = hit('Space', 'Enter') || touch.tapped('a'); const g = pad(); if (g) { if (g.a && !input._pa) r = true; input._pa = g.a; } return r; },
    b() { return down('ShiftLeft', 'ShiftRight', 'KeyX') || !!touch.btn.b || !!pad()?.b; },
    bHit() { let r = hit('ShiftLeft', 'ShiftRight', 'KeyX') || touch.tapped('b'); const g = pad(); if (g) { if (g.b && !input._pb) r = true; input._pb = g.b; } return r; },
    hit, down, touch,
  };
  // puntero (ratón y dedos) en coordenadas CSS del lienzo
  const ptr = { x: 0, y: 0, down: false };
  let sw = null;
  cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', e => { if (screen !== 'play') return; ptr.x = e.clientX; ptr.y = e.clientY; ptr.down = true; sw = { x: e.clientX, y: e.clientY, t: performance.now() }; cfg.pointer?.down?.(e.clientX, e.clientY, e, api); });
  addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; if (screen === 'play') cfg.pointer?.move?.(e.clientX, e.clientY, e, api); });
  addEventListener('pointerup', e => {
    if (!ptr.down) return; ptr.down = false; if (screen !== 'play') return;
    cfg.pointer?.up?.(e.clientX, e.clientY, e, api);
    if (sw && cfg.swipe) { const dx = e.clientX - sw.x, dy = e.clientY - sw.y; if (Math.hypot(dx, dy) > 30 && performance.now() - sw.t < 600) cfg.swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'), api); }
    sw = null;
  });
  let shakeA = 0;
  const vibe = ms => { try { if (isTouch && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
  const sfx2 = Object.create(sfx); sfx2.play = (n, ...a) => { if (n === 'boom') { shakeA = Math.max(shakeA, 7); vibe(40); } else if (n === 'hurt' || n === 'lose') { shakeA = Math.max(shakeA, 10); vibe([60, 40, 60]); } else if (n === 'goal' || n === 'win') vibe(30); return sfx.play(n, ...a); };
  const api = { S, ctx, fx, touch, input, ptr, end, sfx: sfx2, shake: a => { shakeA = Math.max(shakeA, a); }, vibe, big, toast, store, get mode() { return mode; }, get G() { return G; },
    hud(html) { $('kHud').innerHTML = html; }, best: getBest, usingTouch, isTouch };
  $('oMenu').onclick = () => { G = null; show('menu'); };
  $('oAgain').onclick = () => start(mode);
  const resume = () => { if (cfg.song) sfx.music(typeof cfg.song === 'function' ? cfg.song(mode) : cfg.song); show(null); };
  $('pRes').onclick = resume; $('pRe').onclick = () => start(mode); $('pMenu').onclick = () => { G = null; sfx.music(null); show('menu'); };
  $('kPause').onclick = () => { if (screen === 'play') { sfx.music(null); show('pause'); } };
  addEventListener('blur', () => { if (screen === 'play' && cfg.pauseOnBlur !== false) { sfx.music(null); show('pause'); } });
  const rotEl = $('kRot');
  loop((dt, t) => {
    const rot = !!cfg.landscape && screen === 'play' && isTouch && innerHeight > innerWidth * 1.1;
    if (rotEl.style.display !== (rot ? 'grid' : 'none')) rotEl.style.display = rot ? 'grid' : 'none';
    if (rot) { cfg.draw(ctx, S, t, api, screen); return; }
    if (screen === 'play' && hit('KeyP', 'Escape')) { sfx.music(null); show('pause'); }
    if ((screen === 'play' || (screen === 'ending' && cfg.animateEnd !== false)) && G) cfg.update(dt, api, t);
    fx.update(dt);
    shakeA *= Math.exp(-9 * dt); if (shakeA < 0.3) shakeA = 0;
    if (shakeA) { ctx.save(); ctx.translate((Math.random() - 0.5) * shakeA * 2, (Math.random() - 0.5) * shakeA * 2); }
    cfg.draw(ctx, S, t, api, screen);
    if (shakeA) ctx.restore();
  });
  renderMenu(); show('menu');
  if (location.hash === '#dbg') window.dbg = { api, start, get G() { return G; } };
  return api;
}

// utilidades de dibujo frecuentes
export function text(ctx, s, x, y, { size = 16, color = '#fff', align = 'center', font = 'Orbitron', weight = 900, glow = null, base = 'middle' } = {}) {
  ctx.save(); ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = base;
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size * 0.6; }
  ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore();
}
export function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
export function bg(ctx, S, t, col = '#2a0f5a') {
  ctx.fillStyle = '#05010f'; ctx.fillRect(0, 0, S.W, S.H);
  const hz = S.H * 0.62; ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = 1;
  for (let i = -16; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(S.W / 2 + i * 22, hz); ctx.lineTo(S.W / 2 + i * 240, S.H); ctx.stroke(); }
  for (let k = 0; k < 12; k++) { const z = ((k + t * 0.5) % 12) / 12, y = hz + (S.H - hz) * z * z; ctx.globalAlpha = z * 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S.W, y); ctx.stroke(); }
  ctx.restore();
}
