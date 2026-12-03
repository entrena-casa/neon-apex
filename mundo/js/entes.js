// Seres del mundo: objetos tirados, animales, monstruos, flechas, bolas de fuego, partículas y el Leviatán.
import { THREE, escena, camara } from './motor.js';
import { B, BLOQ, OBJ, icono } from './bloques.js';
import { S } from './sonido.js';
import { PILARES } from './gen.js';
import * as RED from './red.js';

let J = null; // contexto del juego: { solido(x,y,z), get(x,y,z), set(x,y,z,id), jug, dano(n, desde), dar(it, n), modo, dif }
export const entes = [];
export function iniciarEntes(ctx) { J = ctx; }
export function limpiarEntes() { for (const e of entes) escena.remove(e.obj); entes.length = 0; jefe = null; remotos.clear(); }

// ---------- multijugador: cada jugador es dueño de los mobs que aparecen a su alrededor ----------
// El dueño los mueve (IA) y manda su estado ~10 veces/s; los demás los pintan con e.remoto = true.
const remotos = new Map(); let contMob = 0;
const idDe = e => e.nid || (e.nid = (RED.miID() || 'yo') + '.' + (++contMob).toString(36));
function quitarEnte(i) {
  const e = entes[i]; escena.remove(e.obj); entes.splice(i, 1);
  if (e.clase !== 'mob') return;
  if (e.remoto) remotos.delete(e.nid); else if (e.nid && RED.conectado()) RED.mobFuera(e.nid);
}
// el jugador (local o remoto) más cercano en horizontal: { pos, id (null = yo), d }
function blanco(e) {
  const jp = J.jug.pos; let b = { pos: jp, id: null, d: J.jug.muerto ? Infinity : Math.hypot(jp.x - e.pos.x, jp.z - e.pos.z) };
  for (const o of RED.otrosJugadores()) { const d = Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z); if (d < b.d) b = { pos: o.pos, id: o.id, d }; }
  return b;
}
const r2 = n => Math.round(n * 100) / 100;
RED.ganchos.estadoMobs = () => {
  const ps = [J.jug.pos, ...RED.otrosJugadores().map(o => o.pos)], l = [];
  for (const e of entes) if (e.clase === 'mob' && !e.remoto && !e.muerto && ps.some(p => Math.abs(p.x - e.pos.x) < 64 && Math.abs(p.z - e.pos.z) < 64))
    l.push([idDe(e), e.tipo, r2(e.pos.x), r2(e.pos.y), r2(e.pos.z), r2(e.obj.rotation.y), Math.round(e.vida * 10) / 10, r2(e.obj.scale.x)]);
  return l;
};
RED.ganchos.mobs = l => {
  const ahora = performance.now();
  for (const [id, tipo, x, y, z, ry, vida, esc] of l) {
    if (!TIPOS[tipo]) continue;
    let e = remotos.get(id);
    if (!e) { e = crearMob(tipo, x, y, z); e.remoto = true; e.nid = id; e.objetivo = new THREE.Vector3(x, y, z); e.obj.rotation.y = ry; remotos.set(id, e); }
    e.objetivo.set(x, y, z); e.rotObj = ry; e.vida = vida; e.visto = ahora; e.obj.scale.setScalar(esc || 1);
  }
};
RED.ganchos.mobFuera = id => { const e = remotos.get(id); if (e) { const i = entes.indexOf(e); if (i >= 0) { escena.remove(e.obj); entes.splice(i, 1); } remotos.delete(id); } };
RED.ganchos.pegaMob = (id, n, desde) => { const e = entes.find(m => m.clase === 'mob' && !m.remoto && !m.muerto && m.nid === id); if (e) herirMob(e, n, desde.x, desde.z); };
RED.ganchos.boom = (x, y, z) => { S.boom(); chispas(x, y, z, 0xffd84a, 24, 9); chispas(x, y, z, 0xff2bd6, 16, 7); };
function destello(e) {
  e.obj.traverse(m => { if (m.material && m.material.color && !m.material.rojo) { m.userData.c = m.material; m.material = mat(0xff4040); } });
  setTimeout(() => e.obj.traverse(m => { if (m.userData.c) { m.material = m.userData.c; delete m.userData.c; } }), 180);
}

