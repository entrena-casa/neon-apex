// Mineclonia en Neon Arcade: menús, mundos, hostear, invitar y crear mundos.
import { C, esc, say, modal, ava } from '../comun/ui.js';
const $ = id => document.getElementById(id);

// fondo 3D (si falla WebGL, se queda el degradado)
let bg = { setTint() {} };
import('./fondo.js').then(m => { bg = m.fondo($('bg3d')); }).catch(() => {});

const MODES = {
  supervivencia: { n: 'SUPERVIVENCIA', ic: '🌲', c: '#39ff88', d: 'Recoge, fabrica, construye y sobrevive a la noche.' },
  creativo: { n: 'CREATIVO', ic: '🎨', c: '#00f0ff', d: 'Todos los bloques, volar y sin daño. Para construir a lo grande.' },
  hardcore: { n: 'HARDCORE', ic: '☠', c: '#ff2a4d', d: 'Dificultad máxima y UNA SOLA VIDA. Si mueres, pasas a espectador.' },
  extremo: { n: 'EXTREMO', ic: '🔥', c: '#ff8a1a', d: 'Difícil y pierdes todo el inventario al morir.' },
  pacifico: { n: 'PACÍFICO', ic: '🌸', c: '#ff2bd6', d: 'Sin monstruos. Para explorar y construir tranquilo.' },
};
const MAPS = {
  normal: { n: 'NORMAL', ic: '🏞', c: '#39ff88', d: 'Biomas, cuevas, montañas y océanos.' },
  plano: { n: 'PLANO', ic: '⬜', c: '#ffd200', d: 'Totalmente llano. Ideal en creativo.' },
  valles: { n: 'VALLES', ic: '🌄', c: '#00f0ff', d: 'Ríos y valles profundos.' },
  montanas: { n: 'MONTAÑAS', ic: '⛰', c: '#9d4dff', d: 'Montañas enormes y paisajes épicos.' },
};
const OPTS = [
  ['conservar', 'Conservar inventario al morir', 'No pierdes tus cosas'],
  ['monstruos', 'Monstruos', 'Zombis, esqueletos, creepers…'],
  ['fuego', 'Fuego y explosiones rompen bloques', 'Si lo quitas, nada destruye tus casas'],
  ['pvp', 'PvP (pegarse entre jugadores)', ''],
  ['ciclo', 'Ciclo de día y noche', 'Quitado: siempre de día'],
  ['tiempo', 'Lluvia, nieve y tormentas', ''],
  ['kit', 'Kit inicial', 'Herramientas de piedra, pan y antorchas al entrar'],
];
const DIFFS = [['pacifico', 'PACÍFICO', '#ff2bd6'], ['facil', 'FÁCIL', '#39ff88'], ['normal', 'NORMAL', '#ffd200'], ['dificil', 'DIFÍCIL', '#ff2a4d']];
const STATES = { apagado: ['APAGADO', ''], esperando: ['ESPERANDO SERVIDOR', 'mid'], encendiendo: ['ENCENDIENDO…', 'mid'], encendido: ['ENCENDIDO', 'on'], lleno: ['SERVIDOR LLENO', 'bad'], error: ['ERROR', 'bad'] };

// ---------- navegación con #hash (el botón atrás del móvil funciona) ----------
const SCREENS = ['menu', 'mundos', 'nuevo', 'invit', 'como'];
let current = '';
function go(s, push = true) {
  if (!SCREENS.includes(s)) s = 'menu';
  if (!C.logged() && s !== 'menu' && s !== 'como') s = 'menu';
  current = s;
  SCREENS.forEach(x => $('s-' + x).classList.toggle('hidden', x !== s));
  document.body.classList.toggle('inner', s !== 'menu');
  document.getElementById('muteBtn')?.classList.toggle('hidden', s !== 'menu');
  if (push && location.hash.slice(1) !== s) history.pushState(null, '', '#' + s);
  scrollTo(0, 0);
  bg.setTint({ menu: '#ff2bd6', mundos: '#39ff88', nuevo: '#00f0ff', invit: '#ffd200', como: '#9d4dff' }[s]);
  ({ menu: paintMenu, mundos: loadWorlds, nuevo: resetWizard, invit: loadInvites })[s]?.();
}
addEventListener('popstate', () => go(location.hash.slice(1), false));
addEventListener('hashchange', () => { if (location.hash.slice(1) !== current) go(location.hash.slice(1), false); });
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); go(b.dataset.go); } });

