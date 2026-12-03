# Neon Mundo — quién toca qué (3 sesiones de Claude a la vez)

Regla: cada sesión edita SOLO sus archivos. Si necesitas algo de otro archivo,
déjalo apuntado aquí abajo en "Peticiones" en vez de editarlo.
No hacer `git commit`/push ni publicar hasta que las 3 hayan terminado (lo hace la sesión A).

## Sesión A — texturas, agua, camas (ya en marcha)
- `mundo/js/bloques.js`, `mundo/js/worker.js`, `mundo/js/gen.js`, `mundo/js/motor.js`
- `mundo/js/juego.js`: SOLO las partes de agua (`aguaEn`, `pasoAgua`, cubo), cama (`dormir`), `choca`.
- Ya hecho: B.CAMA=40, B.AGUA_F=41..47 (agua corriendo nivel 1-7), objetos `cubo` y `cubo_agua`.
- Usa `RED.enviarHora?.(hora)` al dormir → **la sesión B debe exportar `enviarHora(h)` en red.js** (mandar `{t:'hora', h}`).

## Sesión B — multijugador (monstruos sincronizados)
- `mundo/js/red.js`, `mundo/js/entes.js`
- En `juego.js` solo: el objeto que se pasa a `RED.iniciar({...})`, `ctxEntes`, y la llamada `E.aparecer(...)` del bucle.
- Idea: cada jugador es dueño de los monstruos que aparecen a su alrededor y manda su estado ~10 veces/s;
  los demás los pintan (marcar `e.remoto = true`, sin IA). Golpe a un monstruo ajeno → mensaje al dueño.
  Los hostiles persiguen al jugador más cercano (local o remoto); si pegan a uno remoto → `pegarA`.
- Ojo: la cama comprueba `!e.remoto` en los monstruos cercanos.
- Probar con `scratchpad/web/mp.mjs` (dos navegadores) contra http://127.0.0.1:8823/mundo/

## Sesión C — cámara / control de edad
- SOLO `comun/edad.js` (lo usan todos los juegos del arcade).
- Problema: echa a niños menores de 16 por error (el modelo de edad de Human sobreestima ±6-8 años,
  y la regla "2 lecturas seguidas > 30" bloquea al instante).
- Hacer: más lecturas y más tiempo antes de decidir, margen sobre 16, la regla rápida mucho más estricta,
  y antes de bloquear un aviso de "ponte de frente y con luz" con segunda comprobación.
  Seguir bloqueando de verdad a adultos claros y las fotos/pantallas. No quitar la exención de admin ni la de "sin cámara".

## Peticiones entre sesiones
- (A → B) exportar `enviarHora(h)` en red.js.

## Hecho A (cpl-e6)
- Agua que fluye: `aguaEn`/`pasoAgua` en juego.js (cada 0,3 s, máx 500 celdas). Cae con nivel 7, se extiende 7 bloques, 2 fuentes juntas crean otra, y se seca al quitar la fuente. Las celdas de la simulación se ponen con remoto=true: cada peer la calcula por su cuenta.
- Cubo (3 lingotes de hierro, mesa) y cubo de agua.
- Cama (3 lana + 3 tablones, mesa): bloque bajo (alto 0.5625, con colisión). Úsala para guardar dónde reaparecer; de noche, sin monstruos a menos de 10 bloques, pasa a la mañana. En el Vacío no se puede dormir.
- Texturas nuevas (ruido suave y sin costuras): piedra con grietas, tierra con piedrecitas, césped, arena, grava en cantos, hojas en racimos. El agua tiene oleaje en el shader.
- Probado con puppeteer: el agua fluye y se seca, se duerme por la noche, se reaparece en la cama, y en modo iPad no da errores.

