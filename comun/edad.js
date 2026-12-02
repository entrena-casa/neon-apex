/* Neon Arcade · control de edad por cámara, en segundo plano.
   Cada 2 s estima la edad de las caras (face-api, en el propio dispositivo: la imagen
   no se guarda ni se envía). Si ve a alguien de más de EDAD_MAX, bloquea, enseña el
   mensaje de L1T0S XPL y, pasado MENSAJE_MS, pone el vídeo. */
(function () {
  'use strict';
  var EDAD_MAX = 16;          // más de 16 => bloqueo
  var CADA_MS = 1540;         // revisión cada 1,54 s
  var LECTURAS = 5;           // decide con la mediana de las últimas 5 lecturas buenas
  var MINIMO = 3;             // y necesita al menos 3
  var CLARO = 30;             // una sola lectura > 30 ya es un adulto claro
  var MENSAJE_MS = 7000;      // tiempo del mensaje antes del vídeo
  var VIDEO = (document.currentScript ? document.currentScript.src.replace(/edad\.js.*$/, '') : '/comun/') + 'media/entretenimiento.mp4';
  var CDN = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/';
  var dbg = /#dbg/.test(location.hash);

  var video, timer, bloqueado = false, ultimas = [];
  // iPad/iPhone: el detector en la GPU junto al juego 3D puede colgar Safari → CPU, más despacio y arranque retrasado
  var IOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function cargaLib() {
    return new Promise(function (ok, ko) {
      if (window.faceapi) return ok();
      var s = document.createElement('script'); s.src = CDN + 'dist/face-api.js'; s.crossOrigin = 'anonymous';
      s.onload = ok; s.onerror = ko; document.head.appendChild(s);
    }).then(function () {
      if (IOS && faceapi.tf && faceapi.tf.setBackend) return faceapi.tf.setBackend('cpu').then(function () { return faceapi.tf.ready(); }).catch(function () {});
    }).then(function () {
      return Promise.all([faceapi.nets.tinyFaceDetector.loadFromUri(CDN + 'model'),
                          faceapi.nets.ageGenderNet.loadFromUri(CDN + 'model')]);
    });
  }

  function abreCamara() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject();
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then(function (s) {
        video = document.createElement('video');
        video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
        video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:0;top:0';
        video.srcObject = s; document.body.appendChild(video);
        return video.play().catch(function () {});
      });
  }

  function lee() {
    if (!video || video.readyState < 2) return Promise.resolve(null);
    var vw = video.videoWidth || 640;
    return faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: IOS ? 224 : 320, scoreThreshold: 0.6 }))
      .withAgeAndGender().then(function (r) {
        // solo caras claras: buena confianza y de tamaño suficiente (no lejanas ni de lado)
        var ok = r.filter(function (x) { var b = x.detection.box; return x.detection.score >= 0.7 && b.width >= vw * 0.12 && b.width / b.height > 0.6 && b.width / b.height < 1.4; });
        return ok.length ? Math.max.apply(null, ok.map(function (x) { return x.age; })) : null;
      }).catch(function () { return null; });
  }

  function embed(url) {
    var y = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
    if (y) return '<iframe src="https://www.youtube.com/embed/' + y[1] + '?autoplay=1&rel=0" allow="autoplay; fullscreen" allowfullscreen></iframe>';
    return '<video src="' + url.replace(/"/g, '') + '" autoplay controls playsinline></video>';
  }

  function bloquea(edad) {
    if (bloqueado) return;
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
    d.innerHTML = '<p>SORRY,</p><p><b>L1T0S XPL</b></p><p>DOESN\'T LET YOU GET IN</p>' + (dbg && edad ? '<p class="s">(≈' + Math.round(edad) + ' años)</p>' : '');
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

  function vigila() {
    timer = setInterval(function () {
      if (bloqueado || document.hidden) return;
      lee().then(function (e) {
        if (dbg && e != null) console.log('[edad]', e.toFixed(1));
        if (e == null) return;
        ultimas.push(e); if (ultimas.length > LECTURAS) ultimas.shift();
        var o = ultimas.slice().sort(function (a, b) { return a - b; }), med = o[Math.floor(o.length / 2)];
        if (dbg) console.log('[edad] mediana', med.toFixed(1), 'de', o.length);
        if (e > CLARO || (ultimas.length >= MINIMO && med > EDAD_MAX)) bloquea(Math.max(med, e > CLARO ? e : 0));
      });
    }, IOS ? CADA_MS * 2.5 : CADA_MS);
  }

  function arranca() {
    Promise.all([abreCamara(), cargaLib()]).then(vigila)
      .catch(function () { if (dbg) console.log('[edad] sin cámara o sin detector'); });
  }

  if (dbg) window.edadDbg = { bloquea: bloquea, lee: lee };
  function arrancaSeguro() { try { setTimeout(arranca, IOS ? 4000 : 0); } catch (e) {} }
  if (document.body) arrancaSeguro(); else document.addEventListener('DOMContentLoaded', arrancaSeguro);
})();
