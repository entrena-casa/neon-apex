// NEON MUNDO — juego principal
import { U, THREE, escena, camara, render, iniciarMotor, ponerMalla, quitarMalla, quitarTodas, hayMalla, cieloHora, marco, grietas, ponerGrieta } from './motor.js';
import { B, BLOQ, OBJ, RECETAS, nombreDe, maxPila, icono, UV, texLienzo } from './bloques.js';
import { CS, H, MAR, PILARES, semilla as semillaGen, columna, islaDe, ISLA_CEL } from './gen.js';
import * as A from './almacen.js';
import { S, activarAudio, matDe } from './sonido.js';
import * as E from './entes.js';
import * as RED from './red.js';

const $ = id => document.getElementById(id);
const TACTIL = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1;
const diag = m => { try { window.neonDiag && neonDiag('mundo: ' + m); } catch (e) {} };
const ajustes = Object.assign({ dist: TACTIL ? 5 : 7, sens: 8, info: false }, JSON.parse(localStorage.getItem('mundo.ajustes') || '{}'));
const guardarAjustes = () => localStorage.setItem('mundo.ajustes', JSON.stringify(ajustes));

// ================= estado =================
let mundo = null;          // ficha guardada { id, nombre, modo, semilla, jug, hora, spawn, jefeVivo, cofres, fuego }
let modo = 'supervivencia', dif = 2; // 0 pacífico 1 fácil 2 normal 3 difícil
let DIM = 0, hora = 0.05, jugando = false, pausado = false, worker = null, invitado = false;
const datos = new Map(); const pedidos = new Set();
let cambios = new Map(); const sucios = new Set();
const k = (cx, cz) => cx + ',' + cz;

const jug = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, ancho: 0.6, alto: 1.8, vida: 20, hambre: 20, sat: 5, gasto: 0, aire: 15,
  suelo: false, enAgua: false, volando: false, caida: 0, muerto: false, agachado: false, corriendo: false, inv: new Array(36).fill(null), sel: 0, invul: 0, xp: 0 };

// ================= mundo =================
function get(x, y, z) {
  if (y < 0) return B.LECHO; if (y >= H) return 0;
  const cx = Math.floor(x / CS), cz = Math.floor(z / CS); const d = datos.get(k(cx, cz)); if (!d) return -1;
  return d[(x - cx * CS) + (z - cz * CS) * CS + y * 256];
}
const solido = (x, y, z) => { const id = get(x, y, z); return id === -1 ? true : BLOQ[id].solido; };
function setLejos(x, y, z, id) { const cx = Math.floor(x / CS), cz = Math.floor(z / CS), key = k(cx, cz); if (datos.get(key)) return set(x, y, z, id); const i = (x - cx * CS) + (z - cz * CS) * CS + y * 256; worker.postMessage({ t: 'set', x, y, z, id, antes: 0 }); if (!cambios.has(key)) cambios.set(key, new Map()); cambios.get(key).set(i, id); sucios.add(key); }
function set(x, y, z, id, remoto) {
  if (y < 0 || y >= H) return; const cx = Math.floor(x / CS), cz = Math.floor(z / CS), key = k(cx, cz); const d = datos.get(key); if (!d) return;
  const i = (x - cx * CS) + (z - cz * CS) * CS + y * 256; const antes = d[i]; if (antes === id) return;
  d[i] = id; worker.postMessage({ t: 'set', x, y, z, id, antes });
  if (!cambios.has(key)) cambios.set(key, new Map()); cambios.get(key).set(i, id); sucios.add(key);
  if (!remoto) RED.enviarBloque(DIM, x, y, z, id);
  avisarAgua(x, y, z);
}
// ================= agua que fluye =================
// fuente = B.AGUA (nivel 8); corriente = B.AGUA_F..+6 (nivel 1..7). Cada vecino baja un nivel; cae hacia abajo con nivel 7.
const nivelAgua = id => id === B.AGUA ? 8 : (id >= B.AGUA_F && id < B.AGUA_F + 7) ? id - B.AGUA_F + 1 : 0;
const esLiq = id => id > 0 && !!BLOQ[id]?.liquido;
const fluible = id => id === 0 || (id > 0 && BLOQ[id].cruz && !BLOQ[id].solido);
const H4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const colaAgua = new Set(); let relojAgua = 0;
function avisarAgua(x, y, z) { colaAgua.add(x + ',' + y + ',' + z); colaAgua.add(x + ',' + (y + 1) + ',' + z); colaAgua.add(x + ',' + (y - 1) + ',' + z); for (const [a, c] of H4) colaAgua.add((x + a) + ',' + y + ',' + (z + c)); }
function ponerAgua(x, y, z, nv) { const id = get(x, y, z); if (id === -1) return; if (id > 0 && BLOQ[id].cruz && modo !== 'creativo') { const sl = BLOQ[id].suelta; if (sl && typeof sl !== 'number' || sl > 0) E.soltar(sl, 1, x + 0.5, y + 0.5, z + 0.5); } set(x, y, z, nv >= 8 ? B.AGUA : nv <= 0 ? 0 : B.AGUA_F + nv - 1, true); }
function aguaEn(x, y, z) {
  const id = get(x, y, z); if (id === -1) return; let lv = nivelAgua(id);
  if (lv > 0 && lv < 8) { // corriente: ¿qué la alimenta?
    let quiero = nivelAgua(get(x, y + 1, z)) > 0 ? 7 : 0, fuentes = 0;
    for (const [a, c] of H4) { const v = nivelAgua(get(x + a, y, z + c)); if (v === 8) fuentes++; if (v > 1) { const deb = get(x + a, y - 1, z + c); if (deb !== -1 && !fluible(deb) && !(esLiq(deb) && deb !== B.AGUA)) quiero = Math.max(quiero, v - 1); } }
    const debajo = get(x, y - 1, z);
    if (fuentes >= 2 && (!fluible(debajo) && !esLiq(debajo) || debajo === B.AGUA)) quiero = 8; // dos fuentes al lado = fuente nueva
    if (quiero !== lv) { ponerAgua(x, y, z, quiero); lv = quiero; if (lv <= 0) return; }
  }
  if (lv <= 0) return;
  const debajo = get(x, y - 1, z); if (debajo === -1) return;
  if (fluible(debajo)) { if (y > 0) ponerAgua(x, y - 1, z, 7); return; }
  if (esLiq(debajo) && debajo !== B.AGUA && nivelAgua(debajo) < 7) { ponerAgua(x, y - 1, z, 7); return; }
  if (esLiq(debajo) && lv < 8) return;
  const nl = lv - 1; if (nl <= 0) return;
  for (const [a, c] of H4) { const v = get(x + a, y, z + c); if (v === -1) continue; if (fluible(v)) ponerAgua(x + a, y, z + c, nl); else { const nv = nivelAgua(v); if (nv > 0 && nv < nl) ponerAgua(x + a, y, z + c, nl); } }
}
function pasoAgua(dt) {
  relojAgua -= dt; if (relojAgua > 0 || !colaAgua.size) return; relojAgua = 0.3;
  const lista = [...colaAgua]; colaAgua.clear(); let n = 0;
  for (const key of lista) { if (++n > 500) { colaAgua.add(key); continue; } const [x, y, z] = key.split(',').map(Number); aguaEn(x, y, z); }
}
function superficie(x, z) { for (let y = H - 2; y > 0; y--) { const id = get(x, y, z); if (id === -1) return -1; if (id && BLOQ[id].solido) return y + 1; if (id && BLOQ[id].liquido) return -1; } return -1; }
function cueva(x, z, cerca) { for (let y = Math.floor(cerca) + 8; y > Math.max(2, cerca - 12); y--) if (!get(x, y, z) && !get(x, y + 1, z) && solido(x, y - 1, z) && !esLiq(get(x, y - 1, z)) && !cieloAbierto(x + 0.5, y + 2, z + 0.5)) return y; return -1; }
function cieloAbierto(x, y, z) { const bx = Math.floor(x), bz = Math.floor(z); for (let yy = Math.floor(y); yy < H; yy++) { const id = get(bx, yy, bz); if (id > 0 && !BLOQ[id].transp) return false; } return true; }

function iniciarWorker(cambiosDim) {
  if (worker) worker.terminate();
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onerror = e => { diag('worker error ' + (e.message || '')); aviso('Error del motor: ' + (e.message || 'worker')); };
  worker.onmessage = e => {
    const m = e.data;
    if (m.t === 'datos') datos.set(k(m.cx, m.cz), m.d);
    else if (m.t === 'malla') { pedidos.delete(k(m.cx, m.cz)); if (dentro(m.cx, m.cz, ajustes.dist + 1)) ponerMalla(m.cx, m.cz, m.op, m.ag); }
  };
  const obj = {}; for (const [key, mp] of cambiosDim) obj[key] = [...mp];
  worker.postMessage({ t: 'init', uv: UV, dim: DIM, semilla: mundo.semilla, cambios: obj });
}
const jcx = () => Math.floor(jug.pos.x / CS), jcz = () => Math.floor(jug.pos.z / CS);
const dentro = (cx, cz, r) => Math.max(Math.abs(cx - jcx()), Math.abs(cz - jcz())) <= r;
let relojCarga = 0;
function cargarAlrededor(dt) {
  relojCarga -= dt; if (relojCarga > 0) return; relojCarga = 0.2;
  const R = ajustes.dist, cx0 = jcx(), cz0 = jcz(); const lista = [];
  for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) { const cx = cx0 + dx, cz = cz0 + dz, key = k(cx, cz); if (!hayMalla(cx, cz) && !pedidos.has(key)) lista.push([cx, cz, dx * dx + dz * dz]); }
  if (pedidos.size < 6 && lista.length) { lista.sort((a, b) => a[2] - b[2]); const env = lista.slice(0, 6 - pedidos.size).map(([a, b]) => { pedidos.add(k(a, b)); return [a, b]; }); worker.postMessage({ t: 'pedir', lista: env }); }
  // descargar lejanos
  const fuera = [];
  for (const key of datos.keys()) { const [a, b] = key.split(',').map(Number); if (!dentro(a, b, R + 3)) { datos.delete(key); quitarMalla(a, b); fuera.push([a, b]); } }
  if (fuera.length) worker.postMessage({ t: 'quitar', lista: fuera });
  for (const key of pedidos) { const [a, b] = key.split(',').map(Number); if (!dentro(a, b, R + 2)) pedidos.delete(key); }
}

// ================= inventario =================
function dar(it, n, dur) {
  for (let pase = 0; pase < 2 && n > 0; pase++) for (let i = 0; i < 36 && n > 0; i++) {
    const s = jug.inv[i];
    if (pase === 0 && s && s.it === it && s.n < maxPila(it)) { const m = Math.min(n, maxPila(it) - s.n); s.n += m; n -= m; }
    if (pase === 1 && !s) { const m = Math.min(n, maxPila(it)); jug.inv[i] = { it, n: m }; if (OBJ[it] && OBJ[it].dur) jug.inv[i].dur = dur ?? OBJ[it].dur; n -= m; }
  }
  pintarBarra(); if (invAbierto) pintarInv();
  return n;
}
const cuantos = it => jug.inv.reduce((a, s) => a + (s && s.it === it ? s.n : 0), 0);
function quitar(it, n) { for (let i = 35; i >= 0 && n > 0; i--) { const s = jug.inv[i]; if (s && s.it === it) { const m = Math.min(n, s.n); s.n -= m; n -= m; if (!s.n) jug.inv[i] = null; } } pintarBarra(); }
const enMano = () => jug.inv[jug.sel];
function gastarMano(n = 1) { const s = enMano(); if (!s || modo === 'creativo') return; if (s.dur !== undefined) { s.dur -= n; if (s.dur <= 0) { jug.inv[jug.sel] = null; S.romper('madera'); aviso('Se ha roto: ' + nombreDe(s.it)); } } pintarBarra(); }

