import type { Sim } from '../sim/sim';
import type { State } from '../sim/state';
import { copiesOf, slotFor, spare, worldOf } from './copies';
import { fromText, restore, snapshot, toText } from './serialize';

export interface SaveMeta { id: string; name: string; year: number; pop: number; at: number; auto: boolean; /** A qué mundo pertenece. Las partidas viejas no lo traen. */ world?: string; /** Peso aproximado. */ bytes?: number }
interface Row { id: string; state: State }
const DB = 'godsim', META = 'meta', DATA = 'data';

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore(META, { keyPath: 'id' }); r.result.createObjectStore(DATA, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
async function tx<T>(stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try { return await new Promise((ok, no) => { const t = db.transaction(stores, mode), r = fn(t); t.oncomplete = () => ok(r ? r.result : undefined); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { db.close(); }
}
/** Dónde se guarda. El juego usa IndexedDB; las pruebas, una caja en memoria. */
export interface Shelf { list(): Promise<SaveMeta[]>; put(m: SaveMeta, state: State): Promise<void>; get(id: string): Promise<State | undefined>; del(ids: string[]): Promise<void> }
export const shelf: Shelf = {
  list: async () => (await tx<SaveMeta[]>([META], 'readonly', (t) => t.objectStore(META).getAll())) ?? [],
  put: async (m, state) => { await tx([META, DATA], 'readwrite', (t) => { t.objectStore(META).put(m); t.objectStore(DATA).put({ id: m.id, state }); }); },
  get: async (id) => (await tx<Row>([DATA], 'readonly', (t) => t.objectStore(DATA).get(id)))?.state,
  del: async (ids) => { if (ids.length) await tx([META, DATA], 'readwrite', (t) => { for (const id of ids) { t.objectStore(META).delete(id); t.objectStore(DATA).delete(id); } }); },
};
/** Peso aproximado sin pasar todo a texto: las capas del mapa, y una muestra de cada lista larga. */
export function weigh(st: State): number {
  let n = 20_000; for (const v of Object.values(st.w)) if (ArrayBuffer.isView(v)) n += v.byteLength;
  for (const v of Object.values(st)) if (Array.isArray(v) && v.length) { const step = Math.max(1, Math.floor(v.length / 12)); let s = 0, c = 0; for (let i = 0; i < v.length; i += step) { s += JSON.stringify(v[i])?.length ?? 0; c++; } n += (s / c) * v.length; } return Math.round(n);
}
const metaOf = (sim: Sim, id: string, auto: boolean, world: string | undefined, bytes: number): SaveMeta => ({ id, name: sim.st.name, year: sim.year, pop: sim.st.people.length, at: Date.now(), auto, world, bytes });
/** Los metadatos van aparte para listar partidas sin leer los mundos completos. */
export async function save(sim: Sim, id: string, world?: string, on: Shelf = shelf): Promise<void> { const st = snapshot(sim); await on.put(metaOf(sim, id, false, world, weigh(st)), st); }
/** Copia automática: tres por mundo, dentro del espacio permitido. Si el equipo dice que no entra más, hace lugar y prueba otra vez. */
export async function autosave(sim: Sim, world: string, bad: ReadonlySet<string> = new Set(), on: Shelf = shelf, limit?: number): Promise<void> {
  const st = snapshot(sim), l = await on.list(), m = metaOf(sim, slotFor(l, world, Date.now(), bad), true, world, weigh(st));
  const all = () => [...l.filter((q) => q.id !== m.id), m];
  for (const out = spare(all(), world, 0).filter((id) => id !== m.id); ;) try { await on.put(m, st); break; } catch (e) { const id = out.shift(); if (!id) throw e; await on.del([id]); l.splice(l.findIndex((q) => q.id === id), 1); }
  await on.del(spare(all(), world, limit));
}
export const list = async (on: Shelf = shelf): Promise<SaveMeta[]> => (await on.list()).sort((a, b) => b.at - a.at);
export async function load(id: string, on: Shelf = shelf): Promise<Sim> { const st = await on.get(id); if (!st) throw new Error('Esa partida ya no existe.'); return restore(st); }
export const remove = (id: string, on: Shelf = shelf) => on.del([id]);
/** Borra todas las copias automáticas de un mundo. */
export const removeWorld = async (world: string, on: Shelf = shelf): Promise<void> => on.del(copiesOf(await on.list(), world).map((m) => m.id));
export { worldOf };

interface Downloads { save(o: { filename: string; data: Blob }): Promise<unknown> }
type Host = { claude?: { use?: (n: string) => Promise<Downloads | null> } };
const squeeze = async (b: Blob, s: CompressionStream | DecompressionStream) => new Response(b.stream().pipeThrough(s as never)).blob();
/** Baja un texto suelto. */
export async function exportText(name: string, text: string): Promise<void> {
  const host = (window as unknown as Host).claude, data = new Blob([text], { type: 'text/plain' }); if (host?.use) { const d = await host.use('downloads'); if (!d) throw new Error('Esta vista no permite descargar archivos.'); try { await d.save({ filename: name, data }); } catch (e) { if ((e as { code?: string }).code !== 'declined') throw new Error('No se pudo descargar el detalle en esta vista.'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** Exporta la partida comprimida a un archivo. */
export async function exportFile(sim: Sim): Promise<void> {
  const text = toText(sim), base = `${sim.st.name.replace(/[^\p{L}\d]+/gu, '-')}-año-${sim.year}`, host = (window as unknown as Host).claude;
  if (host?.use) { // Vista alojada: sólo acepta extensiones conocidas, por eso JSON y no .godsim.
    const d = await host.use('downloads'); if (!d) throw new Error('Esta vista no permite descargar archivos.');
    try { await d.save({ filename: `${base}.json`, data: new Blob([text]) }); } catch (e) { if ((e as { code?: string }).code !== 'declined') throw new Error('No se pudo descargar la partida en esta vista.'); } return;
  }
  const data = await squeeze(new Blob([text]), new CompressionStream('gzip')), filename = `${base}.godsim`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function importFile(f: File): Promise<Sim> { let b: Blob = f; const h = new Uint8Array(await f.slice(0, 2).arrayBuffer()); if (h[0] === 0x1f && h[1] === 0x8b) b = await squeeze(f, new DecompressionStream('gzip')); return fromText(await b.text()); }
