// Neon Arcade — cuentas: sesión, amigos, buzón de invitaciones y mundos de Mineclonia.
export const API = 'https://neon-cuentas.caperuzocarlitos.workers.dev';
// puente por Netlify por si la red bloquea workers.dev
export const BRIDGE = 'https://neon-arcade-l1t0s.netlify.app/api';
let ACTIVE = API;
export const SITE = new URL('../', import.meta.url).href; // raíz del arcade, valga el hosting que valga
const K = 'arcade.cuenta';

let session = null;
try { session = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { session = null; }

export const me = () => session && session.user;
export const logged = () => !!(session && session.token);

function save() { try { session ? localStorage.setItem(K, JSON.stringify(session)) : localStorage.removeItem(K); } catch (e) {} }

export async function call(path, { method = 'GET', body } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (session?.token) h.Authorization = 'Bearer ' + session.token;
  let r = null;
  let ends = /netlify\.app$/.test(location.hostname) ? [location.origin + '/api', API] : [API, BRIDGE];
  if (ends.includes(ACTIVE)) ends = [ACTIVE, ...ends.filter(x => x !== ACTIVE)];
  for (const base of ends) {
    try { r = await fetch(base + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); ACTIVE = base; break; }
    catch (e) { r = null; }
  }
  if (!r) throw new Error('Sin conexión con el servidor de cuentas. Mira tu conexión a internet.');
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/login') { session = null; save(); emit(); }
  if (!r.ok) throw new Error(d.error || 'Error ' + r.status);
  return d;
}

const subs = new Set();
export const onChange = f => { subs.add(f); return () => subs.delete(f); };
function emit() { subs.forEach(f => { try { f(me()); } catch (e) {} }); }

export async function login(name, pass) {
  const d = await call('/login', { method: 'POST', body: { name, pass } });
  session = { token: d.token, user: d.user }; save();
  try { localStorage.setItem('arcade.name', JSON.stringify(d.user.name.toUpperCase().slice(0, 14))); } catch (e) {}
  emit(); return d.user;
}
export async function logout() { try { await call('/logout', { method: 'POST' }); } catch (e) {} session = null; save(); emit(); }
export async function refresh() {
  if (!logged()) return null;
  try { const d = await call('/me'); session.user = d.user; save(); emit(); return d; } catch (e) { return null; }
}

export const api = {
  friends: () => call('/friends'),
  addFriend: name => call('/friends', { method: 'POST', body: { name } }),
  delFriend: name => call('/friends/' + encodeURIComponent(name), { method: 'DELETE' }),
  search: q => call('/players?q=' + encodeURIComponent(q)),
  inbox: () => call('/inbox'),
  seen: () => call('/inbox/seen', { method: 'POST' }),
  invite: (name, game, code, url) => call('/invite', { method: 'POST', body: { name, game, code, url } }),
  worlds: () => call('/worlds'),
  newWorld: (name, mode) => call('/worlds', { method: 'POST', body: { name, mode } }),
  delWorld: id => call('/worlds/' + id, { method: 'DELETE' }),
  start: id => call(`/worlds/${id}/start`, { method: 'POST' }),
  stop: id => call(`/worlds/${id}/stop`, { method: 'POST' }),
  worldInvite: (id, name) => call(`/worlds/${id}/invite`, { method: 'POST', body: { name } }),
  worldUninvite: (id, name) => call(`/worlds/${id}/invite/${encodeURIComponent(name)}`, { method: 'DELETE' }),
  leave: id => call(`/worlds/${id}/leave`, { method: 'POST' }),
  pass: (old, pass) => call('/me/pass', { method: 'POST', body: { old, pass } }),
  color: color => call('/me/color', { method: 'POST', body: { color } }),
  users: () => call('/admin/users'),
  newUser: (name, pass, admin) => call('/admin/users', { method: 'POST', body: { name, pass, admin } }),
  delUser: name => call('/admin/users/' + encodeURIComponent(name), { method: 'DELETE' }),
  setPass: (name, pass) => call('/admin/users/' + encodeURIComponent(name) + '/pass', { method: 'POST', body: { pass } }),
  toggleAdmin: name => call('/admin/users/' + encodeURIComponent(name) + '/admin', { method: 'POST' }),
  allWorlds: () => call('/admin/worlds'),
};

// texto de una notificación del buzón
export function describe(n) {
  const who = `<b style="color:${n.from_color || '#fff'}">${esc(n.from_name || '¿?')}</b>`;
  if (n.kind === 'amigo') return `${who} te ha añadido como amigo`;
  if (n.kind === 'mundo') return `${who} te invita a su mundo de Mineclonia «${esc(n.data.world)}»`;
  if (n.kind === 'sala') return `${who} te invita a ${esc(n.data.game)} · sala <b>${esc(n.data.code)}</b>`;
  return who;
}
export function link(n) {
  if (n.kind === 'mundo') return SITE + 'mineclonia/#mundos';
  if (n.kind === 'sala' && n.data.url && !/^[a-z]+:|^\/\//i.test(n.data.url)) return SITE + String(n.data.url).replace(/^\/+/, '');
  return SITE + 'cuenta/#amigos';
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Vigila el buzón y avisa de invitaciones nuevas mientras se juega
export function watchInbox(onNew, every = 25000) {
  let lastTs = Number(localStorage.getItem('arcade.inboxTs') || 0), first = true;
  const tick = async () => {
    if (!logged() || document.hidden) return;
    try {
      const list = await api.inbox();
      const fresh = list.filter(n => n.ts > lastTs && !n.seen);
      if (list[0]) { lastTs = Math.max(lastTs, list[0].ts); localStorage.setItem('arcade.inboxTs', lastTs); }
      if (!first || fresh.length) fresh.slice(0, 3).forEach(n => onNew(n, list));
      onNew(null, list);
      first = false;
    } catch (e) {}
  };
  tick(); return setInterval(tick, every);
}