// ================= HUD =================
const imgCache = new Map(); const img = it => { const key = String(it); if (!imgCache.has(key)) imgCache.set(key, icono(it)); return imgCache.get(key); };
function htmlRanura(s, i, sel) {
  if (!s) return `<div class="ranura${sel ? ' sel' : ''}" data-i="${i}"></div>`;
  const dur = s.dur !== undefined && OBJ[s.it] ? `<u style="width:${Math.max(4, s.dur / OBJ[s.it].dur * 100)}%;background:${s.dur / OBJ[s.it].dur > 0.3 ? '#39ff88' : '#ff3b5c'}"></u>` : '';
  return `<div class="ranura${sel ? ' sel' : ''}" data-i="${i}" title="${nombreDe(s.it)}"><img src="${img(s.it)}" alt="">${s.n > 1 ? `<i>${s.n}</i>` : ''}${dur}</div>`;
}
let nombreT = 0;
function pintarBarra() {
  let h = ''; for (let i = 0; i < 9; i++) h += htmlRanura(jug.inv[i], i, i === jug.sel); $('barra').innerHTML = h;
  const s = enMano(); $('nombreObj').textContent = s ? nombreDe(s.it) : ''; $('nombreObj').style.opacity = 1; nombreT = 2;
}
// iconos pixel propios (9x8): corazón, comida y burbuja; dibujados aquí, sin imágenes de fuera
const PIX = (filas, pal) => { const c = document.createElement('canvas'); c.width = 9; c.height = 9; const g = c.getContext('2d'); filas.forEach((f, y) => [...f].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } })); return '<img src="' + c.toDataURL() + '">'; };
const FCOR = ['.XX...XX.', 'XrrX.XrrX', 'XrwrXrrrX', 'XrrrrrrrX', '.XrrrrrX.', '..XrrrX..', '...XrX...', '....X....'];
const FCOM = ['......XX.', '.....XbbX', '....XbbX.', '..XXmmX..', '.XmmmmX..', 'XmwmmX...', 'XmmmX....', '.XXX.....'];
const mitad = (f, a, b) => f.map(r => [...r].map((ch, x) => ch === a && x > 4 ? b : ch).join(''));
const ICO = {
  cor: PIX(FCOR, { X: '#1a0000', r: '#e01c1c', w: '#ffb0b0' }), corM: PIX(mitad(FCOR, 'r', 'd').map(r => r.replace(/w/g, 'w')), { X: '#1a0000', r: '#e01c1c', w: '#ffb0b0', d: '#3a1010' }),
  corV: PIX(FCOR.map(r => r.replace(/[rw]/g, 'd')), { X: '#111', d: '#3a1010' }),
  hard: PIX(FCOR, { X: '#1a001a', r: '#9b2bd6', w: '#e6b0ff' }), hardM: PIX(mitad(FCOR, 'r', 'd'), { X: '#1a001a', r: '#9b2bd6', w: '#e6b0ff', d: '#2a1035' }),
  com: PIX(FCOM, { X: '#2a1400', b: '#f2ead8', m: '#b8642a', w: '#e8a060' }), comM: PIX(FCOM.map(r => [...r].map((ch, x) => (ch === 'm' || ch === 'w') && x < 3 ? 'd' : ch).join('')), { X: '#2a1400', b: '#f2ead8', m: '#b8642a', w: '#e8a060', d: '#3a2612' }),
  comV: PIX(FCOM.map(r => r.replace(/[mwb]/g, 'd')), { X: '#111', d: '#3a2612' }),
  bur: PIX(['..XXX....', '.XwbbX...', 'XwbbbbX..', 'XbbbbbX..', 'XbbbbbX..', '.XbbbX...', '..XXX....'], { X: '#0a2a6a', b: '#3b8ef0', w: '#d8f0ff' }),
};
let vidaPrev = '';
function pintarVida() {
  const sup = modo !== 'creativo';
  $('barras').style.visibility = sup ? 'visible' : 'hidden'; $('xp').style.visibility = sup ? 'visible' : 'hidden';
  if (!sup) return;
  const v = Math.max(0, Math.ceil(jug.vida)), c = Math.max(0, Math.ceil(jug.hambre)), ai = jug.aire < 15 ? Math.max(0, Math.ceil(jug.aire / 1.5)) : -1, xp = jug.xp || 0;
  const clave = v + '|' + c + '|' + ai + '|' + xp + '|' + modo; if (clave === vidaPrev) return; vidaPrev = clave;
  const hc = modo === 'hardcore'; let a = '', b = '';
  for (let i = 0; i < 10; i++) a += v >= (i + 1) * 2 ? (hc ? ICO.hard : ICO.cor) : v === i * 2 + 1 ? (hc ? ICO.hardM : ICO.corM) : ICO.corV;
  for (let i = 9; i >= 0; i--) b += c >= (i + 1) * 2 ? ICO.com : c === i * 2 + 1 ? ICO.comM : ICO.comV;
  $('corazones').innerHTML = a; $('comida').innerHTML = b;
  $('burbujas').innerHTML = ai >= 0 ? ICO.bur.repeat(ai) : '';
  const nivel = Math.floor(xp / 7); $('xp').querySelector('b').style.width = (xp % 7) / 7 * 100 + '%'; $('xp').querySelector('span').textContent = nivel > 0 ? nivel : '';
}
function aviso(t) { const d = document.createElement('div'); d.textContent = t; $('avisos').appendChild(d); setTimeout(() => d.remove(), 3300); while ($('avisos').children.length > 4) $('avisos').firstChild.remove(); }
// barra: tocar = elegir; mantener 1,2 s = tirar el montón entero
let barraTm = null;
$('barra').addEventListener('pointerdown', e => { const r = e.target.closest('.ranura'); if (r) { const i = +r.dataset.i; jug.sel = i; pintarBarra(); e.stopPropagation(); clearTimeout(barraTm); barraTm = setTimeout(() => { const st = jug.inv[i]; if (!st || !jugando) return; const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camara.quaternion).multiplyScalar(4); E.soltar(st.it, st.n, camara.position.x, camara.position.y - 0.3, camara.position.z, d).edad = -1.5; jug.inv[i] = null; S.coger(); pintarBarra(); }, 1200); } });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('barra').addEventListener(ev, () => clearTimeout(barraTm)));

// ================= daño, vida, muerte =================
function dano(n, desde, empuje = 5) {
  if (jug.muerto || modo === 'creativo' || jug.invul > 0 || n <= 0) return;
  jug.vida -= n; jug.invul = 0.5; S.dano(); $('rojo').style.opacity = 1; setTimeout(() => $('rojo').style.opacity = 0, 250);
  if (desde) { const d = new THREE.Vector3(jug.pos.x - desde.x, 0, jug.pos.z - desde.z).normalize().multiplyScalar(empuje); jug.vel.x += d.x; jug.vel.z += d.z; jug.vel.y = Math.max(jug.vel.y, 5); }
  pintarVida(); if (jug.vida <= 0) morir();
}
function morir() {
  jug.muerto = true; jug.vida = 0; pintarVida(); soltarPuntero();
  if (modo !== 'hardcore') { for (let i = 0; i < 36; i++) { const s = jug.inv[i]; if (s) E.soltar(s.it, s.n, jug.pos.x, jug.pos.y + 1, jug.pos.z); jug.inv[i] = null; } pintarBarra(); }
  $('muerteTxt').textContent = modo === 'hardcore' ? 'HARDCORE: solo había una vida. Este mundo se borra para siempre.' : 'Tus cosas se han quedado donde caíste. ¡Corre a por ellas!';
  $('reaparecer').classList.toggle('oculto', modo === 'hardcore');
  $('muerte').classList.remove('oculto');
  if (modo === 'hardcore' && !invitado) { A.borrarMundo(mundo.id); mundo.borrado = true; }
}
$('reaparecer').onclick = async () => {
  $('muerte').classList.add('oculto'); jug.muerto = false; jug.vida = 20; jug.hambre = 20; jug.sat = 5; jug.aire = 15; jug.caida = 0; jug.vel.set(0, 0, 0);
  if (DIM !== 0) await cambiarDim(0); else ponerEnSpawn();
  pintarVida(); capturar();
};
$('muerteSalir').onclick = () => salirAlMenu();

// ================= jugador: física =================
const eje = { x: 0, z: 0 }, teclas = new Set();
let saltar = false, agachar = false;
function choca(x, y, z) {
  const hw = jug.ancho / 2, alto = jug.agachado ? 1.5 : jug.alto;
  for (let bx = Math.floor(x - hw); bx <= Math.floor(x + hw - 1e-4); bx++) for (let by = Math.floor(y); by <= Math.floor(y + alto - 1e-4); by++) for (let bz = Math.floor(z - hw); bz <= Math.floor(z + hw - 1e-4); bz++) if (solido(bx, by, bz)) { const id = get(bx, by, bz), al = id > 0 ? BLOQ[id].alto || 1 : 1; if (by + al > y + 1e-4) { topeChoque = by + al; return true; } }
  return false;
}
let topeChoque = 0;
let relojPaso = 0, relojCactus = 0;
function fisica(dt) {
  const creativo = modo === 'creativo';
  const cab = get(Math.floor(jug.pos.x), Math.floor(jug.pos.y + 1.6), Math.floor(jug.pos.z));
  const pies = get(Math.floor(jug.pos.x), Math.floor(jug.pos.y + 0.3), Math.floor(jug.pos.z));
  jug.enAgua = esLiq(pies) || esLiq(cab); jug.bajoAgua = esLiq(cab);
  jug.agachado = agachar && !jug.volando;
  const sy = Math.sin(jug.yaw), cy = Math.cos(jug.yaw);
  let ix = eje.x, iz = eje.z; const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
  const corre = jug.corriendo && iz < -0.3 && !jug.agachado && (jug.hambre > 6 || creativo);
  let vel = jug.volando ? (corre ? 21 : 10.9) : jug.agachado ? 1.3 : corre ? 5.6 : 4.3; if (jug.enAgua && !jug.volando) vel *= 0.55;
  const wx = (ix * cy + iz * sy) * vel, wz = (-ix * sy + iz * cy) * vel;
  const ctrl = jug.suelo || jug.volando || jug.enAgua ? 12 : 2.5;
  jug.vel.x += (wx - jug.vel.x) * Math.min(1, dt * ctrl); jug.vel.z += (wz - jug.vel.z) * Math.min(1, dt * ctrl);
  if (jug.volando) { jug.vel.y += (((saltar ? 1 : 0) - (agachar ? 1 : 0)) * 9 - jug.vel.y) * Math.min(1, dt * 10); }
  else if (jug.enAgua) { jug.vel.y -= 9 * dt; if (saltar) jug.vel.y = Math.min(jug.vel.y + 30 * dt, 3.6); jug.vel.y = Math.max(jug.vel.y, -3); jug.caida = 0; }
  else { jug.vel.y -= 28 * dt; jug.vel.y = Math.max(jug.vel.y, -78.4); if (saltar && jug.suelo) { jug.vel.y = 8.4; jug.gasto += corre ? 0.2 : 0.05; } }
  const antesY = jug.pos.y; const estabaSuelo = jug.suelo;
  // mover por ejes
  const p = jug.pos, v = jug.vel; const pasos = Math.ceil(Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) * dt / 0.35) || 1; const h = dt / pasos;
  jug.suelo = false;
  for (let s = 0; s < pasos; s++) {
    let ny = p.y + v.y * h;
    if (choca(p.x, ny, p.z)) { if (v.y < 0) { jug.suelo = true; const yy = topeChoque; ny = yy > p.y + 0.01 || choca(p.x, yy, p.z) ? p.y : yy; } else ny = p.y; v.y = 0; }
    p.y = ny;
    let nx = p.x + v.x * h; if (choca(nx, p.y, p.z)) { nx = p.x; v.x = 0; } else if (jug.agachado && estabaSuelo && !choca(nx, p.y - 0.6, p.z)) { nx = p.x; v.x = 0; } p.x = nx;
    let nz = p.z + v.z * h; if (choca(p.x, p.y, nz)) { nz = p.z; v.z = 0; } else if (jug.agachado && estabaSuelo && !choca(p.x, p.y - 0.6, nz)) { nz = p.z; v.z = 0; } p.z = nz;
  }
  if (jug.suelo && jug.volando && !creativo) jug.volando = false;
  // caída
  if (!jug.suelo && !jug.enAgua && !jug.volando && p.y < antesY) jug.caida += antesY - p.y;
  if (jug.suelo || jug.enAgua || jug.volando) { if (jug.caida > 3.4 && !jug.enAgua) dano(Math.floor(jug.caida - 3)); jug.caida = 0; }
  if (p.y < -30) { if (DIM === 1) dano(100); else { p.y = 130; } }
  // pasos
  const horiz = Math.hypot(v.x, v.z); relojPaso -= dt * horiz;
  if (jug.suelo && relojPaso < 0) { relojPaso = 1.9; S.paso(matDe(get(Math.floor(p.x), Math.floor(p.y - 0.1), Math.floor(p.z)))); }
  jug.gasto += horiz * dt * (corre ? 0.1 : 0); // andar no cansa; correr 0,1 por metro
  // cactus
  relojCactus -= dt; if (relojCactus < 0) { relojCactus = 0.5; for (const [ox, oz] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4], [0, 0]]) if (get(Math.floor(p.x + ox), Math.floor(p.y + 0.1), Math.floor(p.z + oz)) === B.CACTUS || get(Math.floor(p.x + ox), Math.floor(p.y - 0.1), Math.floor(p.z + oz)) === B.CACTUS) { dano(1); break; } }
  // portal
  if (pies === B.PORTAL && !portalCD) { portalCD = true; const r = Math.hypot(p.x, p.z); if (DIM === 1 && r > 60) usarPasarela(r); else cambiarDim(DIM === 0 ? 1 : 0); }
}
// pasarelas del Vacío: desde el anillo (radio 96, y 75) llevan a una isla a ~1100 bloques en la misma dirección, y vuelta
async function usarPasarela(r) {
  const p = jug.pos;
  if (r > 900) { const a = Math.atan2(p.z, p.x); await cambiarDim(1, false, [Math.floor(Math.cos(a) * 92) + 0.5, 76, Math.floor(Math.sin(a) * 92) + 0.5]); return; }
  const a = Math.atan2(p.z, p.x), tx = Math.cos(a) * 1100, tz = Math.sin(a) * 1100;
  let mejor = null, dm = 1e9; const cx = Math.floor(tx / ISLA_CEL), cz = Math.floor(tz / ISLA_CEL);
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const I = islaDe(cx + i, cz + j); if (!I || I.rad < 10) continue; const d = Math.hypot(I.x - tx, I.z - tz); if (d < dm) { dm = d; mejor = I; } }
  if (!mejor) { aviso('La pasarela no lleva a ningún sitio'); return; }
  await cambiarDim(1, false, [mejor.x + 0.5, mejor.top + 4, mejor.z + 0.5]);
  // pasarela de vuelta encima de la isla, a 3 bloques del sitio de llegada
  const gx = mejor.x + 3, gz = mejor.z, gy = mejor.top + 6;
  if (get(gx, gy, gz) !== B.PORTAL) { set(gx, gy, gz, B.PORTAL); set(gx, gy - 1, gz, B.LECHO); set(gx, gy + 1, gz, B.LECHO); for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { set(gx + ox, gy - 1, gz + oz, B.LECHO); set(gx + ox, gy + 1, gz + oz, B.LECHO); } }
}
let portalCD = false;

