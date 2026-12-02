// Guardado local de mundos (IndexedDB): ficha del mundo + cambios por trozo
let db = null;
function abrir() {
  if (db) return Promise.resolve(db);
  return new Promise((res, rej) => {
    const r = indexedDB.open('neon-mundo', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('mundos', { keyPath: 'id' }); d.createObjectStore('cambios'); };
    r.onsuccess = () => { db = r.result; res(db); }; r.onerror = () => rej(r.error);
  });
}
const tx = async (st, modo, fn) => { const d = await abrir(); return new Promise((res, rej) => { const t = d.transaction(st, modo); const s = t.objectStore(st); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); };
export const listaMundos = async () => { const d = await abrir(); return new Promise(res => { const r = d.transaction('mundos').objectStore('mundos').getAll(); r.onsuccess = () => res(r.result.sort((a, b) => (b.jugado || 0) - (a.jugado || 0))); r.onerror = () => res([]); }); };
export const guardarMundo = m => tx('mundos', 'readwrite', s => s.put(m));
export async function cargarCambios(id, dim) {
  const d = await abrir(); const pre = id + '|' + dim + '|';
  return new Promise(res => { const out = {}; const r = d.transaction('cambios').objectStore('cambios').openCursor(IDBKeyRange.bound(pre, pre + '￿'));
    r.onsuccess = () => { const c = r.result; if (!c) return res(out); out[c.key.slice(pre.length)] = c.value; c.continue(); }; r.onerror = () => res(out); });
}
export const guardarCambios = (id, dim, lotes) => tx('cambios', 'readwrite', s => { for (const k in lotes) s.put(lotes[k], id + '|' + dim + '|' + k); });
export async function borrarMundo(id) {
  await tx('mundos', 'readwrite', s => s.delete(id));
  await tx('cambios', 'readwrite', s => s.delete(IDBKeyRange.bound(id + '|', id + '|￿')));
}
