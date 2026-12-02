// Sonidos sintetizados (sin archivos)
let ac = null, vol = 0.5;
export const activarAudio = () => { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} if (ac && ac.state === 'suspended') ac.resume(); };
function ruido(dur, f1, f2, g = 0.3, tipo = 'bandpass') {
  if (!ac) return; const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = tipo; f.frequency.setValueAtTime(f1, ac.currentTime); f.frequency.exponentialRampToValueAtTime(f2, ac.currentTime + dur); f.Q.value = 1.2;
  const gn = ac.createGain(); gn.gain.value = g * vol; s.connect(f); f.connect(gn); gn.connect(ac.destination); s.start();
}
function tono(f1, f2, dur, tipo = 'square', g = 0.15) {
  if (!ac) return; const o = ac.createOscillator(), gn = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f1, ac.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), ac.currentTime + dur);
  gn.gain.setValueAtTime(g * vol, ac.currentTime); gn.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur); o.connect(gn); gn.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
}
const MAT = { piedra: [1800, 600], madera: [700, 300], tierra: [500, 200], arena: [2500, 1200], hojas: [3000, 1500], cristal: [4000, 2500] };
export const S = {
  paso: m => { const [a, b] = MAT[m] || MAT.tierra; ruido(0.07, a, b, 0.12); },
  golpe: m => { const [a, b] = MAT[m] || MAT.tierra; ruido(0.06, a * 1.2, b, 0.18); },
  romper: m => { const [a, b] = MAT[m] || MAT.tierra; ruido(0.22, a, b * 0.6, 0.35); if (m === 'cristal') tono(2400, 900, 0.2, 'triangle', 0.08); },
  poner: m => { const [a, b] = MAT[m] || MAT.tierra; ruido(0.1, a * 0.8, b, 0.3); },
  coger: () => tono(900, 1500, 0.08, 'triangle', 0.12),
  dano: () => { tono(300, 120, 0.18, 'sawtooth', 0.14); ruido(0.1, 800, 300, 0.2); },
  pega: () => { ruido(0.08, 1200, 400, 0.3); tono(200, 90, 0.1, 'square', 0.1); },
  comer: () => { for (let i = 0; i < 3; i++) setTimeout(() => ruido(0.06, 1400, 700, 0.2), i * 110); },
  boom: () => { ruido(0.9, 900, 40, 0.8, 'lowpass'); tono(80, 30, 0.6, 'sine', 0.3); },
  flecha: () => ruido(0.12, 3000, 800, 0.2),
  craft: () => { tono(600, 900, 0.07, 'triangle', 0.1); setTimeout(() => tono(900, 1300, 0.08, 'triangle', 0.1), 70); },
  nivel: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tono(f, f, 0.15, 'triangle', 0.12), i * 90)),
  portal: () => { tono(200, 900, 1.2, 'sine', 0.15); tono(300, 1200, 1.2, 'triangle', 0.08); },
  rugido: () => { tono(120, 60, 1.2, 'sawtooth', 0.22); ruido(1, 400, 100, 0.3, 'lowpass'); },
  mob: tipo => tipo === 'sombra' ? tono(140, 90, 0.4, 'sawtooth', 0.07) : tipo === 'chispa' ? ruido(0.3, 4000, 2000, 0.1) : tono(400, 300, 0.15, 'triangle', 0.06),
  mecha: () => ruido(1.2, 5000, 3000, 0.15, 'highpass'),
  agua: () => ruido(0.3, 600, 200, 0.2, 'lowpass'),
};
export const matDe = id => [3, 4, 12, 13, 14, 15, 16, 19, 20, 21, 23, 25, 29, 30, 34].includes(id) ? 'piedra' : [7, 8, 18, 32, 39, 31].includes(id) ? 'madera' : [5, 6].includes(id) ? 'arena' : [9, 33, 35, 36, 37].includes(id) ? 'hojas' : [11, 24].includes(id) ? 'cristal' : 'tierra';
