/* Neon Arcade · puerta: la cuenta se pide al entrar en la web (portada), nunca dentro de los juegos.
   Si alguien abre un juego sin haber iniciado sesión, lo manda a la portada y luego le devuelve aquí. */
(function () {
  var src = document.currentScript ? document.currentScript.src : '';
  var root = src.replace(/comun\/puerta\.js.*$/, '');
  var here = location.href.split('#')[0].split('?')[0];
  if (here === root || here === root + 'index.html' || here.indexOf(root + 'cuenta/') === 0) return;
  var ok = false;
  try { var s = JSON.parse(localStorage.getItem('arcade.cuenta') || 'null'); ok = !!(s && s.token); } catch (e) {}
  if (ok) return;
  var back = location.href.slice(root.length);
  location.replace(root + '?volver=' + encodeURIComponent(back));
})();