// ---------- menú ----------
function paintMenu() {
  const u = C.me();
  $('menuLogin').classList.toggle('hidden', !!u);
  $('menuBtns').classList.toggle('hidden', !u);
  $('who').innerHTML = u ? `${ava(u)}<span>${esc(u.name)}${u.admin ? ' 👑' : ''}</span> · <a href="#" id="bOut" style="color:var(--dim)">salir</a>` : '';
  const o = $('bOut'); if (o) o.onclick = async e => { e.preventDefault(); await C.logout(); paintMenu(); };
  if (u) C.refresh().then(d => { const n = d?.unread || 0; $('mInv').textContent = n; $('mInv').classList.toggle('hidden', !n); });
}
$('fLogin').onsubmit = async e => {
  e.preventDefault(); $('lErr').textContent = '';
  try { await C.login($('lName').value.trim(), $('lPass').value); say('¡Hola, ' + esc(C.me().name) + '! ⛏'); paintMenu(); }
  catch (er) { $('lErr').textContent = er.message; }
};

// ---------- dibujo pixel de cada mundo ----------
function hashStr(s) { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
function worldArt(cv, w) {
  const g = cv.getContext('2d'), W = cv.width = 96, H = cv.height = 36;
  let s = hashStr(w.name + w.id + (w.seed || '')); const r = () => (s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0) / 4294967296;
  const night = w.mode === 'hardcore' || w.mode === 'extremo';
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, night ? '#0a0418' : '#3a6aff'); sky.addColorStop(1, night ? '#5a0a2a' : '#a6d4ff');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  if (night) { g.fillStyle = '#fff'; for (let i = 0; i < 18; i++) g.fillRect(r() * W | 0, r() * H * 0.5 | 0, 1, 1); g.fillStyle = '#ffe9a6'; g.fillRect(74, 4, 6, 6); }
  else { g.fillStyle = '#fff6a0'; g.fillRect(76, 4, 7, 7); g.fillStyle = '#ffffffcc'; for (let i = 0; i < 3; i++) g.fillRect(r() * W | 0, 4 + r() * 8 | 0, 10 + r() * 8 | 0, 2); }
  const flat = w.opts?.mapa === 'plano', mtn = w.opts?.mapa === 'montanas';
  let hgt = 20 + r() * 6;
  const top = { supervivencia: '#4caf34', creativo: '#4caf34', pacifico: '#62c94a', hardcore: '#5a4a3a', extremo: '#6a4a2a' }[w.mode] || '#4caf34';
  for (let x = 0; x < W; x++) {
    if (!flat) hgt += (r() - 0.5) * (mtn ? 3 : 1.4); hgt = Math.max(mtn ? 8 : 14, Math.min(H - 4, hgt));
    const y = flat ? 24 : hgt | 0;
    g.fillStyle = y < 13 ? '#f4f6ff' : top; g.fillRect(x, y, 1, 1);
    g.fillStyle = '#8a5a32'; g.fillRect(x, y + 1, 1, 3);
    g.fillStyle = '#6d6d76'; g.fillRect(x, y + 4, 1, H);
    if (r() < 0.04) { g.fillStyle = ['#00f0ff', '#ff2bd6', '#ffd200'][r() * 3 | 0]; g.fillRect(x, y + 6 + (r() * 6 | 0), 1, 1); }
    if (!flat && r() < 0.06 && y > 14) { g.fillStyle = '#6b4424'; g.fillRect(x, y - 3, 1, 3); g.fillStyle = '#2f8f3a'; g.fillRect(x - 1, y - 6, 3, 3); }
  }
  if (w.mode === 'hardcore') { g.fillStyle = '#ff2a4d55'; g.fillRect(0, 0, W, H); }
}

