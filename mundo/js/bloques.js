// Bloques y objetos de NEON BLOQUES. Texturas pixel-art propias, generadas por código.
import { hash3 } from './ruido.js';

// caras: [arriba, lados, abajo] → nombre de textura
export const B = {
  AIRE: 0, CESPED: 1, TIERRA: 2, PIEDRA: 3, ROCA: 4, ARENA: 5, GRAVA: 6, TRONCO: 7, TABLONES: 8, HOJAS: 9,
  AGUA: 10, CRISTAL: 11, CARBON: 12, HIERRO: 13, ORO: 14, NEONITA: 15, LECHO: 16, NIEVE: 17, MESA: 18, HORNO: 19,
  LADRILLO: 20, OBSIDIANA: 21, CACTUS: 22, PIEDRA_PULIDA: 23, LAMPARA: 24, PIEDRA_VACIO: 25, NUCLEO: 26, PORTAL: 27,
  LANA: 28, PIEDRA_PROFUNDA: 29, ARENISCA: 30, CALABAZA: 31, TRONCO_OSCURO: 32, HOJAS_OSCURAS: 33, HIELO: 34,
  HIERBA: 35, FLOR: 36, FLOR_AZUL: 37, ANTORCHA: 38, COFRE: 39, CAMA: 40,
  AGUA_F: 41, // 41..47 = agua corriendo, nivel 1..7
  REJA: 48, CORO: 49, FLOR_CORO: 50,
};
// dureza (s a mano), herramienta buena, nivel mínimo para soltar algo, lo que suelta
export const BLOQ = [];
const def = (id, nombre, tex, o = {}) => BLOQ[id] = Object.assign({ id, nombre, tex, solido: true, transp: false, dureza: 1, herr: null, nivel: 0, suelta: id, luz: 0 }, o);
def(B.AIRE, 'Aire', null, { solido: false, transp: true, dureza: 0, suelta: 0 });
def(B.CESPED, 'Césped', ['cesped_arriba', 'cesped_lado', 'tierra'], { dureza: 0.6, herr: 'pala', suelta: B.TIERRA });
def(B.TIERRA, 'Tierra', ['tierra'], { dureza: 0.5, herr: 'pala' });
def(B.PIEDRA, 'Piedra', ['piedra'], { dureza: 1.5, herr: 'pico', nivel: 1, suelta: B.ROCA });
def(B.ROCA, 'Roca', ['roca'], { dureza: 2, herr: 'pico', nivel: 1 });
def(B.ARENA, 'Arena', ['arena'], { dureza: 0.5, herr: 'pala', cae: true });
def(B.GRAVA, 'Grava', ['grava'], { dureza: 0.6, herr: 'pala', cae: true });
def(B.TRONCO, 'Tronco', ['tronco_arriba', 'tronco_lado', 'tronco_arriba'], { dureza: 2, herr: 'hacha' });
def(B.TABLONES, 'Tablones', ['tablones'], { dureza: 2, herr: 'hacha' });
def(B.HOJAS, 'Hojas', ['hojas'], { dureza: 0.2, transp: true, recorte: true, suelta: -1 });
def(B.AGUA, 'Agua', ['agua'], { solido: false, transp: true, liquido: true, dureza: -1, suelta: 0 });
def(B.CRISTAL, 'Cristal', ['cristal'], { dureza: 0.3, transp: true, recorte: true, suelta: 0 });
def(B.CARBON, 'Carbón', ['mena_carbon'], { dureza: 3, herr: 'pico', nivel: 1, suelta: 'carbon' });
def(B.HIERRO, 'Mena de hierro', ['mena_hierro'], { dureza: 3, herr: 'pico', nivel: 2 });
def(B.ORO, 'Mena de oro', ['mena_oro'], { dureza: 3, herr: 'pico', nivel: 3 });
def(B.NEONITA, 'Neonita', ['mena_neonita'], { dureza: 3, herr: 'pico', nivel: 3, suelta: 'neonita' });
def(B.LECHO, 'Roca madre', ['lecho'], { dureza: -1 });
def(B.NIEVE, 'Césped nevado', ['nieve', 'nieve_lado', 'tierra'], { dureza: 0.6, herr: 'pala', suelta: B.TIERRA });
def(B.MESA, 'Mesa de trabajo', ['mesa_arriba', 'mesa_lado', 'tablones'], { dureza: 2.5, herr: 'hacha' });
def(B.HORNO, 'Horno', ['horno_arriba', 'horno_frente', 'horno_arriba'], { dureza: 3.5, herr: 'pico', nivel: 1 });
def(B.LADRILLO, 'Ladrillos', ['ladrillo'], { dureza: 2, herr: 'pico', nivel: 1 });
def(B.OBSIDIANA, 'Obsidiana', ['obsidiana'], { dureza: 50, herr: 'pico', nivel: 4 });
def(B.CACTUS, 'Cactus', ['cactus_arriba', 'cactus_lado', 'cactus_arriba'], { dureza: 0.4, dano: 1 });
def(B.PIEDRA_PULIDA, 'Piedra pulida', ['piedra_pulida'], { dureza: 1.5, herr: 'pico', nivel: 1 });
def(B.LAMPARA, 'Lámpara neón', ['lampara'], { dureza: 0.3, luz: 15 });
def(B.PIEDRA_VACIO, 'Piedra del Vacío', ['piedra_vacio'], { dureza: 3, herr: 'pico', nivel: 1 });
def(B.NUCLEO, 'Núcleo del Leviatán', ['nucleo'], { dureza: 1.5, luz: 15, suelta: 0 });
def(B.PORTAL, 'Portal', ['portal'], { solido: false, transp: true, dureza: -1, suelta: 0, luz: 12 });
def(B.LANA, 'Lana', ['lana'], { dureza: 0.8 });
def(B.PIEDRA_PROFUNDA, 'Pizarra profunda', ['pizarra'], { dureza: 3, herr: 'pico', nivel: 1 });
def(B.ARENISCA, 'Arenisca', ['arenisca'], { dureza: 0.8, herr: 'pico', nivel: 1 });
def(B.CALABAZA, 'Calabaza', ['calabaza_arriba', 'calabaza_lado', 'calabaza_arriba'], { dureza: 1, herr: 'hacha' });
def(B.TRONCO_OSCURO, 'Tronco de pino', ['tronco_arriba', 'pino_lado', 'tronco_arriba'], { dureza: 2, herr: 'hacha' });
def(B.HOJAS_OSCURAS, 'Hojas de pino', ['hojas_pino'], { dureza: 0.2, transp: true, recorte: true, suelta: -1 });
def(B.HIERBA, 'Hierba alta', ['hierba_alta'], { solido: false, transp: true, cruz: true, dureza: 0, suelta: 'trigo', prob: 0.125 });
def(B.FLOR, 'Flor neón', ['flor'], { solido: false, transp: true, cruz: true, dureza: 0 });
def(B.FLOR_AZUL, 'Flor azul', ['flor_azul'], { solido: false, transp: true, cruz: true, dureza: 0 });
def(B.ANTORCHA, 'Antorcha', ['antorcha'], { solido: false, transp: true, cruz: true, dureza: 0, luz: 14 });
def(B.COFRE, 'Cofre', ['cofre_arriba', 'cofre_lado', 'cofre_arriba'], { dureza: 2.5, herr: 'hacha' });
def(B.CAMA, 'Cama', ['cama_arriba', 'cama_lado', 'tablones'], { transp: true, alto: 0.5625, dureza: 0.2, herr: 'hacha' });
def(B.REJA, 'Reja', ['reja'], { transp: true, recorte: true, dureza: 5, herr: 'pico', nivel: 1 });
def(B.CORO, 'Tallo del Vacío', ['coro'], { dureza: 0.4, herr: 'hacha', suelta: 'fruta_coro', prob: 0.5 });
def(B.FLOR_CORO, 'Flor del Vacío', ['flor_coro'], { dureza: 0.4, luz: 9, herr: 'hacha' });
for (let n = 1; n <= 7; n++) def(B.AGUA_F + n - 1, 'Agua', ['agua'], { solido: false, transp: true, liquido: true, dureza: -1, suelta: 0, flujo: n });
def(B.HIELO, 'Hielo', ['hielo'], { dureza: 0.5, herr: 'pico', transp: true, suelta: 0 });