// ---------- física de caja (como el jugador) ----------
export function mover(e, dt) {
  const hw = e.ancho / 2;
  const choca = (x, y, z) => {
    for (let bx = Math.floor(x - hw); bx <= Math.floor(x + hw - 1e-4); bx++)
      for (let by = Math.floor(y); by <= Math.floor(y + e.alto - 1e-4); by++)
        for (let bz = Math.floor(z - hw); bz <= Math.floor(z + hw - 1e-4); bz++) if (J.solido(bx, by, bz)) return true;
    return false;
  };
  e.suelo = false; e.chocoLado = false;
  const p = e.pos, v = e.vel;
  const pasos = Math.ceil(Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) * dt / 0.4) || 1;
  const h = dt / pasos;
  for (let s = 0; s < pasos; s++) {
    let ny = p.y + v.y * h;
    if (choca(p.x, ny, p.z)) { if (v.y < 0) { e.suelo = true; const sy = Math.floor(ny) + 1; ny = choca(p.x, sy, p.z) ? p.y : sy; } else ny = p.y; v.y = 0; }
    p.y = ny;
    let nx = p.x + v.x * h;
    if (choca(nx, p.y, p.z)) { nx = p.x; v.x = 0; e.chocoLado = true; }
    p.x = nx;
    let nz = p.z + v.z * h;
    if (choca(p.x, p.y, nz)) { nz = p.z; v.z = 0; e.chocoLado = true; }
    p.z = nz;
    if (e.borde && e.suelo) { // agachado: no caerse por el borde
      if (!choca(p.x, p.y - 0.1, p.z)) { p.x -= v.x * h; p.z -= v.z * h; }
    }
  }
  e.enAgua = BLOQ[J.get(Math.floor(p.x), Math.floor(p.y + 0.4), Math.floor(p.z))]?.liquido;
}

// ---------- modelos de cajas ----------
const matCache = new Map();
const mat = (c, brilla) => { const k = c + (brilla ? '!' : ''); if (!matCache.has(k)) matCache.set(k, brilla ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })); return matCache.get(k); };
function caja(w, h, d, c, x, y, z, brilla) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, brilla)); m.position.set(x, y, z); return m; }
function pata(w, h, d, c, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); const m = caja(w, h, d, c, 0, -h / 2, 0); g.add(m); return g; }

const TIPOS = {
  jabali: { vida: 10, ancho: 0.9, alto: 0.9, vel: 1.6, pasivo: true, suelta: [['carne', 1, 3]], modelo() {
    const g = new THREE.Group(); const c = 0xd88a8a;
    g.add(caja(0.8, 0.6, 1.2, c, 0, 0.7, 0)); g.add(caja(0.6, 0.55, 0.55, 0xe09a9a, 0, 0.85, 0.75)); g.add(caja(0.3, 0.2, 0.12, 0xb86a6a, 0, 0.78, 1.06));
    g.add(caja(0.08, 0.08, 0.02, 0x111111, -0.15, 0.95, 1.03), caja(0.08, 0.08, 0.02, 0x111111, 0.15, 0.95, 1.03));
    g.patas = [pata(0.25, 0.4, 0.25, c, -0.25, 0.4, 0.4), pata(0.25, 0.4, 0.25, c, 0.25, 0.4, 0.4), pata(0.25, 0.4, 0.25, c, -0.25, 0.4, -0.4), pata(0.25, 0.4, 0.25, c, 0.25, 0.4, -0.4)];
    g.add(...g.patas); return g; } },
  oveja: { vida: 8, ancho: 0.9, alto: 1.2, vel: 1.4, pasivo: true, suelta: [[B.LANA, 1, 2], ['carne', 0, 1]], modelo() {
    const g = new THREE.Group(); const c = 0xf2f2f2;
    g.add(caja(0.85, 0.75, 1.2, c, 0, 0.95, 0)); g.add(caja(0.45, 0.45, 0.5, 0xc9b5a5, 0, 1.15, 0.75)); g.add(caja(0.55, 0.3, 0.5, c, 0, 1.38, 0.72));
    g.add(caja(0.07, 0.07, 0.02, 0x111111, -0.12, 1.2, 1.01), caja(0.07, 0.07, 0.02, 0x111111, 0.12, 1.2, 1.01));
    g.patas = [pata(0.22, 0.6, 0.22, 0xc9b5a5, -0.25, 0.6, 0.4), pata(0.22, 0.6, 0.22, 0xc9b5a5, 0.25, 0.6, 0.4), pata(0.22, 0.6, 0.22, 0xc9b5a5, -0.25, 0.6, -0.4), pata(0.22, 0.6, 0.22, 0xc9b5a5, 0.25, 0.6, -0.4)];
    g.add(...g.patas); return g; } },
  sombra: { vida: 20, ancho: 0.6, alto: 1.9, vel: 2.4, ataque: 3, suelta: [['carne', 0, 2], ['gel', 0, 1]], sol: true, modelo() { return humanoide(0x3a2a5a, 0x221836, 0x20e3ff); } },
  arquero: { vida: 20, ancho: 0.6, alto: 1.9, vel: 2.2, ataque: 3, arquero: true, suelta: [['flecha', 0, 3], ['palo', 0, 2]], sol: true, modelo() { return humanoide(0xb8b8c0, 0x8a8a94, 0xff2bd6, true); } },
  // errante: el habitante del Vacío. Alto y flaco, neutral hasta que le miras a la cara o le pegas; se teletransporta
  errante: { vida: 40, ancho: 0.6, alto: 2.9, vel: 2.6, ataque: 7, neutral: true, suelta: [['gel', 0, 1]], modelo() {
    const g = new THREE.Group(), c = 0x0c0a10;
    g.add(caja(0.42, 0.7, 0.22, c, 0, 2.0, 0)); g.add(caja(0.48, 0.44, 0.48, c, 0, 2.6, 0));
    g.add(caja(0.16, 0.05, 0.02, 0xd04cff, -0.12, 2.6, 0.25, true), caja(0.16, 0.05, 0.02, 0xd04cff, 0.12, 2.6, 0.25, true));
    const bi = pata(0.1, 1.45, 0.1, c, -0.27, 2.32, 0), bd = pata(0.1, 1.45, 0.1, c, 0.27, 2.32, 0); g.add(bi, bd); g.brazos = [bi, bd];
    g.patas = [pata(0.11, 1.65, 0.11, c, -0.1, 1.65, 0), pata(0.11, 1.65, 0.11, c, 0.1, 1.65, 0)]; g.add(...g.patas); return g; } },
  chispa: { vida: 20, ancho: 0.6, alto: 1.6, vel: 2.1, explota: true, suelta: [['gel', 1, 2]], modelo() {
    const g = new THREE.Group(); const c = 0x2fcf7a;
    g.add(caja(0.5, 0.9, 0.4, c, 0, 0.95, 0)); g.add(caja(0.5, 0.5, 0.5, 0x39ff88, 0, 1.65, 0));
    g.add(caja(0.1, 0.12, 0.02, 0x0a0a0a, -0.12, 1.7, 0.26), caja(0.1, 0.12, 0.02, 0x0a0a0a, 0.12, 1.7, 0.26), caja(0.14, 0.18, 0.02, 0x0a0a0a, 0, 1.55, 0.26));
    g.patas = [pata(0.22, 0.5, 0.22, c, -0.13, 0.5, 0.25), pata(0.22, 0.5, 0.22, c, 0.13, 0.5, 0.25), pata(0.22, 0.5, 0.22, c, -0.13, 0.5, -0.25), pata(0.22, 0.5, 0.22, c, 0.13, 0.5, -0.25)];
    g.add(...g.patas); return g; } },
};
function humanoide(cuerpo, piernas, ojos, flaco) {
  const g = new THREE.Group(); const a = flaco ? 0.16 : 0.24;
  g.add(caja(0.5, 0.75, 0.28, cuerpo, 0, 1.12, 0)); g.add(caja(0.5, 0.5, 0.5, cuerpo, 0, 1.75, 0));
  g.add(caja(0.12, 0.08, 0.02, ojos, -0.12, 1.78, 0.26, true), caja(0.12, 0.08, 0.02, ojos, 0.12, 1.78, 0.26, true));
  const bi = pata(a, 0.72, a, cuerpo, -0.37, 1.48, 0), bd = pata(a, 0.72, a, cuerpo, 0.37, 1.48, 0);
  bi.rotation.x = bd.rotation.x = flaco ? -0.2 : -1.4;
  g.add(bi, bd); g.brazos = [bi, bd];
  g.patas = [pata(a, 0.75, a, piernas, -0.13, 0.75, 0), pata(a, 0.75, a, piernas, 0.13, 0.75, 0)];
  g.add(...g.patas); return g;
}

