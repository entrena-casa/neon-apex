// Generación del mundo (se ejecuta en el worker). Determinista con la semilla.
import { crearRuido, hash3 } from './ruido.js';
import { B } from './bloques.js';

export const CS = 16, H = 128, MAR = 40;
export const idx = (x, y, z) => x + z * CS + y * 256;

let R = null, SEM = 0;
export function semilla(s) { SEM = s | 0; R = crearRuido(SEM); hacerPilares(); }

// bioma: 0 océano 1 playa 2 llanura 3 bosque 4 desierto 5 nieve 6 montaña
export function columna(x, z) {
  const c = R.fbm2(x / 700, z / 700, 4);
  const m = R.fbm2(x / 260 + 50, z / 260 - 50, 3);
  const d = R.fbm2(x / 55, z / 55, 3);
  let h = MAR + 4 + c * 26 + d * 4;
  let mont = 0;
  if (m > 0.22) { const r = 1 - Math.abs(R.r2(x / 90, z / 90)); mont = (m - 0.22) * (40 + r * 70); h += mont; }
  h = Math.max(4, Math.min(H - 8, Math.floor(h)));
  const temp = R.fbm2(x / 800 + 300, z / 800 + 300, 2) - (h > 82 ? (h - 82) / 30 : 0);
  const hum = R.fbm2(x / 600 - 400, z / 600 - 400, 2);
  let bio;
  if (h < MAR - 1) bio = 0; else if (h <= MAR + 1 && c < 0.1) bio = 1;
  else if (mont > 18 && h > 78) bio = temp < 0.1 ? 5 : 6;
  else if (temp < -0.3) bio = 5; else if (temp > 0.32 && hum < 0.05) bio = 4;
  else if (hum > 0.12) bio = 3; else bio = 2;
  return [h, bio];
}

function arbol(set, x, y, z, tipo, alto) {
  if (tipo === 'pino') {
    for (let i = 0; i < alto; i++) set(x, y + i, z, B.TRONCO_OSCURO);
    for (let ly = 2; ly <= alto + 1; ly++) { const r = Math.max(0, Math.floor((alto + 1 - ly) / 2.2)) + (ly === alto + 1 ? 0 : 0); for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && !(dx === 0 && dz === 0 && ly < alto)) set(x + dx, y + ly, z + dz, B.HOJAS_OSCURAS, true); }
    set(x, y + alto + 1, z, B.HOJAS_OSCURAS, true); set(x, y + alto + 2, z, B.HOJAS_OSCURAS, true);
    return;
  }
  for (let i = 0; i < alto; i++) set(x, y + i, z, B.TRONCO);
  for (let ly = alto - 3; ly <= alto; ly++) {
    const r = ly >= alto - 1 ? 1 : 2;
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (Math.abs(dx) === r && Math.abs(dz) === r && (ly === alto || hash3(x + dx, ly, z + dz, SEM) < 0.5)) continue;
      if (dx === 0 && dz === 0 && ly < alto) continue;
      set(x + dx, y + ly, z + dz, B.HOJAS, true);
    }
  }
}

