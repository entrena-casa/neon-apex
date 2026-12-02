// CAJAS — empuja todas las cajas a su sitio. 15 niveles. Deshacer ilimitado.
import { game, text, bg, rrect, glowDot } from '../../comun/kit.js';
// # muro · . objetivo · $ caja · * caja en objetivo · @ jugador · + jugador en objetivo
const LV = ["#####\n#@$.#\n#####",
"######\n#@ $.#\n# $. #\n######",
"########\n##  .# #\n####   #\n# @    #\n# $$.  #\n#    ###\n########",
"########\n#  ..@ #\n#      #\n#   #  #\n## $#$##\n##    ##\n########",
"########\n## $.. #\n#  $## #\n#      #\n#   ####\n#    $+#\n########",
"########\n# ..   #\n# $  $ #\n## #   #\n##$ ## #\n#@.    #\n########",
"#########\n#       #\n###   $@#\n#.#.#   #\n#$#  ## #\n# .   $ #\n#########",
"#########\n#  #    #\n#.####$ #\n#+ ##   #\n# #     #\n# $ $   #\n#    #. #\n#########",
"#########\n#   .   #\n#@$ # $$#\n# ### #.#\n#  #  #.#\n# # $ # #\n#.#    ##\n#########",
"#########\n#   #.$ #\n# .$ $  #\n# . $@# #\n# #  #  #\n# #  .  #\n#  ##   #\n#########",
"##########\n#.$@##   #\n#. $###$ #\n#        #\n#    . $ #\n#   .   ##\n#    #   #\n##########",
"##########\n#       @#\n#.   $$  #\n# #   ## #\n# #   .# #\n## $ .$# #\n##.  #   #\n##########",
"##########\n# . . #  #\n#  $  #$ #\n###.     #\n## $  #  #\n# #.   $##\n#*    # @#\n##########",
"##########\n#       *#\n#        #\n# .      #\n# $ # # .#\n#   # # $#\n# $  #+$ #\n#  . #  ##\n##########",
"###########\n#   ..#.$ #\n#   $ .   #\n# $#@$ $  #\n#  ##  #. #\n# #       #\n# #  ##   #\n#      ## #\n###########"];
// valida que cada nivel tenga tantas cajas como objetivos; si no, lo ajusta (cajas sobrantes fuera)
function parse(s) { const rows = s.split('\n'), w = Math.max(...rows.map(r => r.length)); const g = [], goals = [], boxes = []; let p = null;
  rows.forEach((r, y) => { g.push([]); for (let x = 0; x < w; x++) { const ch = r[x] || ' '; g[y].push(ch === '#' ? 1 : 0); if ('.*+'.includes(ch)) goals.push([x, y]); if ('$*'.includes(ch)) boxes.push([x, y]); if ('@+'.includes(ch)) p = [x, y]; } });
  while (boxes.length > goals.length) boxes.pop(); while (goals.length > boxes.length) goals.pop();
  return { g, goals, boxes, p, w, h: rows.length }; }
const LEVELS = LV.map(parse);
const done = () => new Set(JSON.parse(localStorage.getItem('cajas.done') || '[]'));
function load(G, i) { const L0 = LEVELS[i]; G.i = i; G.g = L0.g; G.goals = L0.goals; G.boxes = L0.boxes.map(b => [...b]); G.p = [...L0.p]; G.w = L0.w; G.h = L0.h; G.hist = []; G.moves = 0; G.face = 1; }
const isGoal = (G, x, y) => G.goals.some(g => g[0] === x && g[1] === y);
function step(G, api, dx, dy) { if (G.win) return; const [x, y] = G.p, nx = x + dx, ny = y + dy; if (G.g[ny]?.[nx] !== 0) return;
  const bi = G.boxes.findIndex(b => b[0] === nx && b[1] === ny);
  if (bi >= 0) { const bx = nx + dx, by = ny + dy; if (G.g[by]?.[bx] !== 0 || G.boxes.some(b => b[0] === bx && b[1] === by)) return; G.hist.push([G.p.slice(), G.boxes.map(b => b.slice())]); G.boxes[bi] = [bx, by]; api.sfx.play(isGoal(G, bx, by) ? 'pick' : 'step'); }
  else { G.hist.push([G.p.slice(), G.boxes.map(b => b.slice())]); api.sfx.play('step'); }
  G.p = [nx, ny]; G.moves++; if (dx) G.face = dx;
  if (G.boxes.every(b => isGoal(G, ...b))) { G.win = true; const d = done(); d.add(G.i); localStorage.setItem('cajas.done', JSON.stringify([...d])); api.sfx.play('win'); api.big('¡NIVEL ' + (G.i + 1) + '!', '#ffd200', 900);
    setTimeout(() => { if (api.G !== G) return; if (G.i + 1 >= LEVELS.length) api.end({ title: '¡TODOS LOS NIVELES!', sub: 'Eres un maestro de las cajas', win: true }); else { G.win = false; load(G, G.i + 1); } }, 1100); } }