// objetos que no son bloques
export const OBJ = {
  palo: { nombre: 'Palo', tex: 'o_palo' }, carbon: { nombre: 'Carbón', tex: 'o_carbon', combustible: 8 },
  lingote_hierro: { nombre: 'Lingote de hierro', tex: 'o_hierro' }, lingote_oro: { nombre: 'Lingote de oro', tex: 'o_oro' },
  neonita: { nombre: 'Cristal de neonita', tex: 'o_neonita' }, fruta_coro: { nombre: 'Fruta del Vacío', tex: 'o_fruta_coro', comida: 4 }, manzana: { nombre: 'Manzana', tex: 'o_manzana', comida: 4 },
  carne: { nombre: 'Carne cruda', tex: 'o_carne', comida: 3 }, carne_asada: { nombre: 'Filete', tex: 'o_asada', comida: 8, sat: 12.8 },
  pan: { nombre: 'Pan', tex: 'o_pan', comida: 5, sat: 6 }, trigo: { nombre: 'Trigo', tex: 'o_trigo' },
  ojo_vacio: { nombre: 'Llave del Vacío', tex: 'o_llave' }, escama: { nombre: 'Escama del Leviatán', tex: 'o_escama' },
  gel: { nombre: 'Gel neón', tex: 'o_gel' },
  cubo: { nombre: 'Cubo', tex: 'o_cubo' }, cubo_agua: { nombre: 'Cubo de agua', tex: 'o_cubo_agua' },
  arco: { nombre: 'Arco', tex: 'o_arco', arma: 'arco' }, flecha: { nombre: 'Flecha', tex: 'o_flecha' },
};
const MATS = [['madera', 1, 60, 2], ['piedra', 2, 132, 4], ['hierro', 3, 251, 6], ['neonita', 4, 1562, 8]];
for (const [m, nivel, dur, vel] of MATS) for (const t of ['pico', 'hacha', 'pala', 'espada']) {
  OBJ[t + '_' + m] = { nombre: { pico: 'Pico', hacha: 'Hacha', pala: 'Pala', espada: 'Espada' }[t] + ' de ' + m, tex: 'h_' + t + '_' + m, herr: t, nivel, dur, vel, dano: t === 'espada' ? 3 + nivel : t === 'hacha' ? [7, 9, 9, 9][nivel - 1] : t === 'pico' ? 1 + nivel : 1.5 + nivel, cd: t === 'espada' ? 0.625 : t === 'hacha' ? [1.25, 1.25, 1.1, 1][nivel - 1] : t === 'pico' ? 0.83 : 1 };
}
export const nombreDe = it => typeof it === 'number' ? BLOQ[it].nombre : OBJ[it].nombre;
export const maxPila = it => (typeof it === 'string' && (OBJ[it].herr || OBJ[it].arma)) ? 1 : it === 'cubo_agua' ? 1 : it === 'cubo' ? 16 : 64;