// ================= hambre, aire =================
let relojHambre = 0;
function metabolismo(dt) {
  if (modo === 'creativo' || jug.muerto) return;
  if (jug.bajoAgua) { jug.aire -= dt; if (jug.aire < 0) { jug.aire = 0.999; dano(2); } } else jug.aire = Math.min(15, jug.aire + dt * 4);
  if (modo === 'pacifico') { relojHambre += dt; if (relojHambre > 1.5) { relojHambre = 0; if (jug.vida < 20) { jug.vida++; } if (jug.hambre < 20) jug.hambre++; } pintarVida(); return; }
  // 4 de cansancio = 1 punto de hambre (primero se gasta la saturación)
  if (jug.gasto >= 4) { jug.gasto -= 4; if (jug.sat > 0) jug.sat = Math.max(0, jug.sat - 1); else jug.hambre = Math.max(0, jug.hambre - 1); }
  relojHambre += dt;
  if (relojHambre > 4) { relojHambre = 0;
    if (jug.hambre >= 18 && jug.vida < 20) { jug.vida = Math.min(20, jug.vida + 1); jug.gasto += 6; }
    else if (jug.hambre <= 0 && (dif === 3 || jug.vida > (dif === 1 ? 10 : 1))) dano(1);
  }
  pintarVida();
}

// ================= apuntar (rayo DDA) =================
function rayo(max, conAgua) {
  const o = camara.position, d = new THREE.Vector3(0, 0, -1).applyQuaternion(camara.quaternion);
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
  const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
  let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * tdx, ty = (sy > 0 ? y + 1 - o.y : o.y - y) * tdy, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * tdz;
  let n = [0, 0, 0], t = 0;
  while (t <= max) {
    const id = get(x, y, z);
    if (id > 0 && (conAgua ? id === B.AGUA : !BLOQ[id].liquido) && id !== B.PORTAL) return { x, y, z, n, id, t };
    if (conAgua && id > 0 && !BLOQ[id].liquido && id !== B.PORTAL) return null;
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; n = [-sx, 0, 0]; } else if (ty < tz) { y += sy; t = ty; ty += tdy; n = [0, -sy, 0]; } else { z += sz; t = tz; tz += tdz; n = [0, 0, -sz]; }
  }
  return null;
}
function mobApuntado(max) {
  const o = camara.position, d = new THREE.Vector3(0, 0, -1).applyQuaternion(camara.quaternion); let mejor = null, tm = max;
  const r = new THREE.Ray(o, d), caja = new THREE.Box3(), hitp = new THREE.Vector3();
  for (const e of E.entes) if (e.clase === 'mob' && !e.muerto) { caja.min.set(e.pos.x - e.ancho / 2 - 0.1, e.pos.y, e.pos.z - e.ancho / 2 - 0.1); caja.max.set(e.pos.x + e.ancho / 2 + 0.1, e.pos.y + e.alto, e.pos.z + e.ancho / 2 + 0.1); if (r.intersectBox(caja, hitp)) { const t = hitp.distanceTo(o); if (t < tm) { tm = t; mejor = e; } } }
  for (const p of RED.otrosJugadores()) { caja.min.set(p.pos.x - 0.4, p.pos.y, p.pos.z - 0.4); caja.max.set(p.pos.x + 0.4, p.pos.y + 1.8, p.pos.z + 0.4); if (r.intersectBox(caja, hitp)) { const t = hitp.distanceTo(o); if (t < tm) { tm = t; mejor = { jugadorRed: p }; } } }
  if (E.jefe) for (const s of E.jefe.segs) { const t = s.position.distanceTo(o); if (t < max + 2 && r.distanceToPoint(s.position) < 2) { if (t < tm + 2) { mejor = { jefe: true }; tm = t; } } }
  return mejor ? { e: mejor, t: tm } : null;
}

// ================= picar / poner / usar =================
let picando = false, objetivo = null, progreso = 0, cdGolpe = 0;
function tiempoRomper(id) {
  const b = BLOQ[id]; if (b.dureza < 0) return Infinity; if (modo === 'creativo') return 0.15; if (b.dureza === 0) return 0.05;
  const s = enMano(); const o = s && OBJ[s.it]; let vel = 1; const buena = o && o.herr === b.herr;
  if (buena) vel = o.vel; const puede = !b.nivel || (o && o.herr === 'pico' && o.nivel >= b.nivel);
  let t = b.dureza * (puede ? 1.5 : 5) / vel; if (jug.bajoAgua) t *= 5; if (!jug.suelo && !jug.volando && !jug.enAgua) t *= 5; // igual que el juego clásico
  return t;
}
function romperBloque(x, y, z, id) {
  const b = BLOQ[id]; S.romper(matDe(id)); E.chispas(x + 0.5, y + 0.5, z + 0.5, colorDe(id), 8, 3);
  if (id === B.NUCLEO) { romperNucleo(x, y, z); return; }
  set(x, y, z, 0);
  if (modo !== 'creativo') {
    const s = enMano(), o = s && OBJ[s.it]; const puede = !b.nivel || (o && o.herr === 'pico' && o.nivel >= b.nivel);
    if (puede) {
      let sl = b.suelta;
      if (sl === -1) { const r = Math.random(); sl = r < 0.06 ? 'manzana' : r < 0.1 ? 'palo' : 0; }
      if (b.prob && Math.random() > b.prob) sl = 0;
      if (sl) E.soltar(sl, sl === 'carbon' || sl === 'neonita' ? 1 + (Math.random() < 0.3 ? 1 : 0) : 1, x + 0.5, y + 0.5, z + 0.5);
    }
    if (o && o.herr) gastarMano(1);
    jug.gasto += 0.005;
    if (id === B.COFRE && mundo.cofres) { const c = mundo.cofres[x + ',' + y + ',' + z]; if (c) { for (const s2 of c) if (s2) E.soltar(s2.it, s2.n, x + 0.5, y + 0.5, z + 0.5); delete mundo.cofres[x + ',' + y + ',' + z]; } }
  }
  trasQuitar(x, y, z);
}
function trasQuitar(x, y, z) {
  // plantas sin suelo
  const arriba = get(x, y + 1, z); if (arriba > 0 && BLOQ[arriba].cruz) { set(x, y + 1, z, 0); const sl = BLOQ[arriba].suelta; if (modo !== 'creativo' && sl && (!BLOQ[arriba].prob || Math.random() < BLOQ[arriba].prob)) E.soltar(sl, 1, x + 0.5, y + 1.5, z + 0.5); }
  // arena y grava caen
  let yy = y + 1; while (BLOQ[get(x, yy, z)]?.cae) { const id = get(x, yy, z); let dst = yy; while (dst > 0 && (get(x, dst - 1, z) === 0 || esLiq(get(x, dst - 1, z)))) dst--; if (dst === yy) break; set(x, yy, z, 0); set(x, dst, z, id); yy++; }
  // el agua entra sola: la simulación de agua ya está avisada por set()
}
function romperNucleo(x, y, z) { set(x, y, z, 0); E.explotar(x + 0.5, y + 0.5, z + 0.5, 2, false); aviso('¡Núcleo destruido! Quedan ' + PILARES.filter(([px, pz, ph]) => get(px, ph + 2, pz) === B.NUCLEO).length); }
const colores = {}; function colorDe(id) { if (colores[id] !== undefined) return colores[id]; const im = new Image(); im.src = icono(id); const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); try { g.drawImage(im, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; colores[id] = (d[0] << 16) | (d[1] << 8) | d[2]; } catch (e) { colores[id] = 0x888888; } return colores[id] || 0x888888; }