// ---------- mundos ----------
let worlds = [], filter = 'all', poll = 0, server = null;
document.querySelector('.filters').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; document.querySelectorAll('.chipF').forEach(c => c.classList.toggle('on', c === b)); renderWorlds(); };

async function loadWorlds(silent) {
  if (!silent) $('wList').innerHTML = '<div class="empty"><div class="spin" style="margin:0 auto"></div></div>';
  try {
    [worlds, server] = await Promise.all([C.api.worlds(), fetch(C.API + '/server').then(r => r.json()).catch(() => null)]);
    renderServer(); renderWorlds();
  } catch (e) { $('wList').innerHTML = `<div class="empty err">${esc(e.message)}</div>`; }
  clearTimeout(poll);
  if (current === 'mundos') poll = setTimeout(() => loadWorlds(true), worlds.some(w => w.want && w.status !== 'encendido') ? 3000 : 10000);
}
function renderServer() {
  const s = server;
  $('srvBar').innerHTML = s?.online
    ? `<span class="dot on"></span><span><b>Servidor de mundos conectado</b> · ${esc(s.where || '')} · ${s.used}/${s.slots} mundos encendidos</span>`
    : `<span class="dot bad"></span><span><b>Servidor de mundos desconectado.</b> Puedes preparar tus mundos; se encenderán cuando vuelva.</span>`;
}
function renderWorlds() {
  const me = C.me();
  let list = worlds.filter(w => filter === 'all' || (filter === 'mine' && w.mine) || (filter === 'inv' && !w.mine) || (filter === 'on' && w.status === 'encendido'));
  const cards = list.map(w => {
    const m = MODES[w.mode] || MODES.supervivencia, [stTxt, stCls] = STATES[w.status] || STATES.apagado;
    const on = w.status === 'encendido', busy = w.want && !on;
    const people = [{ name: w.owner, color: w.ownerColor }, ...w.members];
    return `<article class="world" style="--c:${m.c}" data-id="${w.id}">
      <div class="art"><canvas data-art="${w.id}"></canvas><span class="mode badge" style="--c:${m.c}">${m.ic} ${m.n}</span><span class="state"><span class="dot ${stCls}"></span>${stTxt}</span></div>
      <div class="body">
        <h4>${esc(w.name)}</h4>
        <div class="meta"><span>👑 ${esc(w.owner)}${w.mine ? ' (tú)' : ''}</span><span>🗺 ${MAPS[w.opts?.mapa]?.n || 'NORMAL'}</span><span>⚔ ${(DIFFS.find(d => d[0] === w.opts?.dificultad) || DIFFS[2])[1]}</span>${on ? `<span style="color:var(--green)">🎮 ${w.players.length} jugando</span>` : ''}</div>
        <div class="people">${people.slice(0, 8).map(p => ava(p)).join('')}${people.length > 8 ? `<span class="muted">+${people.length - 8}</span>` : ''}<span class="muted" style="margin-left:8px;font-size:11px">${w.members.length} invitado${w.members.length === 1 ? '' : 's'}</span></div>
        ${w.progress?.length ? `<div class="prog" title="Progreso hacia el Ender Dragon (12 objetivos)">${w.progress.slice(0, 3).map((p, i) => `<div class="pr"><span class="pn">${['🥇', '🥈', '🥉'][i]} ${esc(p.name)}</span><span class="pb"><i style="width:${p.paso / 12 * 100}%"></i></span><span class="pv">${p.paso >= 12 ? '🐉' : p.paso + '/12'}</span></div>`).join('')}</div>` : ''}
        <div class="acts">
          ${on ? `<button class="mcbtn green wide" data-a="play">▶ JUGAR</button>` : busy ? `<button class="mcbtn gold wide" disabled>⏳ ${stTxt}</button>` : `<button class="mcbtn green wide" data-a="start">⚡ HOSTEAR</button>`}
          ${w.mine || me.admin ? `<button class="mcbtn cyan" data-a="invite">📩 INVITAR</button><button class="mcbtn" data-a="opts">⚙ AJUSTES</button>` : `<button class="mcbtn" data-a="people">👥 JUGADORES</button><button class="mcbtn red" data-a="leave">🚪 SALIR</button>`}
        </div>
        ${(w.mine || me.admin) && (w.want || on) ? `<div class="tools"><button class="mcbtn red sm" data-a="stop">⏻ APAGAR</button></div>` : ''}
      </div></article>`;
  });
  if (filter === 'all' || filter === 'mine') cards.push(`<div class="newCard" data-go="nuevo"><div><span>✚</span>NUEVO MUNDO</div></div>`);
  $('wList').innerHTML = cards.join('') || `<div class="empty"><div class="big2">🗺</div>Nada por aquí.</div>`;
  $('wList').querySelectorAll('[data-art]').forEach(cv => worldArt(cv, worlds.find(w => w.id == cv.dataset.art)));
}
$('wList').onclick = async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const w = worlds.find(x => x.id == b.closest('[data-id]').dataset.id); if (!w) return;
  const a = b.dataset.a;
  try {
    if (a === 'start') { b.disabled = true; await C.api.start(w.id); say(server?.online ? '⚡ Encendiendo «' + esc(w.name) + '»…' : '⏳ Se encenderá cuando el servidor de mundos esté conectado'); loadWorlds(true); }
    if (a === 'stop') { await C.api.stop(w.id); say('⏻ Apagando…'); loadWorlds(true); }
    if (a === 'play') playModal(w);
    if (a === 'invite') inviteModal(w);
    if (a === 'opts') optsModal(w);
    if (a === 'people') peopleModal(w);
    if (a === 'leave') confirmModal(`¿SALIR DE «${esc(w.name)}»?`, 'Ya no podrás entrar hasta que te vuelvan a invitar.', 'SALIR', async () => { await C.api.leave(w.id); loadWorlds(); });
  } catch (er) { say('⚠ ' + esc(er.message)); }
};

