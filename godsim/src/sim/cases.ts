import { portOf } from '../sea/ports';
import { COSMO } from '../culture/cosmos';
import { assignJobs } from '../economy/labor';
import { arm } from '../entities/gear';
import { prebuilt } from '../economy/buildings';
import { claimLand } from '../economy/expansion';
import { elder } from '../economy/jobs';
import { musterRoll } from '../politics/command';
import { setGov } from '../politics/kingdom';
import { ennoble } from '../law/change';
import { census } from '../law/factions';
import { enact, load, repeal } from '../law/legal';
import { refreshInstitutions } from '../law/institutions';
import { walkable } from '../world/biomes';
import { launch } from '../sea/ships';
import { STRAIT, populate, valley } from './scenario';
import type { Sim } from './sim';
import { P, R, S, type BuildingType, type Government, type Kingdom, type Settlement } from './state';

/** Situaciones de arranque para ver el orden jurídico en acción. Las usan la interfaz y las pruebas. */
export interface LegalCase { id: string; name: string; pop: number; desc: string }
export const CASES: LegalCase[] = [
  { id: 'aldea', name: 'Aldea del rey', pop: 100, desc: 'Monarquía, tierra comunal, impuesto a la cosecha y justicia a cargo del rey.' },
  { id: 'republica', name: 'República', pop: 500, desc: 'Senado, magistraturas y asamblea. La ciudadanía es de pocos y el fisco vive del comercio.' },
  { id: 'ciudad', name: 'Ciudad de leyes', pop: 2000, desc: 'Tribunales, jueces y guardias. Tierra privada, contratos, deudas y muchos impuestos.' },
  { id: 'imperio', name: 'Imperio', pop: 10000, desc: 'Un emperador, seis provincias con gobernador, tributo, leva y una provincia harta.' },
  { id: 'politica', name: 'Crisis política', pop: 400, desc: 'Impuestos excesivos, campesinos pobres, nobleza ofendida y tropa dividida.' },
  { id: 'judicial', name: 'Crisis judicial', pop: 600, desc: 'Mucho delito, un guardia, un juez que se vende y funcionarios que roban.' },
  { id: 'militar', name: 'Ruido de sables', pop: 700, desc: 'Tres guarniciones, un general ambicioso que no quiere al rey y una comandante que sí.' },
  { id: 'tributaria', name: 'Crisis tributaria', pop: 500, desc: 'Tasas altas, malas cosechas, evasión y arcas vacías.' },
  { id: 'laboral', name: 'Talleres al límite', pop: 700, desc: 'Jornadas larguísimas, jornales con tope, obreros endeudados y una huelga en puerta.' },
  { id: 'liga', name: 'Liga de ciudades', pop: 600, desc: 'Una confederación: cada ciudad dicta sus normas y su escuela de derecho piensa distinto.' },
  { id: 'antiguo', name: 'Mundo antiguo', pop: 840, desc: 'Cuatro reinos vecinos de raíz romana, espartana, egipcia y china, cada uno con sus armas y sus leyes.' },
  { id: 'estrecho', name: 'Dos orillas', pop: 560, desc: 'Dos reinos separados por un brazo de mar, con puertos, astilleros, mercantes y galeras.' },
];
const SCRIPT = ['escritura', 'moneda', 'arquitectura'];
const order = (sim: Sim, k: Kingdom, gov: Government, laws: (string | [string, number])[], out: string[] = []): void => {
  for (const t of SCRIPT) k.techs[t] ??= 0; setGov(sim, k, gov, 'así se cuenta desde siempre'); for (const id of out) repeal(sim, k, id, 'por costumbre', true);
  for (const l of laws) { const [id, p] = typeof l === 'string' ? [l, undefined] : l; enact(sim, k, id, { p, auth: 'constitución', quiet: true }); } k.legit = 62; refreshInstitutions(sim, k);
};
const build = (sim: Sim, s: Settlement, l: [BuildingType, number][]) => { for (const [t, n] of l) for (let i = 0; i < n; i++) prebuilt(sim, s, t, 1); };
/** Despensas de casa: lo que cada familia ya tenía guardado sale del granero común. */
const pantry = (sim: Sim, s: Settlement, share: number, gold = 0) => { const l = sim.mem(s.id).filter((p) => sim.adult(p)), w = l.map((p) => 0.3 + (p.pers[P.AMB] / 100) ** 3 * 6), W = w.reduce((a, b) => a + b, 0), g = s.stock[R.FOOD] * share; s.stock[R.FOOD] -= g; l.forEach((p, i) => { p.grain += (g * w[i]) / W; p.gold += (gold * w[i]) / W; }); };
/** Suelo transitable más cercano a un punto. */
function site(sim: Sim, x: number, y: number): [number, number] { for (let r = 0; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const a = x + dx, b = y + dy; if (a > 6 && b > 6 && a < sim.w.w - 6 && b < sim.w.h - 6 && walkable(sim.w.biome[sim.idx(a, b)]) && !sim.w.owner[sim.idx(a, b)] && !sim.w.ore[sim.idx(a, b)]) return [a, b]; } return [x, y]; }