function atacar(obj) {
  if (cdGolpe > 0) return;
  const s = enMano(), o = s && OBJ[s.it]; cdGolpe = (o && o.cd) || 0.25; const n = (o && o.dano) || 1; const crit = !jug.suelo && jug.vel.y < 0 ? 1.5 : 1;
  if (obj.jefe) { E.jefe && E.jefe.herir(n * crit); }
  else if (obj.jugadorRed) RED.pegarA(obj.jugadorRed.id, n * crit, jug.pos);
  else E.herirMob(obj, n * crit, jug.pos.x, jug.pos.z);
  if (o && o.herr) gastarMano(o.herr === 'espada' ? 1 : 2); jug.gasto += 0.1; balanceo = 1;
}
function usar() {
  if (jug.muerto) return;
  const s = enMano(), o = s && OBJ[s.it]; const r = rayo(modo === 'creativo' ? 6 : 5);
  const m = mobApuntado(3.5); if (m && (!r || m.t < r.t)) { atacar(m.e); return; }
  if (r) {
    if (r.id === B.MESA) { abrirInv('mesa'); return; }
    if (r.id === B.HORNO) { abrirInv('horno'); return; }
    if (r.id === B.CAMA && !jug.agachado) { dormir(r); return; }
    if (r.id === B.COFRE && !jug.agachado) { abrirInv('cofre', r.x + ',' + r.y + ',' + r.z); return; }
    if (s && s.it === 'ojo_vacio' && r.id === B.OBSIDIANA && DIM === 0) {
      if (get(r.x, r.y + 1, r.z) === 0 && get(r.x, r.y + 2, r.z) === 0) { set(r.x, r.y + 1, r.z, B.PORTAL); quitar('ojo_vacio', 1); S.portal(); aviso('¡Portal al Vacío abierto! Métete dentro.'); }
      else aviso('Deja dos bloques libres encima de la obsidiana'); return;
    }
  }
  if (s && s.it === 'cubo') { const ra = rayo(5, true); if (ra) { set(ra.x, ra.y, ra.z, 0); S.poner(0); if (modo !== 'creativo') { if (s.n > 1) { s.n--; dar('cubo_agua', 1); } else jug.inv[jug.sel] = { it: 'cubo_agua', n: 1 }; pintarBarra(); } } return; }
  if (s && s.it === 'cubo_agua') { if (r) { const x = r.x + r.n[0], y = r.y + r.n[1], z = r.z + r.n[2]; const ahi = get(x, y, z); if (ahi !== -1 && (fluible(ahi) || esLiq(ahi)) && y < H - 1) { ponerAgua(x, y, z, 8); S.poner(0); if (modo !== 'creativo') { jug.inv[jug.sel] = { it: 'cubo', n: 1 }; pintarBarra(); } } } return; }
  if (s && o && o.comida) { if ((jug.hambre < 20 || modo === 'pacifico') && !comiendo) { comiendo = { t: 1.6, sel: jug.sel, it: s.it, son: 0 }; } return; }
  if (s && s.it === 'arco') { if (modo === 'creativo' || cuantos('flecha')) { if (modo !== 'creativo') quitar('flecha', 1); const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camara.quaternion); E.disparar(camara.position.clone().addScaledVector(d, 0.6), d, 34, 'jug'); RED.enviarFlecha(camara.position, d); gastarMano(1); } else aviso('No tienes flechas'); return; }
  if (r && s && typeof s.it === 'number') {
    let x = r.x + r.n[0], y = r.y + r.n[1], z = r.z + r.n[2];
    if (BLOQ[r.id].cruz && r.id !== B.ANTORCHA) { x = r.x; y = r.y; z = r.z; }
    const ahi = get(x, y, z); if (ahi === -1 || (ahi && !BLOQ[ahi].liquido && !BLOQ[ahi].cruz) || y >= H - 1) return;
    const id = s.it, b = BLOQ[id];
    if (b.cruz && id !== B.ANTORCHA && ![B.CESPED, B.TIERRA, B.NIEVE].includes(get(x, y - 1, z))) return;
    if (b.solido) { // no meterse dentro del jugador ni de los seres
      const hw = jug.ancho / 2; if (x + 1 > jug.pos.x - hw && x < jug.pos.x + hw && z + 1 > jug.pos.z - hw && z < jug.pos.z + hw && y + 1 > jug.pos.y && y < jug.pos.y + jug.alto) return;
      for (const e of E.entes) if (e.clase === 'mob' && x + 1 > e.pos.x - e.ancho / 2 && x < e.pos.x + e.ancho / 2 && z + 1 > e.pos.z - e.ancho / 2 && z < e.pos.z + e.ancho / 2 && y + 1 > e.pos.y && y < e.pos.y + e.alto) return;
    }
    set(x, y, z, id); S.poner(matDe(id)); balanceo = 1;
    if (b.cae) trasQuitar(x, y - 1, z);
    if (modo !== 'creativo') quitar(id, 1);
  }
}
let balanceo = 0, fasePaso = 0, ampPaso = 0, comiendo = null;
// comer tarda 1,6 s; se cancela si cambias de casilla
function comerTick(dt) {
  if (!comiendo) return; const s = jug.inv[comiendo.sel];
  if (jug.sel !== comiendo.sel || !s || s.it !== comiendo.it || jug.muerto || invAbierto) { comiendo = null; return; }
  comiendo.t -= dt; comiendo.son -= dt; if (comiendo.son <= 0) { comiendo.son = 0.27; S.comer(); }
  jug.vel.x *= 0.7; jug.vel.z *= 0.7;
  if (comiendo.t <= 0) { const o = OBJ[s.it]; jug.hambre = Math.min(20, jug.hambre + o.comida); jug.sat = Math.min(jug.hambre, jug.sat + (o.sat ?? o.comida * 0.6)); quitar(s.it, 1); comiendo = null; pintarVida(); pintarBarra(); }
}
function picar(dt) {
  cdGolpe = Math.max(0, cdGolpe - dt);
  const r = rayo(modo === 'creativo' ? 6 : 5);
  if (r) { const al = BLOQ[r.id].alto || 1; marco.visible = true; marco.position.set(r.x + 0.5, r.y + al / 2, r.z + 0.5); marco.scale.y = al; grietas.scale.y = al; } else marco.visible = false;
  if (!picando || jug.muerto) { progreso = 0; objetivo = null; grietas.visible = false; return; }
  const m = mobApuntado(3.5); if (m && (!r || m.t < r.t)) { atacar(m.e); progreso = 0; grietas.visible = false; return; }
  if (!r) { progreso = 0; grietas.visible = false; return; }
  const key = r.x + ',' + r.y + ',' + r.z; if (objetivo !== key) { objetivo = key; progreso = 0; }
  if (modo === 'creativo' && cdGolpe > 0) return;
  const t = tiempoRomper(r.id); if (t === Infinity) return;
  progreso += dt; if (balanceo < 0.03) balanceo = 1;
  if (Math.floor(progreso / 0.25) !== Math.floor((progreso - dt) / 0.25)) S.golpe(matDe(r.id));
  grietas.visible = t > 0.2; grietas.position.copy(marco.position); ponerGrieta(Math.floor(progreso / t * 8));
  if (progreso >= t) { romperBloque(r.x, r.y, r.z, r.id); progreso = 0; objetivo = null; grietas.visible = false; if (modo === 'creativo') cdGolpe = 0.22; }
}

// ================= mano en primera persona =================
const manoG = new THREE.Group(); camara.add(manoG);
let manoMesh = null, manoIt = undefined;
// objeto plano 16×16 → pieza en 3D con 1 píxel de grosor (como en el juego clásico)
function extruir(lz) {
  const d = lz.getContext('2d').getImageData(0, 0, 16, 16).data, op = (x, y) => x >= 0 && x < 16 && y >= 0 && y < 16 && d[(y * 16 + x) * 4 + 3] > 128;
  const pos = [], col = [], c = new THREE.Color(), g = 1 / 16, zf = g / 2;
  const quad = (v, k) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]); col.push(c.r * k, c.g * k, c.b * k); } };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (op(x, y)) {
    const i = (y * 16 + x) * 4; c.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
    const x0 = x * g - 0.5, x1 = x0 + g, y1 = 0.5 - y * g, y0 = y1 - g;
    quad([[x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf]], 1);
    quad([[x1, y0, -zf], [x0, y0, -zf], [x0, y1, -zf], [x1, y1, -zf]], 0.78);
    if (!op(x - 1, y)) quad([[x0, y0, -zf], [x0, y0, zf], [x0, y1, zf], [x0, y1, -zf]], 0.7);
    if (!op(x + 1, y)) quad([[x1, y0, zf], [x1, y0, -zf], [x1, y1, -zf], [x1, y1, zf]], 0.7);
    if (!op(x, y - 1)) quad([[x0, y1, zf], [x1, y1, zf], [x1, y1, -zf], [x0, y1, -zf]], 0.9);
    if (!op(x, y + 1)) quad([[x0, y0, -zf], [x1, y0, -zf], [x1, y0, zf], [x0, y0, zf]], 0.6);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
}
let manoCambio = 0, brazoActual = null;
function pintarMano() {
  const s = enMano(); const it = s ? s.it : null; if (it === manoIt) return; if (manoIt !== undefined) manoCambio = 1; manoIt = it;
  if (manoMesh) { manoG.remove(manoMesh); manoMesh = null; }
  manoMesh = new THREE.Group();
  const lam = o => new THREE.MeshLambertMaterial(Object.assign(o.map ? { emissive: 0xffffff, emissiveMap: o.map, emissiveIntensity: 0.5 } : { emissive: new THREE.Color(o.color).multiplyScalar(0.5) }, o));
  // brazo que sale de la esquina de abajo a la derecha (piel + manga); siempre visible, sujetando lo que lleves
  const brazo = new THREE.Group();
  const piel = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.62), lam({ color: 0xd9a77a })); piel.position.z = -0.31;
  const manga = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.19, 0.3), lam({ color: 0x1fb8d6 })); manga.position.z = 0.02;
  brazo.add(piel, manga); manoMesh.add(brazo); brazoActual = brazo;
  if (it === null) { brazo.position.set(0.36, -0.42, -0.22); brazo.rotation.set(0.12, 0.32, 0.05); }
  else { brazo.position.set(0.56, -0.62, -0.1); brazo.rotation.set(0.32, 0.1, 0.05); }
  if (it !== null) {
    if (typeof it === 'number' && !BLOQ[it].cruz) {
      // bloque: cubito pequeño girado 45° encima de la mano
      const b = BLOQ[it], tx = n => { const t2 = new THREE.CanvasTexture(texLienzo(n)); t2.magFilter = t2.minFilter = THREE.NearestFilter; return t2; };
      const k = [1, 0.62, 1, 0.5, 0.81, 0.62];
      const caras = b.tex ? [1, 1, 0, 2, 1, 1].map((n, i) => new THREE.MeshBasicMaterial({ map: tx(b.tex[n] || b.tex[0]), color: new THREE.Color(k[i], k[i], k[i]), transparent: !!b.transp, alphaTest: 0.3 })) : new THREE.MeshBasicMaterial({ color: 0x888888 });
      const al = b.alto || 1, cubo = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2 * al, 0.2), caras);
      cubo.position.set(0.4, -0.3 + 0.1 * al, -0.68); cubo.rotation.set(0.1, 0.785, 0); manoMesh.add(cubo);
    } else {
      const n = typeof it === 'number' ? BLOQ[it].tex[0] : OBJ[it].tex;
      const pieza = extruir(texLienzo(n)), o = typeof it === 'string' ? OBJ[it] : null;
      const herr = o && (o.herr || o.arma);
      pieza.scale.setScalar(herr ? 0.42 : 0.28);
      if (herr) { pieza.position.set(0.44, -0.22, -0.7); pieza.rotation.set(0.05, -1.15, 0.38); }
      else { pieza.position.set(0.42, -0.27, -0.68); pieza.rotation.set(0, -0.75, 0.05); }
      manoMesh.add(pieza);
    }
  }
  manoMesh.traverse(m => { if (m.material) { (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { x.depthTest = false; x.depthWrite = false; x.transparent = true; }); let p = m, enBrazo = false; while (p) { if (p === brazoActual) enBrazo = true; p = p.parent; } m.renderOrder = enBrazo ? 50 : 51; } });
  manoG.add(manoMesh);
}

// ================= cámara =================
function camaraJug(dt) {
  const ojo = jug.agachado ? 1.45 : 1.62;
  camara.position.set(jug.pos.x, jug.pos.y + ojo, jug.pos.z);
  camara.rotation.set(jug.pitch, jug.yaw, 0, 'YXZ');
  const mov = Math.hypot(jug.vel.x, jug.vel.z); balanceo = Math.max(0, balanceo - dt * 4);
  // balanceo al andar (arco) y golpe (sube hacia el centro y baja)
  fasePaso += dt * Math.min(mov, 6) * 1.9; const k = jug.suelo && !jug.volando ? Math.min(1, mov / 4.3) : 0; ampPaso += (k - ampPaso) * Math.min(1, dt * 8);
  const sw = balanceo > 0 ? Math.sin((1 - balanceo) * Math.PI) : 0, sw2 = balanceo > 0 ? Math.sin(Math.sqrt(1 - balanceo) * Math.PI) : 0;
  manoCambio = Math.max(0, manoCambio - dt * 5);
  manoG.position.set(Math.sin(fasePaso) * 0.035 * ampPaso - sw2 * 0.16, -Math.abs(Math.cos(fasePaso)) * 0.03 * ampPaso + sw2 * 0.08 - sw * 0.06, -sw * 0.12);
  manoG.rotation.set(-sw * 0.75, sw2 * 0.45, sw * 0.25); manoG.position.y -= Math.sin(manoCambio * Math.PI / 2) * 0.35;
  if (comiendo) { manoG.position.x -= 0.22; manoG.position.y += 0.12 + Math.sin(performance.now() / 45) * 0.012; manoG.rotation.y += 0.5; }
}