## Hecho C — control de edad (comun/edad.js, sin commit)
Números finales (EDAD_MAX sigue en 16):
- Ventana de 20 lecturas buenas; decide con **≥12 lecturas a lo largo de ≥20 s**.
- Adulto = **mediana > 23 Y percentil 25 > 20**, y la mediana solo se juzga **cada 10 lecturas** (menos ocasiones de fallo).
- Regla rápida = **5 lecturas buenas seguidas > 38**.
- **Segunda oportunidad** para todo bloqueo por edad: aviso de 15 s («Ponte de frente, con luz y a un brazo de la cámara»), se borra todo y se mide desde cero. Solo bloquea si vuelve a salir adulto. Si la 2ª comprobación sale bien, el próximo aviso vuelve a dar otra oportunidad.
- Calidad: se descartan caras con score < 0,75, ancho < 16 % del vídeo, giro (yaw/pitch) ≥ 0,35 rad o roll ≥ 0,45, brillo medio del recorte < 55 o > 235, y nitidez (varianza del laplaciano a 40x40) < 15. Las descartadas siguen contando para el antifotos.
- Dispositivo de menor: si sale mediana < 14 → `localStorage edad.menor` durante 30 días ⇒ hacen falta 18 lecturas, mediana > 25 y 7 seguidas > 38. Nunca deja de comprobar.
- Sin cambios: antifotos (4 seguidas), «sin cámara no se juega», exención de admin (ve «aviso · se vuelve a medir» en su etiqueta), mensaje y vídeo.
- Depuración: `#dbg`, `?dbg` o `localStorage.edad.dbg='1'` (rider borra el # al mandar a la portada). La consola muestra cada lectura (luz, nitidez, descartes) y la decisión con su motivo. `edadDbg.decide/aviso` a mano.
- `decide()` es una función pura (se exporta con `module.exports` en node).

Cómo se probó:
- Simulación en node (500 partidas de 10 min, lectura cada 1,2 s, con aviso y vuelta a medir):
  niño 12-26 → 0 % bloqueos (3 % ven el aviso); niño 14±7 → 0 %; niño 15 sobreestimado (20±7) → 0,4 %;
  adulto 28-45 / 25±5 / 35±8 → 100 % bloqueados (mediana 61 s; antes ~20 s).
  Caso límite: lecturas 16-30 todo el rato (mediana 23 = el umbral) → se bloquea; ahí deben actuar los filtros de luz/giro.
- Chromium sin cabeza con cámara falsa en http://127.0.0.1:8823/?dbg: carga sin errores, `decide` responde y el aviso se ve bien.
- Sin probar con una cara real: los umbrales de luz/nitidez se pueden ajustar viendo la consola con ?dbg.

## Hecho B (monstruos sincronizados) — 3-dic
- **red.js**: `enviarHora(h)` exportada. `ganchos` (los rellena entes.js) y `miID()`. Mensajes nuevos: `mobs` {d, l:[[id,tipo,x,y,z,rotY,vida,escala]]} cada 0,1 s (solo si hay otros jugadores), `mobfuera` {id}, `pegamob` {id,n,desde}, `boom` {d,x,y,z} (solo visual). `enviarFlecha(o, v, s)` acepta velocidad opcional `s`. El host los reenvía como todo lo demás.
- **entes.js** (importa red.js, sin import circular):
  - dueño = el peer donde aparece el mob; id `miId.contador`; manda los suyos a <64 bloques de cualquier jugador.
  - remotos: `e.remoto=true`, `e.nid`, sin IA, interpolados; se borran a los 2 s sin datos o con `mobfuera` (el dueño lo manda al morir/desaparecer).
  - `herirMob` sobre remoto → destello local + `pegamob` al dueño (vale para mano, flecha y explosión).
  - hostiles persiguen al jugador más cercano (local o remoto); melee a remoto → `RED.pegarA`. Arquero: dispara en local y manda la flecha (cada peer comprueba si le da a SU jugador). Chispa: `explotar(..., red=true)` daña a remotos con `pegarA` + `boom` visual.
  - el tope de aparición ya cuenta los remotos (están en `entes`). Desaparición por distancia: solo respecto al dueño (fuera de sus chunks no hay suelo).
  - Botín y XP: los recibe el dueño. Leviatán sin tocar.
- **juego.js**: solo la línea `flecha: (o, d, s) => E.disparar(..., s || 34, 'otro')` en `RED.iniciar`.
- **Prueba**: `node /tmp/claude-1000/-home-cpl/415ba925-9fdb-4e97-84c6-7c0350af34fc/scratchpad/mp/mobs.mjs` (necesita 2 Chromium SEPARADOS: con 2 pestañas en uno la de atrás congela su requestAnimationFrame y no manda nada). Resultado: B ve la oveja de A y cómo se mueve; B le pega (8→5) y la mata (desaparece en B); sombra de A persigue y daña a B (20→9); flechas del arquero (20→13) y explosión de chispa (20→13) dañan a B.