// recetas: [resultado, cantidad, {ingredientes}, sitio (null=mano, 'mesa', 'horno')]
export const RECETAS = [
  [B.TABLONES, 4, { [B.TRONCO]: 1 }, null], [B.TABLONES, 4, { [B.TRONCO_OSCURO]: 1 }, null],
  ['palo', 4, { [B.TABLONES]: 2 }, null], [B.MESA, 1, { [B.TABLONES]: 4 }, null],
  ['pico_madera', 1, { [B.TABLONES]: 3, palo: 2 }, 'mesa'], ['hacha_madera', 1, { [B.TABLONES]: 3, palo: 2 }, 'mesa'],
  ['pala_madera', 1, { [B.TABLONES]: 1, palo: 2 }, 'mesa'], ['espada_madera', 1, { [B.TABLONES]: 2, palo: 1 }, 'mesa'],
  ['pico_piedra', 1, { [B.ROCA]: 3, palo: 2 }, 'mesa'], ['hacha_piedra', 1, { [B.ROCA]: 3, palo: 2 }, 'mesa'],
  ['pala_piedra', 1, { [B.ROCA]: 1, palo: 2 }, 'mesa'], ['espada_piedra', 1, { [B.ROCA]: 2, palo: 1 }, 'mesa'],
  [B.HORNO, 1, { [B.ROCA]: 8 }, 'mesa'],
  ['pico_hierro', 1, { lingote_hierro: 3, palo: 2 }, 'mesa'], ['hacha_hierro', 1, { lingote_hierro: 3, palo: 2 }, 'mesa'],
  ['pala_hierro', 1, { lingote_hierro: 1, palo: 2 }, 'mesa'], ['espada_hierro', 1, { lingote_hierro: 2, palo: 1 }, 'mesa'],
  ['pico_neonita', 1, { neonita: 3, palo: 2 }, 'mesa'], ['hacha_neonita', 1, { neonita: 3, palo: 2 }, 'mesa'],
  ['pala_neonita', 1, { neonita: 1, palo: 2 }, 'mesa'], ['espada_neonita', 1, { neonita: 2, palo: 1 }, 'mesa'],
  [B.LAMPARA, 2, { [B.CRISTAL]: 1, carbon: 1, gel: 1 }, 'mesa'], [B.LAMPARA, 1, { [B.CRISTAL]: 1, carbon: 2 }, 'mesa'],
  [B.PIEDRA_PULIDA, 4, { [B.PIEDRA]: 4 }, 'mesa'], [B.LADRILLO, 4, { [B.ROCA]: 2, [B.ARENA]: 2 }, 'mesa'],
  [B.ARENISCA, 1, { [B.ARENA]: 4 }, null], ['pan', 1, { trigo: 3 }, 'mesa'],
  [B.ANTORCHA, 4, { carbon: 1, palo: 1 }, null], [B.COFRE, 1, { [B.TABLONES]: 8 }, 'mesa'],
  ['arco', 1, { palo: 3, [B.LANA]: 1 }, 'mesa'], ['flecha', 4, { palo: 1, [B.ROCA]: 1 }, 'mesa'], [B.LANA, 1, { trigo: 4 }, 'mesa'],
  [B.CAMA, 1, { [B.LANA]: 3, [B.TABLONES]: 3 }, 'mesa'], ['cubo', 1, { lingote_hierro: 3 }, 'mesa'],
  ['ojo_vacio', 1, { neonita: 2, gel: 2, [B.OBSIDIANA]: 1 }, 'mesa'],
  // horno (gasta 1 carbón cada 8)
  [B.CRISTAL, 1, { [B.ARENA]: 1 }, 'horno'], ['lingote_hierro', 1, { [B.HIERRO]: 1 }, 'horno'],
  ['lingote_oro', 1, { [B.ORO]: 1 }, 'horno'], [B.PIEDRA, 1, { [B.ROCA]: 1 }, 'horno'],
  ['carne_asada', 1, { carne: 1 }, 'horno'], ['carbon', 1, { [B.TRONCO]: 1 }, 'horno'],
];

