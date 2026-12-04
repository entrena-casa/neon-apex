// NEON: menú web de Mineclonia (fuera de Luanti) — mundos, modos, amigos con
// código, pantalla de carga en español y arreglos para iPad. Lo carga index.html
// después de launcher.js. Luanti solo se abre para jugar.
'use strict';

(function () {
const $ = (sel, el = document) => el.querySelector(sel);
const LS = window.localStorage;
const TACTIL = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1;

// ---------------------------------------------------------------- utilidades
function el(tag, attrs = {}, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === 'class') e.className = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    for (const h of hijos.flat()) if (h != null) e.append(h.nodeType ? h : document.createTextNode(h));
    return e;
}
const leerJSON = (k, d) => { try { return JSON.parse(LS.getItem(k)) ?? d; } catch (e) { return d; } };
const guardarJSON = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} };

function limpiarNombreJugador(t) {
    return (t || '').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20);
}
function carpetaDeMundo(t) {
    return (t || '').trim().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^A-Za-z0-9 _-]/g, '').replace(/\s+/g, ' ').slice(0, 40).trim();
}
function haceCuanto(ms) {
    if (!ms) return '';
    const m = Math.round((Date.now() - ms) / 60000);
    if (m < 2) return 'ahora mismo';
    if (m < 60) return `hace ${m} min`;
    const h = Math.round(m / 60);
    if (h < 24) return `hace ${h} h`;
    const d = Math.round(h / 24);
    return d === 1 ? 'ayer' : `hace ${d} días`;
}

// ---------------------------------------------------------------- modos
const MODOS = {
    supervivencia: { nombre: 'Supervivencia', icono: '⛏', color: '#3c8527',
        texto: 'Consigue materiales, fabrica, come y sobrevive a los monstruos.' },
    creativo: { nombre: 'Creativo', icono: '🧱', color: '#2b7bd6',
        texto: 'Todos los bloques gratis, puedes volar y no te hacen daño.' },
    hardcore: { nombre: 'Hardcore', icono: '☠', color: '#c0262d',
        texto: 'Difícil y con UNA sola vida. Si mueres, se acabó ese mundo.' },
    pacifico: { nombre: 'Pacífico', icono: '🌼', color: '#d69a1a',
        texto: 'Sin monstruos. Ideal para construir tranquilo.' },
};

function ajustesDeMundo(m) {
    const modo = MODOS[m.modo] ? m.modo : 'supervivencia';
    const c = {
        creative_mode: modo === 'creativo',
        enable_damage: modo !== 'creativo',
        mcl_difficulty: modo === 'hardcore' ? 'hard' : modo === 'pacifico' ? 'peaceful' : 'normal',
        only_peaceful_mobs: modo === 'pacifico',
        neon_hardcore: modo === 'hardcore',
        mcl_keepInventory: modo === 'creativo' || (modo !== 'hardcore' && !!m.inventario),
        neon_coordenadas: m.coordenadas !== false,
        fixed_map_seed: m.semilla || '',
        menu_last_game: 'mineclonia',
    };
    return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v)]));
}

// ---------------------------------------------------------------- almacenamiento (OPFS)
async function dirLuanti(crear = false) {
    if (!navigator.storage || !navigator.storage.getDirectory) return null;
    try {
        const raiz = await navigator.storage.getDirectory();
        return await raiz.getDirectoryHandle('luanti', { create: crear });
    } catch (e) { return null; }
}
async function sub(dir, ruta) {
    for (const parte of ruta.split('/').filter(Boolean)) {
        if (!dir) return null;
        try { dir = await dir.getDirectoryHandle(parte); } catch (e) { return null; }
    }
    return dir;
}
async function existeArchivo(ruta) {
    const partes = ruta.split('/');
    const archivo = partes.pop();
    const d = await sub(await dirLuanti(), partes.join('/'));
    if (!d) return false;
    try { await d.getFileHandle(archivo); return true; } catch (e) { return false; }
}
async function borrarRuta(ruta) {
    const partes = ruta.split('/');
    const ultimo = partes.pop();
    const d = await sub(await dirLuanti(), partes.join('/'));
    if (!d) return;
    try { await d.removeEntry(ultimo, { recursive: true }); } catch (e) {}
}
async function mundosGuardados() {
    const d = await sub(await dirLuanti(), 'worlds');
    const lista = [];
    if (d) {
        for await (const [nombre, h] of d.entries()) {
            if (h.kind === 'directory') lista.push(nombre);
        }
    }
    return lista;
}

