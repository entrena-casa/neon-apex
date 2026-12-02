// Neon Arcade — piezas de interfaz comunes: barra superior con cuenta y buzón, avisos y ventanas.
import * as C from './cuentas.js';
export { C };
export const esc = C.esc;
export const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

let tt = 0;
export function say(msg, ms = 2600) {
  let t = document.getElementById('toast2'); if (!t) { t = document.createElement('div'); t.id = 'toast2'; document.body.appendChild(t); }
  t.innerHTML = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms);
}

// ventana modal; devuelve el elemento .card2 y una función para cerrar
export function modal(html, { acc } = {}) {
  const m = h(`<div class="modal"><div class="card2" ${acc ? `style="--acc:${acc}"` : ''}>${html}</div></div>`);
  const close = () => m.remove();
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(m);
  const f = m.querySelector('input,select'); if (f && matchMedia('(pointer:fine)').matches) f.focus();
  return { el: m.querySelector('.card2'), close };
}

export const ava = (u, big) => `<span class="ava${big ? ' lg' : ''}" style="--c:${esc(u?.color || '#00f0ff')}">${esc((u?.name || '?')[0].toUpperCase())}</span>`;
export const ago = ts => { if (!ts) return 'nunca'; const s = (Date.now() - ts) / 1000; return s < 60 ? 'ahora' : s < 3600 ? `hace ${Math.floor(s / 60)} min` : s < 86400 ? `hace ${Math.floor(s / 3600)} h` : `hace ${Math.floor(s / 86400)} d`; };

// barra superior: logo + extra + cuenta + buzón
export function topbar(root = C.SITE, extra = '') {
  const bar = h(`<header class="topbar"><a class="logo" href="${root}">NEON <span>ARCADE</span></a>${extra}<span class="sp"></span><span id="tbAcc"></span></header>`);
  document.body.prepend(bar);
  const paint = (unread = 0) => {
    const u = C.me();
    bar.querySelector('#tbAcc').innerHTML = u
      ? `<span class="row" style="gap:8px;flex-wrap:nowrap">${u.admin ? `<a class="pill adm" href="${root}cuenta/#admin" title="Panel de admin">👑<span class="nm">ADMIN</span></a>` : ''}<a class="bell" href="${root}cuenta/#buzon" title="Buzón">🔔${unread ? `<b>${unread}</b>` : ''}</a><a class="pill" href="${root}cuenta/">${ava(u)}<span class="nm">${esc(u.name)}</span></a></span>`
      : `<a class="pill" href="${root}cuenta/" style="padding:6px 16px"><span>👤</span>ENTRAR</a>`;
  };
  paint();
  C.onChange(() => paint());
  if (C.logged()) C.refresh().then(d => d && paint(d.unread));
  return { bar, paint };
}
