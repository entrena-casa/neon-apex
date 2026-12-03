// Multijugador P2P (PeerJS): el anfitrión abre su mundo con un código; los demás entran y se sincronizan bloques, posiciones y chat.
const PREFIJO = 'neonmundo-v1-';
const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let C = null, peer = null, rol = null, host = null; const conns = new Map(); const otros = new Map();
let miId = '', miNombre = 'Jugador', cambiosRed = {}, relojPos = 0, relojHora = 0, relojMobs = 0;
// ganchos que rellena entes.js (monstruos sincronizados): estadoMobs(), mobs(lista), mobFuera(id), pegaMob(id, n, desde), boom(x, y, z)
export const ganchos = {};
export const miID = () => miId;
const diag = m => { try { window.neonDiag && neonDiag('mundo red: ' + m); } catch (e) {} };

export function iniciar(ctx) { C = ctx; try { const n = JSON.parse(localStorage.getItem('neon.cuenta') || 'null'); if (n && n.name) miNombre = n.name; else miNombre = localStorage.getItem('arcade.name')?.replace(/"/g, '') || 'Jugador' + Math.floor(Math.random() * 90 + 10); } catch (e) {} }
export const conectado = () => !!rol;
export const otrosJugadores = () => [...otros.values()].filter(o => o.dim === C.dim && o.pos);

function cargarPeer() {
  if (window.Peer) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../../comun/peerjs.min.js', import.meta.url).href; s.onload = res; s.onerror = () => rej(new Error('peerjs')); document.head.appendChild(s); });
}
const enviarA = (c, m) => { try { if (c.open) c.send(m); } catch (e) {} };
function difundir(m, excepto) { for (const [id, c] of conns) if (id !== excepto) enviarA(c, m); }
function mandar(m) { if (rol === 'host') difundir(m); else if (rol === 'cli' && host) enviarA(host, m); }

// ---------- anfitrión ----------
export async function abrirSala(estado) {
  if (rol === 'host') return codigoActual;
  try { await cargarPeer(); } catch (e) { diag('sin peerjs'); return null; }
  const codigo = Array.from({ length: 5 }, () => ALFA[Math.floor(Math.random() * ALFA.length)]).join('');
  return new Promise(res => {
    peer = new window.Peer(PREFIJO + codigo); let listo = false;
    peer.on('open', id => { miId = id; rol = 'host'; codigoActual = codigo; listo = true; res(codigo); });
    peer.on('connection', c => {
      c.on('open', async () => {
        conns.set(c.peer, c);
        const e = estado(); const ambos = { [C.dim]: C.cambiosActuales() };
        enviarA(c, { t: 'hola', info: { modo: e.modo, semilla: e.semilla, spawn: e.spawn, hora: C.hora, jefeVivo: e.jefeVivo, nombre: miNombre }, cambios: ambos });
        C.aviso('Se ha unido alguien a tu mundo');
      });
      c.on('data', d => alRecibir(d, c.peer));
      c.on('close', () => salio(c.peer)); c.on('error', () => salio(c.peer));
    });
    peer.on('error', e => { diag('host ' + e.type); if (!listo) res(null); });
    setTimeout(() => { if (!listo) res(null); }, 12000);
  });
}
let codigoActual = null;
function salio(id) { conns.delete(id); const o = otros.get(id); if (o) { C.escena.remove(o.obj); otros.delete(id); C.aviso((o.nombre || 'Alguien') + ' se ha ido'); difundir({ t: 'fuera', id }); } }

// ---------- invitado ----------
export async function unirse(codigo, estado) {
  codigo = (codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (codigo.length !== 5) { estado('El código tiene 5 letras.'); return null; }
  try { await cargarPeer(); } catch (e) { estado('No se pudo cargar la conexión. ¿Tienes internet?'); return null; }
  return new Promise(res => {
    peer = new window.Peer(); let hecho = false;
    const fallo = t => { if (hecho) return; hecho = true; estado(t); salir(); res(null); };
    peer.on('open', id => {
      miId = id; const c = peer.connect(PREFIJO + codigo, { reliable: true }); host = c;
      c.on('open', () => estado('Conectado. Recibiendo el mundo…'));
      c.on('data', d => { if (d.t === 'hola' && !hecho) { hecho = true; rol = 'cli'; cambiosRed = d.cambios || {}; estado(''); res(d.info); return; } alRecibir(d, 'host'); });
      c.on('close', () => { if (!hecho) fallo('La sala se ha cerrado.'); else { C.alCaer(); salir(); } });
      c.on('error', () => fallo('No se pudo conectar con la sala.'));
    });
    peer.on('error', e => fallo(e.type === 'peer-unavailable' ? 'No existe ninguna sala con ese código.' : 'Error de conexión (' + e.type + ').'));
    setTimeout(() => fallo('No responde. Revisa el código.'), 15000);
  });
}
export const cambiosDe = d => cambiosRed[d] || {};

export function salir() {
  try { for (const c of conns.values()) c.close(); if (host) host.close(); if (peer) peer.destroy(); } catch (e) {}
  conns.clear(); for (const o of otros.values()) C && C.escena.remove(o.obj); otros.clear(); peer = null; host = null; rol = null; codigoActual = null;
}

// ---------- mensajes ----------
function alRecibir(d, de) {
  if (rol === 'host' && de !== 'host') { d.id = d.id || de; if (d.t !== 'pega') difundir(d, de); }
  switch (d.t) {
    case 'pos': {
      if (d.id === miId) return;
      let o = otros.get(d.id); if (!o) { o = { id: d.id, obj: crearAvatar(d.n), objetivo: new C.THREE.Vector3(), pos: null, nombre: d.n }; otros.set(d.id, o); C.escena.add(o.obj); C.aviso((d.n || 'Alguien') + ' está en el mundo'); }
      o.objetivo.set(d.x, d.y, d.z); if (!o.pos) o.pos = o.objetivo.clone(); o.yaw = d.yaw; o.dim = d.d; o.obj.visible = d.d === C.dim; break;
    }
    case 'blq': guardarRed(d); C.ponerBloque(d.d, d.x, d.y, d.z, d.id); break;
    case 'chat': C.chat(d.n || '?', d.txt); break;
    case 'flecha': if (d.d === C.dim) C.flecha(d.o, d.v, d.s); break;
    case 'mobs': if (d.d === C.dim && ganchos.mobs) ganchos.mobs(d.l); break;
    case 'mobfuera': ganchos.mobFuera && ganchos.mobFuera(d.id); break;
    case 'pegamob': ganchos.pegaMob && ganchos.pegaMob(d.id, d.n, d.desde); break;
    case 'boom': if (d.d === C.dim && ganchos.boom) ganchos.boom(d.x, d.y, d.z); break;
    case 'pega': if (d.a === miId) C.dano(d.n, d.desde); else if (rol === 'host') { const c = conns.get(d.a); if (c) enviarA(c, d); } break;
    case 'jefe': C.jefe(); C.aviso('¡Han vencido al Leviatán!'); break;
    case 'hora': C.hora = d.h; break;
    case 'fuera': { const o = otros.get(d.id); if (o) { C.escena.remove(o.obj); otros.delete(d.id); } break; }
  }
}
function guardarRed(d) { const key = Math.floor(d.x / 16) + ',' + Math.floor(d.z / 16); const i = (d.x - Math.floor(d.x / 16) * 16) + (d.z - Math.floor(d.z / 16) * 16) * 16 + d.y * 256; cambiosRed[d.d] = cambiosRed[d.d] || {}; const arr = cambiosRed[d.d][key] = cambiosRed[d.d][key] || []; arr.push([i, d.id]); }
export function enviarBloque(dim, x, y, z, id) { if (!rol) return; const m = { t: 'blq', d: dim, x, y, z, id, n: miNombre }; if (rol === 'cli') guardarRed(m); mandar(m); }
export function enviarChat(txt) { mandar({ t: 'chat', n: miNombre, txt }); }
export function enviarFlecha(o, v, s) { if (!rol) return; const m = { t: 'flecha', d: C.dim, o: { x: o.x, y: o.y, z: o.z }, v: { x: v.x, y: v.y, z: v.z } }; if (s) m.s = s; mandar(m); }
export function enviarHora(h) { if (rol) mandar({ t: 'hora', h }); }
export function mobFuera(id) { if (rol) mandar({ t: 'mobfuera', id }); }
export function pegarMob(id, n, desde) { if (rol) mandar({ t: 'pegamob', id, n, desde: { x: desde.x, z: desde.z } }); }
export function enviarBoom(x, y, z) { if (rol) mandar({ t: 'boom', d: C.dim, x, y, z }); }
export function pegarA(id, n, desde) { mandar({ t: 'pega', a: id, n, desde: { x: desde.x, z: desde.z } }); }
export function enviarJefe() { mandar({ t: 'jefe' }); }
export function enviarDim() { relojPos = 0; }

export function tick(dt) {
  if (!rol) return;
  relojPos -= dt;
  if (relojPos <= 0) { relojPos = 0.1; const p = C.jug.pos; mandar({ t: 'pos', id: miId, n: miNombre, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +C.jug.yaw.toFixed(2), d: C.dim }); }
  relojMobs -= dt;
  if (relojMobs <= 0 && otros.size && ganchos.estadoMobs) { relojMobs = 0.1; const l = ganchos.estadoMobs(); if (l.length) mandar({ t: 'mobs', d: C.dim, l }); }
  if (rol === 'host') { relojHora -= dt; if (relojHora <= 0) { relojHora = 10; difundir({ t: 'hora', h: C.hora }); } }
  for (const o of otros.values()) if (o.pos) {
    const antes = o.pos.clone(); o.pos.lerp(o.objetivo, Math.min(1, dt * 10)); o.obj.position.copy(o.pos); o.obj.rotation.y = o.yaw || 0;
    const v = antes.distanceTo(o.pos) / Math.max(dt, 1e-3); o.fase = (o.fase || 0) + v * dt * 4;
    o.obj.patas.forEach((p, j) => p.rotation.x = Math.sin(o.fase + j * Math.PI) * Math.min(0.8, v * 0.2));
  }
}

function crearAvatar(nombre) {
  const T = C.THREE; const g = new T.Group();
  const m = c => new T.MeshLambertMaterial({ color: c });
  const caja = (w, h, d, c, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m(c)); b.position.set(x, y, z); return b; };
  const col = [0x20e3ff, 0xff2bd6, 0x39ff88, 0xffd84a][Math.abs([...(nombre || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0)) % 4];
  g.add(caja(0.5, 0.75, 0.28, col, 0, 1.12, 0), caja(0.5, 0.5, 0.5, 0xe0b090, 0, 1.75, 0), caja(0.52, 0.15, 0.52, 0x3a2a18, 0, 1.97, 0));
  g.add(caja(0.1, 0.06, 0.02, 0x111111, -0.12, 1.78, 0.26), caja(0.1, 0.06, 0.02, 0x111111, 0.12, 1.78, 0.26));
  const pata = (x, c) => { const p = new T.Group(); p.position.set(x, 0.75, 0); p.add(caja(0.24, 0.75, 0.24, c, 0, -0.375, 0)); return p; };
  g.patas = [pata(-0.13, 0x2a3a6a), pata(0.13, 0x2a3a6a)]; g.add(...g.patas);
  const brazo = (x) => { const p = new T.Group(); p.position.set(x, 1.48, 0); p.add(caja(0.22, 0.72, 0.22, col, 0, -0.36, 0)); return p; };
  g.add(brazo(-0.37), brazo(0.37));
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48; const x = cv.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 0, 256, 48); x.fillStyle = '#fff'; x.font = 'bold 30px system-ui'; x.textAlign = 'center'; x.fillText((nombre || 'Jugador').slice(0, 14), 128, 35);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), depthTest: false })); s.scale.set(1.6, 0.3, 1); s.position.y = 2.35; g.add(s);
  return g;
}