// Paquetes: solo se instalan si son una versión nueva (y la vieja se borra antes,
// para que no se queden mods que ya no van). Lo usa launcher.js con neonPackSkip.
const RUTA_TESTIGO = { base: 'builtin/init.lua', mineclonia: 'games/mineclonia/game.conf' };
const CARPETA_PAQUETE = { mineclonia: 'games/mineclonia' };
const saltarPaquete = {};
const versionPaquete = {};
async function prepararPaquetes(nombres) {
    for (const n of nombres) {
        if (!RUTA_TESTIGO[n]) continue;
        try {
            const r = await fetch(`${RELEASE_DIR}/packs/${n}.pack`, { method: 'HEAD', cache: 'no-store' });
            const v = [r.headers.get('etag'), r.headers.get('last-modified'), r.headers.get('content-length')].join('|');
            versionPaquete[n] = v;
            const instalada = LS.getItem('neon_pack_' + n);
            if (instalada === v && await existeArchivo(RUTA_TESTIGO[n])) {
                saltarPaquete[n] = true;
            } else if (CARPETA_PAQUETE[n]) {
                await borrarRuta(CARPETA_PAQUETE[n]);
            }
        } catch (e) {}
    }
}
self.neonPackSkip = (n) => !!saltarPaquete[n];
self.neonPackInstalled = (n) => {
    if (versionPaquete[n]) try { LS.setItem('neon_pack_' + n, versionPaquete[n]); } catch (e) {}
};

// ---------------------------------------------------------------- códigos de amigos
// El proxy da "<host> port <puerto>"; el código es la región + el puerto: EU-31234.
function codigoDe(where) {
    const m = /^(\S+) port (\d+)$/.exec(where || '');
    if (!m) return where || '';
    const r = /^([a-z]{2})\.dustlabs\.io$/.exec(m[1]);
    return r ? `${r[1].toUpperCase()}-${m[2]}` : `${m[1]}:${m[2]}`;
}
function direccionDe(codigo) {
    const t = (codigo || '').trim().toUpperCase().replace(/\s+/g, '');
    let m = /^([A-Z]{2})-?(\d{2,5})$/.exec(t);
    if (m) return { address: `${m[1].toLowerCase()}.dustlabs.io`, port: m[2] };
    m = /^([A-Z0-9.-]+):(\d{2,5})$/.exec(t);
    if (m) return { address: m[1].toLowerCase(), port: m[2] };
    return null;
}