// ---------- texturas: pixel art 16x16 generado ----------
const TEXS = {};
function lienzo(fn) { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); const d = g.createImageData(16, 16); fn(d.data); g.putImageData(d, 0, 0); return c; }
const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function px(d, x, y, c, a = 255) { const i = (y * 16 + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; }
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// relleno con ruido de paleta
function ruidoso(pal, sem, f = 1) { return lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = hash3(x, y, sem, 7); px(d, x, y, hx(pal[Math.min(pal.length - 1, Math.floor(r * pal.length * f))])); } }); }
function conMotas(base, pal, sem, n, tam = 2, brillo = false) {
  return lienzo(d => {
    const b = base.getContext('2d').getImageData(0, 0, 16, 16).data; d.set(b);
    for (let k = 0; k < n; k++) {
      const cx = Math.floor(hash3(k, 1, sem, 3) * 13) + 1, cy = Math.floor(hash3(k, 2, sem, 3) * 13) + 1;
      for (let dy = 0; dy < tam; dy++) for (let dx = 0; dx < tam; dx++) if (hash3(cx + dx, cy + dy, sem, k) > 0.25) px(d, cx + dx, cy + dy, hx(pal[(dx + dy + k) % pal.length]));
      if (brillo) px(d, cx, cy, [255, 255, 255]);
    }
  });
}
// ruido suave que se repite cada 16 px (sin costuras entre bloques)
function suave(x, y, sem, cel) { const n = 16 / cel; const fx = x / cel, fy = y / cel, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0; const v = (a, b) => hash3(((a % n) + n) % n, ((b % n) + n) % n, sem, 77); const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy; }
function pintado(fn) { return lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = fn(x, y); if (c) px(d, x, y, c.map(Math.round)); else px(d, x, y, [0, 0, 0], 0); } }); }
// grietas finas: caminos aleatorios precalculados por semilla
const grietas = {}; function grieta(x, y, sem) { if (!grietas[sem]) { const m = new Set(); for (let k = 0; k < 3; k++) { let gx = Math.floor(hash3(k, 0, sem, 5) * 16), gy = Math.floor(hash3(k, 1, sem, 5) * 16); for (let i = 0; i < 5; i++) { m.add(gx + ',' + gy); const r = hash3(k, i, sem, 6); gx = (gx + (r < 0.5 ? 1 : 0) + 16) % 16; gy = (gy + (r >= 0.5 ? 1 : r < 0.25 ? -1 : 0) + 16) % 16; } } grietas[sem] = m; } return grietas[sem].has(x + ',' + y); }
// hojas: racimos con luz arriba-izquierda, sombra en los huecos y agujeros
function hojas(pal, sem, huecos) { return pintado((x, y) => { const n = suave(x, y, sem, 4), m = suave(x, y, sem + 1, 2), r = hash3(x, y, sem, 1); if (r < huecos && n < 0.55) return null; let i = Math.floor((n * 0.6 + m * 0.4) * pal.length); i = Math.max(0, Math.min(pal.length - 1, i)); let c = hx(pal[i]); if (m > 0.78) c = mezcla(c, hx(pal[pal.length - 1]), 0.5); if (n < 0.3) c = mezcla(c, hx('#0c2a10'), 0.35); return c; }); }
function generarTexturas() {
  const piedra = pintado((x, y) => { const n = suave(x, y, 1, 4) * 0.6 + suave(x, y, 2, 8) * 0.4, r = hash3(x, y, 1, 9); let c = mezcla(hx('#6e6e78'), hx('#9a9aa3'), n); if (r > 0.93) c = mezcla(c, hx('#5a5a63'), 0.7); else if (r < 0.05) c = mezcla(c, hx('#b0b0b8'), 0.6); const g = grieta(x, y, 1); return g ? mezcla(c, hx('#4f4f58'), 0.75) : c; });
  TEXS.piedra = piedra;
  TEXS.tierra = pintado((x, y) => { const n = suave(x, y, 2, 4); let c = mezcla(hx('#6e452c'), hx('#9a6a48'), n); const r = hash3(x, y, 2, 9); if (r > 0.9) c = hx(r > 0.96 ? '#a89a8a' : '#5a3822'); else if (r < 0.08) c = mezcla(c, hx('#b07a55'), 0.5); return c; });
  TEXS.cesped_arriba = pintado((x, y) => { const n = suave(x, y, 3, 4) * 0.7 + suave(x, y, 4, 8) * 0.3, r = hash3(x, y, 3, 9); let c = mezcla(hx('#3d8f2c'), hx('#6ccc4e'), n); if (r > 0.86) c = mezcla(c, hx('#8be06a'), 0.55); else if (r < 0.12) c = mezcla(c, hx('#2f7522'), 0.6); return c; });
  TEXS.cesped_lado = lienzo(d => { const t = TEXS.tierra.getContext('2d').getImageData(0, 0, 16, 16).data; d.set(t); for (let x = 0; x < 16; x++) { const h = 3 + Math.floor(hash3(x, 0, 4, 1) * 3); for (let y = 0; y < h; y++) px(d, x, y, hx(['#4fae3a', '#5cbc44', '#47a033'][(x + y) % 3])); } });
  TEXS.nieve = ruidoso(['#f4f8ff', '#e8eef9', '#ffffff', '#dfe7f5'], 5);
  TEXS.nieve_lado = lienzo(d => { const t = TEXS.tierra.getContext('2d').getImageData(0, 0, 16, 16).data; d.set(t); for (let x = 0; x < 16; x++) { const h = 3 + Math.floor(hash3(x, 0, 6, 1) * 3); for (let y = 0; y < h; y++) px(d, x, y, hx(['#f4f8ff', '#e8eef9'][(x + y) % 2])); } });
  TEXS.roca = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const cx = Math.floor((x + (y >> 2 & 1) * 2) / 4), cy = y >> 2; const r = hash3(cx, cy, 8, 1); const borde = ((x + (y >> 2 & 1) * 2) % 4 === 0) || y % 4 === 0; px(d, x, y, hx(borde ? '#55555d' : ['#8d8d96', '#7a7a83', '#9a9aa3', '#6f6f78'][Math.floor(r * 4)])); } });
  TEXS.arena = pintado((x, y) => { const n = suave(x, y, 9, 4) * 0.6 + suave(x, y, 10, 8) * 0.4, r = hash3(x, y, 9, 9); let c = mezcla(hx('#d6c487'), hx('#f0e2ae'), n); if (r > 0.92) c = mezcla(c, hx('#b8a670'), 0.6); else if (r < 0.06) c = hx('#fff6d6'); return c; });
  TEXS.arenisca = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(d, x, y, hx(y % 5 === 0 ? '#c9b47a' : ['#e3d39a', '#d9c98e', '#ddcd94'][Math.floor(hash3(x, y, 31, 1) * 3)])); });
  TEXS.grava = pintado((x, y) => { const cx = Math.floor((x + (Math.floor(y / 3) % 2) * 2) / 3), cy = Math.floor(y / 3); const r = hash3((cx + 6) % 6, cy % 6, 10, 1), b = (x + (Math.floor(y / 3) % 2) * 2) % 3 === 0 || y % 3 === 0; const c = hx(['#8e8884', '#6f6a66', '#a39d99', '#7b7571', '#5f5a56'][Math.floor(r * 5)]); return b ? mezcla(c, hx('#3e3a37'), 0.5) : (hash3(x, y, 10, 4) > 0.8 ? mezcla(c, hx('#ffffff'), 0.2) : c); });
  TEXS.tronco_lado = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = (x % 4 === 0) ? '#4f3720' : ['#6b4a2b', '#7a5633', '#5f4126'][Math.floor(hash3(x, y >> 1, 11, 1) * 3)]; px(d, x, y, hx(v)); } });
  TEXS.pino_lado = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = (x % 3 === 0) ? '#2b1d12' : ['#3f2a19', '#4a321e', '#36241a'][Math.floor(hash3(x, y >> 1, 33, 1) * 3)]; px(d, x, y, hx(v)); } });
  TEXS.tronco_arriba = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); px(d, x, y, hx(r > 6.5 ? '#5f4126' : Math.floor(r) % 2 ? '#b08a57' : '#9c7746')); } });
  TEXS.tablones = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const fila = y >> 2; const junta = y % 4 === 3 || ((x + fila * 5) % 16 === 0); px(d, x, y, hx(junta ? '#7c5a32' : ['#b58b52', '#a98049', '#bf955c'][Math.floor(hash3(x >> 1, y, 12 + fila, 1) * 3)])); } });
  TEXS.hojas = hojas(['#22641f', '#2f8a2a', '#3b9b32', '#4fb23e', '#6cc853'], 13, 0.1);
  TEXS.hojas_pino = hojas(['#123d1d', '#1a4d27', '#215c30', '#2a6e3a', '#378048'], 34, 0.14);
  TEXS.agua = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(d, x, y, mezcla(hx('#1f63c8'), hx('#3b8ef0'), (Math.sin((x + y * 0.6) * 0.9) + 1) / 2 * 0.6 + hash3(x, y, 14, 1) * 0.3), 255); });
  TEXS.cristal = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const borde = x === 0 || y === 0 || x === 15 || y === 15; const brillo = (x - y === 4 || x - y === 5) && x > 3 && x < 12; px(d, x, y, borde ? hx('#bfefff') : brillo ? [255, 255, 255] : [0, 0, 0], borde || brillo ? 255 : 0); } });
  TEXS.hielo = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(d, x, y, hx(['#9fd3ff', '#b6deff', '#8cc7f5'][Math.floor(hash3(x, y, 35, 1) * 3)]), 255); });
  TEXS.mena_carbon = conMotas(piedra, ['#1b1b1f', '#2b2b31'], 15, 6);
  TEXS.mena_hierro = conMotas(piedra, ['#d8a98a', '#c4906f', '#e8c0a2'], 16, 5);
  TEXS.mena_oro = conMotas(piedra, ['#ffd84a', '#f2b81e', '#fff08a'], 17, 5);
  TEXS.mena_neonita = conMotas(piedra, ['#ff2bd6', '#20e3ff', '#ff66e8'], 18, 5, 2, true);
  TEXS.lecho = ruidoso(['#2a2a2e', '#3c3c42', '#1c1c20', '#55555c'], 19);
  TEXS.pizarra = ruidoso(['#4a4a55', '#3f3f49', '#55555f', '#383842'], 36);
  TEXS.mesa_arriba = lienzo(d => { const t = TEXS.tablones.getContext('2d').getImageData(0, 0, 16, 16).data; d.set(t); for (let i = 0; i < 16; i++) { px(d, i, 0, hx('#5a3d1f')); px(d, i, 15, hx('#5a3d1f')); px(d, 0, i, hx('#5a3d1f')); px(d, 15, i, hx('#5a3d1f')); } for (let i = 3; i < 13; i++) { px(d, i, 7, hx('#20e3ff')); px(d, 7, i, hx('#20e3ff')); } });
  TEXS.mesa_lado = lienzo(d => { const t = TEXS.tablones.getContext('2d').getImageData(0, 0, 16, 16).data; d.set(t); for (let x = 2; x < 14; x++) for (let y = 4; y < 9; y++) px(d, x, y, hx((x + y) % 3 ? '#4f3720' : '#6b4a2b')); px(d, 4, 6, hx('#c0c0c8')); px(d, 11, 6, hx('#c0c0c8')); });
  TEXS.horno_arriba = TEXS.roca;
  TEXS.horno_frente = lienzo(d => { const t = TEXS.roca.getContext('2d').getImageData(0, 0, 16, 16).data; d.set(t); for (let x = 4; x < 12; x++) for (let y = 8; y < 14; y++) px(d, x, y, hx(y > 11 ? '#ff7a1a' : '#1a1a1e')); });
  TEXS.ladrillo = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const off = (y >> 2) % 2 ? 4 : 0; const j = y % 4 === 3 || (x + off) % 8 === 7; px(d, x, y, hx(j ? '#c9c1b8' : ['#a8473a', '#9a3f33', '#b45042'][Math.floor(hash3(x, y, 20, 1) * 3)])); } });
  TEXS.obsidiana = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = hash3(x, y, 21, 1); px(d, x, y, hx(r > 0.93 ? '#7b3bd6' : ['#140d22', '#1d1430', '#0e0918', '#241a3a'][Math.floor(r * 4)])); } });
  TEXS.cactus_lado = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(d, x, y, hx(x % 4 === 1 && y % 3 === 0 ? '#f0f0c0' : x % 4 === 0 ? '#2e7a2a' : '#3f9a38')); });
  TEXS.cactus_arriba = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(d, x, y, hx(Math.abs(x - 7.5) + Math.abs(y - 7.5) < 3 ? '#6bc45f' : '#3f9a38')); });
  TEXS.piedra_pulida = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const b = x === 0 || y === 0 || x === 15 || y === 15; const b2 = x === 1 || y === 1; px(d, x, y, hx(b ? '#5d5d66' : b2 ? '#a6a6ae' : ['#8e8e97', '#94949d'][Math.floor(hash3(x, y, 22, 1) * 2)])); } });
  TEXS.lampara = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const b = x === 0 || y === 0 || x === 15 || y === 15 || x === 7 || y === 7 || x === 8 || y === 8; px(d, x, y, b ? hx('#3a2a55') : mezcla(hx('#ff9af0'), hx('#ffffff'), hash3(x, y, 23, 1) * 0.5)); } });
  TEXS.piedra_vacio = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = hash3(x, y, 24, 7), m = hash3(x >> 1, y >> 1, 25, 7); px(d, x, y, hx(m > 0.86 ? '#c4c18a' : r > 0.9 ? '#f2f0c4' : ['#dedca4', '#e4e2ae', '#d6d39a', '#e9e7b8'][Math.floor(r * 4)])); } });
  TEXS.reja = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = x % 5 === 2 || x % 5 === 3, h = y === 1 || y === 14; if (v || h) px(d, x, y, hx(x % 5 === 2 ? '#c8cbd2' : '#7d8088')); else px(d, x, y, [0, 0, 0], 0); } });
  TEXS.coro = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = hash3(x, y, 49, 7); const b = x === 0 || y === 0 || x === 15 || y === 15; px(d, x, y, hx(b ? '#4a2d55' : r > 0.8 ? '#a184a8' : r > 0.4 ? '#8a6a92' : '#6f5078')); } });
  TEXS.flor_coro = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = Math.abs(x - 7.5) < 3 && Math.abs(y - 7.5) < 3; const b = x === 0 || y === 0 || x === 15 || y === 15; px(d, x, y, hx(c ? '#f3dff6' : b ? '#6e4a7a' : hash3(x, y, 50, 7) > 0.5 ? '#c9a2d4' : '#b18bbd')); } });
  TEXS.nucleo = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = Math.abs(x - 7.5) + Math.abs(y - 7.5), b = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); px(d, x, y, a < 3 ? [255, 255, 255] : a < 5.5 ? hx('#ff9ad8') : b > 6.5 ? hx('#8f5ca8') : hx('#e86cc0'), b > 6.5 ? 255 : 230); } });
  TEXS.portal = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(d, x, y, mezcla(hx('#3a0a6a'), hx('#c040ff'), (Math.sin(x * 0.8 + y * 0.5) + 1) / 2), 200); });
  TEXS.cama_arriba = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const borde = x === 0 || x === 15 || y === 0 || y === 15; let c = y < 5 ? (y === 4 ? '#c9c9d4' : ['#f4f4fa', '#ffffff', '#e8e8f2'][Math.floor(hash3(x, y, 41, 1) * 3)]) : (y === 5 ? '#8a1830' : ['#d62a4a', '#c42242', '#e0365a'][Math.floor(hash3(x, y, 42, 1) * 3)]); if (y > 5 && (x + y) % 6 === 0) c = '#ff5a7a'; px(d, x, y, hx(borde ? '#6b4a2b' : c)); } });
  TEXS.cama_lado = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { let c; if (y < 7) { d[(y * 16 + x) * 4 + 3] = 0; continue; } if (y < 11) c = y === 7 ? '#e0365a' : ['#d62a4a', '#c42242'][(x + y) & 1]; else if (y < 13) c = ['#7a5633', '#6b4a2b'][(x >> 2) & 1]; else c = (x < 3 || x > 12) ? '#4f3720' : null; if (!c) { d[(y * 16 + x) * 4 + 3] = 0; continue; } px(d, x, y, hx(c)); } });
  TEXS.lana = ruidoso(['#ececec', '#e0e0e0', '#f6f6f6', '#d8d8d8'], 25);
  TEXS.calabaza_lado = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(d, x, y, hx(x % 4 === 0 ? '#c46a10' : '#e88a1a')); });
  TEXS.calabaza_arriba = lienzo(d => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(d, x, y, hx(Math.abs(x - 7.5) < 1.5 && Math.abs(y - 7.5) < 1.5 ? '#4f7a1a' : '#d97c14')); });
  const planta = (fn) => lienzo(d => { for (let i = 0; i < 1024; i += 4) d[i + 3] = 0; fn((x, y, c) => px(d, x, y, hx(c))); });
  TEXS.hierba_alta = planta(p => { for (let k = 0; k < 7; k++) { const x0 = 2 + k * 2, h = 6 + Math.floor(hash3(k, 0, 40, 1) * 8); for (let y = 15; y > 15 - h; y--) p(x0 + ((15 - y) > h / 2 ? (k % 2 ? 1 : -1) : 0), y, ['#4fae3a', '#5cbc44', '#3f9230'][(y + k) % 3]); } });
  const flor = (c1, c2) => planta(p => { for (let y = 8; y < 16; y++) p(7, y, '#3b9b32'); p(6, 12, '#3b9b32'); p(8, 11, '#3b9b32'); for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) p(7 + dx * 2, 5 + dy * 2, c1), p(7 + dx, 5 + dy, c1); p(7, 5, c2); });
  TEXS.flor = flor('#ff2bd6', '#ffd84a'); TEXS.flor_azul = flor('#20e3ff', '#ffffff');
  TEXS.antorcha = planta(p => { for (let y = 6; y < 16; y++) p(7, y, '#7a5633'), p(8, y, '#6b4a2b'); p(7, 5, '#ffd84a'); p(8, 5, '#ff9a2a'); p(7, 4, '#ffffff'); p(8, 4, '#ffd84a'); });
  TEXS.cofre_lado = lienzo(d => { const t = TEXS.tablones.getContext('2d').getImageData(0, 0, 16, 16).data; d.set(t); for (let i = 0; i < 16; i++) { px(d, i, 5, hx('#3a2a18')); px(d, 0, i, hx('#3a2a18')); px(d, 15, i, hx('#3a2a18')); } px(d, 7, 6, hx('#ffd84a')); px(d, 8, 6, hx('#ffd84a')); px(d, 7, 7, hx('#c9a640')); px(d, 8, 7, hx('#c9a640')); });
  TEXS.cofre_arriba = lienzo(d => { const t = TEXS.tablones.getContext('2d').getImageData(0, 0, 16, 16).data; d.set(t); for (let i = 0; i < 16; i++) { px(d, i, 0, hx('#3a2a18')); px(d, i, 15, hx('#3a2a18')); px(d, 0, i, hx('#3a2a18')); px(d, 15, i, hx('#3a2a18')); } });
  // objetos (dibujo sobre transparente)
  const icono = (fn) => lienzo(d => { for (let i = 0; i < 1024; i += 4) d[i + 3] = 0; fn((x, y, c) => px(d, x, y, hx(c))); });
  const linea = (p, x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) p(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); };
  TEXS.o_palo = icono(p => linea(p, 3, 13, 12, 4, '#8a6236'));
  const gema = (c1, c2) => icono(p => { for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) if (Math.abs(x - 7.5) + Math.abs(y - 7.5) < 5) p(x, y, (x + y) % 3 ? c1 : c2); p(6, 6, '#ffffff'); });
  TEXS.o_carbon = gema('#26262b', '#3a3a42'); TEXS.o_neonita = gema('#ff2bd6', '#20e3ff'); TEXS.o_gel = gema('#39ff88', '#a6ffc8');
  TEXS.o_escama = gema('#7b3bd6', '#ff2bd6'); TEXS.o_llave = gema('#9b59ff', '#39ff88');
  const lingote = c => icono(p => { for (let y = 6; y < 11; y++) for (let x = 3 + (10 - y) * 0; x < 13; x++) p(x, y, y === 6 ? '#ffffff' : c); });
  const cubo = agua => icono(p => { for (let y = 5; y < 14; y++) { const a = 3 + Math.floor((y - 5) / 4), b = 12 - Math.floor((y - 5) / 4); for (let x = a; x <= b; x++) p(x, y, y === 5 ? (agua && x > a && x < b ? '#3b8ef0' : '#e6e6ee') : (x === a || x === b || y === 13) ? '#8a8a94' : agua && y < 8 ? '#2f7ae0' : '#c0c0c8'); } for (let x = 4; x < 12; x++) p(x, 3 + (Math.abs(x - 7.5) < 2 ? 0 : 1), '#8a8a94'); });
  TEXS.o_cubo = cubo(false); TEXS.o_cubo_agua = cubo(true);
  TEXS.o_hierro = lingote('#d0d0d8'); TEXS.o_oro = lingote('#ffd84a');
  TEXS.o_fruta_coro = icono(p => { for (let y = 4; y < 13; y++) for (let x = 4; x < 12; x++) if (Math.hypot(x - 7.5, y - 8.5) < 4.2) p(x, y, (x + y) % 3 === 0 ? '#d9b8e0' : x < 7 && y < 8 ? '#b892c2' : '#8a5e9a'); });
  TEXS.o_manzana = icono(p => { for (let y = 5; y < 13; y++) for (let x = 4; x < 12; x++) if (Math.hypot(x - 7.5, y - 8.5) < 4) p(x, y, x < 6 && y < 8 ? '#ff8a8a' : '#d4202a'); p(8, 4, '#5a3d1f'); p(9, 3, '#3b9b32'); });
  TEXS.o_carne = icono(p => { for (let y = 5; y < 12; y++) for (let x = 3; x < 13; x++) if (Math.hypot((x - 8) / 1.4, y - 8.5) < 3.4) p(x, y, '#e87a8a'); p(5, 8, '#ffffff'); });
  TEXS.o_asada = icono(p => { for (let y = 5; y < 12; y++) for (let x = 3; x < 13; x++) if (Math.hypot((x - 8) / 1.4, y - 8.5) < 3.4) p(x, y, '#8a4a22'); p(5, 8, '#f0e0c0'); });
  TEXS.o_pan = icono(p => { for (let y = 6; y < 11; y++) for (let x = 2; x < 14; x++) p(x, y, y === 6 ? '#e8b060' : '#c48a3a'); });
  TEXS.o_trigo = icono(p => { linea(p, 8, 14, 8, 4, '#c9a640'); for (let y = 3; y < 9; y += 2) { p(7, y, '#e6c24a'); p(9, y + 1, '#e6c24a'); } });
  TEXS.o_arco = icono(p => { for (let a = 0; a < 12; a++) { const t = a / 11 * Math.PI * 0.9 - 0.45 * Math.PI; p(Math.round(5 + Math.cos(t) * 6), Math.round(8 + Math.sin(t) * 6), '#8a6236'); } linea(p, 5, 2, 5, 14, '#e0e0e0'); });
  TEXS.o_flecha = icono(p => { linea(p, 3, 13, 12, 4, '#8a6236'); p(12, 3, '#c0c0c8'); p(13, 4, '#c0c0c8'); p(12, 4, '#ffffff'); p(3, 12, '#ffffff'); p(4, 13, '#ffffff'); p(2, 13, '#ff2bd6'); p(3, 14, '#ff2bd6'); });
  // herramientas: dibujo relleno con contorno oscuro (mango en diagonal, cabeza arriba a la derecha)
  const colMat = { madera: ['#c29a5c', '#e0bd7e', '#80592f'], piedra: ['#8f8f98', '#b8b8c0', '#5c5c66'], hierro: ['#d6d6de', '#ffffff', '#8e8e9a'], neonita: ['#ff3fd9', '#ffa6ee', '#a0128a'] };
  const dSeg = (x, y, x0, y0, x1, y1) => { const vx = x1 - x0, vy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy))); return Math.hypot(x - x0 - vx * t, y - y0 - vy * t); };
  const herramienta = (tipo, col) => icono(p => {
    const M = [], H = [];   // M: material, H: mango
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const cx = x + 0.5, cy = y + 0.5; let m = false, h = false;
      if (tipo === 'espada') {
        m = dSeg(cx, cy, 5.5, 10.5, 13.5, 2.5) < 1.25;
        h = dSeg(cx, cy, 2.5, 13.5, 5, 11) < 0.8 || dSeg(cx, cy, 2.5, 8.5, 7.5, 13.5) < 0.8;
      } else {
        h = dSeg(cx, cy, 2.5, 13.5, tipo === 'pala' ? 9.5 : 10.5, tipo === 'pala' ? 6.5 : 5.5) < 0.85;
        if (tipo === 'pico') { const d = Math.hypot(cx - 3.5, cy - 12.5), an = Math.atan2(cy - 12.5, cx - 3.5); m = Math.abs(d - 9) < 1.15 && an > -1.75 && an < 0.18; }
        if (tipo === 'hacha') m = Math.hypot(cx - 9, cy - 4.5) < 3.4 && cx + cy < 15.5 && cy > 1;
        if (tipo === 'pala') m = Math.hypot((cx - 11.3) * 0.85 + (cy - 4.7) * 0.5, (cy - 4.7) * 0.85 - (cx - 11.3) * 0.5) < 2.6;
      }
      if (m) M.push([x, y]); else if (h) H.push([x, y]);
    }
    const hay = new Set([...M, ...H].map(([x, y]) => x + y * 16)), esM = new Set(M.map(([x, y]) => x + y * 16));
    // contorno
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (!hay.has(x + y * 16)) {
      let n = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && X < 16 && Y >= 0 && Y < 16 && hay.has(X + Y * 16)) n = true; }
      if (n) p(x, y, '#231c26');
    }
    for (const [x, y] of H) p(x, y, (x + y) % 3 === 0 ? '#4e3519' : (x + y) % 3 === 1 ? '#7a5633' : '#694824');
    for (const [x, y] of M) {
      const arriba = !esM.has(x + (y - 1) * 16) || !esM.has(x - 1 + y * 16), abajo = !esM.has(x + (y + 1) * 16) || !esM.has(x + 1 + y * 16);
      p(x, y, arriba && !abajo ? col[1] : abajo && !arriba ? col[2] : col[0]);
    }
  });
  for (const m in colMat) for (const t of ['pico', 'hacha', 'pala', 'espada']) TEXS['h_' + t + '_' + m] = herramienta(t, colMat[m]);
}