export function crearMob(tipo, x, y, z) {
  const t = TIPOS[tipo]; const obj = t.modelo(); escena.add(obj);
  const e = { clase: 'mob', tipo, t, obj, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), ancho: t.ancho, alto: t.alto, vida: t.vida * (J.dif === 3 && !t.pasivo ? 1.5 : 1), rumbo: Math.random() * 6.28, pensar: 0, fase: 0, golpeado: 0, cd: 0, mecha: -1 };
  entes.push(e); return e;
}

// ---------- objetos tirados ----------
const texIcono = new Map();
function spriteDe(it) { const key = String(it); if (!texIcono.has(key)) { const im = new Image(); im.src = icono(it); const t = new THREE.Texture(im); im.onload = () => t.needsUpdate = true; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; texIcono.set(key, new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: 0.3 })); } const s = new THREE.Sprite(texIcono.get(key)); s.scale.set(0.38, 0.38, 1); return s; }
export function soltar(it, n, x, y, z, impulso) {
  if (!n) return; const obj = spriteDe(it); escena.add(obj);
  const e = { clase: 'item', it, n, obj, pos: new THREE.Vector3(x, y, z), vel: impulso ? impulso.clone() : new THREE.Vector3((Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2), ancho: 0.25, alto: 0.25, edad: 0 };
  entes.push(e); return e;
}

// ---------- flechas y bolas de fuego ----------
const geoFlecha = new THREE.BoxGeometry(0.06, 0.06, 0.6);
export function disparar(desde, dir, vel, dueno, tipo = 'flecha') {
  const obj = tipo === 'fuego' ? new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), mat(0xff2bd6, true)) : new THREE.Mesh(geoFlecha, mat(dueno === 'jug' ? 0x20e3ff : 0xff2bd6, true));
  escena.add(obj);
  const e = { clase: 'proy', tipo, dueno, obj, pos: desde.clone(), vel: dir.clone().normalize().multiplyScalar(vel), edad: 0, dano: tipo === 'fuego' ? 6 : dueno === 'jug' ? 7 : 3 };
  entes.push(e); if (tipo !== 'fuego') S.flecha(); return e;
}