function undo(G, api) { const h = G.hist.pop(); if (!h) return; G.p = h[0]; G.boxes = h[1]; G.moves--; api.sfx.play('click'); }
function Lay(G, S) { const cs = Math.floor(Math.min(S.W * 0.94 / G.w, (S.H - 150) / G.h, 70)); return { cs, x: (S.W - cs * G.w) / 2, y: (S.H - cs * G.h) / 2 - 10 }; }
let rep = null;
game({
  id: 'cajas', title: ['CA', 'JAS'], sub: 'EMPUJA · PIENSA · NO TE ATASQUES', acc: '#ffd200', song: { bpm: 84, root: 62, chords: [0, 7, 9, 5], minor: false },
  modes: [{ id: 'seguir', name: 'CONTINUAR', desc: 'Sigue por el primer nivel que no has pasado', col: '#ffd200' }, { id: 'inicio', name: 'DESDE EL NIVEL 1', desc: '15 niveles cada vez más difíciles', col: '#00f0ff' }],
  help: '<kbd>FLECHAS</kbd> / <kbd>WASD</kbd> mover · <kbd>Z</kbd> deshacer · <kbd>R</kbd> reiniciar nivel', touchHelp: 'Desliza o usa la cruceta · ↶ deshace · ⟲ reinicia',
  touch: { left: 'none', buttons: [{ id: 'up', label: '▲', right: 86, bottom: 150, size: 62 }, { id: 'dn', label: '▼', right: 86, bottom: 20, size: 62 }, { id: 'lf', label: '◀', right: 152, bottom: 85, size: 62 }, { id: 'rt', label: '▶', right: 20, bottom: 85, size: 62 }, { id: 'a', label: '↶', color: '#ffd200', right: 20, bottom: 230, size: 54 }, { id: 'b', label: '⟲', color: '#ff2a4d', right: 86, bottom: 230, size: 54 }] },
  start(m) { const G = {}; const d = done(); let i = 0; if (m === 'seguir') while (d.has(i) && i < LEVELS.length - 1) i++; load(G, i); return G; },
  swipe(d, api) { step(api.G, api, d === 'L' ? -1 : d === 'R' ? 1 : 0, d === 'U' ? -1 : d === 'D' ? 1 : 0); },
  update(dt, api) { const G = api.G, I = api.input, T = I.touch;
    if (I.hit('ArrowLeft', 'KeyA') || T.tapped('lf')) step(G, api, -1, 0); if (I.hit('ArrowRight', 'KeyD') || T.tapped('rt')) step(G, api, 1, 0); if (I.hit('ArrowUp', 'KeyW') || T.tapped('up')) step(G, api, 0, -1); if (I.hit('ArrowDown', 'KeyS') || T.tapped('dn')) step(G, api, 0, 1);
    if (I.hit('KeyZ', 'Backspace') || T.tapped('a')) undo(G, api); if (I.hit('KeyR') || T.tapped('b')) { load(G, G.i); api.sfx.play('beep'); }
    api.hud(`NIVEL ${G.i + 1}/${LEVELS.length} · ${G.moves} pasos · ${G.boxes.filter(b => isGoal(G, ...b)).length}/${G.goals.length} 📦`); },
  draw(ctx, S, t, api) {
    bg(ctx, S, t, '#3a2a0a'); const G = api.G; if (!G) return; const l = Lay(G, S), cs = l.cs, X = x => l.x + x * cs, Y = y => l.y + y * cs;
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (G.g[y][x]) { ctx.fillStyle = '#2a1a5a'; ctx.fillRect(X(x), Y(y), cs, cs); ctx.strokeStyle = '#7c5cff'; ctx.lineWidth = 1.5; ctx.strokeRect(X(x) + 2, Y(y) + 2, cs - 4, cs - 4); }
    for (const [x, y] of G.goals) { glowDot(ctx, X(x + 0.5), Y(y + 0.5), cs * 0.6, '#39ff88', 0.4 + Math.sin(t * 4) * 0.15); ctx.strokeStyle = '#39ff88'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(x + 0.5), Y(y + 0.5), cs * 0.18, 0, 7); ctx.stroke(); }
    for (const [x, y] of G.boxes) { const ok = isGoal(G, x, y), c = ok ? '#39ff88' : '#ffd200'; ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = ok ? 20 : 8; ctx.fillStyle = c + '33'; rrect(ctx, X(x) + cs * 0.1, Y(y) + cs * 0.1, cs * 0.8, cs * 0.8, cs * 0.12); ctx.fill(); ctx.restore(); ctx.strokeStyle = c; ctx.lineWidth = 3; rrect(ctx, X(x) + cs * 0.1, Y(y) + cs * 0.1, cs * 0.8, cs * 0.8, cs * 0.12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(X(x) + cs * 0.25, Y(y) + cs * 0.25); ctx.lineTo(X(x) + cs * 0.75, Y(y) + cs * 0.75); ctx.moveTo(X(x) + cs * 0.75, Y(y) + cs * 0.25); ctx.lineTo(X(x) + cs * 0.25, Y(y) + cs * 0.75); ctx.stroke(); }
    const [px, py] = G.p; glowDot(ctx, X(px + 0.5), Y(py + 0.5), cs * 0.8, '#00f0ff', 0.6); ctx.fillStyle = '#00f0ff'; ctx.beginPath(); ctx.arc(X(px + 0.5), Y(py + 0.5), cs * 0.32, 0, 7); ctx.fill(); ctx.fillStyle = '#05010f'; ctx.fillRect(X(px + 0.5) + G.face * cs * 0.08 - cs * 0.06, Y(py + 0.42), cs * 0.08, cs * 0.1); ctx.fillRect(X(px + 0.5) + G.face * cs * 0.18 - cs * 0.04, Y(py + 0.42), cs * 0.08, cs * 0.1);
    api.fx.draw(ctx);
  },
});