// ---------------------------------------------------------------- estilos
document.head.append(el('style', {}, `
#nm { position: fixed; inset: 0; z-index: 99980; overflow: auto; -webkit-overflow-scrolling: touch;
  background: radial-gradient(ellipse at 50% 20%, #2c4a2c 0%, #142014 55%, #050805 100%);
  color: #fff; font: 17px/1.4 system-ui, -apple-system, sans-serif; }
#nm * { box-sizing: border-box; }
#nm .caja { max-width: 760px; margin: 0 auto; padding: max(20px, env(safe-area-inset-top)) 20px 40px; }
#nm h1 { font: 900 clamp(40px, 8vw, 72px)/1 system-ui, sans-serif; letter-spacing: 3px; text-align: center; margin: 18px 0 4px;
  color: #e9e9e9; text-shadow: 0 5px 0 #000, 0 0 30px rgba(124,211,90,.25); }
#nm .lema { text-align: center; color: #9fd08a; margin-bottom: 26px; }
#nm h2 { font: 800 26px system-ui, sans-serif; margin: 6px 0 14px; }
#nm p.ayuda { color: #c7c7c7; margin: 4px 0 18px; }
#nm .btn { display: block; width: 100%; border: 3px solid #000; outline: 2px solid rgba(255,255,255,.22); outline-offset: -5px;
  background: linear-gradient(#5d5d5d, #464646); color: #fff; font: 700 21px system-ui, sans-serif; padding: 18px;
  margin: 0 0 12px; cursor: pointer; text-align: center; border-radius: 4px; -webkit-appearance: none; }
#nm .btn.verde { background: linear-gradient(#58a838, #3c8527); }
#nm .btn.azul { background: linear-gradient(#3b8ce0, #2565b0); }
#nm .btn.rojo { background: linear-gradient(#d3413f, #a3262a); }
#nm .btn:active { transform: translateY(2px); filter: brightness(.9); }
#nm .btn small { display: block; font: 400 14px system-ui; color: #e3e3e3; margin-top: 3px; }
#nm .fila { display: flex; gap: 12px; } #nm .fila > * { flex: 1; }
#nm .volver { background: none; border: 0; color: #9fd08a; font: 600 18px system-ui; padding: 8px 0; margin-bottom: 8px; cursor: pointer; }
#nm .tarjeta { display: flex; align-items: center; gap: 14px; background: rgba(0,0,0,.45); border: 2px solid #2b2b2b;
  border-radius: 6px; padding: 14px; margin-bottom: 10px; cursor: pointer; }
#nm .tarjeta:active { background: rgba(0,0,0,.6); }
#nm .tarjeta .ico { font-size: 34px; width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; border-radius: 6px; flex: none; }
#nm .tarjeta .tt { font-weight: 700; font-size: 20px; }
#nm .tarjeta .st { color: #bbb; font-size: 15px; }
#nm .modos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; }
#nm .modo { background: rgba(0,0,0,.45); border: 3px solid #333; border-radius: 6px; padding: 12px; cursor: pointer; text-align: left; color: #fff; font: inherit; }
#nm .modo .mi { font-size: 30px; } #nm .modo .mn { font-weight: 800; font-size: 19px; } #nm .modo .mt { color: #bbb; font-size: 14px; }
#nm .modo.sel { border-color: #fff; box-shadow: 0 0 0 3px var(--c) inset; background: rgba(255,255,255,.08); }
#nm label.campo { display: block; font-weight: 700; margin: 0 0 6px; }
#nm input[type=text] { width: 100%; font: 22px system-ui; padding: 14px; background: #000; color: #fff; border: 2px solid #a0a0a0; border-radius: 4px; margin-bottom: 16px; -webkit-user-select: text; user-select: text; }
#nm .op { display: flex; align-items: center; gap: 12px; background: rgba(0,0,0,.35); padding: 12px 14px; border-radius: 6px; margin-bottom: 10px; cursor: pointer; }
#nm .op input { width: 26px; height: 26px; accent-color: #3c8527; flex: none; }
#nm .op .ot { font-weight: 700; } #nm .op .os { color: #bbb; font-size: 14px; }
#nm details { margin-bottom: 16px; } #nm summary { color: #9fd08a; cursor: pointer; padding: 6px 0; font-weight: 600; }
#nm .codigo { font: 900 clamp(44px, 12vw, 76px)/1.1 ui-monospace, Menlo, monospace; letter-spacing: 4px; text-align: center;
  background: #000; border: 3px solid #3c8527; border-radius: 8px; padding: 18px; margin: 10px 0 16px; -webkit-user-select: text; user-select: text; }
#nm .aviso { background: rgba(214,154,26,.15); border-left: 4px solid #d69a1a; padding: 10px 14px; border-radius: 4px; margin: 0 0 16px; color: #f1e2bd; }
#nm .yo { text-align: center; color: #bbb; margin-top: 18px; }
#nm .yo button { background: none; border: 0; color: #9fd08a; font: 600 17px system-ui; cursor: pointer; text-decoration: underline; }
#nm_invitar { position: fixed; z-index: 99970; left: max(10px, env(safe-area-inset-left)); top: 10px; display: none;
  background: rgba(20,40,20,.85); color: #fff; border: 2px solid #3c8527; border-radius: 8px; font: 700 17px system-ui; padding: 10px 14px; }
#nm_panel_inv { position: fixed; z-index: 99975; inset: 0; background: rgba(0,0,0,.6); display: none; align-items: center; justify-content: center; }
#nm_panel_inv .in { background: #1c2b1c; border: 3px solid #000; outline: 2px solid #3c8527; padding: 22px; width: min(560px, 92vw); color: #fff; font: 17px/1.4 system-ui; border-radius: 6px; }
#nm_panel_inv .codigo { font: 900 60px/1.1 ui-monospace, Menlo, monospace; letter-spacing: 4px; text-align: center; background: #000; border-radius: 8px; padding: 14px; margin: 12px 0; -webkit-user-select: text; user-select: text; }
#nm_panel_inv button { font: 700 19px system-ui; padding: 12px 18px; border: 2px solid #000; border-radius: 4px; color: #fff; background: #555; margin: 6px 6px 0 0; }
#nm_panel_inv button.verde { background: #3c8527; }
`));