// ---------- partículas ----------
const geoP = new THREE.BoxGeometry(0.1, 0.1, 0.1);
export function chispas(x, y, z, color, n = 10, fuerza = 3) {
  for (let i = 0; i < n; i++) {
    const obj = new THREE.Mesh(geoP, mat(color, true)); obj.position.set(x, y, z); escena.add(obj);
    entes.push({ clase: 'part', obj, pos: obj.position, vel: new THREE.Vector3((Math.random() - 0.5) * fuerza, Math.random() * fuerza, (Math.random() - 0.5) * fuerza), edad: 0, vida: 0.5 + Math.random() * 0.5 });
  }
}

// ---------- explosiones ----------
export function explotar(x, y, z, radio, romper, red) {
  if (red) { RED.enviarBoom(x, y, z); for (const o of RED.otrosJugadores()) { const d = Math.hypot(o.pos.x - x, o.pos.y + 0.9 - y, o.pos.z - z); if (d < radio * 2) RED.pegarA(o.id, Math.round((1 - d / (radio * 2)) * 14 * (J.dif === 3 ? 1.4 : J.dif === 1 ? 0.6 : 1)), { x, z }); } }
  S.boom(); chispas(x, y, z, 0xffd84a, 24, 9); chispas(x, y, z, 0xff2bd6, 16, 7);
  if (romper && J.modo !== 'creativo') {
    for (let dx = -radio; dx <= radio; dx++) for (let dy = -radio; dy <= radio; dy++) for (let dz = -radio; dz <= radio; dz++) {
      if (dx * dx + dy * dy + dz * dz > radio * radio + Math.random() * 2) continue;
      const bx = Math.floor(x) + dx, by = Math.floor(y) + dy, bz = Math.floor(z) + dz; const id = J.get(bx, by, bz);
      if (!id || BLOQ[id].dureza < 0 || id === B.OBSIDIANA || id === B.AGUA) continue;
      J.set(bx, by, bz, 0); if (Math.random() < 0.3) { const sl = BLOQ[id].suelta; if (sl !== 0 && sl !== -1) soltar(sl, 1, bx + 0.5, by + 0.5, bz + 0.5); }
    }
  }
  const p = J.jug.pos; const d = Math.hypot(p.x - x, p.y + 0.9 - y, p.z - z);
  if (d < radio * 2) { J.dano(Math.round((1 - d / (radio * 2)) * 14 * (J.dif === 3 ? 1.4 : J.dif === 1 ? 0.6 : 1)), { x, z }); }
  for (const e of entes) if (e.clase === 'mob') { const dm = e.pos.distanceTo(new THREE.Vector3(x, y, z)); if (dm < radio * 2) herirMob(e, (1 - dm / (radio * 2)) * 15, x, z); }
}

function saltoErrante(e, cerca) {
  // se teletransporta a un sitio con suelo a 8-24 bloques (o junto al jugador si 'cerca')
  const b = cerca ? J.jug.pos : e.pos;
  for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = cerca ? 2 + Math.random() * 3 : 8 + Math.random() * 16, x = Math.floor(b.x + Math.cos(a) * r), z = Math.floor(b.z + Math.sin(a) * r), y = J.superficie(x, z);
    if (y > 0 && Math.abs(y - b.y) < 12) { chispas(e.pos.x, e.pos.y + 1.4, e.pos.z, 0xb04cff, 14, 3); e.pos.set(x + 0.5, y, z + 0.5); e.vel.set(0, 0, 0); if (e.objetivo) e.objetivo.copy(e.pos); chispas(e.pos.x, e.pos.y + 1.4, e.pos.z, 0xb04cff, 14, 3); return; } }
}
const tmpMira = new THREE.Vector3(), tmpCam = new THREE.Vector3();
export function herirMob(e, n, dx, dz) {
  if (e.golpeado > 0.35 && n < 100) return false;
  if (e.remoto) { e.golpeado = 0.5; S.pega(); destello(e); RED.pegarMob(e.nid, n, { x: dx, z: dz }); return true; } // lo aplica su dueño
  e.vida -= n; e.golpeado = 0.5; S.pega(); if (e.t.neutral) { e.enfadado = true; if (Math.random() < 0.5 && e.vida > 0) saltoErrante(e); }
  const k = new THREE.Vector3(e.pos.x - dx, 0, e.pos.z - dz).normalize().multiplyScalar(6); e.vel.x = k.x; e.vel.z = k.z; e.vel.y = 4;
  destello(e);
  if (e.t.pasivo) { e.huye = 4; }
  if (e.vida <= 0) morirMob(e);
  return true;
}
function morirMob(e) {
  e.muerto = true; chispas(e.pos.x, e.pos.y + 0.8, e.pos.z, 0xffffff, 12, 3);
  for (const [it, a, b] of e.t.suelta) soltar(it, a + Math.floor(Math.random() * (b - a + 1)), e.pos.x, e.pos.y + 0.5, e.pos.z);
  J.alMatar && J.alMatar(e.tipo);
}

