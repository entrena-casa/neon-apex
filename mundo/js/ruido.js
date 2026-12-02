// Ruido simplex 2D/3D con semilla (para terreno, cuevas y biomas)
export function crearRuido(semilla) {
  let s = semilla >>> 0 || 1;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const perm = new Uint8Array(512); for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const g3 = [1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1];
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  function r2(x, y) {
    const t = (x + y) * F2, i = Math.floor(x + t), j = Math.floor(y + t), t0 = (i + j) * G2;
    const x0 = x - (i - t0), y0 = y - (j - t0);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255; let n = 0, tt, g;
    tt = 0.5 - x0 * x0 - y0 * y0; if (tt > 0) { g = (perm[ii + perm[jj]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x0 + g3[g + 1] * y0); }
    tt = 0.5 - x1 * x1 - y1 * y1; if (tt > 0) { g = (perm[ii + i1 + perm[jj + j1]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x1 + g3[g + 1] * y1); }
    tt = 0.5 - x2 * x2 - y2 * y2; if (tt > 0) { g = (perm[ii + 1 + perm[jj + 1]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x2 + g3[g + 1] * y2); }
    return 70 * n;
  }
  const F3 = 1 / 3, G3 = 1 / 6;
  function r3(x, y, z) {
    const t = (x + y + z) * F3, i = Math.floor(x + t), j = Math.floor(y + t), k = Math.floor(z + t), t0 = (i + j + k) * G3;
    const x0 = x - (i - t0), y0 = y - (j - t0), z0 = z - (k - t0);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
    else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
    const c = [[x0, y0, z0, 0, 0, 0], [x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, i1, j1, k1], [x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, i2, j2, k2], [x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3, 1, 1, 1]];
    const ii = i & 255, jj = j & 255, kk = k & 255; let n = 0;
    for (const [a, b, d, oi, oj, ok] of c) {
      let tt = 0.6 - a * a - b * b - d * d; if (tt < 0) continue;
      const g = (perm[ii + oi + perm[jj + oj + perm[kk + ok]]] % 12) * 3; tt *= tt;
      n += tt * tt * (g3[g] * a + g3[g + 1] * b + g3[g + 2] * d);
    }
    return 32 * n;
  }
  function fbm2(x, y, oct = 4, lac = 2, gan = 0.5) { let a = 1, f = 1, s2 = 0, m = 0; for (let o = 0; o < oct; o++) { s2 += a * r2(x * f, y * f); m += a; a *= gan; f *= lac; } return s2 / m; }
  return { r2, r3, fbm2, rnd };
}

// hash entero rápido para decisiones por posición (árboles, minerales)
export function hash3(x, y, z, s) {
  let h = Math.imul(s | 0, 0x9E3779B1) ^ 0x7F4A7C15;
  h = Math.imul(h ^ (x | 0), 0x85EBCA6B); h ^= h >>> 15;
  h = Math.imul(h ^ (y | 0), 0xC2B2AE35); h ^= h >>> 13;
  h = Math.imul(h ^ (z | 0), 0x27D4EB2F); h ^= h >>> 16;
  h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