function playModal(w) {
  const [host, port] = String(w.host || '').split(':');
  const m = modal(`<h3>▶ JUGAR EN «${esc(w.name)}»</h3>
    <p class="muted">Abre <b>Luanti</b> → <b>Unirse a partida</b> y pon esto:</p>
    <div class="stack" style="margin:14px 0">
      <label class="f">DIRECCIÓN<div class="copy"><code>${esc(host)}</code><button class="mcbtn sm" data-cp="${esc(host)}">COPIAR</button></div></label>
      <label class="f">PUERTO<div class="copy"><code>${esc(port)}</code><button class="mcbtn sm" data-cp="${esc(port)}">COPIAR</button></div></label>
      <label class="f">NOMBRE<div class="copy"><code>${esc(C.me().name)}</code></div></label>
      <label class="f">CONTRASEÑA<div class="copy"><code>la de tu cuenta de Neon Arcade</code></div></label>
    </div>
    ${/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(host) ? '<p class="muted" style="font-size:12px">⚠ Esta dirección solo funciona en la misma wifi que el servidor.</p>' : ''}
    ${w.players.length ? `<p class="muted">Dentro ahora: ${w.players.map(p => esc(p.name || p)).join(', ')}</p>` : ''}
    <div class="row" style="margin-top:12px"><a class="mcbtn" href="#como" data-close>❓ AYUDA</a><button class="mcbtn green" data-close>VALE</button></div>`, { acc: 'var(--green)' });
  m.el.onclick = e => { const c = e.target.closest('[data-cp]'); if (c) { navigator.clipboard?.writeText(c.dataset.cp); say('📋 Copiado'); } };
}

