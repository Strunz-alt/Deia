import type { Sim } from '../sim/sim';
import type { State } from '../sim/state';
import { fromText, restore, snapshot, toText } from './serialize';

export interface SaveMeta { id: string; name: string; year: number; pop: number; at: number; auto: boolean }
interface Row extends SaveMeta { state: State }
const DB = 'godsim', META = 'meta', DATA = 'data';

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore(META, { keyPath: 'id' }); r.result.createObjectStore(DATA, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
async function tx<T>(stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try { return await new Promise((ok, no) => { const t = db.transaction(stores, mode), r = fn(t); t.oncomplete = () => ok(r ? r.result : undefined); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { db.close(); }
}
/** Los metadatos van aparte para listar partidas sin leer los mundos completos. */
export async function save(sim: Sim, id: string, auto = false): Promise<void> {
  const m: SaveMeta = { id, name: sim.st.name, year: sim.year, pop: sim.st.people.length, at: Date.now(), auto }; const row = { id, state: snapshot(sim) };
  await tx([META, DATA], 'readwrite', (t) => { t.objectStore(META).put(m); t.objectStore(DATA).put(row); });
}
export const list = async (): Promise<SaveMeta[]> => ((await tx<SaveMeta[]>([META], 'readonly', (t) => t.objectStore(META).getAll())) ?? []).sort((a, b) => b.at - a.at);
export async function load(id: string): Promise<Sim> { const r = await tx<Row>([DATA], 'readonly', (t) => t.objectStore(DATA).get(id)); if (!r) throw new Error('Esa partida ya no existe.'); return restore(r.state); }
export const remove = (id: string) => tx([META, DATA], 'readwrite', (t) => { t.objectStore(META).delete(id); t.objectStore(DATA).delete(id); });

interface Downloads { save(o: { filename: string; data: Blob }): Promise<unknown> }
type Host = { claude?: { use?: (n: string) => Promise<Downloads | null> } };
const squeeze = async (b: Blob, s: CompressionStream | DecompressionStream) => new Response(b.stream().pipeThrough(s as never)).blob();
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
export async function exportText(name: string, text: string): Promise<void> {
  const host = (window as unknown as Host).claude, data = new Blob([text], { type: 'text/plain' }); if (host?.use) { const d = await host.use('downloads'); if (!d) throw new Error('Esta vista no permite descargar archivos.'); try { await d.save({ filename: name, data }); } catch (e) { if ((e as { code?: string }).code !== 'declined') throw new Error('No se pudo descargar el detalle en esta vista.'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
