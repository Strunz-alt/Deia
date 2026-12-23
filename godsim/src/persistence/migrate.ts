import { blankEconomy } from '../economy/storage';
import { VERSION } from '../sim/sim';
import { ANIMALS } from '../entities/species';
import { NRES, type State } from '../sim/state';
import { enrich } from '../world/deposits';

/** Capas que no existían en la versión 1: un archivo viejo puede no traerlas. */
export const LATE_LAYERS: string[] = ['berry', 'fish'];
const pad = (a: number[], n: number, v = 0) => { while (a.length < n) a.push(v); };

/** Lleva una partida guardada con una versión anterior al formato actual, sin tocar su historia. */
export function migrate(st: State): State {
  if (st.version === VERSION) return st;
  if (st.version === 1) {
    const w = st.w; w.berry ??= new Uint8Array(w.w * w.h); w.fish ??= new Uint8Array(w.w * w.h); enrich(w, st.opts.seed);
    st.drops ??= []; st.ruins ??= [];
    for (const p of [...st.people, ...st.graves]) { p.bag ??= []; p.armor ??= 0; p.cloth ??= 20; p.xp ??= {}; p.past ??= []; p.pay ??= 0; if (p.task && (p.task.k === 'trabajar' || p.task.k === 'construir' || p.task.k === 'comerciar')) { p.task = null; p.path = null; } }
    for (const a of st.animals) { a.ripe ??= 0; a.rider ??= 0; }
    for (const b of st.buildings) { b.mat ??= []; b.res ??= -1; b.inv ??= []; }
    for (const a of st.armies) a.siege ??= false;
    for (const s of st.settlements) { pad(s.stock, NRES); pad(s.price, NRES, 1); pad(s.prod, NRES); pad(s.cons, NRES); const e = blankEconomy(); for (const k of Object.keys(e) as (keyof typeof e)[]) (s as never as Record<string, unknown>)[k] ??= e[k]; }
    pad(st.wildlife, ANIMALS.length); pad(st.extinct, ANIMALS.length); st.version = 2;
  }
  return st;
}