async function inviteModal(w) {
  const m = modal(`<h3>📩 INVITAR A «${esc(w.name)}»</h3>
    <form id="ivF" class="row" style="flex-wrap:nowrap"><input class="in" id="ivN" placeholder="Nombre de usuario" autocapitalize="off" autocomplete="off" spellcheck="false"><button class="mcbtn green sm">INVITAR</button></form>
    <div class="err" id="ivE"></div>
    <div class="f" style="margin:10px 0 6px">TUS AMIGOS</div><div class="row" id="ivFr" style="justify-content:flex-start;gap:6px"><span class="muted">Cargando…</span></div>
    <div class="f" style="margin:16px 0 6px">INVITADOS</div><div id="ivL"></div>
    <div class="row" style="margin-top:12px"><button class="mcbtn" data-close>LISTO</button></div>`, { acc: 'var(--cyan)' });
  const q = s => m.el.querySelector(s);
  const paint = () => {
    q('#ivL').innerHTML = w.members.length ? w.members.map(p => `<div class="li">${ava(p)}<div class="grow"><div class="t">${esc(p.name)}</div></div><button class="mcbtn red sm" data-rm="${esc(p.name)}">QUITAR</button></div>`).join('') : '<p class="muted">Aún no has invitado a nadie.</p>';
  };
  const add = async name => {
    q('#ivE').textContent = '';
    try { await C.api.worldInvite(w.id, name); say('📩 ' + esc(name) + ' invitado'); const fresh = await C.api.worlds(); worlds = fresh; Object.assign(w, fresh.find(x => x.id === w.id)); paint(); renderWorlds(); }
    catch (er) { q('#ivE').textContent = er.message; }
  };
  q('#ivF').onsubmit = e => { e.preventDefault(); const n = q('#ivN').value.trim(); if (n) { add(n); q('#ivN').value = ''; } };
  m.el.addEventListener('click', async e => {
    const f = e.target.closest('[data-fr]'); if (f) add(f.dataset.fr);
    const r = e.target.closest('[data-rm]'); if (r) { await C.api.worldUninvite(w.id, r.dataset.rm).catch(() => {}); w.members = w.members.filter(p => p.name !== r.dataset.rm); paint(); renderWorlds(); }
  });
  paint();
  try { const fs = await C.api.friends(); q('#ivFr').innerHTML = fs.length ? fs.map(f => `<button class="mcbtn sm" style="--c:${esc(f.color)}" data-fr="${esc(f.name)}">${f.online ? '🟢 ' : ''}${esc(f.name)}</button>`).join('') : `<span class="muted">Añade amigos en <a href="../cuenta/#amigos">tu cuenta</a> para invitarlos con un toque.</span>`; } catch (e) {}
}

function peopleModal(w) {
  modal(`<h3>👥 JUGADORES DE «${esc(w.name)}»</h3><div class="li">${ava({ name: w.owner, color: w.ownerColor })}<div class="grow"><div class="t">${esc(w.owner)}</div><div class="s">dueño</div></div></div>${w.members.map(p => `<div class="li">${ava(p)}<div class="grow"><div class="t">${esc(p.name)}</div><div class="s">invitado</div></div></div>`).join('')}<div class="row" style="margin-top:12px"><button class="mcbtn" data-close>VALE</button></div>`);
}

function confirmModal(title, text, yes, fn) {
  const m = modal(`<h3 style="color:var(--red)">${title}</h3><p class="muted">${text}</p><div class="row" style="margin-top:14px"><button class="mcbtn red" id="cY">${yes}</button><button class="mcbtn" data-close>CANCELAR</button></div>`, { acc: 'var(--red)' });
  m.el.querySelector('#cY').onclick = async () => { try { await fn(); } catch (e) { say('⚠ ' + esc(e.message)); } m.close(); };
}

// ---------- reglas (se usan al crear y en ajustes) ----------
function optsHtml(o, mode) {
  return `<label class="f">DIFICULTAD</label><div class="segw" id="oDiff" style="margin:6px 0 10px">${DIFFS.map(([k, n, c]) => `<button type="button" data-v="${k}" style="--c:${c}" class="${o.dificultad === k ? 'on' : ''}" ${mode === 'hardcore' && k !== 'dificil' ? 'disabled' : ''}>${n}</button>`).join('')}</div>
    ${OPTS.map(([k, t, s]) => `<label class="sw"><span>${t}${s ? `<small>${s}</small>` : ''}</span><input type="checkbox" data-o="${k}" ${o[k] ? 'checked' : ''} ${(mode === 'hardcore' && k === 'conservar') || (mode === 'pacifico' && k === 'monstruos') ? 'disabled' : ''}></label>`).join('')}
    <label class="f" style="margin-top:12px">JUGADORES A LA VEZ: <b id="oMaxV" style="color:#fff">${o.maxj}</b><input type="range" min="2" max="16" value="${o.maxj}" id="oMax"></label>`;
}
function bindOpts(root, o) {
  root.querySelector('#oDiff').onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.disabled) return; o.dificultad = b.dataset.v; root.querySelectorAll('#oDiff button').forEach(x => x.classList.toggle('on', x === b)); };
  root.querySelectorAll('[data-o]').forEach(i => i.onchange = () => { o[i.dataset.o] = i.checked; });
  root.querySelector('#oMax').oninput = e => { o.maxj = +e.target.value; root.querySelector('#oMaxV').textContent = o.maxj; };
}
const defaults = mode => ({ dificultad: mode === 'pacifico' ? 'pacifico' : (mode === 'hardcore' || mode === 'extremo') ? 'dificil' : 'normal', mapa: 'normal', conservar: mode === 'creativo' || mode === 'pacifico', monstruos: mode !== 'pacifico', fuego: true, pvp: true, ciclo: true, tiempo: true, kit: mode === 'supervivencia' || mode === 'hardcore', maxj: 10 });