// atlas: todas las texturas en una sola imagen (16 por fila)
export let ATLAS = null; export const UV = {}; export const TILES = 16;
export function crearAtlas() {
  generarTexturas();
  const nombres = Object.keys(TEXS); const filas = Math.ceil(nombres.length / TILES);
  const c = document.createElement('canvas'); c.width = TILES * 16; c.height = filas * 16;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  nombres.forEach((n, i) => { const x = (i % TILES) * 16, y = Math.floor(i / TILES) * 16; g.drawImage(TEXS[n], x, y); UV[n] = [x / c.width, y / c.height, 16 / c.width, 16 / c.height]; });
  ATLAS = c; return c;
}
export const texLienzo = n => TEXS[n] || TEXS.piedra;
// icono de inventario: los bloques se dibujan como cubito en 3D (arriba 100 %, izquierda 81 %, derecha 62 % de luz); los objetos, planos
function cuboIso(b) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const T = n => TEXS[n] || TEXS.piedra, arriba = T(b.tex[0]), lado = T(b.tex[1] || b.tex[0]);
  const alto = b.alto || 1, s = 22, cx = 32, top = 10;
  const cara = (tex, a, bb, cc, d, e, f, luz, recorte) => { g.save(); g.setTransform(a, bb, cc, d, e, f); if (recorte) { g.beginPath(); g.rect(0, 16 - 16 * alto, 16, 16 * alto); g.clip(); } g.drawImage(tex, 0, 0); if (luz < 1) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(0,0,0,${1 - luz})`; g.fillRect(0, 0, 16, 16); } g.restore(); };
  const k = s / 16, h = s * alto;
  // cara de arriba (rombo)
  cara(arriba, k, k * 0.5, -k, k * 0.5, cx, top + (s - h), 1);
  // izquierda y derecha
  cara(lado, k, k * 0.5, 0, k, cx - s, top + s * 0.5, 0.81, alto < 1);
  cara(lado, k, -k * 0.5, 0, k, cx, top + s, 0.62, alto < 1);
  return c;
}
export const icono = it => {
  if (typeof it === 'number') { const b = BLOQ[it]; if (!b.tex) return ''; if (!b.cruz && !b.liquido && it !== B.PORTAL) return cuboIso(b).toDataURL(); return TEXS[b.tex[1] || b.tex[0]].toDataURL(); }
  const t = OBJ[it].tex; return t && TEXS[t] ? TEXS[t].toDataURL() : '';
};
export const texCara = (id, cara) => { const t = BLOQ[id].tex; return cara === 0 ? t[0] : cara === 1 ? (t[2] || t[0]) : (t[1] || t[0]); }; // 0 arriba 1 abajo 2 lados
