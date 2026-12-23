import { wallHp } from '../politics/defense';
import { blankGear } from '../entities/gear';
import { blankEconomy } from '../economy/storage';
import { blankMil } from '../politics/command';
import { TPY } from '../core/calendar';
import { COSMOS } from '../culture/cosmos';
import { VERSION } from '../sim/sim';
import { ANIMALS } from '../entities/species';
import { NRES, type State } from '../sim/state';
import { enrich } from '../world/deposits';
import { LAW } from '../law/catalog';
import { GOV_LAWS } from '../law/legal';
import { blankCity, blankCivic, blankCivil, blankLegal, blankWork } from '../law/types';

/** Las cinco leyes que existían antes del sistema jurídico. */
const OLD_LAWS: Record<string, string> = { 'Ley del talión': 'talion', 'Tolerancia de cultos': 'tolerancia', 'Leva general': 'leva_extra', 'Tierras comunales': 'prop_comunal', 'Mecenazgo del saber': 'mecenazgo' };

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
    for (const s of st.settlements) { pad(s.stock, NRES); pad(s.price, NRES, 1); pad(s.prod, NRES); pad(s.cons, NRES); const e = blankEconomy(); for (const k of Object.keys(e) as (keyof typeof e)[]) (s as never as Record<string, unknown>)[k] ??= e[k]; }
    pad(st.wildlife, ANIMALS.length); pad(st.extinct, ANIMALS.length); st.version = 2;
  }
  if (st.version === 2) {
    // La versión 3 trae el orden jurídico: cada reino arranca con las leyes que ya tenía y las de su régimen.
    st.cases ??= []; st.debts ??= []; const fill = (o: object, d: object) => { for (const [k, v] of Object.entries(d)) (o as Record<string, unknown>)[k] ??= v; };
    for (const p of [...st.people, ...st.graves]) fill(p, blankCivic());
    for (const s of st.settlements) fill(s, blankCivil(NRES));
    for (const k of st.kingdoms) {
      const o = k as unknown as { tax?: number; laws?: string[] }, ids = [...GOV_LAWS[k.gov].filter(([id]) => !LAW[id].tech || k.techs[LAW[id].tech!] !== undefined), ...(o.laws ?? []).flatMap((n) => (OLD_LAWS[n] ? [[OLD_LAWS[n]] as [string]] : []))];
      k.legal = blankLegal(); for (const [id, p] of ids) { const d = LAW[id]; if (k.legal.laws.some((l) => l.id === id || (d.slot && LAW[l.id].slot === d.slot) || d.vs?.includes(l.id))) continue; k.legal.laws.push({ id, t: st.tick, by: 0, auth: 'costumbre', p: p ?? d.p?.[1] ?? 0, ex: [], amended: 0, off: 0 }); }
      delete o.tax; delete o.laws;
    }
    st.version = 3;
  }
  if (st.version === 3) {
    // La versión 4 da gobierno propio a cada ciudad. El primer concejo se vota al mes siguiente de abrir la partida.
    for (const s of st.settlements) s.city ??= blankCity(); for (const p of [...st.people, ...st.graves]) p.fix ??= ''; for (const k of st.kingdoms) k.legal.heirFix ??= 0;
    st.version = 4;
  }
  if (st.version === 4) {
    // La versión 5 trae el escalafón militar: los grados se reparten al mes siguiente.
    for (const p of [...st.people, ...st.graves]) { p.rank ??= 0; p.boss ??= 0; p.rankFix ??= 0; } for (const k of st.kingdoms) k.mil ??= blankMil(); st.version = 5;
  }
  // La versión 6 permite apagar reglas del mundo.
  if (st.version === 5) { st.off ??= []; st.version = 6; }
  if (st.version === 6) {
    // La versión 7 trae tipos de arma, formaciones y máquinas, escuelas, magia, criaturas y partidas de aventureros.
    for (const p of [...st.people, ...st.graves]) { const o = blankGear(); for (const [k, v] of Object.entries(o)) (p as unknown as Record<string, unknown>)[k] ??= v; if (p.weapon && !p.arm) p.arm = 1 + (p.id % 4); if (p.armor === 1) p.armor = 2; }
    for (const a of st.armies) { const o = a as unknown as { siege?: boolean }; a.engine ??= o.siege ? 1 : 0; a.form ??= 0; a.duel ??= 0; delete o.siege; }
    for (const s of st.settlements) s.thought ??= '';
    st.creatures ??= []; st.parties ??= [];
    st.version = 7;
  }
  // 8: personaje en juego.
  if (st.version === 7) { st.player ??= null; st.version = 8; }
  if (st.version === 8) {
    // La versión 9 trae corrientes jurídicas, códigos, principios, costumbres, competencias y condiciones de trabajo.
    for (const p of [...st.people, ...st.graves]) { p.tire ??= 20; p.tab ??= 0; }
    for (const s of st.settlements) { s.juris ??= ''; s.work ??= blankWork(); s.usage ??= []; s.city.rooted ??= []; }
    for (const k of st.kingdoms) { const o = blankLegal() as unknown as Record<string, unknown>, l = k.legal as unknown as Record<string, unknown>; for (const f of ['codes', 'prin', 'jur', 'prec', 'comp', 'compFix', 'compT', 'plan', 'infl']) l[f] ??= o[f]; }
    st.version = 9;
  }
  if (st.version === 9) {
    // La versión 10 da a cada cultura su cosmovisión. Las que ya existían conservan parte de su historia.
    for (const c of st.cultures) { const fit = COSMOS.filter((q) => q.sp[c.sp] > 0.1 || c.values.includes(q.value)); c.cosmos ??= fit[(c.id * 7 + st.opts.seed) % fit.length].id; c.ripe ??= Math.min(60, Math.round(((st.tick - c.born) / TPY) * 1.5)); }
    st.version = 10;
  }
  if (st.version === 10) {
    // La versión 11 trae la jerarquía de normas y las revueltas de ciudad.
    for (const k of st.kingdoms) { k.legal.consti ??= []; k.legal.struck ??= []; } for (const s of st.settlements) { s.riot ??= null; s.riots ??= []; s.unrest ??= 0; s.breached ??= false; s.fort ??= false; if (s.wallsMax > 0) { const f = s.walls / s.wallsMax; s.wallsMax = wallHp(s.wallsMax > 220 ? 3 : 2); s.walls = s.wallsMax * f; } }
    for (const b of st.buildings) if (b.type === 'muralla' && b.lvl) b.lvl++; // La etapa 1 es ahora la empalizada.
    st.version = 11;
  }
  return st;
}