function optsModal(w) {
  const o = { ...defaults(w.mode), ...w.opts };
  const m = modal(`<h3>⚙ AJUSTES DE «${esc(w.name)}»</h3>
    <label class="f">NOMBRE<input class="in" id="oName" maxlength="30" value="${esc(w.name)}"></label>
    <p class="muted" style="font-size:12px;margin:8px 0">Modo: <b>${MODES[w.mode]?.n}</b> · Mapa: <b>${MAPS[w.opts?.mapa]?.n || 'NORMAL'}</b>${w.seed ? ` · Semilla: <b>${esc(w.seed)}</b>` : ''} (no se pueden cambiar)</p>
    <div id="oBox">${optsHtml(o, w.mode)}</div>
    ${w.want ? '<p class="muted" style="font-size:12px;margin-top:8px">⟳ Los cambios se aplican cuando no haya nadie dentro (el mundo se reinicia solo).</p>' : ''}
    <div class="err" id="oE"></div>
    <div class="row" style="margin-top:12px;justify-content:space-between"><button class="mcbtn red sm" id="oDel">🗑 BORRAR MUNDO</button><span class="row"><button class="mcbtn" data-close>CANCELAR</button><button class="mcbtn green" id="oSave">GUARDAR</button></span></div>`);
  bindOpts(m.el.querySelector('#oBox'), o);
  m.el.querySelector('#oSave').onclick = async () => {
    try { await C.call(`/worlds/${w.id}/opts`, { method: 'POST', body: { name: m.el.querySelector('#oName').value, opts: o } }); m.close(); say('✅ Guardado'); loadWorlds(true); }
    catch (er) { m.el.querySelector('#oE').textContent = er.message; }
  };
  m.el.querySelector('#oDel').onclick = () => { m.close(); confirmModal(`¿BORRAR «${esc(w.name)}»?`, 'Se borra para todos los invitados. No se puede deshacer.', 'BORRAR', async () => { await C.api.delWorld(w.id); say('🗑 Mundo borrado'); loadWorlds(); }); };
}