// ================= entrada: teclado y ratón =================
let bloqueado = false;
const lienzo = $('c');
function capturar() { if (!TACTIL && jugando && !invAbierto && !pausado) lienzo.requestPointerLock?.(); }
function soltarPuntero() { if (document.pointerLockElement) document.exitPointerLock?.(); }
document.addEventListener('pointerlockchange', () => { bloqueado = document.pointerLockElement === lienzo; if (!bloqueado && jugando && !invAbierto && !jug.muerto && !TACTIL && !chatAbierto) abrirPausa(); });
lienzo.addEventListener('mousedown', e => { activarAudio(); if (TACTIL) return; if (!bloqueado) { capturar(); return; } if (e.button === 0) picando = true; if (e.button === 2) usar(); });
addEventListener('mouseup', e => { if (e.button === 0) picando = false; });
lienzo.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (!bloqueado) return; const s = ajustes.sens / 4000; jug.yaw -= e.movementX * s; jug.pitch = Math.max(-1.55, Math.min(1.55, jug.pitch - e.movementY * s)); });
addEventListener('wheel', e => { if (!bloqueado) return; jug.sel = (jug.sel + (e.deltaY > 0 ? 1 : 8)) % 9; pintarBarra(); });
let ultEspacio = 0, ultW = 0;
addEventListener('keydown', e => {
  if (chatAbierto || e.target.tagName === 'INPUT') return;
  if (!jugando) return; const c = e.code; teclas.add(c);
  if (c === 'Space') { if (modo === 'creativo' && !e.repeat) { const t = performance.now(); if (t - ultEspacio < 300) { jug.volando = !jug.volando; jug.vel.y = 0; } ultEspacio = t; } }
  if (c === 'KeyW' && !e.repeat) { const t = performance.now(); if (t - ultW < 280) jug.corriendo = true; ultW = t; }
  if (c === 'ControlLeft') jug.corriendo = true;
  if (c.startsWith('Digit')) { const n = +c.slice(5) - 1; if (n >= 0 && n < 9) { jug.sel = n; pintarBarra(); } }
  if (c === 'KeyE') { if (invAbierto) cerrarInv(); else abrirInv(null); }
  if (c === 'KeyQ' && bloqueado) tirarMano();
  if (c === 'KeyT' && RED.conectado() && bloqueado) { e.preventDefault(); abrirChat(); }
  if (c === 'F3') { e.preventDefault(); ajustes.info = !ajustes.info; guardarAjustes(); }
  if (c === 'Escape' && invAbierto) cerrarInv();
});
addEventListener('keyup', e => { teclas.delete(e.code); if (e.code === 'KeyW') jug.corriendo = jug.corriendo && teclas.has('ControlLeft'); });
function tecladoEje() {
  if (TACTIL && !teclas.size) return;
  eje.x = (teclas.has('KeyD') ? 1 : 0) - (teclas.has('KeyA') ? 1 : 0); eje.z = (teclas.has('KeyS') ? 1 : 0) - (teclas.has('KeyW') ? 1 : 0);
  saltar = teclas.has('Space'); agachar = teclas.has('ShiftLeft') || teclas.has('ShiftRight');
  if (!eje.z) jug.corriendo = jug.corriendo && teclas.has('ControlLeft');
}
function tirarMano() { const s = enMano(); if (!s) return; const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camara.quaternion).multiplyScalar(5); E.soltar(s.it, 1, camara.position.x, camara.position.y - 0.3, camara.position.z, d).edad = -1.5; if (s.dur === undefined) quitar(s.it, 1); else { jug.inv[jug.sel] = null; pintarBarra(); } }

// ================= entrada táctil =================
const dedos = new Map(); let joyId = null, joyX = 0, joyY = 0;
function tactilInicio(e) {
  activarAudio(); if (!jugando || invAbierto || pausado) return;
  for (const t of e.changedTouches) {
    if (t.target.closest && t.target.closest('.tb, #barra')) continue;
    if (t.clientX < innerWidth * 0.4 && joyId === null) { joyId = t.identifier; joyX = t.clientX; joyY = t.clientY; const j = $('joy'); j.style.display = 'block'; j.style.left = joyX + 'px'; j.style.top = joyY + 'px'; j.firstElementChild.style.transform = ''; }
    else dedos.set(t.identifier, { x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t0: performance.now(), mov: 0, pica: false });
  }
  e.preventDefault();
}
function tactilMueve(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) {
      let dx = t.clientX - joyX, dy = t.clientY - joyY; const l = Math.hypot(dx, dy), max = 50; if (l > max) { dx *= max / l; dy *= max / l; }
      eje.x = dx / max; eje.z = dy / max; jug.corriendo = l > max * 1.35;
      $('joy').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
    } else if (dedos.has(t.identifier)) {
      const d = dedos.get(t.identifier); const dx = t.clientX - d.x, dy = t.clientY - d.y; d.x = t.clientX; d.y = t.clientY; d.mov += Math.abs(dx) + Math.abs(dy);
      const s = ajustes.sens / 1400; jug.yaw -= dx * s; jug.pitch = Math.max(-1.55, Math.min(1.55, jug.pitch - dy * s));
    }
  }
  e.preventDefault();
}
function tactilFin(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) { joyId = null; eje.x = eje.z = 0; jug.corriendo = false; $('joy').style.display = 'none'; }
    else if (dedos.has(t.identifier)) { const d = dedos.get(t.identifier); dedos.delete(t.identifier); if (!d.pica && performance.now() - d.t0 < 260 && d.mov < 18) usar(); }
  }
  picando = [...dedos.values()].some(d => d.pica);
  e.preventDefault();
}
function tactilTick() { const ahora = performance.now(); for (const d of dedos.values()) if (!d.pica && ahora - d.t0 > 260 && (d.mov < 30 || ahora - d.t0 > 500)) d.pica = true; picando = [...dedos.values()].some(d => d.pica) || picandoTecla(); }
const picandoTecla = () => false;
lienzo.addEventListener('touchstart', tactilInicio, { passive: false });
lienzo.addEventListener('touchmove', tactilMueve, { passive: false });
lienzo.addEventListener('touchend', tactilFin, { passive: false });
lienzo.addEventListener('touchcancel', tactilFin, { passive: false });
const boton = (id, abajo, arriba) => { const b = $(id); b.addEventListener('touchstart', e => { e.preventDefault(); activarAudio(); b.classList.add('on'); abajo && abajo(); }, { passive: false }); b.addEventListener('touchend', e => { e.preventDefault(); b.classList.remove('on'); arriba && arriba(); }, { passive: false }); b.addEventListener('click', e => { if (!TACTIL) { abajo && abajo(); setTimeout(() => arriba && arriba(), 120); } }); };
let ultSalto = 0;
boton('tSaltar', () => { saltar = true; if (modo === 'creativo') { const t = performance.now(); if (t - ultSalto < 300) { jug.volando = !jug.volando; jug.vel.y = 0; $('tVolar').classList.toggle('on', jug.volando); } ultSalto = t; } }, () => saltar = false);
boton('tAgachar', () => agachar = true, () => agachar = false);
boton('tVolar', () => { jug.volando = !jug.volando; jug.vel.y = 0; setTimeout(() => $('tVolar').classList.toggle('on', jug.volando), 0); });
boton('tInv', () => abrirInv(null));
boton('tPausa', () => abrirPausa());
boton('tChat', () => abrirChat());