// ---------------------------------------------------------------- pantallas
let raiz = null;
function pantalla(...contenido) {
    if (!raiz) {
        raiz = el('div', { id: 'nm' });
        document.body.append(raiz);
    }
    raiz.style.display = 'block';
    raiz.replaceChildren(el('div', { class: 'caja' }, ...contenido));
    raiz.scrollTop = 0;
}
const volver = (a) => el('button', { class: 'volver', onclick: a }, '◂ Volver');
const boton = (texto, clase, accion, sub) => el('button', { class: 'btn ' + (clase || ''), onclick: accion }, texto, sub ? el('small', {}, sub) : null);

function nombreJugador() { return LS.getItem('neon_nombre') || ''; }

function pedirNombre(luego) {
    const campo = el('input', { type: 'text', maxlength: 20, placeholder: 'Por ejemplo: Carlos', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', value: nombreJugador() });
    const error = el('p', { class: 'ayuda' });
    const seguir = () => {
        const n = limpiarNombreJugador(campo.value);
        if (!n) { error.textContent = 'Escribe un nombre (letras y números, sin espacios raros).'; return; }
        LS.setItem('neon_nombre', n);
        luego();
    };
    campo.addEventListener('keydown', e => { if (e.key === 'Enter') seguir(); });
    pantalla(
        nombreJugador() ? volver(inicio) : null,
        el('h2', {}, '¿Cómo te llamas en el juego?'),
        el('p', { class: 'ayuda' }, 'Es el nombre que verán tus amigos encima de tu personaje.'),
        campo, error, boton('Listo', 'verde', seguir));
    if (!TACTIL) campo.focus();
}

function inicio() {
    if (!nombreJugador()) return pedirNombre(inicio);
    pantalla(
        el('h1', {}, 'MINECLONIA'),
        el('div', { class: 'lema' }, `¡Hola, ${nombreJugador()}! ¿A qué jugamos hoy?`),
        boton('▶  Jugar', 'verde', () => misMundos(false), 'Tus mundos o uno nuevo'),
        boton('👥  Jugar con amigos', 'azul', amigos, 'Invita con un código o entra en el mundo de un amigo'),
        el('div', { class: 'yo' }, 'Juegas como ', el('b', {}, nombreJugador()), ' · ',
            el('button', { onclick: () => pedirNombre(inicio) }, 'cambiar nombre')));
}

async function misMundos(paraInvitar = false) {
    const meta = leerJSON('neon_mundos', {});
    const carpetas = await mundosGuardados();
    carpetas.sort((a, b) => ((meta[b] || {}).jugado || 0) - ((meta[a] || {}).jugado || 0));
    const lista = carpetas.map(c => {
        const m = meta[c] || {};
        const modo = MODOS[m.modo] || MODOS.supervivencia;
        return el('div', { class: 'tarjeta', onclick: () => fichaMundo(c, paraInvitar) },
            el('div', { class: 'ico', style: `background:${modo.color}` }, modo.icono),
            el('div', {}, el('div', { class: 'tt' }, m.nombre || c),
                el('div', { class: 'st' }, modo.nombre + (m.jugado ? ' · ' + haceCuanto(m.jugado) : ''))));
    });
    pantalla(
        volver(paraInvitar ? amigos : inicio),
        el('h2', {}, paraInvitar ? '¿En qué mundo jugáis?' : 'Tus mundos'),
        paraInvitar ? el('p', { class: 'ayuda' }, 'Elige el mundo al que quieres invitar a tus amigos. Te daremos un código para ellos.') : null,
        boton('＋  Crear un mundo nuevo', 'verde', () => nuevoMundo(paraInvitar)),
        lista.length ? lista : el('p', { class: 'ayuda' }, 'Todavía no tienes mundos. ¡Crea el primero!'));
}

function fichaMundo(carpeta, paraInvitar) {
    const meta = leerJSON('neon_mundos', {});
    const m = meta[carpeta] || { nombre: carpeta, modo: 'supervivencia' };
    const modo = MODOS[m.modo] || MODOS.supervivencia;
    const amigosChk = el('input', { type: 'checkbox' });
    amigosChk.checked = !!paraInvitar;
    let borrando = false;
    const zonaBorrar = el('div');
    const pintarBorrar = () => zonaBorrar.replaceChildren(borrando
        ? el('div', {}, el('p', { class: 'aviso' }, `¿Seguro que quieres borrar «${m.nombre || carpeta}»? No se puede deshacer.`),
            el('div', { class: 'fila' }, boton('No, déjalo', '', () => { borrando = false; pintarBorrar(); }),
                boton('Sí, bórralo', 'rojo', async () => {
                    await borrarRuta('worlds/' + carpeta);
                    delete meta[carpeta]; guardarJSON('neon_mundos', meta);
                    misMundos(paraInvitar);
                })))
        : boton('🗑  Borrar este mundo', 'rojo', () => { borrando = true; pintarBorrar(); }));
    pintarBorrar();
    pantalla(
        volver(() => misMundos(paraInvitar)),
        el('h2', {}, `${modo.icono} ${m.nombre || carpeta}`),
        el('p', { class: 'ayuda' }, modo.nombre + ' · ' + modo.texto),
        el('label', { class: 'op' }, amigosChk, el('div', {}, el('div', { class: 'ot' }, 'Dejar que entren mis amigos'),
            el('div', { class: 'os' }, 'Dentro del juego verás un botón «Invitar» con tu código.'))),
        boton('▶  Jugar', 'verde', () => jugarMundo(carpeta, amigosChk.checked)),
        el('div', { style: 'height:20px' }), zonaBorrar);
}

function nuevoMundo(paraInvitar) {
    let modo = 'supervivencia';
    const nombre = el('input', { type: 'text', maxlength: 40, value: 'Mi mundo', autocomplete: 'off', spellcheck: 'false' });
    const coords = el('input', { type: 'checkbox' }); coords.checked = true;
    const inv = el('input', { type: 'checkbox' });
    const amigosChk = el('input', { type: 'checkbox' }); amigosChk.checked = !!paraInvitar;
    const semilla = el('input', { type: 'text', maxlength: 30, placeholder: 'Déjalo vacío para un mundo al azar', autocomplete: 'off', spellcheck: 'false' });
    const opInv = el('label', { class: 'op' }, inv, el('div', {}, el('div', { class: 'ot' }, 'No perder las cosas al morir'),
        el('div', { class: 'os' }, 'Al reaparecer sigues teniendo todo tu inventario.')));
    const error = el('p', { class: 'ayuda' });
    const tiles = Object.entries(MODOS).map(([k, d]) => {
        const b = el('button', { class: 'modo' + (k === modo ? ' sel' : ''), style: `--c:${d.color}`, type: 'button', onclick: () => {
            modo = k;
            tiles.forEach(t => t.classList.toggle('sel', t === b));
            opInv.style.display = (k === 'hardcore' || k === 'creativo') ? 'none' : '';
        } }, el('div', { class: 'mi' }, d.icono), el('div', { class: 'mn' }, d.nombre), el('div', { class: 'mt' }, d.texto));
        return b;
    });
    const crear = async () => {
        const visible = nombre.value.trim() || 'Mi mundo';
        let carpeta = carpetaDeMundo(visible) || 'Mundo';
        const ya = await mundosGuardados();
        for (let i = 2; ya.includes(carpeta); i++) carpeta = (carpetaDeMundo(visible) || 'Mundo') + ' ' + i;
        const meta = leerJSON('neon_mundos', {});
        meta[carpeta] = { nombre: visible, modo, coordenadas: coords.checked, inventario: inv.checked,
            semilla: semilla.value.trim(), creado: Date.now() };
        guardarJSON('neon_mundos', meta);
        jugarMundo(carpeta, amigosChk.checked, true);
    };
    pantalla(
        volver(() => misMundos(paraInvitar)),
        el('h2', {}, 'Mundo nuevo'),
        el('label', { class: 'campo' }, 'Nombre del mundo'), nombre,
        el('label', { class: 'campo' }, '¿Cómo quieres jugar?'),
        el('div', { class: 'modos' }, tiles),
        el('label', { class: 'op' }, coords, el('div', {}, el('div', { class: 'ot' }, 'Ver las coordenadas'),
            el('div', { class: 'os' }, 'Arriba a la izquierda sale dónde estás (X, Y, Z).'))),
        opInv,
        el('label', { class: 'op' }, amigosChk, el('div', {}, el('div', { class: 'ot' }, 'Dejar que entren mis amigos'),
            el('div', { class: 'os' }, 'Te daremos un código para que se unan.'))),
        el('details', {}, el('summary', {}, 'Más opciones'),
            el('label', { class: 'campo', style: 'margin-top:10px' }, 'Semilla'), semilla),
        error,
        boton('Crear y jugar', 'verde', crear));
}

function amigos() {
    pantalla(
        volver(inicio),
        el('h2', {}, 'Jugar con amigos'),
        el('p', { class: 'ayuda' }, 'Uno abre su mundo y le pasa un código al otro. ¡Así de fácil!'),
        boton('📨  Invitar a mis amigos', 'verde', () => misMundos(true), 'Abres tu mundo y te damos un código'),
        boton('🔑  Unirme con un código', 'azul', unirse, 'Escribe el código que te ha dado tu amigo'));
}

function unirse() {
    const campo = el('input', { type: 'text', maxlength: 40, placeholder: 'Ejemplo: EU-31234', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: LS.getItem('neon_ultimo_codigo') || '' });
    const error = el('p', { class: 'ayuda' });
    const entrar = () => {
        const d = direccionDe(campo.value);
        if (!d) { error.textContent = 'Ese código no parece bueno. Tiene que ser como EU-31234.'; return; }
        LS.setItem('neon_ultimo_codigo', campo.value.trim().toUpperCase());
        lanzar(`?go&address=${encodeURIComponent(d.address)}&port=${d.port}&name=${encodeURIComponent(nombreJugador())}`, {},
            'Entrando en el mundo de tu amigo…');
    };
    campo.addEventListener('keydown', e => { if (e.key === 'Enter') entrar(); });
    pantalla(
        volver(amigos),
        el('h2', {}, 'Unirme con un código'),
        el('p', { class: 'ayuda' }, 'Pídele el código a tu amigo. Lo ve en su juego, en el botón «Invitar».'),
        campo, error,
        el('p', { class: 'aviso' }, 'Al entrar, a tu amigo le saldrá un aviso para dejarte pasar. Dile que pulse «Aceptar».'),
        boton('Entrar', 'verde', entrar));
}

function jugarMundo(carpeta, conAmigos, nuevo) {
    const meta = leerJSON('neon_mundos', {});
    const m = meta[carpeta] || { nombre: carpeta, modo: 'supervivencia' };
    m.jugado = Date.now();
    meta[carpeta] = m;
    guardarJSON('neon_mundos', meta);
    let qs = `?gameid=mineclonia&go&world=${encodeURIComponent('/luanti/worlds/' + carpeta)}`;
    if (conAmigos) qs += `&name=${encodeURIComponent(nombreJugador())}`;
    LS.setItem('neon_anfitrion', conAmigos ? '1' : '');
    lanzar(qs, ajustesDeMundo(m), nuevo ? 'Creando tu mundo…' : 'Abriendo tu mundo…');
}

// ---------------------------------------------------------------- arranque
let lanzado = false;
async function lanzar(qs, conf, frase) {
    if (lanzado) return;
    lanzado = true;
    if (raiz) raiz.style.display = 'none';
    neonCarga.mostrar(frase);
    const args = LuantiArgs.fromQueryString(qs);
    await prepararPaquetes(['base', ...args.packs]);
    self.neonStartLuanti(qs, conf);
}

self.neonInicio = function () {
    const p = new URLSearchParams(location.search);
    // Enlaces viejos (?go, ?address…) siguen yendo directos al juego.
    if (p.has('go') || p.has('address') || p.has('menu')) {
        lanzado = true;
        neonCarga.mostrar('Cargando…');
        prepararPaquetes(['base', ...LuantiArgs.fromQueryString(location.search).packs])
            .then(() => self.neonStartLuanti(location.search, {}));
        return;
    }
    neonCarga.ocultar();
    inicio();
};

// ---------------------------------------------------------------- pantalla de carga
const neonCarga = self.neonCarga = (() => {
    // launcher.js rehace el <body> al arrancar Luanti: si la pantalla de carga
    // desaparece, se vuelve a poner (con la barra donde iba).
    const PLANTILLA = (document.getElementById('neon_carga') || {}).outerHTML || '';
    let fraseActual = '', textoActual = '';
    const caja = () => {
        let c = document.getElementById('neon_carga');
        if (!c && PLANTILLA && document.body) {
            document.body.insertAdjacentHTML('beforeend', PLANTILLA);
            c = document.getElementById('neon_carga');
            c.style.display = oculto ? 'none' : 'flex';
            if (fraseActual) c.querySelector('h1').nextElementSibling.textContent = fraseActual;
            if (textoActual) c.querySelector('#neon_carga_paso').textContent = textoActual;
            c.querySelector('#neon_carga_barra').style.width = Math.round(fase * 100) + '%';
        }
        return c;
    };
    let fase = 0, oculto = false, primerFotograma = false, local = true;
    const PESOS = { 'download:mineclonia': [0.05, 0.45], 'install:mineclonia': [0.45, 0.6], 'download:base': [0.02, 0.05], 'wasm_module': [0, 0.05] };
    const poner = (frac, texto) => {
        const c = caja(); if (!c) return;
        if (frac != null) { fase = Math.max(fase, frac); $('#neon_carga_barra').style.width = Math.round(fase * 100) + '%'; }
        if (texto) { textoActual = texto; $('#neon_carga_paso').textContent = texto; }
    };
    const api = {
        mostrar(frase) {
            const c = caja(); if (!c) return;
            oculto = false; c.style.display = 'flex';
            local = !/amigo/.test(frase || '');
            if (frase) { fraseActual = frase; $('#neon_carga h1').nextElementSibling.textContent = frase; }
        },
        ocultar() { const c = caja(); if (c) c.style.display = 'none'; oculto = true; },
        revisar() { caja(); },
        estaOculto() { return oculto; },
        progreso(tarea, p, texto) {
            const w = PESOS[tarea];
            if (w) poner(w[0] + (w[1] - w[0]) * p, texto + (p < 1 ? ` (${Math.round(p * 100)}%)` : ''));
            else poner(null, texto);
        },
        linea(t) {
            if (oculto || typeof t !== 'string') return;
            if (/Preparing stronghold/.test(t)) poner(0.7, 'Preparando el mapa…');
            else if (/listening on/.test(t)) poner(0.8, 'Cargando texturas y sonidos… (la primera vez tarda un poco más)');
            else if (/Copied \d+ files/.test(t)) poner(0.9, 'Casi listo…');
            else if (/joins game/.test(t)) { poner(1, '¡Listo!'); setTimeout(api.ocultar, 1500); }
            else if (/ERROR\[Main\]: (ServerError|Access denied|Connection)/.test(t)) api.error(t.replace(/^.*ERROR\[Main\]: /, ''));
        },
        primerFotograma() {
            primerFotograma = true;
            // Si se entra en el servidor de un amigo, a partir de aquí se ve la carga del juego.
            if (!local) setTimeout(api.ocultar, 300);
            setTimeout(() => { if (!oculto) api.ocultar(); }, 150000);
        },
        error(msg) {
            const c = caja(); if (!c) return;
            c.style.display = 'flex'; oculto = false;
            $('#neon_carga_paso').textContent = '⚠ Algo ha fallado: ' + msg;
            $('#neon_carga_consejo').textContent = 'Recarga la página para intentarlo otra vez. Si sigue pasando, pulsa «Ver detalles».';
        },
    };
    return api;
})();
document.addEventListener('click', e => { if (e.target && e.target.id === 'neon_carga_detalles') neonCarga.ocultar(); });

// Engancha los avisos del juego a la pantalla de carga.
const consolaOriginal = self.consolePrint;
self.consolePrint = function (t, echo) { try { neonCarga.linea(t); } catch (e) {} return consolaOriginal.apply(this, arguments); };
const fotogramaOriginal = self.irrlicht_first_frame;
self.irrlicht_first_frame = function () { const r = fotogramaOriginal.apply(this, arguments); try { neonCarga.primerFotograma(); } catch (e) {} return r; };

// ---------------------------------------------------------------- invitar (dentro del juego)
const btnInv = el('button', { id: 'nm_invitar', type: 'button' }, '👥 Invitar');
const panelInv = el('div', { id: 'nm_panel_inv' });
document.body.append(btnInv, panelInv);
let codigoActual = '';
function pintarPanel() {
    const cerrar = el('button', { onclick: () => { panelInv.style.display = 'none'; } }, 'Cerrar');
    if (codigoActual) {
        const copiar = el('button', { class: 'verde', onclick: () => {
            navigator.clipboard && navigator.clipboard.writeText(codigoActual).then(() => { copiar.textContent = '¡Copiado!'; }, () => {});
        } }, 'Copiar');
        panelInv.firstChild && panelInv.firstChild.remove();
        panelInv.append(el('div', { class: 'in' },
            el('div', { style: 'font:800 22px system-ui' }, 'Tu código para amigos'),
            el('div', { class: 'codigo' }, codigoActual),
            el('div', {}, 'Tu amigo abre Mineclonia → ', el('b', {}, 'Jugar con amigos'), ' → ', el('b', {}, 'Unirme con un código'), ' y lo escribe.'),
            el('div', { style: 'color:#f1e2bd;margin-top:10px' }, 'Cuando intente entrar te saldrá un aviso: pulsa «Aceptar».'),
            el('div', { style: 'margin-top:12px' }, copiar, cerrar)));
    } else {
        panelInv.firstChild && panelInv.firstChild.remove();
        panelInv.append(el('div', { class: 'in' },
            el('div', { style: 'font:800 22px system-ui' }, 'Preparando tu código…'),
            el('p', {}, 'Un momento, estamos abriendo tu mundo a internet.'), cerrar));
    }
}
btnInv.addEventListener('click', () => {
    panelInv.style.display = 'flex';
    try {
        if (!settingsOpenWhere) { refreshOpenState(); openToInternet(); }
    } catch (e) {}
    pintarPanel();
});
const oculta = () => neonCarga.estaOculto();
const GIRAR = (document.getElementById('neon_girar') || {}).outerHTML || '';
setInterval(() => {
    if (!btnInv.isConnected) document.body.append(btnInv, panelInv);
    if (GIRAR && !document.getElementById('neon_girar')) document.body.insertAdjacentHTML('beforeend', GIRAR);
    if (!oculta()) neonCarga.revisar();
    let jc = '';
    try { jc = typeof readJoinCode === 'function' ? readJoinCode() : ''; } catch (e) {}
    btnInv.style.display = (jc && LS.getItem('neon_anfitrion') === '1') ? 'block' : 'none';
    let c = '';
    try { c = codigoDe(settingsOpenWhere); } catch (e) {}
    if (c !== codigoActual) { codigoActual = c; if (panelInv.style.display === 'flex') pintarPanel(); }
    if (jc && !settingsOpenWhere && !settingsOpening && LS.getItem('neon_anfitrion') === '1' && !btnInv.dataset.pedido) {
        // Abre el mundo a internet solo, para tener el código listo.
        btnInv.dataset.pedido = '1';
        try { refreshOpenState(); openToInternet(); } catch (e) {}
    }
}, 2000);
})();
