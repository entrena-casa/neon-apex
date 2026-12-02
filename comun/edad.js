/* Neon Arcade · control de edad por cámara.
   Estima la edad de las caras que ve la cámara (face-api, en el propio dispositivo:
   la imagen no se guarda ni se envía). Si alguien parece mayor de EDAD_MAX, bloquea. */
(function () {
  'use strict';
  var EDAD_MAX = 20;            // más de 20 años => bloqueo
  var MUESTRAS = 12;            // lecturas para el primer veredicto
  var VIGILA_MS = 4000;         // cada cuánto se mira mientras se juega
  var SEGUIDAS = 3;             // lecturas «adulto» seguidas para bloquear jugando
  var CDN = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/';
  var OK_KEY = 'neonarcade.edadOK'; // pase válido 15 min entre páginas (se sigue vigilando)

  var css = '#edadGate{position:fixed;inset:0;z-index:2147483647;background:radial-gradient(circle at 50% 30%,#1a0b2e,#05020b 70%);color:#eee;font:16px/1.45 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px}' +
    '#edadGate .c{max-width:440px}#edadGate h1{font-size:28px;margin:0 0 10px;color:#ff2bd6;text-shadow:0 0 12px #ff2bd6}' +
    '#edadGate.bloq h1{color:#ff3b3b;text-shadow:0 0 14px #ff3b3b}' +
    '#edadGate video{width:220px;height:165px;object-fit:cover;border-radius:14px;border:2px solid #20e3ff;box-shadow:0 0 18px #20e3ff66;transform:scaleX(-1);margin:12px auto;display:block;background:#000}' +
    '#edadGate button{font:700 17px system-ui;padding:12px 26px;border-radius:999px;border:0;background:#20e3ff;color:#05020b;cursor:pointer;box-shadow:0 0 16px #20e3ff}' +
    '#edadGate small{display:block;opacity:.65;margin-top:14px;font-size:12.5px}#edadGate .bar{height:6px;background:#ffffff1a;border-radius:9px;overflow:hidden;margin:10px auto;width:220px}#edadGate .bar i{display:block;height:100%;width:0;background:#ff2bd6;transition:width .2s}' +
    '#edadMini{position:fixed;right:8px;bottom:8px;width:1px;height:1px;opacity:0;pointer-events:none}';

  var gate, txt, video, stream, timer, bloqueado = false, adultosSeguidos = 0, listo = null;
  var dbg = /#dbg/.test(location.hash);

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
  function pinta(html, clase) {
    if (!gate) {
      var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      gate = el('<div id="edadGate"><div class="c"></div></div>');
      document.body.appendChild(gate);
    }
    gate.className = clase || '';
    gate.style.display = 'flex';
    gate.firstChild.innerHTML = html;
    var v = gate.querySelector('video');
    if (v && video) { v.replaceWith(video); video.removeAttribute('id'); }
  }
  function quitaGate() { if (gate) gate.style.display = 'none'; if (video) { video.id = 'edadMini'; document.body.appendChild(video); } }
  function pausaJuego() {
    document.querySelectorAll('audio,video').forEach(function (m) { if (m !== video) try { m.pause(); } catch (e) {} });
    try { if (window.Howler) Howler.mute(true); } catch (e) {}
    if (document.exitPointerLock) try { document.exitPointerLock(); } catch (e) {}
  }

  function bloquea(edad) {
    bloqueado = true; clearInterval(timer); pausaJuego();
    try { sessionStorage.removeItem(OK_KEY); } catch (e) {}
    pinta('<h1>⛔ Acceso bloqueado</h1><p>Neon Arcade es solo para menores de ' + (EDAD_MAX + 1) + ' años y la cámara ve a alguien que parece mayor' +
      (dbg && edad ? ' (≈' + Math.round(edad) + ')' : '') + '.</p><video></video><p>Si es un error, ponte tú solo delante de la cámara con buena luz.</p>' +
      '<button id="edadRe">Volver a comprobar</button>', 'bloq');
    gate.querySelector('#edadRe').onclick = function () { bloqueado = false; adultosSeguidos = 0; comprueba(); };
  }

  function cargaLib() {
    if (listo) return listo;
    listo = new Promise(function (ok, ko) {
      if (window.faceapi) return ok();
      var s = document.createElement('script'); s.src = CDN + 'dist/face-api.js'; s.crossOrigin = 'anonymous';
      s.onload = ok; s.onerror = function () { ko(new Error('red')); }; document.head.appendChild(s);
    }).then(function () {
      return Promise.all([faceapi.nets.tinyFaceDetector.loadFromUri(CDN + 'model'), faceapi.nets.ageGenderNet.loadFromUri(CDN + 'model')]);
    });
    listo.catch(function () { listo = null; });
    return listo;
  }

  function abreCamara() {
    if (stream && stream.active) return Promise.resolve();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('nocam'));
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then(function (s) {
        stream = s;
        video = video || document.createElement('video');
        video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.autoplay = true;
        video.srcObject = s;
        s.getVideoTracks()[0].onended = function () { if (!bloqueado) pideCamara('Se ha apagado la cámara.'); };
        return video.play().catch(function () {});
      });
  }

  // Devuelve la edad máxima de las caras vistas, o null si no hay caras.
  function lee() {
    if (!video || video.readyState < 2) return Promise.resolve(null);
    return faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
      .withAgeAndGender().then(function (r) {
        if (!r.length) return null;
        return Math.max.apply(null, r.map(function (x) { return x.age; }));
      }).catch(function () { return null; });
  }

  function pideCamara(motivo) {
    clearInterval(timer); pausaJuego();
    pinta('<h1>📷 Comprobación de edad</h1><p>' + (motivo ? motivo + ' ' : '') + 'Neon Arcade es para menores de ' + (EDAD_MAX + 1) +
      ' años. Activa la cámara para comprobarlo.</p><button id="edadGo">Activar cámara</button>' +
      '<small>La imagen se analiza solo en tu dispositivo: no se guarda ni se envía a ningún sitio.</small>');
    gate.querySelector('#edadGo').onclick = comprueba;
  }

  function comprueba() {
    pinta('<h1>📷 Comprobando…</h1><p id="edadTxt">Cargando…</p><video></video><div class="bar"><i></i></div>' +
      '<small>La imagen se analiza solo en tu dispositivo: no se guarda ni se envía.</small>');
    txt = gate.querySelector('#edadTxt');
    var barra = gate.querySelector('.bar i');
    Promise.all([abreCamara(), cargaLib()]).then(function () {
      var hueco = gate.querySelector('video');
      if (hueco && hueco !== video) { hueco.replaceWith(video); video.removeAttribute('id'); }
      txt.textContent = 'Mira a la cámara…';
      var edades = [], intentos = 0;
      (function paso() {
        if (bloqueado) return;
        lee().then(function (e) {
          intentos++;
          if (e != null) { edades.push(e); txt.textContent = 'Analizando…'; }
          else if (intentos > 6) txt.textContent = 'No veo ninguna cara: ponte delante con luz.';
          barra.style.width = (100 * edades.length / MUESTRAS) + '%';
          if (edades.length < MUESTRAS) return setTimeout(paso, 120);
          edades.sort(function (a, b) { return a - b; });
          var med = edades[edades.length >> 1];
          if (dbg) console.log('[edad] mediana', med.toFixed(1), edades.map(function (x) { return x.toFixed(0); }).join(','));
          if (med > EDAD_MAX) return bloquea(med);
          try { sessionStorage.setItem(OK_KEY, String(Date.now())); } catch (e2) {}
          quitaGate(); vigila();
        });
      })();
    }).catch(function (err) {
      if (err && err.message === 'red') pideCamara('No se pudo cargar el detector (¿sin conexión?).');
      else pideCamara('No hay permiso para usar la cámara.');
    });
  }

  // Mientras se juega: si aparece un adulto varias veces seguidas, bloquea.
  function vigila() {
    clearInterval(timer); adultosSeguidos = 0;
    timer = setInterval(function () {
      if (bloqueado || document.hidden) return;
      lee().then(function (e) {
        if (dbg && e != null) console.log('[edad] vigila', e.toFixed(1));
        adultosSeguidos = (e != null && e > EDAD_MAX) ? adultosSeguidos + 1 : 0;
        if (adultosSeguidos >= SEGUIDAS) bloquea(e);
      });
    }, VIGILA_MS);
  }

  function arranca() {
    var pase = 0; try { pase = +sessionStorage.getItem(OK_KEY) || 0; } catch (e) {}
    if (Date.now() - pase < 15 * 60 * 1000) {
      // Ya comprobado hace poco: sin pantalla, pero se vigila igual.
      Promise.all([abreCamara(), cargaLib()]).then(vigila).catch(function () { pideCamara(); });
    } else pideCamara();
  }

  if (dbg) window.edadDbg = { bloquea: bloquea, comprueba: comprueba, lee: lee };
  if (document.body) arranca(); else document.addEventListener('DOMContentLoaded', arranca);
})();