// ---------- asistente: nuevo mundo ----------
const NAMES1 = ['Reino', 'Isla', 'Valle', 'Imperio', 'Tierra', 'Ciudad', 'Bosque', 'Abismo', 'Cumbre', 'Fortaleza'];
const NAMES2 = ['Neón', 'Perdido', 'de Diamante', 'del Dragón', 'Infinito', 'Salvaje', 'de Lava', 'Helado', 'Secreto', 'Épico'];
let nw;
function tiles(el, defs, value, onPick) {
  el.innerHTML = Object.entries(defs).map(([k, d]) => `<button type="button" class="tile ${k === value ? 'on' : ''}" data-k="${k}" style="--c:${d.c}"><span class="ic">${d.ic}</span><b>${d.n}</b><span>${d.d}</span></button>`).join('');
  el.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; el.querySelectorAll('.tile').forEach(t => t.classList.toggle('on', t === b)); onPick(b.dataset.k); };
}
function resetWizard() {
  nw = { mode: 'supervivencia', opts: defaults('supervivencia') };
  $('nName').value = ''; $('nSeed').value = ''; $('nErr').textContent = '';
  const pickMode = k => { nw.mode = k; const map = nw.opts.mapa; nw.opts = { ...defaults(k), mapa: map }; $('nModeInfo').innerHTML = `${MODES[k].ic} ${MODES[k].d}`; $('nOpts').innerHTML = optsHtml(nw.opts, k); bindOpts($('nOpts'), nw.opts); bg.setTint(MODES[k].c); };
  tiles($('nMode'), MODES, nw.mode, pickMode);
  tiles($('nMap'), MAPS, 'normal', k => { nw.opts.mapa = k; });
  pickMode('supervivencia');
}
$('nRandName').onclick = () => { $('nName').value = NAMES1[Math.random() * 10 | 0] + ' ' + NAMES2[Math.random() * 10 | 0]; };
$('nRandSeed').onclick = () => { $('nSeed').value = String(Math.floor(Math.random() * 1e12)); };
$('fNew').onsubmit = async e => {
  e.preventDefault(); $('nErr').textContent = '';
  const name = $('nName').value.trim() || NAMES1[Math.random() * 10 | 0] + ' ' + NAMES2[Math.random() * 10 | 0];
  $('nGo').disabled = true;
  try {
    await C.call('/worlds', { method: 'POST', body: { name, mode: nw.mode, seed: $('nSeed').value.trim(), opts: nw.opts } });
    say(`✅ «${esc(name)}» creado. ¡Pulsa HOSTEAR para jugar!`, 3500); go('mundos');
  } catch (er) { $('nErr').textContent = er.message; }
  $('nGo').disabled = false;
};

// ---------- invitaciones ----------
async function loadInvites() {
  $('iList').innerHTML = '<div class="empty"><div class="spin" style="margin:0 auto"></div></div>';
  try {
    const l = await C.api.inbox();
    $('iList').innerHTML = l.length ? l.map(n => `<a class="li" href="${n.kind === 'mundo' ? '#mundos' : C.link(n)}" style="text-decoration:none;${n.seen ? 'opacity:.65' : ''}"><span style="font-size:24px">${{ mundo: '⛏', sala: '🎮', amigo: '👥' }[n.kind] || '📩'}</span><div class="grow"><div class="t" style="font-weight:400">${C.describe(n)}</div></div><span class="mcbtn sm">IR ▸</span></a>`).join('')
      : '<div class="empty"><div class="big2">📭</div>No tienes invitaciones.<br>Cuando un amigo te invite a su mundo, aparecerá aquí.</div>';
    if (l.some(n => !n.seen)) C.api.seen().catch(() => {});
  } catch (er) { $('iList').innerHTML = `<div class="err">${esc(er.message)}</div>`; }
}

C.onChange(() => { if (current === 'menu') paintMenu(); else if (!C.logged()) go('menu'); });
go(location.hash.slice(1) || 'menu', false);

// ---------- sonidos de los botones (como en el resto de Neon Arcade) ----------
let ac = null, muted = localStorage.getItem('arcade.mcMute') === '1';
function blip(f = 520, d = 0.07, type = 'square', v = 0.05) {
  if (muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, ac.currentTime); o.frequency.exponentialRampToValueAtTime(f * 1.5, ac.currentTime + d);
    g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  } catch (e) {}
}
document.addEventListener('pointerdown', e => { const b = e.target.closest('.mcbtn,.tile,.chipF,.newCard,.segw button'); if (b) blip(b.matches('.green,.xl') ? 660 : b.matches('.red') ? 300 : 520); });
const mb = document.createElement('button'); mb.className = 'mcbtn ghost sq'; mb.id = 'muteBtn'; mb.title = 'Sonido';
mb.style.cssText = 'position:fixed;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));z-index:30;min-height:40px;min-width:40px';
const paintMute = () => { mb.textContent = muted ? '🔇' : '🔊'; }; paintMute();
mb.onclick = () => { muted = !muted; localStorage.setItem('arcade.mcMute', muted ? '1' : '0'); paintMute(); blip(700); };
document.body.appendChild(mb); mb.classList.toggle('hidden', current !== 'menu');