// ================= inventario y fabricación =================
let invAbierto = false, sitio = null, cofreKey = null, elegido = -1, pestana = 'fab';
function cerca(id, r = 4) { const bx = Math.floor(jug.pos.x), by = Math.floor(jug.pos.y), bz = Math.floor(jug.pos.z); for (let x = -r; x <= r; x++) for (let y = -2; y <= 3; y++) for (let z = -r; z <= r; z++) if (get(bx + x, by + y, bz + z) === id) return true; return false; }
function abrirInv(s, ck) {
  if (jug.muerto) return; invAbierto = true; soltarPuntero(); picando = false; eje.x = eje.z = 0; saltar = agachar = false;
  sitio = s || (cerca(B.HORNO) ? 'horno' : cerca(B.MESA) ? 'mesa' : null); cofreKey = s === 'cofre' ? ck : null; elegido = -1;
  if (sitio === 'cofre') { mundo.cofres = mundo.cofres || {}; if (!mundo.cofres[ck]) mundo.cofres[ck] = new Array(27).fill(null); pestana = 'cofre'; } else if (pestana === 'cofre') pestana = 'fab';
  if (modo === 'creativo' && pestana === 'fab' && !s) pestana = 'crea';
  $('pestCrea').classList.toggle('oculto', modo !== 'creativo'); $('pestCofre').classList.toggle('oculto', sitio !== 'cofre');
  $('inv').classList.remove('oculto'); pintarInv();
}
function cerrarInv() { devolverRejilla(); invAbierto = false; $('inv').classList.add('oculto'); if (elegido >= 0) elegido = -1; pintarBarra(); capturar(); }
$('cerrarInv').onclick = cerrarInv;
$('pestanas').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !b.dataset.p) return; pestana = b.dataset.p; pintarInv(); });
function combustible() { return cuantos('carbon') * 8 + cuantos(B.TRONCO) * 3 + cuantos(B.TABLONES) * 1; }
function puedeHacer(rc) { const [, , ing, sit] = rc; if (sit === 'mesa' && sitio !== 'mesa' && sitio !== 'horno' && !cerca(B.MESA)) return false; if (sit === 'horno' && sitio !== 'horno' && !cerca(B.HORNO)) return false; for (const it in ing) { const id = isNaN(it) ? it : +it; if (cuantos(id) < ing[it]) return false; } if (sit === 'horno' && (mundo.fuego || 0) <= 0 && combustible() <= 0 && modo !== 'creativo') return false; return true; }
// el horno tarda 10 s por pieza, como en el juego clásico; sigue cociendo aunque cierres el inventario
const colaHorno = []; let relojHornoInv = 0;
function hornoTick(dt) {
  if (!colaHorno.length) return; const j = colaHorno[0]; j.t -= dt;
  if (j.t <= 0) { colaHorno.shift(); const sobra = dar(j.res, j.cant); if (sobra) E.soltar(j.res, sobra, jug.pos.x, jug.pos.y + 1, jug.pos.z); S.coger(); aviso('Listo del horno: ' + nombreDe(j.res)); pintarBarra(); if (invAbierto) pintarInv(); }
  relojHornoInv -= dt; if (invAbierto && pestana === 'fab' && relojHornoInv < 0) { relojHornoInv = 0.5; const el = $('sitioFab'); if (el) { const q = el.querySelector('.horno'); const txt = colaHorno.length ? ` · cociendo ${nombreDe(colaHorno[0].res)} ${Math.ceil(colaHorno[0].t)} s${colaHorno.length > 1 ? ' (+' + (colaHorno.length - 1) + ')' : ''}` : ''; if (q) q.textContent = txt; else el.insertAdjacentHTML('beforeend', '<span class="horno">' + txt + '</span>'); } }
}
function fabricar(n) {
  const rc = RECETAS[n]; if (!puedeHacer(rc)) { S.dano(); return; }
  const [res, cant, ing, sit] = rc;
  if (sit === 'horno') { if ((mundo.fuego || 0) <= 0) { if (cuantos('carbon')) { quitar('carbon', 1); mundo.fuego = 8; } else if (cuantos(B.TRONCO)) { quitar(B.TRONCO, 1); mundo.fuego = 3; } else { quitar(B.TABLONES, 1); mundo.fuego = 1; } } mundo.fuego--; }
  for (const it in ing) quitar(isNaN(it) ? it : +it, ing[it]);
  if (sit === 'horno' && modo !== 'creativo') { colaHorno.push({ res, cant, t: 10 }); aviso('Al horno: ' + nombreDe(res) + ' (10 s)'); S.craft(); pintarInv(); return; }
  const sobra = dar(res, cant); if (sobra) E.soltar(res, sobra, jug.pos.x, jug.pos.y + 1, jug.pos.z);
  S.craft(); pintarInv();
}
// ---------- rejilla de fabricar (2x2 a mano, 3x3 en la mesa; las recetas no dependen de la forma) ----------
const rejFab = new Array(9).fill(null);
const tamRej = () => sitio === 'mesa' || (sitio !== 'horno' && cerca(B.MESA)) ? 3 : 2;
function devolverRejilla() { for (let i = 0; i < 9; i++) { const c = rejFab[i]; if (!c) continue; const sobra = dar(c.it, c.n, c.dur); if (sobra) E.soltar(c.it, sobra, jug.pos.x, jug.pos.y + 1, jug.pos.z); rejFab[i] = null; } }
function recetaRejilla() {
  const cuenta = {}; let hay = false; for (const c of rejFab) if (c) { cuenta[c.it] = (cuenta[c.it] || 0) + c.n; hay = true; } if (!hay) return -1;
  const tam = tamRej();
  return RECETAS.findIndex(([, , ing, sit]) => { if (sit === 'horno' || (sit === 'mesa' && tam < 3)) return false; const ks = Object.keys(ing); if (ks.length !== Object.keys(cuenta).length) return false; return ks.every(k => cuenta[k] === ing[k]); });
}
function llenarRejilla(n, callado) {
  const [, , ing, sit] = RECETAS[n]; devolverRejilla();
  if (sit === 'mesa' && tamRej() < 3) { aviso('Esta receta necesita una mesa de trabajo'); return; }
  for (const it in ing) { const id = isNaN(it) ? it : +it; if (cuantos(id) < ing[it]) { if (!callado) { S.dano(); aviso('Te falta: ' + nombreDe(id)); } pintarInv(); return; } }
  const celdas = tamRej() === 3 ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 3, 4]; const unidades = Object.values(ing).reduce((a, b) => a + b, 0); let c = 0;
  for (const it in ing) { const id = isNaN(it) ? it : +it; if (unidades <= celdas.length) for (let k = 0; k < ing[it]; k++) { quitar(id, 1); rejFab[celdas[c++]] = { it: id, n: 1 }; } else { quitar(id, ing[it]); rejFab[celdas[c++]] = { it: id, n: ing[it] }; } }
  S.coger(); pintarInv(); pintarBarra();
}
function cogerResultado() {
  const n = recetaRejilla(); if (n < 0) return; const [res, cant, ing] = RECETAS[n];
  for (const it in ing) { let falta = ing[it]; for (let i = 0; i < 9 && falta; i++) { const c = rejFab[i]; if (c && String(c.it) === it) { const m = Math.min(falta, c.n); c.n -= m; falta -= m; if (!c.n) rejFab[i] = null; } } }
  const sobra = dar(res, cant); if (sobra) E.soltar(res, sobra, jug.pos.x, jug.pos.y + 1, jug.pos.z); S.craft(); pintarInv(); pintarBarra();
}
function pintarRejilla() {
  const tam = tamRej(), celdas = tam === 3 ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 3, 4];
  if (tam === 2) for (const i of [2, 5, 6, 7, 8]) if (rejFab[i]) { const c = rejFab[i]; rejFab[i] = null; const sobra = dar(c.it, c.n, c.dur); if (sobra) E.soltar(c.it, sobra, jug.pos.x, jug.pos.y + 1, jug.pos.z); }
  $('fabRej').className = 'r' + tam; $('fabRej').innerHTML = celdas.map(i => htmlRanura(rejFab[i], 'g' + i, elegido === 'g' + i)).join('');
  $('fabTit').textContent = tam === 3 ? 'Mesa de trabajo' : 'Fabricar';
  const n = recetaRejilla(); const r = $('fabRes');
  if (n >= 0) { const [res, cant] = RECETAS[n]; r.innerHTML = `<img src="${img(res)}" alt="">${cant > 1 ? '<i>' + cant + '</i>' : ''}`; r.title = nombreDe(res); r.classList.add('listo'); }
  else { r.innerHTML = ''; r.title = ''; r.classList.remove('listo'); }
}
gestos($('fabRej'));
$('fabRes').addEventListener('click', () => { if (!resLargo) cogerResultado(); resLargo = false; });
let resLargo = false, resTm = null;
$('fabRes').addEventListener('pointerdown', () => { resTm = setTimeout(() => { resLargo = true; const n = recetaRejilla(); if (n < 0) return; let k = 0; do { cogerResultado(); k++; } while (k < 64 && RECETAS[n][3] !== 'horno' && puedeHacer(RECETAS[n]) && (llenarRejilla(n, true), recetaRejilla() === n)); }, 500); });
$('fabRes').addEventListener('pointerup', () => clearTimeout(resTm)); $('fabRes').addEventListener('pointerleave', () => clearTimeout(resTm));
// ---------- libro de recetas ----------
let libroAbierto = true, libroCat = 'todo', libroSolo = false, libroPag = 0;
const catDe = res => { const o = typeof res === 'string' ? OBJ[res] : null; if (o && (o.herr || o.arma || res === 'flecha')) return 'herr'; if (typeof res === 'number') return 'cons'; return 'comida'; };
function pintarLibro() {
  if (!libroAbierto) return;
  const q = $('libroBusca').value.trim().toLowerCase();
  const lista = RECETAS.map((r, i) => i).filter(i => { const [res, , , sit] = RECETAS[i]; if (libroCat !== 'todo' && catDe(res) !== libroCat) return false; if (q && !nombreDe(res).toLowerCase().includes(q)) return false; if (libroSolo && !puedeHacer(RECETAS[i])) return false; return true; })
    .sort((a, b) => (puedeHacer(RECETAS[b]) ? 1 : 0) - (puedeHacer(RECETAS[a]) ? 1 : 0));
  const porPag = innerWidth <= 760 ? 16 : 20, pags = Math.max(1, Math.ceil(lista.length / porPag)); libroPag = Math.min(libroPag, pags - 1);
  $('libroRej').innerHTML = lista.slice(libroPag * porPag, libroPag * porPag + porPag).map(i => { const [res, cant, , sit] = RECETAS[i]; return `<div class="ranura${puedeHacer(RECETAS[i]) ? '' : ' falta'}${sit ? ' ' + sit : ''}" data-r="${i}" title="${nombreDe(res)}${sit ? ' (' + sit + ')' : ''}"><img src="${img(res)}" alt="">${cant > 1 ? '<i>' + cant + '</i>' : ''}</div>`; }).join('');
  $('libroNum').textContent = (libroPag + 1) + '/' + pags;
  document.querySelectorAll('#libroPest button').forEach(b => b.classList.toggle('sel', b.dataset.c === libroCat));
  $('libroSolo').classList.toggle('on', libroSolo); $('libroSolo').textContent = libroSolo ? 'PUEDO HACER' : 'TODO';
}
$('libroRej').addEventListener('click', e => { const r = e.target.closest('.ranura'); if (!r) return; const n = +r.dataset.r, sit = RECETAS[n][3];
  if (sit === 'horno') { if (sitio !== 'horno' && !cerca(B.HORNO)) { aviso('Esto se hace en un horno'); S.dano(); return; } fabricar(n); return; }
  llenarRejilla(n); });
$('libroPest').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; libroCat = b.dataset.c; libroPag = 0; pintarLibro(); });
$('libroBusca').addEventListener('input', () => { libroPag = 0; pintarLibro(); });
$('libroBusca').addEventListener('keydown', e => e.stopPropagation());
$('libroSolo').onclick = () => { libroSolo = !libroSolo; libroPag = 0; pintarLibro(); };
$('libroAnt').onclick = () => { libroPag = Math.max(0, libroPag - 1); pintarLibro(); };
$('libroSig').onclick = () => { libroPag++; pintarLibro(); };
$('botLibro').onclick = () => { libroAbierto = !libroAbierto; pintarInv(); };
// muñeco del jugador (pixel art propio)
(() => { const g = $('muneco').getContext('2d'); const r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r('#15121c', 11, 3, 18, 7); r('#ff2bd6', 23, 3, 4, 3); r('#e0b088', 12, 8, 16, 12); r('#15121c', 12, 8, 3, 5); r('#15121c', 25, 8, 3, 3); r('#fff', 15, 12, 3, 2); r('#fff', 22, 12, 3, 2); r('#7a3cff', 16, 12, 2, 2); r('#7a3cff', 23, 12, 2, 2); r('#b5735a', 18, 16, 4, 1);
  r('#1fb8d6', 12, 20, 16, 18); r('#14141e', 18, 20, 4, 18); r('#ff2bd6', 12, 30, 16, 2); r('#1fb8d6', 6, 20, 6, 10); r('#1fb8d6', 28, 20, 6, 10); r('#e0b088', 6, 30, 6, 8); r('#e0b088', 28, 30, 6, 8);
  r('#26262e', 12, 38, 16, 18); r('#1a1a20', 19, 40, 2, 16); r('#f0f0f0', 12, 56, 7, 4); r('#f0f0f0', 21, 56, 7, 4); })();
