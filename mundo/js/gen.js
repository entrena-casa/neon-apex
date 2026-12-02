// Generación del mundo (se ejecuta en el worker). Determinista con la semilla.
import { crearRuido, hash3 } from './ruido.js';
import { B } from './bloques.js';

export const CS = 16, H = 128, MAR = 40;
export const idx = (x, y, z) => x + z * CS + y * 256;

let R = null, SEM = 0;
export function semilla(s) { SEM = s | 0; R = crearRuido(SEM); }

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
    // menas en vetas
    for (let y = 1; y < h - 2; y++) {
      const i = idx(x, y, z), id = d[i]; if (id !== B.PIEDRA && id !== B.PIEDRA_PROFUNDA) continue;
      const cel = hash3(wx >> 1, y >> 1, wz >> 1, SEM + 11);
      if (hash3(wx, y, wz, SEM + 12) < 0.35) continue;
      if (y < 12 && cel < 0.0016) d[i] = B.OBSIDIANA;
      else if (y < 16 && cel < 0.0032) d[i] = B.NEONITA;
      else if (y < 34 && cel < 0.0105) d[i] = B.ORO;
      else if (y < 70 && cel < 0.024) d[i] = B.HIERRO;
      else if (cel < 0.045) d[i] = B.CARBON;
      else if (cel > 0.985) d[i] = B.GRAVA;
    }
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
  // árboles (también los de columnas vecinas que asoman)
  const set = (x, y, z, id, blando) => { if (x < 0 || x >= CS || z < 0 || z >= CS || y < 0 || y >= H) return; const i = idx(x, y, z); if (blando && d[i] !== 0 && d[i] !== B.HIERBA) return; d[i] = id; };
  for (let z = -3; z < CS + 3; z++) for (let x = -3; x < CS + 3; x++) {
    const b = bio(x, z), h = alt(x, z); if (h < MAR || b === 0 || b === 1 || b === 4) continue;
    const prob = b === 3 ? 0.045 : b === 5 ? 0.02 : b === 6 ? 0.008 : 0.004;
    const r = hash3(x0 + x, 7, z0 + z, SEM + 30); if (r >= prob) continue;
    if (h > 100) continue;
    const alto = 4 + Math.floor(hash3(x0 + x, 8, z0 + z, SEM) * 3);
    arbol(set, x, h + 1, z, b === 5 || (b === 6 && h > 80) ? 'pino' : 'roble', b === 5 ? alto + 2 : alto);
    if (x >= 0 && x < CS && z >= 0 && z < CS) d[idx(x, h, z)] = B.TIERRA;
  }
  return d;
}

// ---- El Vacío: isla central, pilares con núcleos, islas lejanas ----
export const PILARES = (() => { const p = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; p.push([Math.round(Math.cos(a) * 34), Math.round(Math.sin(a) * 34), 76 + (i * 7) % 4 * 6]); } return p; })();
function vacio(d, cx, cz) {
  const x0 = cx * CS, z0 = cz * CS;
  for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const wx = x0 + x, wz = z0 + z, r = Math.hypot(wx, wz);
    // isla central
    const borde = 62 + R.r2(wx / 30, wz / 30) * 10;
    if (r < borde) {
      const top = 60 + Math.floor(R.r2(wx / 22, wz / 22) * 2);
      const prof = Math.floor((1 - (r / borde) ** 2) * 26) + 2;
      for (let y = top - prof; y <= top; y++) d[idx(x, y, z)] = B.PIEDRA_VACIO;
    } else if (r > 150) {
      // archipiélago exterior
      const n = R.r3(wx / 40, 0, wz / 40);
      if (n > 0.35) { const top = 58 + Math.floor(R.r2(wx / 25 + 9, wz / 25) * 6); const prof = Math.floor((n - 0.35) * 40); for (let y = top - prof; y <= top; y++) d[idx(x, y, z)] = B.PIEDRA_VACIO; if (hash3(wx, 1, wz, SEM) < 0.004) d[idx(x, top + 1, z)] = B.LAMPARA; }
    }
    // pilares de obsidiana con núcleo
    for (const [px, pz, ph] of PILARES) {
      if (Math.hypot(wx - px, wz - pz) <= 3.2) { for (let y = 55; y <= ph; y++) d[idx(x, y, z)] = B.OBSIDIANA; if (wx === px && wz === pz) d[idx(x, ph + 1, z)] = B.NUCLEO; }
    }
  }
}