export function generar(dim, cx, cz) {
  const d = new Uint8Array(CS * CS * H);
  if (dim === 1) { vacio(d, cx, cz); return d; }
  const x0 = cx * CS, z0 = cz * CS;
  const alturas = new Int16Array(36 * 36), biomas = new Uint8Array(36 * 36);
  for (let z = -10; z < 26; z++) for (let x = -10; x < 26; x++) { const [h, b] = columna(x0 + x, z0 + z); alturas[(z + 10) * 36 + x + 10] = h; biomas[(z + 10) * 36 + x + 10] = b; }
  const alt = (x, z) => alturas[(z + 10) * 36 + x + 10], bio = (x, z) => biomas[(z + 10) * 36 + x + 10];
  for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const h = alt(x, z), b = bio(x, z), wx = x0 + x, wz = z0 + z;
    const sup = b === 4 || b === 1 || b === 0 ? B.ARENA : b === 5 ? B.NIEVE : b === 6 ? (h > 95 ? B.PIEDRA : B.CESPED) : B.CESPED;
    const sub = b === 4 || b === 1 ? B.ARENA : b === 0 ? (h < MAR - 8 ? B.GRAVA : B.ARENA) : b === 6 && h > 95 ? B.PIEDRA : B.TIERRA;
    for (let y = 0; y <= h; y++) {
      let id;
      if (y === 0 || (y < 4 && hash3(wx, y, wz, SEM) < 0.5 / y)) id = B.LECHO;
      else if (y === h) id = h < MAR && sup === B.CESPED ? B.TIERRA : sup;
      else if (y > h - 4) id = sub === B.ARENA && y < h - 2 ? B.ARENISCA : sub;
      else id = y < 18 + Math.floor(hash3(wx, 0, wz, SEM + 3) * 3) ? B.PIEDRA_PROFUNDA : B.PIEDRA;
      d[idx(x, y, z)] = id;
    }
    // cuevas: túneles (espagueti) y cavernas grandes
    for (let y = 5; y < h - 3; y++) {
      const a = R.r3(wx / 38, y / 26, wz / 38), c2 = R.r3(wx / 38 + 99, y / 26, wz / 38 - 77);
      let hueco = Math.abs(a) < 0.055 && Math.abs(c2) < 0.055;
      if (!hueco && y < 50) { const g = R.r3(wx / 70, y / 40, wz / 70 + 500); hueco = g > 0.8 - (50 - y) * 0.003; }
      if (hueco) d[idx(x, y, z)] = 0;
    }
    if (h < MAR) for (let y = h + 1; y <= MAR; y++) d[idx(x, y, z)] = (b === 5 && y === MAR) ? B.HIELO : B.AGUA;
    // plantas
    if (h >= MAR && d[idx(x, h, z)] === B.CESPED && d[idx(x, h + 1, z)] === 0) {
      const r = hash3(wx, 1, wz, SEM + 20);
      if (r < (b === 3 ? 0.12 : 0.22)) d[idx(x, h + 1, z)] = B.HIERBA;
      else if (r < (b === 3 ? 0.14 : 0.245)) d[idx(x, h + 1, z)] = r < 0.235 ? B.FLOR : B.FLOR_AZUL;
      else if (b === 2 && r > 0.9985) d[idx(x, h + 1, z)] = B.CALABAZA;
    }
    if (b === 4 && h > MAR && d[idx(x, h, z)] === B.ARENA && hash3(wx, 2, wz, SEM + 21) < 0.006) {
      const ch = 1 + Math.floor(hash3(wx, 3, wz, SEM) * 3); for (let i = 1; i <= ch; i++) d[idx(x, h + i, z)] = B.CACTUS;
    }
  }
  // menas: vetas por chunk como en el juego clásico (nº de vetas × tamaño, altura máxima); se miran también los chunks vecinos
  // porque una veta puede cruzar el borde. La neonita es MUY rara (aprox. 1 veta pequeña cada 6 chunks, bajo y=14): ~30 min buscando
  const VETAS = [[B.CARBON, 20, 17, 0, 128], [B.HIERRO, 20, 9, 0, 64], [B.ORO, 2, 9, 0, 32], [B.OBSIDIANA, 1, 5, 0, 12], [B.GRAVA, 8, 33, 0, 128], [B.NEONITA, 1, 3, 1, 14, 1 / 6]];
  for (let ocx = -1; ocx <= 1; ocx++) for (let ocz = -1; ocz <= 1; ocz++) {
    const bx = x0 + ocx * CS, bz = z0 + ocz * CS;
    VETAS.forEach(([id, n, tam, y0, y1, prob], vi) => {
      for (let v = 0; v < n; v++) {
        const sem = SEM + 100 + vi * 37 + v;
        if (prob && hash3(bx, vi, bz, sem + 5) >= prob) continue;
        let px = bx + hash3(bx, v, bz, sem) * CS, py = y0 + hash3(bx, v + 50, bz, sem) * (y1 - y0), pz = bz + hash3(bx, v + 99, bz, sem) * CS;
        // la veta es una línea corta que se va engordando: cada paso pone un bloque y se mueve un poco
        const ang = hash3(bx, v, bz, sem + 1) * 6.283, dx = Math.cos(ang) * 0.55, dz = Math.sin(ang) * 0.55, dy = (hash3(bx, v, bz, sem + 2) - 0.5) * 0.5;
        for (let k = 0; k < tam; k++) {
          const jx = Math.floor(px + (hash3(k, v, vi, sem + 3) - 0.5) * 1.6), jy = Math.floor(py + (hash3(k, v, vi, sem + 4) - 0.5) * 1.6), jz = Math.floor(pz + (hash3(k, v, vi, sem + 6) - 0.5) * 1.6);
          px += dx; py += dy; pz += dz;
          const lx = jx - x0, lz = jz - z0; if (lx < 0 || lx >= CS || lz < 0 || lz >= CS || jy < 1 || jy >= H) continue;
          const i = idx(lx, jy, lz), was = d[i]; if (was === B.PIEDRA || was === B.PIEDRA_PROFUNDA) d[i] = id;
        }
      }
    });
  }
  // árboles (también los de columnas vecinas que asoman)
  const set = (x, y, z, id, blando) => { if (x < 0 || x >= CS || z < 0 || z >= CS || y < 0 || y >= H) return; const i = idx(x, y, z); if (blando && d[i] !== 0 && d[i] !== B.HIERBA) return; d[i] = id; };
  for (let z = -3; z < CS + 3; z++) for (let x = -3; x < CS + 3; x++) {
    const b = bio(x, z), h = alt(x, z); if (h < MAR || b === 0 || b === 1 || b === 4) continue;
    const prob = b === 3 ? 10 / 256 : b === 5 ? 0.1 / 256 : b === 6 ? 0.1 / 256 : 0.05 / 256; // árboles por chunk: bosque 10, llanura 0,05, nieve/montaña 0,1
    const r = hash3(x0 + x, 7, z0 + z, SEM + 30); if (r >= prob) continue;
    if (h > 100) continue;
    const alto = 4 + Math.floor(hash3(x0 + x, 8, z0 + z, SEM) * 3);
    arbol(set, x, h + 1, z, b === 5 || (b === 6 && h > 80) ? 'pino' : 'roble', b === 5 ? alto + 2 : alto);
    if (x >= 0 && x < CS && z >= 0 && z < CS) d[idx(x, h, z)] = B.TIERRA;
  }
  return d;
}