function pintarInv() {
  document.querySelectorAll('#pestanas button').forEach(b => b.classList.toggle('sel', b.dataset.p === pestana));
  $('panelFab').classList.toggle('oculto', pestana !== 'fab'); $('libro').classList.toggle('oculto', pestana !== 'fab' || !libroAbierto); $('botLibro').classList.toggle('on', libroAbierto); $('panelCrea').classList.toggle('oculto', pestana !== 'crea'); $('panelCofre').classList.toggle('oculto', pestana !== 'cofre');
  if (pestana === 'fab') {
    $('fabZona').classList.toggle('oculto', sitio === 'horno'); if (sitio !== 'horno') pintarRejilla();
    const hayMesa = sitio === 'mesa' || sitio === 'horno' || cerca(B.MESA), hayHorno = sitio === 'horno' || cerca(B.HORNO);
    $('sitioFab').innerHTML = hayHorno ? `Junto al <b>horno</b> · combustible: ${(mundo.fuego || 0) + combustible()}` : hayMesa ? '' : '<small>Ponte junto a una <b>mesa de trabajo</b> para la rejilla de 3×3</small>';
    pintarLibro();
  } else if (pestana === 'crea') {
    const todos = [...BLOQ.filter(b => b && b.id && b.id !== B.PORTAL && !b.liquido).map(b => b.id), ...Object.keys(OBJ)];
    $('paleta').innerHTML = todos.map(it => `<div class="ranura" data-c="${it}" title="${nombreDe(it)}"><img src="${img(it)}" alt=""></div>`).join('');
  } else if (pestana === 'cofre') {
    const c = mundo.cofres[cofreKey]; let h = ''; for (let i = 0; i < 27; i++) h += htmlRanura(c[i], 'c' + i, elegido === 'c' + i); $('cofreRej').innerHTML = h;
  }
  let h = ''; for (let i = 9; i < 36; i++) h += htmlRanura(jug.inv[i], i, elegido === i); for (let i = 0; i < 9; i++) h += htmlRanura(jug.inv[i], i, elegido === i || (elegido < 0 && i === jug.sel)); $('invRej').innerHTML = h;
}
$('paleta').addEventListener('click', e => { const r = e.target.closest('.ranura'); if (!r) return; const it = isNaN(r.dataset.c) ? r.dataset.c : +r.dataset.c; let i = jug.inv.findIndex((s, j) => j < 9 && !s); if (i < 0) i = jug.sel; jug.inv[i] = { it, n: maxPila(it) }; if (OBJ[it] && OBJ[it].dur) jug.inv[i].dur = OBJ[it].dur; S.coger(); pintarInv(); pintarBarra(); });
function ranuraDe(ref) { if (typeof ref === 'string' && ref[0] === 'g') return [rejFab, +ref.slice(1)]; if (typeof ref === 'string' && ref[0] === 'c') return [mundo.cofres[cofreKey], +ref.slice(1)]; return [jug.inv, +ref]; }
function tocarRanura(ref) {
  if (elegido === -1 || elegido === undefined) { const [arr, i] = ranuraDe(ref); if (!arr[i]) { if (typeof ref === 'number' && ref < 9) { jug.sel = ref; } pintarInv(); return; } elegido = ref; pintarInv(); return; }
  if (elegido === ref) { elegido = -1; if (typeof ref === 'number' && ref < 9) jug.sel = ref; pintarInv(); return; }
  const [a, i] = ranuraDe(elegido), [b, j] = ranuraDe(ref);
  if (typeof ref === 'string' && ref[0] === 'g' && a[i] && (!b[j] || (b[j].it === a[i].it && b[j].n < maxPila(a[i].it))) && a[i].dur === undefined) { if (b[j]) b[j].n++; else b[j] = { it: a[i].it, n: 1 }; a[i].n--; if (!a[i].n) { a[i] = null; elegido = -1; } S.coger(); pintarInv(); pintarBarra(); return; }
  if (a[i] && b[j] && a[i].it === b[j].it && b[j].n < maxPila(b[j].it)) { const m = Math.min(a[i].n, maxPila(b[j].it) - b[j].n); b[j].n += m; a[i].n -= m; if (!a[i].n) a[i] = null; }
  else [a[i], b[j]] = [b[j], a[i]];
  elegido = -1; S.coger(); pintarInv(); pintarBarra();
}
// ---------- gestos en las casillas: toque = elegir/mover · doble toque = juntar todos los iguales · mantener = partir a la mitad ----------
let ultToque = { ref: null, t: 0 }, pulsado = null;
function refDe(r) { const v = r.dataset.i; return /^[gc]/.test(v) ? v : +v; }
function gestos(el) {
  el.addEventListener('pointerdown', e => { const r = e.target.closest('.ranura'); if (!r) return; const ref = refDe(r); pulsado = { ref, largo: false, tm: setTimeout(() => { pulsado.largo = true; partir(ref); }, 450) }; });
  el.addEventListener('pointerup', e => { if (!pulsado) return; clearTimeout(pulsado.tm); const p = pulsado; pulsado = null; if (p.largo) return; const r = e.target.closest('.ranura'); if (!r || refDe(r) !== p.ref) return;
    const t = performance.now(); if (ultToque.ref === p.ref && t - ultToque.t < 380) { ultToque.ref = null; juntar(p.ref); return; } ultToque = { ref: p.ref, t }; tocarRanura(p.ref); });
  el.addEventListener('pointerleave', () => { if (pulsado) { clearTimeout(pulsado.tm); pulsado = null; } });
  el.addEventListener('contextmenu', e => e.preventDefault());
}
gestos($('invRej')); gestos($('cofreRej'));
function juntar(ref) {
  const [arr, i] = ranuraDe(ref), st = arr[i]; elegido = -1; if (!st || st.dur !== undefined) { pintarInv(); return; }
  const max = maxPila(st.it), fuentes = [jug.inv]; if (sitio === 'cofre' && mundo.cofres[cofreKey]) fuentes.push(mundo.cofres[cofreKey]);
  for (const f of fuentes) for (let j = 0; j < f.length && st.n < max; j++) { const o = f[j]; if (!o || o === st || o.it !== st.it) continue; const m = Math.min(o.n, max - st.n); st.n += m; o.n -= m; if (!o.n) f[j] = null; }
  S.coger(); pintarInv(); pintarBarra();
}
function partir(ref) {
  const [arr, i] = ranuraDe(ref), st = arr[i]; if (!st || st.n < 2) return;
  let dest = -1, dref = null;
  if (typeof ref === 'string' && ref[0] === 'c') { dest = arr.findIndex(x => !x); dref = 'c' + dest; }
  else { for (const j of [...Array(27).keys()].map(k => k + 9).concat([...Array(9).keys()])) if (!jug.inv[j]) { dest = j; break; } dref = dest; }
  if (dest < 0) { aviso('No hay sitio libre para partir'); return; }
  const mitad = Math.floor(st.n / 2); st.n -= mitad; const [darr] = ranuraDe(dref); darr[dest] = { it: st.it, n: mitad };
  elegido = dref; S.coger(); pintarInv(); pintarBarra(); aviso('Partido: toca dónde dejar la mitad');
}
$('tirar').onclick = () => { if (elegido === -1) { aviso('Toca primero una casilla'); return; } const [a, i] = ranuraDe(elegido); const s = a[i]; if (s) { const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camara.quaternion).multiplyScalar(4); E.soltar(s.it, s.n, camara.position.x, camara.position.y - 0.3, camara.position.z, d).edad = -1.5; a[i] = null; } elegido = -1; pintarInv(); pintarBarra(); };

// ================= pausa, ajustes =================
function abrirPausa() { if (!jugando || jug.muerto) return; pausado = true; soltarPuntero(); picando = false; $('pausa').classList.remove('oculto'); $('optDist').value = ajustes.dist; $('optDistV').textContent = ajustes.dist; $('optSens').value = ajustes.sens; $('optInfo').checked = ajustes.info; $('abrirAmigos').classList.toggle('oculto', invitado); guardar(); }
$('seguir').onclick = () => { pausado = false; $('pausa').classList.add('oculto'); capturar(); };
$('optDist').oninput = e => { ajustes.dist = +e.target.value; $('optDistV').textContent = ajustes.dist; guardarAjustes(); };
$('optSens').oninput = e => { ajustes.sens = +e.target.value; guardarAjustes(); };
$('optInfo').onchange = e => { ajustes.info = e.target.checked; guardarAjustes(); };
$('salir').onclick = () => salirAlMenu();
$('abrirAmigos').onclick = async () => { $('codigoSala').textContent = 'Abriendo…'; const c = await RED.abrirSala(estadoParaRed); $('codigoSala').innerHTML = c ? `Código para tus amigos: <b style="font-size:26px;letter-spacing:4px;color:#39ff88">${c}</b><br>Tienen que entrar en Neon Mundo → Jugar con amigos.` : 'No se pudo abrir la sala (¿sin internet?)'; $('tChat').classList.remove('oculto'); };

// ================= chat (multijugador) =================
let chatAbierto = false;
function abrirChat() {
  chatAbierto = true; soltarPuntero(); const t = prompt('Mensaje para la sala:'); chatAbierto = false; capturar();
  if (t && t.trim()) { RED.enviarChat(t.trim().slice(0, 120)); mostrarChat('Tú', t.trim().slice(0, 120)); }
}
function mostrarChat(quien, t) { const d = document.createElement('div'); d.textContent = quien + ': ' + t; $('chatLog').appendChild(d); setTimeout(() => d.remove(), 10500); }

// ================= dimensiones =================
function ponerEnSpawn() { const s = mundo.cama && !invitado ? [mundo.cama[0], mundo.cama[1] + 0.5625, mundo.cama[2]] : mundo.spawn; comprobarCama = !!(mundo.cama && !invitado); jug.pos.set(s[0] + 0.5, s[1], s[2] + 0.5); jug.vel.set(0, 0, 0); }
async function cambiarDim(d, sinGuardar, posFija) {
  if (!sinGuardar) await guardar();
  S.portal(); $('cargando').classList.remove('oculto'); $('cargaTxt').textContent = d === 1 ? 'Entrando al Vacío…' : 'Volviendo a casa…';
  DIM = d; mundo.dim = d; quitarTodas(); datos.clear(); pedidos.clear(); E.limpiarEntes(); E.quitarJefe();
  cambios = new Map(); const g = invitado ? RED.cambiosDe(d) : await A.cargarCambios(mundo.id, d); for (const key in g) cambios.set(key, new Map(g[key]));
  iniciarWorker(cambios);
  if (d === 1) { jug.pos.set(100.5, 49, 0.5); jug.yaw = Math.PI / 2; if (mundo.jefeVivo !== false) E.crearJefe(true); $('jefeBarra').classList.toggle('oculto', mundo.jefeVivo === false); }
  else { $('jefeBarra').classList.add('oculto'); ponerEnSpawn(); }
  if (posFija) jug.pos.set(...posFija);
  jug.vel.set(0, 0, 0); jug.caida = 0;
  await esperarCarga();
  setTimeout(() => portalCD = false, 3000);
  RED.enviarDim(d);
}
function esperarCarga() {
  return new Promise(res => {
    const t0 = performance.now();
    const paso = () => {
      cargarAlrededor(1);
      const cx = jcx(), cz = jcz(); let listos = 0, total = 0; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { total++; if (hayMalla(cx + dx, cz + dz)) listos++; }
      $('cargaBarra').style.width = (listos / total * 100) + '%';
      if ((listos >= total && datos.has(k(cx, cz))) || performance.now() - t0 > 25000) {
        // posar al jugador en el suelo si hace falta
        if (comprobarCama && DIM === 0) { comprobarCama = false; const c = mundo.cama; if (get(c[0], c[1], c[2]) !== B.CAMA) { mundo.cama = null; aviso('Tu cama ya no está: vuelves al inicio'); const s = mundo.spawn; jug.pos.set(s[0] + 0.5, s[1], s[2] + 0.5); buscarSitio = true; } }
        if (buscarSitio || DIM === 1 || choca(jug.pos.x, jug.pos.y, jug.pos.z)) sitioLibre();
        jug.invul = 3; buscarSitio = false;
        $('cargando').classList.add('oculto'); res(); return;
      }
      requestAnimationFrame(paso);
    };
    paso();
  });
}
// busca una columna cercana con suelo firme y cielo abierto (no dentro de un árbol)
function sitioLibre() {
  const bx = Math.floor(jug.pos.x), bz = Math.floor(jug.pos.z);
  for (let r = 0; r < 12; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = bx + dx, z = bz + dz, y = superficie(x, z); if (y < 0) continue;
    const suelo = get(x, y - 1, z); if (suelo === B.HOJAS || suelo === B.HOJAS_OSCURAS || suelo === B.CACTUS || suelo === B.TRONCO) continue;
    if (!cieloAbierto(x + 0.5, y, z + 0.5)) continue;
    jug.pos.set(x + 0.5, y, z + 0.5); return;
  }
  const y = superficie(bx, bz); if (y > 0) jug.pos.y = y;
}
let buscarSitio = false, comprobarCama = false;
// ================= camas =================
function dormir(r) {
  if (DIM === 1) { aviso('En el Vacío no se puede dormir'); return; }
  const nueva = !mundo.cama || mundo.cama.join() !== [r.x, r.y, r.z].join();
  mundo.cama = [r.x, r.y, r.z]; if (nueva && !invitado) aviso('Cama guardada: aquí reaparecerás');
  const noche = Math.sin(hora * Math.PI * 2) < 0.02;
  if (!noche) { if (!nueva || invitado) aviso('Solo se puede dormir de noche'); return; }
  if (E.entes.some(e => e.clase === 'mob' && !e.t.pasivo && !e.remoto && e.pos.distanceTo(jug.pos) < 10)) { aviso('No puedes dormir: hay monstruos cerca'); return; }
  const n = $('noche'); n.style.transition = 'opacity .9s'; n.style.opacity = 1; jug.vel.set(0, 0, 0);
  setTimeout(() => { hora = 0.02; RED.enviarHora?.(hora); aviso('¡Buenos días!'); n.style.opacity = 0; }, 1300);
}
function jefeVencido() {
  mundo.jefeVivo = false; $('jefeBarra').classList.add('oculto');
  // portal de salida dentro del cuenco de la fuente, 'huevo' de neón encima de la columna la primera vez
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { const r = Math.hypot(x, z); if (r <= 2.5 && r > 0.5) set(x, 59, z, B.PORTAL); }
  if (!mundo.pasarelas) set(0, 63, 0, B.LAMPARA);
  // una pasarela nueva en el anillo de radio 96 (y 75) por cada victoria, hasta 20
  const kk = mundo.pasarelas = (mundo.pasarelas || 0) + 1;
  if (kk <= 20) { const ang = Math.PI * ((kk * 7) % 20) / 10, gx = Math.floor(96 * Math.cos(ang)), gz = Math.floor(96 * Math.sin(ang));
    setLejos(gx, 75, gz, B.PORTAL); setLejos(gx, 74, gz, B.LECHO); setLejos(gx, 76, gz, B.LECHO);
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { setLejos(gx + ox, 74, gz + oz, B.LECHO); setLejos(gx + ox, 76, gz + oz, B.LECHO); }
    aviso('Se ha abierto una pasarela en el borde de la isla'); }
  E.soltar('escama', 1, jug.pos.x, jug.pos.y + 1, jug.pos.z);
  S.nivel(); soltarPuntero(); $('victoria').classList.remove('oculto'); guardar();
  RED.enviarJefe();
}
$('victoriaOk').onclick = () => { $('victoria').classList.add('oculto'); capturar(); };