// ---------- IA y actualización ----------
const tmp = new THREE.Vector3();
export function actualizarEntes(dt, dia) {
  const jp = J.jug.pos;
  for (let i = entes.length - 1; i >= 0; i--) {
    const e = entes[i];
    if (e.clase === 'part') { e.vel.y -= 18 * dt; e.pos.addScaledVector(e.vel, dt); e.edad += dt; if (e.edad > e.vida) { escena.remove(e.obj); entes.splice(i, 1); } continue; }
    if (e.clase === 'item') {
      e.edad += dt; e.vel.y -= 16 * dt; e.vel.x *= 0.9; e.vel.z *= 0.9;
      const d = Math.hypot(jp.x - e.pos.x, jp.y + 0.8 - e.pos.y, jp.z - e.pos.z);
      if (e.edad > 0.5 && d < 2.2 && !J.jug.muerto) { e.vel.set((jp.x - e.pos.x) * 8, (jp.y + 0.8 - e.pos.y) * 8, (jp.z - e.pos.z) * 8); e.pos.addScaledVector(e.vel, dt); if (d < 0.9) { const sobra = J.dar(e.it, e.n); if (sobra < e.n) S.coger(); e.n = sobra; if (!sobra) { escena.remove(e.obj); entes.splice(i, 1); continue; } } }
      else mover(e, dt);
      e.obj.position.set(e.pos.x, e.pos.y + 0.2 + Math.sin(e.edad * 3) * 0.06, e.pos.z);
      if (e.edad > 300 || e.pos.y < -20) { escena.remove(e.obj); entes.splice(i, 1); }
      continue;
    }
    if (e.clase === 'proy') {
      e.edad += dt; if (e.tipo === 'flecha') e.vel.y -= 12 * dt;
      const paso = e.vel.clone().multiplyScalar(dt); const n = Math.ceil(paso.length() / 0.25); let fin = false;
      for (let s = 0; s < n && !fin; s++) {
        e.pos.addScaledVector(paso, 1 / n);
        const bx = Math.floor(e.pos.x), by = Math.floor(e.pos.y), bz = Math.floor(e.pos.z), id = J.get(bx, by, bz);
        if (id === B.NUCLEO && e.dueno === 'jug') { J.romperNucleo(bx, by, bz); fin = true; break; }
        if (J.solido(bx, by, bz)) { fin = true; if (e.tipo === 'fuego') explotar(e.pos.x, e.pos.y, e.pos.z, 2, false); break; }
        if (e.dueno !== 'jug') { if (Math.abs(jp.x - e.pos.x) < 0.5 && Math.abs(jp.z - e.pos.z) < 0.5 && e.pos.y > jp.y && e.pos.y < jp.y + 1.8) { if (e.tipo === 'fuego') explotar(e.pos.x, e.pos.y, e.pos.z, 2, false); else J.dano(e.dano, e.pos); fin = true; } }
        else {
          for (const m of entes) if (m.clase === 'mob' && !m.muerto && Math.abs(m.pos.x - e.pos.x) < m.ancho / 2 + 0.2 && Math.abs(m.pos.z - e.pos.z) < m.ancho / 2 + 0.2 && e.pos.y > m.pos.y && e.pos.y < m.pos.y + m.alto) { herirMob(m, e.dano, e.pos.x - e.vel.x, e.pos.z - e.vel.z); fin = true; break; }
          if (!fin && jefe && jefe.tocaPunto(e.pos, 1.2)) { jefe.herir(e.dano); fin = true; }
        }
      }
      e.obj.position.copy(e.pos); if (e.tipo === 'flecha') e.obj.lookAt(tmp.copy(e.pos).add(e.vel));
      if (fin || e.edad > 8) { escena.remove(e.obj); entes.splice(i, 1); }
      continue;
    }
    if (e.clase !== 'mob') continue;
    if (e.muerto) { quitarEnte(i); continue; }
    if (e.remoto) { // mob de otro jugador: solo se pinta, sin IA
      if (performance.now() - e.visto > 2000) { quitarEnte(i); continue; }
      e.golpeado = Math.max(0, e.golpeado - dt);
      const antes = e.pos.clone(); e.pos.lerp(e.objetivo, Math.min(1, dt * 10)); e.obj.position.copy(e.pos);
      const dr = ((e.rotObj - e.obj.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; e.obj.rotation.y += dr * Math.min(1, dt * 10);
      const vr = Math.hypot(e.pos.x - antes.x, e.pos.z - antes.z) / Math.max(dt, 1e-3); e.fase += vr * dt * 4;
      if (e.obj.patas) e.obj.patas.forEach((p, j) => p.rotation.x = Math.sin(e.fase + (j % 2 ? Math.PI : 0) + (j > 1 ? Math.PI : 0)) * Math.min(0.8, vr * 0.4));
      if (Math.random() < dt * 0.05 && Math.hypot(jp.x - e.pos.x, jp.z - e.pos.z) < 16) S.mob(e.tipo);
      continue;
    }
    const t = e.t; e.golpeado = Math.max(0, e.golpeado - dt); e.cd = Math.max(0, e.cd - dt);
    // desaparece si se aleja de MÍ (su dueño): fuera de mis chunks no hay suelo
    if (Math.hypot(jp.x - e.pos.x, jp.z - e.pos.z) > 90 || e.pos.y < -10) { quitarEnte(i); continue; }
    // persigue / huye del jugador más cercano, sea yo o uno remoto
    const bl = blanco(e), bp = bl.pos, dx = bp.x - e.pos.x, dz = bp.z - e.pos.z, dist = bl.d, dy = bp.y - e.pos.y;
    const pegar = n => bl.id ? RED.pegarA(bl.id, n, e.pos) : J.dano(n, e.pos);
    let quiero = 0, ang = e.rumbo;
    if (t.neutral && !e.enfadado && !bl.id && dist < 64 && J.modo !== 'creativo') { // ¿le estoy mirando a la cara?
      camara.getWorldDirection(tmpCam); tmpMira.set(e.pos.x - camara.position.x, e.pos.y + 2.6 - camara.position.y, e.pos.z - camara.position.z); const l = tmpMira.length();
      if (tmpMira.dot(tmpCam) / l > 1 - 0.025 / Math.max(1, l * 0.3)) { e.mirado = (e.mirado || 0) + dt; if (e.mirado > 0.25) e.enfadado = true; } else e.mirado = 0; }
    if (t.neutral && e.enfadado && dist > 8 && Math.random() < dt * 0.25) saltoErrante(e, true);
    if (t.neutral && !e.enfadado && Math.random() < dt * 0.02) saltoErrante(e);
    const persigue = !t.pasivo && (!t.neutral || e.enfadado) && dist < (t.neutral ? 64 : 20) && J.modo !== 'creativo' && Math.abs(dy) < 10;
    if (persigue) {
      ang = Math.atan2(dx, dz); quiero = 1;
      if (t.arquero) { if (dist < 7) quiero = -0.7; else if (dist < 14) quiero = 0; if (dist < 16 && e.cd <= 0) { e.cd = J.dif === 3 ? 1.2 : 2; const fo = new THREE.Vector3(e.pos.x, e.pos.y + 1.5, e.pos.z), fv = new THREE.Vector3(dx, dy + 0.8 + dist * 0.08, dz); disparar(fo, fv, 22, 'mob'); RED.conectado() && RED.enviarFlecha(fo, fv, 22); } }
      if (t.explota) {
        if (dist < 3) { if (e.mecha < 0) { e.mecha = 1.5; S.mecha(); } quiero = 0; }
        else if (e.mecha >= 0 && dist > 7) e.mecha = -1;
        if (e.mecha >= 0) { e.mecha -= dt; const s = 1 + (1.5 - e.mecha) * 0.15; e.obj.scale.set(s, s, s); if (e.mecha <= 0) { e.muerto = true; explotar(e.pos.x, e.pos.y + 0.8, e.pos.z, J.dif === 3 ? 4 : 3, true, true); continue; } }
      }
      if (t.ataque && dist < 1.3 && Math.abs(dy) < 1.8 && e.cd <= 0) { e.cd = 1; pegar(t.ataque * (J.dif === 3 ? 1.5 : J.dif === 1 ? 0.5 : 1)); }
    } else {
      e.pensar -= dt;
      if (e.huye > 0) { e.huye -= dt; ang = Math.atan2(-dx, -dz) + Math.sin(e.huye * 3) * 0.6; quiero = 1.8; }
      else if (e.pensar <= 0) { e.pensar = 2 + Math.random() * 5; e.anda = Math.random() < 0.55; e.rumbo = Math.random() * 6.28; }
      else quiero = e.anda ? 0.6 : 0; ang = e.huye > 0 ? ang : e.rumbo;
    }
    // quemarse al sol
    if (t.sol && dia > 0.8 && J.cieloAbierto(e.pos.x, e.pos.y + 1.8, e.pos.z) && !e.enAgua) { e.quema = (e.quema || 0) + dt; if (e.quema > 0.7) { e.quema = 0; chispas(e.pos.x, e.pos.y + 1, e.pos.z, 0xff8a1a, 5, 2); e.vida -= 2; if (e.vida <= 0) morirMob(e); } }
    if (e.golpeado < 0.3) {
      const v = t.vel * quiero; e.vel.x += (Math.sin(ang) * v - e.vel.x) * Math.min(1, dt * 8); e.vel.z += (Math.cos(ang) * v - e.vel.z) * Math.min(1, dt * 8);
    }
    e.vel.y -= (e.enAgua ? 6 : 28) * dt; if (e.enAgua) { e.vel.y = Math.max(e.vel.y, -2); if (quiero) e.vel.y += 14 * dt; }
    if (e.chocoLado && e.suelo && quiero) e.vel.y = 8.5;
    mover(e, dt);
    // no tirarse por precipicios si está paseando
    e.obj.position.copy(e.pos);
    const dif = ((ang - e.obj.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; e.obj.rotation.y += dif * Math.min(1, dt * 8);
    const vel = Math.hypot(e.vel.x, e.vel.z); e.fase += vel * dt * 4;
    if (e.obj.patas) e.obj.patas.forEach((p, j) => p.rotation.x = Math.sin(e.fase + (j % 2 ? Math.PI : 0) + (j > 1 ? Math.PI : 0)) * Math.min(0.8, vel * 0.4));
    if (Math.random() < dt * 0.05 && dist < 16) S.mob(e.tipo);
  }
  if (jefe) jefe.actualizar(dt);
}

// ---------- aparición de seres ----------
let reloj = 0;
export function aparecer(dt, dia, vacio) {
  reloj -= dt; if (reloj > 0) return; reloj = 1;
  if (vacio) {
    const n = entes.filter(e => e.clase === 'mob' && e.tipo === 'errante').length; if (n >= 24 || Math.random() < 0.6) return;
    const jp = J.jug.pos, ang = Math.random() * 6.28, r = 24 + Math.random() * 40, x = Math.floor(jp.x + Math.sin(ang) * r), z = Math.floor(jp.z + Math.cos(ang) * r);
    for (let i = 0; i < 4; i++) { const xx = x + Math.floor(Math.random() * 7) - 3, zz = z + Math.floor(Math.random() * 7) - 3, y = J.superficie(xx, zz); if (y > 0 && J.get(xx, y - 1, zz) === B.PIEDRA_VACIO) crearMob('errante', xx + 0.5, y, zz + 0.5); }
    return;
  }
  const jp = J.jug.pos;
  const mobs = entes.filter(e => e.clase === 'mob'); const hostiles = mobs.filter(e => !e.t.pasivo).length, pasivos = mobs.length - hostiles;
  const ang = Math.random() * 6.28, r = 24 + Math.random() * 22;
  const x = Math.floor(jp.x + Math.sin(ang) * r), z = Math.floor(jp.z + Math.cos(ang) * r);
  const y = J.superficie(x, z); if (y < 0) return;
  const suelo = J.get(x, y - 1, z);
  const maxH = J.dif === 3 ? 22 : 14;
  if (J.dif > 0 && hostiles < maxH && (dia < 0.4 || Math.random() < 0.25)) {
    // de noche en superficie; de día solo bajo tierra (cuevas)
    let yy = y; if (dia >= 0.4) { yy = J.cueva(x, z, jp.y); if (yy < 0) return; }
    const r2 = Math.random(); crearMob(r2 < 0.45 ? 'sombra' : r2 < 0.75 ? 'arquero' : 'chispa', x + 0.5, yy, z + 0.5);
  } else if (pasivos < 10 && dia > 0.4 && suelo === B.CESPED && Math.random() < 0.5) {
    const tipo = Math.random() < 0.55 ? 'jabali' : 'oveja'; const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) crearMob(tipo, x + 0.5 + i * 0.7, y, z + 0.5);
  }
}

// ---------- el Leviatán del Vacío ----------
export let jefe = null;
export function crearJefe(vivo) {
  if (jefe || !vivo) return;
  const segs = []; const g = new THREE.Group(); escena.add(g);
  for (let i = 0; i < 16; i++) {
    const s = i === 0 ? 3.2 : Math.max(1, 2.6 - i * 0.1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s * 1.3), mat(i === 0 ? 0x2a1240 : i % 2 ? 0x3a1a5a : 0x24103a));
    if (i === 0) {
      m.add(caja(0.5, 0.3, 0.1, 0xff2bd6, -0.8, 0.5, 2.1, true), caja(0.5, 0.3, 0.1, 0xff2bd6, 0.8, 0.5, 2.1, true));
      m.add(caja(0.3, 0.9, 0.3, 0x9b59ff, -1, 1.6, -0.6, true), caja(0.3, 0.9, 0.3, 0x9b59ff, 1, 1.6, -0.6, true));
      m.add(caja(2.4, 0.4, 1.4, 0x1a0a2a, 0, -1.3, 1.0));
    } else if (i % 2 === 0) m.add(caja(0.25, 0.7, 0.25, 0x20e3ff, 0, s * 0.55, 0, true));
    if (i === 3 || i === 4) { const ala = caja(9 - (i - 3) * 2, 0.15, 3, 0x4a1a7a, 0, 0, 0); ala.name = 'ala'; m.add(ala); }
    m.position.set(0, 90, -60 - i * 2); g.add(m); segs.push(m);
  }
  const rayo = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xff66e8 }));
  escena.add(rayo);
  const VIDA = 200;
  jefe = { segs, g, rayo, vida: VIDA, max: VIDA, estado: 'circular', t: 0, ang: 0, cd: 20, pego: false, objetivo: new THREE.Vector3(), herido: 0,
    tocaPunto(p, r) { for (const s of segs) if (s.position.distanceTo(p) < r + 1.6) return true; return false; },
    herir(n) { if (this.vida <= 0 || this.herido > 0) return; this.herido = 0.4; this.vida -= n; S.pega(); chispas(segs[0].position.x, segs[0].position.y, segs[0].position.z, 0xff2bd6, 8, 4); segs.forEach(s => s.material = mat(0xff4060)); setTimeout(() => segs.forEach((s, i) => s.material = mat(i === 0 ? 0x2a1240 : i % 2 ? 0x3a1a5a : 0x24103a)), 150); if (this.estado !== 'picado') { this.estado = 'picado'; this.t = 0; } if (this.vida <= 0) this.morir(); },
    morir() { S.rugido(); this.estado = 'muere'; this.t = 0; },
    actualizar(dt) {
      const cab = segs[0], jp = J.jug.pos; this.t += dt; this.cd -= dt; this.herido = Math.max(0, this.herido - dt);
      // curación desde núcleos
      let cerca = null, dmin = 1e9;
      for (const [px, pz, ph] of PILARES) if (J.get(px, ph + 2, pz) === B.NUCLEO) { const d = Math.hypot(cab.position.x - px, cab.position.z - pz); if (d < dmin) { dmin = d; cerca = [px + 0.5, ph + 2.5, pz + 0.5]; } }
      if (cerca && dmin < 70 && this.vida > 0) { this.vida = Math.min(this.max, this.vida + dt * 2); rayo.visible = true; rayo.geometry.setFromPoints([new THREE.Vector3(...cerca), cab.position.clone()]); } else rayo.visible = false;
      if (this.estado === 'muere') {
        cab.position.y += dt * 4; segs.forEach(s => s.rotation.y += dt * 3);
        if (Math.random() < dt * 12) chispas(cab.position.x + (Math.random() - 0.5) * 8, cab.position.y + (Math.random() - 0.5) * 6, cab.position.z + (Math.random() - 0.5) * 8, Math.random() < 0.5 ? 0xff2bd6 : 0x20e3ff, 10, 10);
        if (this.t > 5) { escena.remove(g); escena.remove(rayo); jefe = null; J.jefeVencido(); }
        return;
      }
      if (this.estado === 'circular') {
        this.ang += dt * 0.35; const r = 48 + Math.sin(this.t * 0.3) * 8;
        this.objetivo.set(Math.cos(this.ang) * r, 94 + Math.sin(this.t * 0.7) * 8, Math.sin(this.ang) * r);
        if (this.cd <= 0) { this.cd = J.dif === 3 ? 4 : 6.5; this.estado = Math.random() < 0.55 ? 'picado' : 'fuego'; this.t = 0; }
      } else if (this.estado === 'picado') {
        this.objetivo.set(jp.x, jp.y + 1, jp.z);
        if (cab.position.distanceTo(this.objetivo) < 3 || this.t > 7) { this.estado = 'subir'; this.t = 0; }
      } else if (this.estado === 'subir') {
        this.objetivo.set(cab.position.x * 1.2, 100, cab.position.z * 1.2); if (this.t > 2.5) { this.estado = 'circular'; this.t = 0; this.cd = 5; }
      } else if (this.estado === 'fuego') {
        this.objetivo.set(jp.x + 20, jp.y + 18, jp.z + 20);
        if (this.t > 1.2 && this.t < 4 && Math.random() < dt * 2.5) disparar(cab.position.clone(), new THREE.Vector3(jp.x - cab.position.x, jp.y + 1 - cab.position.y, jp.z - cab.position.z), 16, 'jefe', 'fuego');
        if (this.t > 4.5) { this.estado = 'circular'; this.t = 0; this.cd = 6; }
      }
      const vel = this.estado === 'picado' ? 20 : 13;
      const dir = this.objetivo.clone().sub(cab.position); const d = dir.length(); if (d > 0.1) dir.multiplyScalar(1 / d);
      cab.userData.dir = (cab.userData.dir || new THREE.Vector3(0, 0, 1)).lerp(dir, Math.min(1, dt * 2.2)).normalize();
      cab.position.addScaledVector(cab.userData.dir, vel * dt);
      cab.lookAt(tmp.copy(cab.position).add(cab.userData.dir));
      for (let i = 1; i < segs.length; i++) { const a = segs[i - 1], s = segs[i]; const sep = 2.1; const v = s.position.clone().sub(a.position); const l = v.length(); if (l > sep) s.position.copy(a.position).addScaledVector(v, sep / l); s.lookAt(a.position); }
      segs.forEach((s, i) => s.children.forEach(c => { if (c.name === 'ala') c.rotation.z = Math.sin(this.t * 4 + i) * 0.4; }));
      // golpe al jugador
      if (this.estado === 'circular') this.pego = false;
      if (!J.jug.muerto && !this.pego && cab.position.distanceTo(tmp.set(jp.x, jp.y + 0.9, jp.z)) < 3) { this.pego = true; J.dano(J.dif === 3 ? 8 : J.dif === 1 ? 3 : 5, cab.position, 8); if (this.estado === 'picado') { this.estado = 'subir'; this.t = 0; } }
      if (Math.random() < dt * 0.08) S.rugido();
    },
  };
}
export function quitarJefe() { if (jefe) { escena.remove(jefe.g); escena.remove(jefe.rayo); jefe = null; } }