// ---- El Vacío (medidas del End clásico): isla central de radio ~100, 10 pilares fijos, fuente en (0,0),
//      plataforma de llegada en (100,48,0), vacío hasta 1024 bloques y después islas lejanas con plantas ----
const CENTROS = [[-42, -1], [-34, -25], [-34, 24], [-13, -40], [-13, 39], [12, -40], [12, 39], [33, -25], [33, 24], [42, 0]];
export const PILARES = [];
function hacerPilares() {
  const orden = [...Array(10).keys()].sort((a, b) => hash3(a, 7, 3, SEM) - hash3(b, 7, 3, SEM));
  PILARES.length = 0; CENTROS.forEach(([x, z], i) => { const k = orden[i]; PILARES.push([x, z, 76 + k * 3, 3 + Math.floor(k / 3), k === 1 || k === 2]); });
}
function coro(set, x, y, z, s, nivel = 0) {
  // planta fina y alta: tallo de 3-5, ramas a los lados, flor en cada punta (casi todas acaban en 13-16 de alto)
  const h = 3 + Math.floor(hash3(x, y, z, s) * 3);
  for (let i = 0; i < h; i++) set(x, y + i, z, B.CORO);
  if (nivel >= 3) { set(x, y + h, z, B.FLOR_CORO); return; }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]; let ramas = 0;
  for (let k = 0; k < 4; k++) if (hash3(x + k, y + h, z, s + nivel) < (nivel ? 0.3 : 0.5)) { const [dx, dz] = dirs[k]; ramas++; set(x + dx, y + h - 1, z + dz, B.CORO); coro(set, x + dx, y + h - 1, z + dz, s + 7, nivel + 1); }
  if (!ramas || hash3(x, y + h, z, s + 9) < 0.5) coro(set, x, y + h, z, s + 3, nivel + 1);
}
// islas lejanas: una celda de 24 bloques puede tener una isla (cono con la cima casi plana)
export const ISLA_CEL = 24;
export function islaDe(cxI, czI) {
  if (hash3(cxI, 11, czI, SEM + 50) > 0.38) return null;
  const x = cxI * ISLA_CEL + Math.floor(hash3(cxI, 12, czI, SEM) * ISLA_CEL), z = czI * ISLA_CEL + Math.floor(hash3(cxI, 13, czI, SEM) * ISLA_CEL);
  if (Math.hypot(x, z) < 1024) return null;
  const rad = 6 + Math.floor(hash3(cxI, 14, czI, SEM) * 26), top = 50 + Math.floor(hash3(cxI, 15, czI, SEM) * 12), pend = 0.9 + hash3(cxI, 16, czI, SEM) * 1.4;
  return { x, z, rad, top, pend, alta: rad >= 18 };
}
function vacio(d, cx, cz) {
  const x0 = cx * CS, z0 = cz * CS;
  const set = (x, y, z, id) => { x -= x0; z -= z0; if (x >= 0 && x < CS && z >= 0 && z < CS && y > 0 && y < H) d[idx(x, y, z)] = id; };
  const islas = [];
  const c0x = Math.floor((x0 - 40) / ISLA_CEL), c1x = Math.floor((x0 + CS + 40) / ISLA_CEL), c0z = Math.floor((z0 - 40) / ISLA_CEL), c1z = Math.floor((z0 + CS + 40) / ISLA_CEL);
  if (Math.hypot(x0, z0) > 950) for (let a = c0x; a <= c1x; a++) for (let b = c0z; b <= c1z; b++) { const i = islaDe(a, b); if (i) islas.push(i); }
  for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const wx = x0 + x, wz = z0 + z, r = Math.hypot(wx, wz);
    // isla central: fuerza = clamp(100 − r, −100, 80), con un poco de ruido para el borde irregular
    const v = Math.min(80, 100 - r + R.r2(wx / 18, wz / 18) * 6 + R.r2(wx / 6, wz / 6) * 2);
    if (v > 0) {
      const top = 58 + Math.floor(R.r2(wx / 45, wz / 45) * 1.4 - Math.max(0, (14 - v) / 5));
      let fondo = top - Math.floor(v * 0.55 + 2 + R.r2(wx / 8, wz / 8) * 3);
      if (Math.hypot(wx - 100, wz) < 9) fondo = Math.max(fondo, 53); // la plataforma de llegada queda al aire, bajo el borde
      for (let y = Math.max(1, fondo); y <= top; y++) d[idx(x, y, z)] = B.PIEDRA_VACIO;
    }
    for (const I of islas) {
      const di = Math.hypot(wx - I.x, wz - I.z) + R.r2(wx / 7, wz / 7) * 2.5; if (di >= I.rad) continue;
      const top = I.top + Math.floor(R.r2(wx / 20, wz / 20) * 1.5), fondo = top - Math.floor((I.rad - di) * I.pend) - 1;
      for (let y = Math.max(1, fondo); y <= top; y++) d[idx(x, y, z)] = B.PIEDRA_VACIO;
    }
  }
  // fuente de salida en (0,0): cuenco de roca madre de 7 de ancho, columna central de 4 con 4 antorchas
  if (x0 <= 4 && x0 + CS > -4 && z0 <= 4 && z0 + CS > -4) {
    const sup = 60;
    for (let y = sup - 6; y <= sup + 1; y++) for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) set(x, y, z, 0);
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { const r = Math.hypot(x, z); if (r > 3.6) continue;
      set(x, sup - 2, z, B.LECHO); if (r > 2.5) { set(x, sup - 1, z, B.LECHO); set(x, sup, z, B.LECHO); } set(x, sup - 3, z, B.PIEDRA_VACIO); }
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) { const r = Math.hypot(x, z); if (r > 3.6 && r < 4.6) { set(x, sup - 1, z, B.PIEDRA_VACIO); set(x, sup - 2, z, B.PIEDRA_VACIO); } }
    for (let y = sup - 1; y <= sup + 2; y++) set(0, y, 0, B.LECHO);
    set(1, sup + 1, 0, B.ANTORCHA); set(-1, sup + 1, 0, B.ANTORCHA); set(0, sup + 1, 1, B.ANTORCHA); set(0, sup + 1, -1, B.ANTORCHA);
  }
  // plataforma de llegada: obsidiana 5×5 en (100,48,0)
  if (x0 <= 102 && x0 + CS > 98 && z0 <= 2 && z0 + CS > -2) for (let x = 98; x <= 102; x++) for (let z = -2; z <= 2; z++) { set(x, 48, z, B.OBSIDIANA); for (let y = 49; y <= 51; y++) set(x, y, z, 0); }
  // pilares de obsidiana desde y=0; roca madre arriba y núcleo encima; jaula de reja en los dos más bajos de radio 3
  for (const [px, pz, ph, rad, jaula] of PILARES) {
    if (px + rad + 3 < x0 || px - rad - 3 >= x0 + CS || pz + rad + 3 < z0 || pz - rad - 3 >= z0 + CS) continue;
    for (let wx = px - rad; wx <= px + rad; wx++) for (let wz = pz - rad; wz <= pz + rad; wz++)
      if ((wx - px) ** 2 + (wz - pz) ** 2 <= rad * rad + 1) for (let y = 1; y <= ph; y++) set(wx, y, wz, B.OBSIDIANA);
    set(px, ph + 1, pz, B.LECHO); set(px, ph + 2, pz, B.NUCLEO);
    if (jaula) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 0; dy <= 3; dy++) {
      const lado = Math.abs(dx) === 2 || Math.abs(dz) === 2;
      if (lado || dy === 3) set(px + dx, ph + 1 + dy, pz + dz, B.REJA);
    }
  }
  // plantas coro solo en las islas grandes (tierras altas), 0-4 por chunk
  for (const I of islas) if (I.alta) for (let k = 0; k < 6; k++) {
    const a = hash3(I.x, k, I.z, SEM + 60) * 6.283, rr = hash3(I.x, k + 20, I.z, SEM) * (I.rad - 4);
    const wx = Math.round(I.x + Math.cos(a) * rr), wz = Math.round(I.z + Math.sin(a) * rr);
    if (wx < x0 - 6 || wx >= x0 + CS + 6 || wz < z0 - 6 || wz >= z0 + CS + 6) continue;
    coro(set, wx, I.top + Math.floor(R.r2(wx / 20, wz / 20) * 1.5) + 1, wz, SEM + k);
  }
}
