/* Neon Arcade · control de edad por cámara, en segundo plano.
   Usa Human (@vladmandic/human) en el propio dispositivo: la imagen no se guarda ni se envía.
   - Estima la edad de cada cara clara y decide con la mediana de varias lecturas.
   - Antitrampas: detecta fotos/pantallas (antispoof + liveness).
   - Sin permiso de cámara, sin cámara o si se apaga durante el juego → bloqueo.
   - Las cuentas admin (comprobadas en el servidor) quedan exentas.
   Al bloquear enseña el mensaje de L1T0S XPL y, pasado MENSAJE_MS, pone el vídeo. */
(function () {
  'use strict';
  var EDAD_MAX = 16;          // la regla: más de 16 fuera
  // La IA suele echar 4-7 años de más a los adolescentes (luz mala, cámara del iPad, gorra…).
  // Por eso solo bloquea cuando está MUY segura de que es mayor:
  var MARGEN = 7;             // mediana > 16 + 7 = 23
  var SUELO = 20;             // y además 3 de cada 4 lecturas > 20 (percentil 25)
  var CADA_MS = 1200;         // una lectura cada 1,2 s (iPad: 2,5 veces más despacio)
  var LECTURAS = 20;          // ventana de las últimas 20 lecturas buenas
  var MINIMO = 12;            // necesita al menos 12 para decidir…
  var SEGUNDOS = 20;          // …tomadas a lo largo de 20 s como mínimo
  var CLARO = 38;             // 5 lecturas buenas seguidas > 38 => adulto claro, sin esperar a la mediana
  var CLARAS = 5;
  var TANDA = 10;              // la mediana se juzga cada 10 lecturas (no en cada una: menos ocasiones de fallar)
  var MENOR = 14;             // mediana < 14 con lecturas de sobra => este dispositivo es de un menor
  var MENOR_DIAS = 30;        // …y durante 30 días se pide aún más prueba (pero se sigue comprobando)
  var AVISO_MS = 15000;       // segunda oportunidad: aviso de 15 s y se vuelve a medir desde cero
  var LUZ_MIN = 55, LUZ_MAX = 235; // brillo medio (0-255) del recorte de la cara
  var NITIDEZ_MIN = 15;       // varianza del laplaciano del recorte 40x40: menos = borrosa
  var FALSAS = 4;             // 4 lecturas seguidas de foto/pantalla => trampa
  var MENSAJE_MS = 7000;      // tiempo del mensaje antes del vídeo

  // Decisión PURA (sin cámara ni DOM; se prueba con edades simuladas).
  // lect = [{e: edad, t: ms}] lecturas buenas, la última al final; menor = este dispositivo ya salió menor.
  // Devuelve {a: 'espera'|'ok'|'menor'|'adulto'|'claro', r: motivo, n, med, p25, seg}
  function decide(lect, menor) {
    var minimo = menor ? MINIMO + 6 : MINIMO, margen = menor ? MARGEN + 2 : MARGEN, claras = menor ? CLARAS + 2 : CLARAS;
    var n = lect.length, seg = 0, i;
    for (i = n - 1; i >= 0 && lect[i].e > CLARO; i--) seg++;
    var o = lect.map(function (x) { return x.e; }).sort(function (a, b) { return a - b; });
    var med = n ? o[Math.floor(n / 2)] : 0, p25 = n ? o[Math.floor(n / 4)] : 0;
    var span = n ? (lect[n - 1].t - lect[0].t) / 1000 : 0;
    var res = function (a, r) { return { a: a, r: r, n: n, med: med, p25: p25, seg: seg, span: span }; };
    if (seg >= claras) return res('claro', seg + ' seguidas > ' + CLARO);
    if (n < minimo) return res('espera', n + '/' + minimo + ' lecturas');
    if (span < SEGUNDOS) return res('espera', Math.round(span) + '/' + SEGUNDOS + ' s');
    if (med > EDAD_MAX + margen && p25 > SUELO) return res('adulto', 'mediana ' + med.toFixed(1) + ' > ' + (EDAD_MAX + margen) + ' y p25 ' + p25.toFixed(1) + ' > ' + SUELO);
    if (med < MENOR) return res('menor', 'mediana ' + med.toFixed(1) + ' < ' + MENOR);
    return res('ok', 'mediana ' + med.toFixed(1) + ', p25 ' + p25.toFixed(1));
  }
  if (typeof module === 'object' && module.exports) { module.exports = { decide: decide }; return; }

  var BASE = document.currentScript ? document.currentScript.src.replace(/edad\.js.*$/, '') : '/comun/';
  var VIDEO = BASE + 'media/entretenimiento.mp4';
  var CDN = BASE + 'human/';   // copia propia (algunas redes bloquean jsdelivr)
  var API = ['https://neon-cuentas.caperuzocarlitos.workers.dev', 'https://neon-arcade-l1t0s.netlify.app/api'];
  // depuración: #dbg o ?dbg en la URL (algunos juegos borran el #), o localStorage edad.dbg = '1'
  var dbg = /#dbg/.test(location.hash) || /[?&]dbg/.test(location.search);
  try { dbg = dbg || localStorage.getItem('edad.dbg') === '1'; } catch (e) {}

  var soloMirar = false, etiqueta = null;
  var video, timer, human, bloqueado = false, ultimas = [], falsas = 0;
  var avisado = false, avisoHasta = 0, cuenta = 0, cv = null, cx = null;
  function log() { if (dbg) console.log.apply(console, ['[edad]'].concat([].slice.call(arguments))); }
  function esMenor() { try { return Date.now() - +(localStorage.getItem('edad.menor') || 0) < MENOR_DIAS * 864e5; } catch (e) { return false; } }
  // iPad/iPhone: la GPU junto al juego 3D puede colgar Safari → WASM, más despacio y arranque retrasado
  var IOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // ¿admin de verdad? Se pregunta al servidor (la sesión del navegador se podría falsear)
  function esAdmin() {
    var s = null; try { s = JSON.parse(localStorage.getItem('arcade.cuenta') || 'null'); } catch (e) {}
    if (!s || !s.token || !s.user || !s.user.admin) return Promise.resolve(false);
    var ends = /netlify\.app$/.test(location.hostname) ? [location.origin + '/api', API[0]] : API;
    var prueba = function (i) {
      if (i >= ends.length) return Promise.resolve(false);
      return fetch(ends[i] + '/admin/users', { headers: { Authorization: 'Bearer ' + s.token } })
        .then(function (r) {
          if (r.ok) return true;
          if (r.status === 401 || r.status === 403) return false;            // el servidor dice que NO es admin
          return i + 1 < ends.length ? prueba(i + 1) : Promise.reject('red'); // fallo del servidor: como sin red
        }, function () { return i + 1 < ends.length ? prueba(i + 1) : Promise.reject('red'); });
    };
    return prueba(0).then(function (ok) {
      try { ok ? localStorage.setItem('edad.adm', String(Date.now())) : localStorage.removeItem('edad.adm'); } catch (e) {}
      return ok;
    }, function () {
      var t = +(localStorage.getItem('edad.adm') || 0);   // sin red: vale si el servidor lo confirmó hace < 24 h
      if (Date.now() - t < 864e5) return true;
      return new Promise(function (ok) { setTimeout(ok, 2500); }).then(function () { return prueba(0); }).catch(function () { return false; });
    });
  }

  function hayWebGL() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }

  function cargaLib() {
    return new Promise(function (ok, ko) {
      if (window.Human) return ok();
      var s = document.createElement('script'); s.src = CDN + 'dist/human.js'; s.crossOrigin = 'anonymous';
      s.onload = ok; s.onerror = ko; document.head.appendChild(s);
    }).then(function () {
      var H = window.Human.Human || window.Human.default || window.Human;
      human = new H({
        modelBasePath: CDN + 'models/',
        backend: IOS || !hayWebGL() ? 'wasm' : 'webgl',
        wasmPath: CDN + 'wasm/',
        debug: false, async: true, warmup: 'none', cacheSensitivity: 0, filter: { enabled: false },
        face: {
          enabled: true,
          detector: { rotation: true, maxDetected: 4, minConfidence: 0.5, minSize: 48 },
          mesh: { enabled: true }, iris: { enabled: false }, emotion: { enabled: false },
          description: { enabled: true }, attention: { enabled: false },
          antispoof: { enabled: true }, liveness: { enabled: true }
        },
        body: { enabled: false }, hand: { enabled: false }, object: { enabled: false },
        segmentation: { enabled: false }, gesture: { enabled: false }
      });
      // si el motor elegido falla, prueba el siguiente
      return human.load().catch(function () { human.config.backend = 'wasm'; return human.load(); })
        .catch(function () { human.config.backend = 'cpu'; return human.load(); });
    });
  }

  function abreCamara() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject('nocam');
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then(function (s) {
        video = document.createElement('video');
        video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
        video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:0;top:0';
        document.body.appendChild(video);
        video.srcObject = s;
        // si apagan la cámara o quitan el permiso a media partida → bloqueo
        s.getVideoTracks().forEach(function (t) { t.addEventListener('ended', function () { bloquea(null, 'SIN CÁMARA NO SE JUEGA'); }); });
        return video.play().catch(function () {});
      }, function (e) { return Promise.reject((e && e.name) || 'nocam'); });
  }

  // brillo medio y nitidez (varianza del laplaciano) del recorte de la cara, a 40x40
  function calidad(b) {
    try {
      if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 40; cx = cv.getContext('2d', { willReadFrequently: true }); }
      cx.drawImage(video, b[0], b[1], b[2], b[3], 0, 0, 40, 40);
      var d = cx.getImageData(0, 0, 40, 40).data, g = new Float32Array(1600), suma = 0, i, x, y;
      for (i = 0; i < 1600; i++) { g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; suma += g[i]; }
      var m = 0, m2 = 0, k = 0;
      for (y = 1; y < 39; y++) for (x = 1; x < 39; x++) {
        i = y * 40 + x; var l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - 40] - g[i + 40]; m += l; m2 += l * l; k++;
      }
      m /= k; return { luz: suma / 1600, nit: m2 / k - m * m };
    } catch (e) { return null; } // sin lectura de píxeles: no se descarta por esto
  }

  // devuelve {edad, falsa} de la cara del que juega (edad null si la lectura no es fiable), o null si no hay cara clara
  function lee() {
    if (!video || video.readyState < 2 || !human) return Promise.resolve(null);
    var vw = video.videoWidth || 640;
    return human.detect(video).then(function (r) {
      var ok = (r.face || []).filter(function (f) {
        var w = f.box[2], h = f.box[3];
        var giro = f.rotation && f.rotation.angle ? Math.max(Math.abs(f.rotation.angle.yaw || 0), Math.abs(f.rotation.angle.pitch || 0)) : 0;
        var a = f.rotation && f.rotation.angle, roll = a ? Math.abs(a.roll || 0) : 0;
        var bien = f.age > 0 && (f.faceScore || f.score) >= 0.75 && w >= vw * 0.16 && w / h > 0.6 && w / h < 1.5 && giro < 0.35 && roll < 0.45;
        if (!bien && dbg) log('descartada: score', (f.faceScore || f.score || 0).toFixed(2), 'ancho', (w / vw).toFixed(2), 'giro', giro.toFixed(2), 'roll', roll.toFixed(2));
        return bien;
      });
      if (!ok.length) return null;
      // la cara MÁS GRANDE = la del que juega (no el padre que pasa por detrás)
      var f = ok.reduce(function (a, b) { return b.box[2] * b.box[3] > a.box[2] * a.box[3] ? b : a; });
      var falsa = ok.some(function (x) { return (x.real != null && x.real < 0.25) && (x.live != null && x.live < 0.3); });
      var q = calidad(f.box), mala = q && (q.luz < LUZ_MIN || q.luz > LUZ_MAX || q.nit < NITIDEZ_MIN);
      log(f.age.toFixed(1), 'real', (f.real || 0).toFixed(2), 'vivo', (f.live || 0).toFixed(2),
        q ? 'luz ' + Math.round(q.luz) + ' nitidez ' + Math.round(q.nit) : 'sin calidad', mala ? '→ DESCARTADA (luz/borrosa)' : '');
      return { edad: mala ? null : f.age, falsa: falsa };
    }).catch(function () { return null; });
  }

  function embed(url) {
    var y = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
    if (y) return '<iframe src="https://www.youtube.com/embed/' + y[1] + '?autoplay=1&rel=0" allow="autoplay; fullscreen" allowfullscreen></iframe>';
    return '<video src="' + url.replace(/"/g, '') + '" autoplay controls playsinline></video>';
  }

  function marca(txt) {
    if (!etiqueta) { etiqueta = document.createElement('div'); etiqueta.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:2147483647;padding:6px 10px;border-radius:10px;background:#05010fd9;border:1px solid #ffd200;color:#ffd200;font:700 12px system-ui,sans-serif;pointer-events:none'; document.body.appendChild(etiqueta); }
    etiqueta.textContent = '👑 admin · ' + txt;
  }
  function bloquea(edad, motivo) {
    if (soloMirar) { marca(motivo ? motivo.toLowerCase() : 'bloquearía (≈' + Math.round(edad || 0) + ' años)'); return; }
    if (bloqueado) return;
    (window.neonDiag||function(){})('edad: BLOQUEO ' + (motivo || '') + (edad ? ' ≈' + Math.round(edad) : ''));
    bloqueado = true; clearInterval(timer);
    // Para el juego: sonido, pantalla completa, puntero.
    document.querySelectorAll('audio,video').forEach(function (m) { if (m !== video) try { m.pause(); } catch (e) {} });
    try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
    if (video && video.srcObject) video.srcObject.getTracks().forEach(function (t) { t.stop(); });

    var st = document.createElement('style');
    st.textContent = '#l1Bloq{position:fixed;inset:0;z-index:2147483647;background:#05020b;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px;font:900 clamp(26px,6vw,64px)/1.15 system-ui,sans-serif}' +
      '#l1Bloq b{color:#ff2bd6;text-shadow:0 0 18px #ff2bd6,0 0 40px #ff2bd6}#l1Bloq p{margin:.3em 0;animation:l1in .6s ease-out both}' +
      '#l1Bloq .s{font-size:.45em;color:#20e3ff;text-shadow:0 0 12px #20e3ff}' +
      '#l1Bloq iframe,#l1Bloq video{width:min(92vw,160vh);aspect-ratio:16/9;border:0;border-radius:14px;box-shadow:0 0 30px #ff2bd688;margin-top:14px}' +
      '@keyframes l1in{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}';
    document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'l1Bloq';
    d.innerHTML = '<p>SORRY,</p><p><b>L1T0S XPL</b></p><p>DOESN\'T LET YOU GET IN</p>' + (motivo ? '<p class="s">' + motivo + '</p>' : '') + (dbg && edad ? '<p class="s">(≈' + Math.round(edad) + ' años)</p>' : '');
    document.body.appendChild(d);
    document.documentElement.style.overflow = 'hidden';

    var vid = document.createElement('video');
    vid.src = VIDEO; vid.preload = 'auto'; vid.playsInline = true; vid.setAttribute('playsinline', ''); vid.loop = true; vid.muted = true; vid.setAttribute('muted', '');
    vid.style.display = 'none'; d.appendChild(vid); vid.load();
    // bucle infinito, aunque el navegador ignore «loop» o se pause solo
    vid.addEventListener('ended', function () { vid.currentTime = 0; vid.play().catch(function () {}); });
    vid.addEventListener('pause', function () { if (vid.style.display !== 'none') setTimeout(function () { vid.play().catch(function () {}); }, 300); });
    setTimeout(function () {
      d.innerHTML = '<p class="s">FOR YOUR ENTERTAINMENT</p>';
      d.appendChild(vid);
      vid.style.display = '';
      vid.muted = true; vid.play().catch(function () {}); // sin sonido: autoplay siempre permitido
    }, MENSAJE_MS);
  }

  // Segunda oportunidad: aviso de AVISO_MS y se mide otra vez desde cero
  var avisoEl = null;
  function aviso() {
    avisado = true; avisoHasta = Date.now() + AVISO_MS; ultimas.length = 0; cuenta = 0;
    if (soloMirar) return marca('aviso · se vuelve a medir');
    if (!avisoEl) {
      avisoEl = document.createElement('div');
      avisoEl.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483646;max-width:92vw;padding:14px 20px;border-radius:16px;background:#05010fe6;border:2px solid #20e3ff;box-shadow:0 0 24px #20e3ff88;color:#fff;font:800 clamp(16px,3.4vw,26px)/1.25 system-ui,sans-serif;text-align:center;pointer-events:none';
      document.body.appendChild(avisoEl);
    }
    avisoEl.style.display = '';
    (function atras() {
      var s = Math.ceil((avisoHasta - Date.now()) / 1000);
      if (s <= 0 || bloqueado) { avisoEl.style.display = 'none'; return; }
      avisoEl.innerHTML = '📷 Ponte <b style="color:#20e3ff">de frente</b>, <b style="color:#ffd200">con luz</b> y a <b style="color:#ff2bd6">un brazo</b> de la cámara<br><span style="font-size:.7em;opacity:.8">Comprobando otra vez… ' + s + '</span>';
      setTimeout(atras, 250);
    })();
  }

  function vigila() {
    var ocupado = false;
    timer = setInterval(function () {
      if (bloqueado || document.hidden || ocupado) return;
      ocupado = true;
      lee().then(function (l) {
        ocupado = false;
        if (!l) return;
        if (soloMirar) marca((l.edad == null ? 'lectura mala' : '≈' + Math.round(l.edad) + ' años') + (l.falsa ? ' · ¿foto?' : ''));
        falsas = l.falsa ? falsas + 1 : 0;
        if (falsas >= FALSAS) return bloquea(null, 'NADA DE FOTOS NI PANTALLAS');
        if (l.falsa || l.edad == null) return;
        if (Date.now() < avisoHasta) return;               // durante el aviso no se cuenta nada
        ultimas.push({ e: l.edad, t: Date.now() }); if (ultimas.length > LECTURAS) ultimas.shift();
        var menor = esMenor(), d = decide(ultimas, menor);
        cuenta++;
        if (d.a === 'adulto' && cuenta % TANDA) { d.r += ' (se juzga en la lectura ' + Math.ceil(cuenta / TANDA) * TANDA + ')'; d.a = 'espera'; }
        log('decide', d.a, '·', d.r, '· n', d.n, 'med', d.med.toFixed(1), 'p25', d.p25.toFixed(1), 'seguidas>' + CLARO, d.seg, menor ? '· (dispositivo de menor)' : '', avisado ? '· 2ª comprobación' : '');
        if (d.a === 'menor') { try { localStorage.setItem('edad.menor', String(Date.now())); } catch (e) {} }
        if ((d.a === 'ok' || d.a === 'menor') && avisado) { avisado = false; log('2ª comprobación superada'); }
        if (d.a === 'adulto' || d.a === 'claro') {
          var lista = ultimas.map(function (x) { return Math.round(x.e); }).join(',');
          (window.neonDiag||function(){})('edad: ' + (avisado ? 'BLOQUEO tras aviso' : 'aviso') + ' ' + d.a + ' ' + d.r + ' lecturas ' + lista);
          if (!avisado) { log('→ AVISO y se vuelve a medir'); return aviso(); }
          log('→ BLOQUEO (sale adulto otra vez)');
          bloquea(d.a === 'claro' ? l.edad : d.med);
        }
      });
    }, IOS ? CADA_MS * 2.5 : CADA_MS);
  }

  function arranca() {
    esAdmin().then(function (adm) {
      if (adm) { soloMirar = true; (window.neonDiag||function(){})('edad: admin (solo mira, no bloquea)'); }
      var intentos = 0;
      (function intenta() { abreCamara().then(function () {
        (window.neonDiag||function(){})('edad: cámara OK');
        return cargaLib().then(function () { (window.neonDiag||function(){})('edad: detector OK motor=' + (human.tf && human.tf.getBackend ? human.tf.getBackend() : '?')); vigila(); }, function (e) { (window.neonDiag||function(){})('edad: detector FALLA ' + (e && (e.message || e))); });
      }, function (e) {
        (window.neonDiag||function(){})('edad: cámara ' + e + ' intento ' + intentos);
        // NotAllowed/Security = ha dicho que NO; NotFound/nocam = no hay cámara. Lo demás (AbortError, NotReadable…) es pasajero.
        if (/NotAllowed|Security|NotFound|Overconstrained|nocam/.test(e) || ++intentos > 4) return bloquea(null, 'SIN CÁMARA NO SE JUEGA');
        setTimeout(intenta, 1500 * intentos);
      }); })();
    });
  }

  if (dbg) window.edadDbg = { bloquea: bloquea, lee: lee, ultimas: ultimas, decide: decide, aviso: aviso };
  function arrancaSeguro() { try { setTimeout(arranca, IOS ? 4000 : 0); } catch (e) {} }
  if (document.body) arrancaSeguro(); else document.addEventListener('DOMContentLoaded', arrancaSeguro);
})();