// ================= guardar / cargar =================
let guardando = false;
async function guardar() {
  if (!mundo || invitado || mundo.borrado || guardando) return; guardando = true;
  try {
    mundo.jug = { pos: [jug.pos.x, jug.pos.y, jug.pos.z], yaw: jug.yaw, pitch: jug.pitch, vida: jug.vida, hambre: jug.hambre, sat: jug.sat, inv: jug.inv, sel: jug.sel, volando: jug.volando };
    mundo.hora = hora; mundo.jugado = Date.now(); mundo.dim = DIM;
    await A.guardarMundo(mundo);
    if (sucios.size) { const lotes = {}; for (const key of sucios) lotes[key] = [...cambios.get(key)]; sucios.clear(); await A.guardarCambios(mundo.id, DIM, lotes); }
  } catch (e) { diag('guardar ' + e.message); }
  guardando = false;
}
addEventListener('pagehide', () => guardar());
document.addEventListener('visibilitychange', () => { if (document.hidden) { guardar(); if (jugando && !pausado && !invAbierto) abrirPausa(); } });
setInterval(() => { if (jugando) guardar(); }, 15000);

// ================= arrancar un mundo =================
function buscarSpawn() {
  semillaGen(mundo.semilla);
  for (let r = 0; r < 400; r += 8) for (let a = 0; a < 8; a++) { const x = Math.round(Math.cos(a / 8 * 6.28) * r), z = Math.round(Math.sin(a / 8 * 6.28) * r); const [h, bio] = columna(x, z); if (h >= MAR + 1 && bio === 3 && h < 80) return [x, h + 1, z]; }
  for (let r = 0; r < 400; r += 8) for (let a = 0; a < 8; a++) { const x = Math.round(Math.cos(a / 8 * 6.28) * r), z = Math.round(Math.sin(a / 8 * 6.28) * r); const [h, bio] = columna(x, z); if (h >= MAR + 1 && bio !== 0 && h < 90) return [x, h + 1, z]; }
  return [0, 80, 0];
}
async function empezar(m, comoInvitado) {
  mundo = m; invitado = !!comoInvitado; modo = m.modo; dif = modo === 'pacifico' ? 0 : modo === 'hardcore' ? 3 : 2;
  $('menu').classList.add('oculto'); $('cargando').classList.remove('oculto'); $('cargaTxt').textContent = 'Generando el mundo…'; $('cargaBarra').style.width = '0';
  if (!mundo.spawn) mundo.spawn = buscarSpawn();
  buscarSitio = !m.jug;
  const j = mundo.jug;
  jug.inv = j && j.inv ? j.inv : new Array(36).fill(null); jug.sel = j ? j.sel || 0 : 0;
  jug.vida = j ? j.vida : 20; jug.hambre = j ? j.hambre : 20; jug.sat = j ? j.sat : 5; jug.muerto = false; jug.volando = !!(j && j.volando && modo === 'creativo');
  hora = m.hora ?? 0.05;
  if (!j && modo === 'creativo') { jug.inv[0] = { it: B.TABLONES, n: 64 }; jug.inv[1] = { it: B.PIEDRA_PULIDA, n: 64 }; jug.inv[2] = { it: B.CRISTAL, n: 64 }; jug.inv[3] = { it: B.LAMPARA, n: 64 }; jug.inv[4] = { it: B.LADRILLO, n: 64 }; }
  E.iniciarEntes(ctxEntes);
  $('tVolar').classList.toggle('oculto', modo !== 'creativo');
  const dimIni = m.dim || 0;
  if (j) { jug.pos.set(...j.pos); jug.yaw = j.yaw; jug.pitch = j.pitch; } else ponerEnSpawn();
  await cambiarDim(dimIni, true, j ? j.pos : null);
  jugando = true; pausado = false;
  $('hud').classList.remove('oculto'); $('tactil').classList.toggle('oculto', !TACTIL);
  pintarBarra(); pintarVida(); capturar();
  if (!j) aviso(modo === 'hardcore' ? 'HARDCORE: una sola vida. Suerte.' : modo === 'creativo' ? 'CREATIVO: toca dos veces saltar para volar' : 'Pica árboles para conseguir madera');
  diag('juega ' + modo + ' tactil=' + TACTIL);
}
async function salirAlMenu() {
  await guardar(); jugando = false; pausado = false; RED.salir();
  ['pausa', 'muerte', 'inv', 'hud', 'tactil', 'victoria'].forEach(id => $(id).classList.add('oculto')); invAbierto = false;
  quitarTodas(); datos.clear(); E.limpiarEntes(); E.quitarJefe(); if (worker) { worker.terminate(); worker = null; }
  soltarPuntero(); $('menu').classList.remove('oculto'); pintarMundos();
}

// ================= menú =================
let modoNuevo = 'supervivencia';
$('modos').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; modoNuevo = b.dataset.m; document.querySelectorAll('#modos button').forEach(x => x.classList.toggle('sel', x === b)); });
async function pintarMundos() {
  const l = await A.listaMundos().catch(() => []); $('misMundos').classList.toggle('oculto', !l.length);
  const nom = { supervivencia: 'Supervivencia', creativo: 'Creativo', hardcore: 'Hardcore', pacifico: 'Pacífico' };
  $('listaMundos').innerHTML = l.map(m => `<div class="mundo"><b>${m.nombre.replace(/</g, '')}<small>${nom[m.modo]} · ${m.jugado ? new Date(m.jugado).toLocaleDateString() : 'nuevo'}${m.jefeVivo === false ? ' · 🐉 vencido' : ''}</small></b><button class="boton peq verde" data-j="${m.id}">JUGAR</button><button class="boton peq rojo" data-b="${m.id}">✕</button></div>`).join('') || '';
  $('nombreNuevo').value = 'Mundo ' + (l.length + 1);
}
$('listaMundos').addEventListener('click', async e => {
  const j = e.target.closest('[data-j]'), b = e.target.closest('[data-b]'); activarAudio();
  if (j) { const l = await A.listaMundos(); const m = l.find(x => x.id === j.dataset.j); if (m) empezar(m); }
  if (b) { if (b.dataset.ok) { await A.borrarMundo(b.dataset.b); pintarMundos(); } else { b.dataset.ok = 1; b.textContent = '¿BORRAR?'; setTimeout(() => { b.textContent = '✕'; delete b.dataset.ok; }, 3000); } }
});
$('crear').onclick = async () => {
  activarAudio();
  const txt = $('semilla').value.trim(); let sem = txt ? (isNaN(txt) ? [...txt].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) : +txt) : Math.floor(Math.random() * 2e9);
  const m = { id: 'm' + Date.now().toString(36), nombre: ($('nombreNuevo').value.trim() || 'Mundo').slice(0, 24), modo: modoNuevo, semilla: sem | 0, creado: Date.now(), jefeVivo: true, cofres: {} };
  await A.guardarMundo(m); empezar(m);
};
$('unirse').onclick = async () => {
  activarAudio(); const c = $('codigo').value.trim().toUpperCase(); $('estadoRed').textContent = 'Conectando…';
  const info = await RED.unirse(c, t => $('estadoRed').textContent = t); if (!info) return;
  empezar({ id: 'invitado', nombre: 'Mundo de ' + info.nombre, modo: info.modo, semilla: info.semilla, spawn: info.spawn, hora: info.hora, jefeVivo: info.jefeVivo, cofres: {}, dim: 0 }, true);
};

// ================= red: contexto =================
function estadoParaRed() { return { modo, semilla: mundo.semilla, spawn: mundo.spawn, hora, jefeVivo: mundo.jefeVivo, nombre: mundo.nombre, cambios: { 0: DIM === 0 ? objCambios() : null } }; }
function objCambios() { const o = {}; for (const [key, mp] of cambios) o[key] = [...mp]; return o; }
RED.iniciar({
  escena, THREE, jug, get dim() { return DIM; }, get hora() { return hora; }, set hora(v) { hora = v; },
  ponerBloque: (d, x, y, z, id) => { if (d === DIM) set(x, y, z, id, true); else { /* otra dimensión: se guarda para luego */ } },
  cambiosActuales: () => objCambios(),
  dano: (n, desde) => dano(n, desde), chat: mostrarChat, aviso,
  flecha: (o, d, s) => E.disparar(new THREE.Vector3(o.x, o.y, o.z), new THREE.Vector3(d.x, d.y, d.z), s || 34, 'otro'),
  jefe: () => { if (DIM === 1 && E.jefe) { E.quitarJefe(); jefeVencidoRemoto(); } mundo.jefeVivo = false; },
  alCaer: () => { aviso('Se ha cerrado la sala'); if (invitado) salirAlMenu(); },
});
function jefeVencidoRemoto() { $('jefeBarra').classList.add('oculto'); }

const ctxEntes = { solido, get, set: (x, y, z, id) => set(x, y, z, id), jug, dano, dar, superficie, cueva, cieloAbierto, romperNucleo, jefeVencido,
  get modo() { return modo; }, get dif() { return dif; }, alMatar: tipo => { jug.xp++; } };

// ================= bucle =================
let ultimo = performance.now(), relojInfo = 0, fps = 0;
function bucle(t) {
  requestAnimationFrame(bucle);
  let dt = Math.min(0.05, (t - ultimo) / 1000); ultimo = t;
  if (!jugando) { render.render(escena, camara); return; }
  if (TACTIL) tactilTick(); tecladoEje();
  const quieto = pausado && !RED.conectado();
  if (!quieto) {
    if (!invAbierto && !jug.muerto && !pausado) { fisica(dt); picar(dt); } else if (!jug.muerto) { jug.vel.x = jug.vel.z = 0; fisica(dt); }
    jug.invul = Math.max(0, jug.invul - dt);
    metabolismo(dt);
    hora = (hora + dt / 1200) % 1;
    const dia = cieloHora(hora, DIM === 1, jug.bajoAgua);
    E.aparecer(dt, dif === 0 ? 1 : dia, DIM === 1);
    E.actualizarEntes(dt, dia);
    cargarAlrededor(dt); pasoAgua(dt); hornoTick(dt); comerTick(dt);
    luces(dia);
    RED.tick(dt);
  }
  camaraJug(dt); pintarMano();
  $('agua').style.opacity = jug.bajoAgua ? 1 : 0;
  if (E.jefe) $('jefeVida').style.width = Math.max(0, E.jefe.vida / E.jefe.max * 100) + '%';
  nombreT -= dt; if (nombreT < 0) $('nombreObj').style.opacity = 0;
  relojInfo -= dt; fps = fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
  if (relojInfo < 0) { relojInfo = 0.3; $('info').textContent = ajustes.info ? `${Math.round(fps)} fps\nX ${jug.pos.x.toFixed(1)}  Y ${jug.pos.y.toFixed(1)}  Z ${jug.pos.z.toFixed(1)}\n${DIM ? 'El Vacío' : 'Mundo'} · ${Math.floor(hora * 24 + 6) % 24}h · seres ${E.entes.filter(e => e.clase === 'mob').length}` : ''; }
  U_lejos();
  render.render(escena, camara);
}
const hemi = new THREE.HemisphereLight(0xffffff, 0x444466, 1); escena.add(hemi);
const solLuz = new THREE.DirectionalLight(0xffffff, 0.6); solLuz.position.set(0.4, 1, 0.3); escena.add(solLuz);
function luces(dia) { hemi.intensity = 0.35 + dia * 0.75; solLuz.intensity = dia * 0.6; }
function U_lejos() { U.uLejos.value = ajustes.dist * CS * 0.95; camara.far = ajustes.dist * CS + 60; }

window.NM = { jug, get, set, E, cambiarDim, fabricar, RECETAS, B, get hora() { return hora; }, set hora(v) { hora = v; }, get modo() { return modo; }, abrirInv, usar, datos };
// ================= inicio =================
try {
  iniciarMotor();
  pintarMundos();
  requestAnimationFrame(bucle);
  const q = new URLSearchParams(location.search);
  if (q.get('modo') && ['supervivencia', 'creativo', 'hardcore', 'pacifico'].includes(q.get('modo'))) { modoNuevo = q.get('modo'); document.querySelectorAll('#modos button').forEach(x => x.classList.toggle('sel', x.dataset.m === modoNuevo)); }
  if (q.get('sala')) { $('codigo').value = q.get('sala'); }
} catch (e) { diag('inicio ' + e.message); document.body.insertAdjacentHTML('beforeend', `<div class="capa"><h2>No se pudo arrancar</h2><p class="sub">${e.message}</p></div>`); }
