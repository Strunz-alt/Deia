import { Sim, VERSION } from '../sim/sim';
import { reshape, type State } from '../sim/state';
import { WORLD_LAYERS } from '../world/world';
import { LATE_LAYERS, migrate } from './migrate';

/** Copia independiente del estado, apta para IndexedDB (conserva los arreglos tipados). */
export const snapshot = (sim: Sim): State => { sim.finish(); return structuredClone(sim.st); };
export const restore = (st: State): Sim => {
  if (!st || typeof st !== 'object' || !st.w || !Array.isArray(st.people)) throw new Error('El archivo no es una partida de GODSIM.');
  if (st.version > VERSION) throw new Error('La partida es de una versión más nueva del juego.');
  const v = migrate(st); v.people = v.people.map(reshape); v.graves = v.graves.map(reshape); return new Sim(v);
};

const CTORS = { Uint8Array, Int8Array, Uint16Array, Int32Array } as const;
type Packed = { t: keyof typeof CTORS; b: string };
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const un64 = (s: string) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

/** Texto JSON para exportar a archivo. */
export function toText(sim: Sim): string {
  sim.finish();
  const w: Record<string, unknown> = { w: sim.st.w.w, h: sim.st.w.h };
  for (const l of WORLD_LAYERS) { const a = sim.st.w[l]; w[l] = { t: a.constructor.name, b: b64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)) }; }
  return JSON.stringify({ ...sim.st, w });
}
export function fromText(text: string): Sim {
  const o = JSON.parse(text); if (!o?.w) throw new Error('El archivo no es una partida de GODSIM.');
  for (const l of WORLD_LAYERS) { const p = o.w[l] as Packed; if (!p && o.version < VERSION && LATE_LAYERS.includes(l)) continue; const C = CTORS[p?.t]; if (!C) throw new Error(`Falta la capa «${l}» del mapa.`); o.w[l] = new C(un64(p.b).buffer); }
  return restore(o as State);
}

/** Huella del estado completo: dos mundos con igual huella son idénticos. */
export function fingerprint(sim: Sim): string {
  const s = toText(sim); let a = 2166136261, b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) ^ c) | 0; }
  return (a >>> 0).toString(16) + (b >>> 0).toString(16);
}