export function legalCase(id: string, seed = 4242): Sim {
  const go = (n: number, room = 1, name = CASES.find((c) => c.id === id)?.name) => valley(n, { seed, name, room, popCap: Math.max(700, Math.round(n * 1.3)) });
  let sim: Sim, s: Settlement, k: Kingdom; const open = (v: Sim) => { sim = v; s = sim.livingSetts()[0]; k = sim.king(s.kingdom)!; };
  const near = (dx: number, dy: number, n: number, kingdom: number): Settlement => { const [x, y] = site(sim, Math.round(s.x + dx), Math.round(s.y + dy)), t = populate(sim, x, y, n, kingdom); claimLand(sim, t); return t; };
  switch (id) {
    case 'republica': {
      open(go(420, 2.6)); near(46, 4, 90, k!.id); const o = near(-46, 6, 80, 0), ok = sim!.king(o.kingdom)!; order(sim!, ok, 'monarquia', []);
      order(sim!, k!, 'republica', ['asamblea', 'tribunado', 'veto_mag', 'ciud_restr', 'prop_privada', 'contratos_lib', 'resp_contr', 't_mercado', 't_arancel', 'pesos', 'prision', 'extranjeria'], ['t_cosechas']);
      for (const p of sim!.mem(s!.id)) p.civ = p.fam.length % 3 === 0 && p.id !== k!.ruler ? 0 : 1; pantry(sim!, s!, 0.12, 4); build(sim!, s!, [['mercado', 1], ['ayuntamiento', 1], ['tesoreria', 1], ['esc_derecho', 1], ['academia', 1], ['concejo', 1], ['juzgado', 1], ['senado', 1], ['teatro', 1]]); break;
    }
    case 'ciudad':
      open(go(2000)); order(sim!, k!, 'monarquia', ['prop_privada', 'division', 'contr_escritos', 'int_permit', 'resp_contr', 'jueces_desig', 'prision', 'trabajos_forz', 'indemnizacion', 'del_personas', 'del_bienes', 'del_estado', 'publicidad', 'apelacion', 'juicio_publico', 't_progresivo', 't_tierras', 't_produccion', 't_minero', 't_transac', 'auditoria', 'presupuesto', 'f_obras', 'reserva_grano', 'limites', 'viudas', 'manumision', 'esclav_deudas']);
      pantry(sim!, s!, 0.15, 14); build(sim!, s!, [['tribunal', 1], ['juzgado', 1], ['concejo', 1], ['carcel', 2], ['tesoreria', 2], ['mercado', 1], ['ayuntamiento', 1], ['esc_derecho', 1], ['academia', 1], ['gremio', 1], ['banos', 1], ['aduana', 1], ['teatro', 1]]); break;
    case 'imperio': {
      open(go(6400, 2.4)); const kk = Math.min(sim!.w.w / 84, sim!.w.h / 64), at: [number, number][] = [[33, 6], [-33, 6], [30, 19], [-30, 19], [-28, -18], [2, 23]], towns = at.map(([x, y]) => near(x * kk, y * kk, 600, k!.id));
      order(sim!, k!, 'imperio', ['serv_militar', 'recl_imperial', 'caminos_mil', 'autonomia', 'tributo_somet', 'reserva_grano', 'auditoria', 'prision', 'del_personas', 'del_bienes', 'integracion', 'prop_privada', 'esclav_hered', 'manumision', 'jueces_desig', 'publicidad']);
      towns.forEach((t, i) => { t.conquered = 1; t.loyalty = i === 0 ? 12 : i === 1 ? 72 : 42; if (i !== 1) { t.status = 'provincia'; t.statute = ['prop_comunal', 'her_familiar', i % 2 ? 'tutela' : 'usufructo']; } for (const p of sim!.mem(t.id)) p.loyal = Math.max(5, Math.min(95, p.loyal + (i === 0 ? -45 : i === 1 ? 20 : -8))); build(sim!, t, [['tesoreria', 1]]); });
      pantry(sim!, s!, 0.1, 30); build(sim!, s!, [['tribunal', 2], ['carcel', 2], ['tesoreria', 3], ['palacio', 1], ['cuartel', 2], ['juzgado', 1], ['concejo', 1], ['esc_militar', 1], ['esc_magia', 1], ['aduana', 1], ['banos', 1], ['teatro', 1]]); for (const p of sim!.mem(s!.id)) p.civ = 1; break;
    }
    case 'politica': {
      open(go(400)); order(sim!, k!, 'monarquia', [['t_cosechas', 0.3], ['t_capita', 0.8], 'corvea', 't_riqueza', 'del_estado', 'estamental', 'prop_estatal', 'jueces_desig'], ['tributo_especie']); ennoble(sim!, k!, 0.06); k!.legit = 34;
      for (const p of sim!.mem(s!.id)) { p.loyal = p.job === 'soldado' || p.job === 'guardia' ? (p.id % 2 ? 78 : 15) : p.civ === 2 ? 20 : 28 + (p.id % 14); if (p.civ === 2) p.pers[P.AMB] = Math.max(p.pers[P.AMB], 70); } s!.stock[R.FOOD] *= 0.5; break;
    }
    case 'militar': {
      open(go(480, 2.6)); const l = [s!, near(44, 6, 120, k!.id), near(-44, 6, 110, k!.id)]; order(sim!, k!, 'monarquia', ['prop_privada', 'del_estado', 'prision'], []); k!.legit = 44; k!.treasury = 6; k!.techs.estrategia ??= 0;
      l.forEach((t, i) => {
        const n = i ? 9 : 26; t.quota.soldado = n; build(sim!, t, [['cuartel', 1]]); const m = sim!.mem(t.id).filter((p) => sim!.adult(p) && p.id !== k!.ruler && !elder(sim!, p)).sort((a, b) => b.skills[S.COMBAT] + b.skills[S.LEAD] - a.skills[S.COMBAT] - a.skills[S.LEAD] || a.id - b.id).slice(0, n);
        m.forEach((p, j) => { p.job = 'soldado'; p.xp.soldado = 300 + ((p.id * 37) % 900); p.weapon = 1; p.arm = 1 + (p.id % 4); p.loyal = i === 1 ? 82 : 18 + (p.id % 5) * 11; if (!j) { p.skills[S.LEAD] = i ? 60 : 82; p.loyal = i === 1 ? 95 : i ? 40 : 16; p.pers[P.AMB] = i === 1 ? 40 : i ? 60 : 92; p.pers[P.COU] = 78; p.rank = i ? 3 : 4; p.fame += 15; if (!i) k!.mil.gen = p.id; } });
      }); musterRoll(sim!, k!); break;
    }
    case 'judicial': {
      open(go(600)); order(sim!, k!, 'monarquia', ['jueces_desig', 'juicio_privado', 'del_personas', 'del_bienes', 'prision', 't_capita', 'prop_privada'], []); s!.quota.guardia = 1; k!.legal.corr = 60; k!.legal.trust = 22; pantry(sim!, s!, 0.2, 10);
      for (const p of sim!.mem(s!.id)) { p.happy = Math.min(p.happy, 25); p.pers[P.LOY] = Math.round(p.pers[P.LOY] * 0.45); p.pers[P.AGR] = Math.min(100, p.pers[P.AGR] + 25); } s!.stock[R.FOOD] *= 0.45; break;
    }
    case 'tributaria':
      open(go(500)); order(sim!, k!, 'monarquia', [['t_cosechas', 0.28], ['t_capita', 0.8], 't_hogar', 't_tierras', 'prop_privada', ['serv_militar', 0.12]], ['tributo_especie']); s!.stock[R.FOOD] *= 0.12; for (let i = 0; i < sim!.w.fert.length; i++) sim!.w.fert[i] *= 0.35; for (const p of sim!.mem(s!.id)) p.loyal = Math.min(p.loyal, 34); k!.legit = 44; break;
    case 'laboral': {
      open(go(700)); order(sim!, k!, 'oligarquia', ['prop_privada', 'contratos_lib', 'ec_laissez', 'enganche', ['sal_maximo', 0.5], 'huelga_prohib', 'publicidad'], ['prop_comunal', 'descanso']); pantry(sim!, s!, 0.1, 6); build(sim!, s!, [['mercado', 1], ['gremio', 1], ['ayuntamiento', 1], ['esc_derecho', 1], ['juzgado', 1]]);
      Object.assign(s!.work, { hours: 13, tired: 55, wage: 0.55, owe: 0.3, spend: 0.75, anger: 58, safe: 24, fiado: true }); for (const p of sim!.mem(s!.id)) if (sim!.adult(p)) { p.tire = 40 + (p.id % 30); if (!p.master && p.civ < 2 && p.id % 3 === 0) { p.tab = 2 + (p.id % 3); p.grain = Math.min(p.grain, 0.5); } } break;
    }
    case 'liga': {
      open(go(330, 2.6)); const l = [s!, near(44, 6, 140, k!.id), near(-44, 6, 130, k!.id)]; order(sim!, k!, 'confederacion', ['prop_privada', 'publicidad', 'del_personas', 'prision'], []);
      l.forEach((t, i) => { build(sim!, t, [['concejo', 1], ['esc_derecho', 1], ['mercado', 1]]); t.juris = ['positivismo', 'critica', 'teologico'][i]; t.quota.jurista = i ? 2 : 4; }); break;
    }
    case 'antiguo': {
      open(go(300, 3.4)); const kk = Math.min(sim!.w.w / 84, sim!.w.h / 64), l = [s!, near(30 * kk, 6 * kk, 180, 0), near(-30 * kk, 6 * kk, 180, 0), near(-22 * kk, -16 * kk, 180, 0)], raiz = ['roma', 'esparta', 'egipto', 'china'];
      const gov: Government[] = ['republica', 'monarquia', 'teocracia', 'monarquia'], laws = [['prop_privada', 'contratos_lib', 'mant_caminos'], ['serv_militar', 'consejo_ancianos'], ['reserva_grano', 'del_personas'], ['jueces_desig', 'publicidad', 'del_personas']];
      l.forEach((t, i) => { const q = sim!.king(t.kingdom)!, c = sim!.culture(t.culture)!, o = COSMO[raiz[i]]; c.cosmos = o.id; c.ripe = 84; if (!c.values.includes(o.value)) c.values.push(o.value); build(sim!, t, [['esc_derecho', 1], ['mercado', 1], ['templo', 1], ['cuartel', 1]]); t.quota.soldado = i === 1 ? 22 : 12; t.quota.jurista = 2; order(sim!, q, gov[i], [...laws[i], ...o.laws]); assignJobs(sim!, t, sim!.mem(t.id).filter((p) => sim!.adult(p))); });
      for (const a of l) for (const b of l) if (a !== b) { const q = sim!.king(a.kingdom)!; q.rel[b.kingdom] ??= { op: 10, war: 0, truce: 0, ally: false, trade: false, grudge: 0, met: 1 }; q.rel[b.kingdom].met ||= 1; } break;
    }
    case 'estrecho': {
      open(valley(300, { seed, name: 'Dos orillas', room: 3, strait: true, popCap: 1000 })); const [x, y] = site(sim!, s!.x + STRAIT * 2, s!.y), o = populate(sim!, x, y, 260, 0); claimLand(sim!, o);
      const mine = s!; for (const t of [mine, o]) { const q = sim!.king(t.kingdom)!; for (const e of ['navegacion', 'armada', 'redes']) q.techs[e] = 0; order(sim!, q, t === mine ? 'republica' : 'monarquia', ['prop_privada', 'del_personas', 'publicidad'], []); t.quota.pescador = 12; t.quota.soldado = 14; t.stock[R.PLANKS] += 40; build(sim!, t, [['puerto', 1], ['astillero', 1], ['mercado', 1], ['cuartel', 1], ['academia', 1]]); portOf(sim!, t)!.lvl = 2; for (const e of ['barca', 'barca', 'barca', 'mercante', 'mercante', 'galera'] as const) launch(sim!, t, e, true); assignJobs(sim!, t, sim!.mem(t.id).filter((p) => sim!.adult(p))); }
      for (const [a, b] of [[s!, o], [o, s!]]) sim!.king(a.kingdom)!.rel[b.kingdom] = { op: 5, war: 0, truce: 0, ally: false, trade: true, grudge: 0, met: 1 }; break;
    }
    default: open(go(100)); order(sim!, k!, 'monarquia', ['prop_comunal', ['t_cosechas', 0.1]], ['jueces_desig']); break;
  }
  // Estas crisis no empiezan hoy: los bandos ya vienen juntando bronca.
  if (id === 'politica') { census(sim!, k!); for (const f of k!.legal.fac) { f.support = f.k === 'gobernantes' ? 70 : f.k === 'militares' ? 38 : f.k === 'aristocratas' ? 18 : 24; f.plot = f.k === 'aristocratas' ? 45 : f.k === 'campesinos' ? 25 : 0; } }
  for (const q of sim!.livingKings()) { q.pop = sim!.livingSetts(q.id).reduce((a, t) => a + t.pop, 0); census(sim!, q); q.legal.load = load(sim!, q); }
  // Quien ya servía llega con lo que su reino supo forjar: tres de cada cuatro con arma, y uno de cada tres con armadura.
  for (const p of sim!.st.people) { const t = p.dead ? undefined : sim!.sett(p.set); if (!t || !sim!.adult(p) || (p.job !== 'soldado' && p.job !== 'guardia' && p.skills[S.COMBAT] < 24) || p.id % 4 === 0) continue; const own = t.stock.map(() => 0); own[R.WEAPONS] = 3; if (p.id % 3 === 0) { own[R.ARMOR] = 2; } else if (p.id % 3 === 1) own[R.LEATHER] = 3; if (p.id % 2) own[R.PLANKS] = 9; arm(sim!, p, t, 'todo', own); }
  sim!.st.rng = sim!.rng.s; sim!.reindex(); return sim!;
}
