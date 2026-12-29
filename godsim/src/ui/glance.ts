import { reserveOf } from '../law/reserves';
import { homeOf, regionAt } from '../regions/life';
import { regionRows } from './wilds';
import { GOALS, PLANS } from '../military/tables';
import { TPY, yearOf } from '../core/calendar';
import { ATTRS, PSY, attr, maxLife, out, pain, psy } from '../entities/body';
import { gearList } from '../entities/gear';
import { fullName } from '../entities/life';
import { survey, web } from '../world/survey';
import { ANIMALS, SPECIES } from '../entities/species';
import { BUILDINGS, buildingName, maxHp, working } from '../economy/buildings';
import { levelOf } from '../economy/jobs';
import { CRISES, STAGES, stateOf } from '../economy/status';
import { roomOf } from '../economy/storage';
import { MYTHS } from '../myth/bestiary';
import { maxHpOf } from '../myth/creatures';
import { danger, dwellers, lairName } from '../myth/lairs';
import { folk } from '../orgs/orgs';
import { rankName } from '../politics/command';
import { GOVS } from '../politics/kingdom';
import { phase } from '../politics/revolt';
import { UNITS } from '../politics/war';
import type { Pick } from '../render/renderer';
import type { Sim } from '../sim/sim';
import { RES, S, SKILLS, type Army, type Building, type Kingdom, type Org, type Person, type Settlement } from '../sim/state';
import { KINDS, SHIPS, blockaded, shipsOf } from '../sea/ships';
import { PORTS, capOf, countOf, portLevel } from '../sea/ports';
import { def } from '../siege/engines';
import { breachText, fullHp, hpAt, isGate, kindAt, mainKind, partAt } from '../siege/walls';
import { KINDS as KINDS_ } from '../siege/forts';
import { BIOMES, isWater } from '../world/biomes';
import { habitability } from '../world/world';
import { tempNow } from '../world/environment';
import { esc } from './html';
import { beast, buildingPic, crest, ico, lairPic, myth, portrait, townPic } from './icons';
import { doing } from './inspector';
import { STATE, hostName } from './legion';
import { doing as sailing } from './port';
import { busyOf, machinePic } from './siege';
import { foodDays, mood } from './town';

/**
 * Lo que se lee al dejar el cursor sobre algo. Sólo mira la simulación: no la toca ni guarda nada.
 * `rows` es lo inmediato, de cinco a siete datos; `more` se suma si el cursor se queda.
 */
export type RefKind = Pick['kind'] | 'reino' | 'hueste' | 'muro';
export interface Ref { kind: RefKind; id: number }
export type Row = [label: string, value: string, bad?: boolean];
export interface Glance { pic: string; title: string; tag: string; rows: Row[]; more: Row[] }

const n0 = (v: number) => Math.round(v).toLocaleString('es-AR'), pct = (v: number) => `${n0(v * 100)} %`, plural = (n: number, a: string, b: string) => `${n0(n)} ${n === 1 ? a : b}`;
/** Texto corrido de un fragmento con enlaces. */
export const plain = (h: string): string => h.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, k: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k]!);
const row = (k: string, v: string | false | undefined | null, bad = false): Row[] => (v ? [[k, v, bad]] : []);
const name = (sim: Sim, id: number): string => { const p = id ? sim.anyone(id) : undefined; return p ? fullName(p) : ''; };
/** Los más frecuentes de una lista, de mayor a menor. */
function tops<T>(l: T[]): [T, number][] { const m = new Map<T, number>(); for (const v of l) m.set(v, (m.get(v) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); }
const mix = (l: [string, number][], all: number, max = 3): string => (l.length < 2 ? '' : l.slice(0, max).map(([n, c]) => `${n} ${pct(c / Math.max(1, all))}`).join(', '));
/** El último hecho que alguien pudo conocer sobre algo. */
function latest(sim: Sim, f: (e: Sim['st']['events'][number]) => boolean, days = TPY * 2): string { const l = sim.st.events; for (let i = l.length - 1, n = 0; i >= 0 && n < 600 && sim.tick - l[i].t <= days; i--, n++) if (l[i].pub !== -1 && f(l[i])) return l[i].s; return ''; }
const short = (t: string, n = 110): string => (t.length > n ? `${t.slice(0, t.lastIndexOf(' ', n))}…` : t);

/** Qué le está pasando a una ciudad: primero lo que apura. */
export function townNow(sim: Sim, s: Settlement): [string, boolean] {
  const by = sim.st.armies.find((a) => a.state === 'asedio' && a.target === s.id); if (by) return [`sitiada por ${sim.king(by.kingdom)?.name ?? 'una hueste'}`, true];
  if (s.riot) return [phase(s.riot).toLowerCase(), true]; if (sim.tick - s.alarm < 20) return ['enemigos cerca', true]; if (s.crises.length) return [s.crises.map((c) => CRISES[c.k].name.toLowerCase()).join(', '), true];
  if (s.conquered && sim.tick - s.conquered < TPY * 2) return [`ocupada desde el año ${yearOf(s.conquered)}`, true]; if (blockaded(sim, s)) return ['puerto bloqueado', true];
  if (s.peak > 30 && s.pop < s.peak * 0.6) return [`en decadencia: llegó a ${n0(s.peak)} habitantes`, true];
  let born = 0; for (const p of sim.mem(s.id)) if (!p.dead && sim.tick - p.born < TPY) born++; const gone = sim.st.graves.filter((p) => p.set === s.id && sim.tick - p.dead < TPY).length, d = born - gone;
  return [d > s.pop * 0.015 ? `crece: ${plural(born, 'nacimiento', 'nacimientos')} y ${plural(gone, 'muerte', 'muertes')} en un año` : d < -s.pop * 0.015 ? `pierde gente: ${plural(gone, 'muerte', 'muertes')} y ${plural(born, 'nacimiento', 'nacimientos')} en un año` : 'estable', d < -s.pop * 0.015];
}
function walls(sim: Sim, s: Settlement): string { if (!s.wallsMax) return s.def.st === 'obra' ? 'en obra' : s.def.st === 'abandonada' ? 'en ruinas' : ''; const b = breachText(sim, s); return `${KINDS_[mainKind(s)].name.toLowerCase()}, al ${pct(s.walls / s.wallsMax)}${b.length ? `, ${plural(b.length, 'brecha', 'brechas')}` : ''}`; }
function city(sim: Sim, s: Settlement): Glance {
  const k = sim.king(s.kingdom), m = sim.mem(s.id).filter((p) => !p.dead), capital = k?.capital === s.id, chief = s.mayor || (capital ? k!.ruler : 0), [now, bad] = townNow(sim, s), jobs = tops(m.filter((p) => sim.adult(p) && p.job !== 'ninguno').map((p) => p.job)).slice(0, 3);
  const cults = tops(m.map((p) => p.culture)).map(([c, n]): [string, number] => [sim.culture(c)?.name ?? 'sin cultura', n]), kinds = tops(m.map((p) => p.sp)).map(([c, n]): [string, number] => [SPECIES[c].plural.toLowerCase(), n]), rich = RES.map((n, r): [string, number] => [n.toLowerCase(), s.stock[r] * s.price[r]]).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const armed = m.filter((p) => p.job === 'soldado' || p.job === 'guardia').length, econ = mood(s);
  return { pic: townPic(sim, s, 'face'), title: s.name, tag: `${capital ? 'Capital, ' : ''}${STAGES[s.stage].toLowerCase()}`, rows: [...row('Reino', k?.name), ...row('Habitantes', n0(s.pop)), ...row('Cultura', [sim.culture(s.culture)?.name, SPECIES[s.sp].plural.toLowerCase()].filter(Boolean).join(', ')), ...row('Gobierna', name(sim, chief) || 'un consejo de vecinos'), ...row('Economía', plain(econ), econ.includes('warn')), ...row('Situación', now, bad)],
    more: [...row('Pueblos', mix(kinds, m.length)), ...row('Culturas', mix(cults, m.length)), ...row('Gobierno local', s.status !== 'propia' ? s.status : k ? GOVS[k.gov].label.toLowerCase() : ''), ...row('Comida', plural(foodDays(s), 'día', 'días'), foodDays(s) < 20), ...row('Se dedica a', jobs.map(([j, n]) => `${j} (${n})`).join(', ')), ...row('Lo que más guarda', rich.map(([n]) => n).join(', ')), ...row('Viviendas', `lugar para ${n0(s.housing)}`, s.housing < s.pop * 0.8), ...row('Murallas', walls(sim, s) || 'no tiene', s.wallsMax > 0 && s.walls < s.wallsMax * 0.4),
      ...row('Seguridad', `${plural(armed, 'persona armada', 'personas armadas')}, malestar ${n0(s.unrest)}`, s.unrest > 60), ...row('Lealtad', `${n0(s.loyalty)} de 100`, s.loyalty < 30), ...row('Último hecho', short(latest(sim, (e) => e.set === s.id)))] };
}

const wars = (sim: Sim, id: number) => sim.st.wars.filter((w) => !w.end && (w.a.includes(id) || w.d.includes(id)));
/** Casillas de cada reino. Contarlas cuesta: se hace una vez cada tanto y sólo si alguien mira. */
let area: { sim: Sim | null; t: number; n: Map<number, number> } = { sim: null, t: -1, n: new Map() };
export function landOf(sim: Sim, id: number): number { if (area.sim !== sim || Math.abs(sim.tick - area.t) >= 10) { const n = new Map<number, number>(), by = new Map(sim.livingSetts().map((s) => [s.id, s.kingdom])); for (const o of sim.w.owner) if (o) { const k = by.get(o); if (k) n.set(k, (n.get(k) ?? 0) + 1); } area = { sim, t: sim.tick, n }; } return area.n.get(id) ?? 0; }
export function diplomacy(sim: Sim, k: Kingdom): [string, boolean] {
  const w = wars(sim, k.id), foes = [...new Set(w.flatMap((q) => (q.a.includes(k.id) ? q.d : q.a)))].map((i) => sim.king(i)?.name).filter(Boolean); if (foes.length) return [`en guerra con ${foes.slice(0, 2).join(' y ')}${foes.length > 2 ? ` y ${foes.length - 2} más` : ''}`, true];
  const ally = Object.entries(k.rel).filter(([i, r]) => r.ally && !sim.king(+i)?.dead).map(([i]) => sim.king(+i)?.name).filter(Boolean); if (k.overlord) return [`vasallo de ${sim.king(k.overlord)?.name}`, false]; return [ally.length ? `en paz, aliado de ${ally.slice(0, 2).join(' y ')}` : 'en paz', false];
}
function realm(sim: Sim, k: Kingdom): Glance {
  const l = sim.livingSetts(k.id), r = sim.person(k.ruler), [dip, war] = diplomacy(sim, k), lg = k.legal, vas = sim.livingKings().filter((q) => q.overlord === k.id), pops = l.flatMap((s) => sim.mem(s.id).filter((p) => !p.dead)), kinds = tops(pops.map((p) => p.sp)).map(([c, n]): [string, number] => [SPECIES[c].plural.toLowerCase(), n]), cults = tops(pops.map((p) => p.culture)).map(([c, n]): [string, number] => [sim.culture(c)?.name ?? 'sin cultura', n]);
  const e = k.eco, laws = lg.laws.length;
  return { pic: crest(k, 'face'), title: k.name, tag: `${GOVS[k.gov].label}, desde el año ${yearOf(k.founded)}`, rows: [...row('Gobierna', r ? `${r.title ? `${r.title} ` : ''}${fullName(r)}` : 'nadie', !r), ...row('Habitantes', n0(k.pop)), ...row('Ciudades', n0(l.length)), ...row('Cultura', [sim.culture(k.culture)?.name, SPECIES[k.sp].plural.toLowerCase()].filter(Boolean).join(', ')), ...row('En armas', n0(k.army)), ...row('Estabilidad', `${n0(lg.stab)} de 100`, lg.stab < 35), ...row('Diplomacia', dip, war)],
    more: [...row('Territorio', plural(landOf(sim, k.id), 'casilla', 'casillas')), ...row('Pueblos', mix(kinds, pops.length)), ...row('Culturas', mix(cults, pops.length)), ...row('Producto', e.y > 0 && `${(e.y / Math.max(1, k.pop)).toLocaleString('es-AR', { maximumFractionDigits: 2 })} por persona${e.slump ? ', en recesión' : ''}`, !!e.slump), ...((q) => row('Reservas', `${n0(q.all)} en grano: ${n0(q.gold)} de oro y ${n0(q.grain)} de grano`, q.months >= 0 && q.months < 2))(reserveOf(sim, k)), ...row('Legitimidad', `${n0(k.legit)} de 100`, k.legit < 35), ...row('Leyes', `${laws} en vigor, corrupción ${n0(lg.corr)}`, lg.corr > 25), ...row('Vasallos', vas.map((q) => q.name).join(', ')), ...row('Último hecho', short(latest(sim, (q) => q.k.includes(k.id) && q.imp >= 2)))] };
}

/** Rasgo que más lo distingue: el propio si tiene, o lo más marcado de su carácter. */
export function nature(p: Person): string { if (p.traits.length) return p.traits.slice(0, 2).join(', '); const [d, v] = PSY.map((q) => [q, psy(p, q.id)] as const).reduce((a, b) => (Math.abs(b[1] - 50) > Math.abs(a[1] - 50) ? b : a)); return `${v >= 50 ? 'mucha' : 'poca'} ${d.name.toLowerCase()}`; }
export function health(sim: Sim, p: Person): [string, boolean] { const f = p.hp / maxLife(p), w = (p.body?.w ?? []).filter((q) => q.sev > 0 && !q.lost).length; return [[pct(Math.max(0, f)), out(sim, p) ? 'sin sentido' : p.sick ? 'enferma'.replace(/a$/, p.sex ? 'o' : 'a') : '', w ? plural(w, 'herida', 'heridas') : '', pain(p) > 40 ? 'con dolor' : ''].filter(Boolean).join(', '), f < 0.4 || !!p.sick]; }
function folkOf(sim: Sim, p: Person): Glance {
  const s = sim.sett(p.set), k = sim.kingOf(p), [hp, sick] = health(sim, p), best = ATTRS.map((a, i): [string, number] => [a.name, attr(sim, p, i)]).sort((a, b) => b[1] - a[1]).slice(0, 2), skill = SKILLS.map((n, i): [string, number] => [n, p.skills[i]]).sort((a, b) => b[1] - a[1])[0], kids = p.children.filter((c) => sim.person(c)).length, gear = gearList(p).filter((g) => g && g !== 'manos'), adult = sim.adult(p), last = p.bio.at(-1);
  const post = k?.ruler === p.id ? `gobierna ${k.name}` : s?.mayor === p.id ? `gobierna ${s.name}` : s?.city.council.includes(p.id) ? `concejo de ${s.name}` : p.rank ? rankName(p) : '', org = p.adv?.org ? sim.st.orgs.find((o) => o.id === p.adv!.org && !o.dead) : undefined;
  return { pic: portrait(sim, p, 'face'), title: fullName(p), tag: `${SPECIES[p.sp].name.toLowerCase()}, ${plural(Math.floor(sim.age(p)), 'año', 'años')}`, rows: [...row(adult ? 'Oficio' : 'Edad', adult ? `${p.title ? `${p.title}, ` : ''}${p.job === 'ninguno' ? 'sin oficio fijo' : p.job}` : 'niñez'), ...row('Vive en', s?.name ?? 'ninguna ciudad'), ...row('Reino', k?.name), ...row('Salud', hp, sick), ...row('Carácter', nature(p)), ...row('Ahora', doing(sim, p))],
    more: [...row('Cargo', post), ...row('Cultura', sim.culture(p.culture)?.name), ...row('Destaca en', best.map(([n, v]) => `${n.toLowerCase()} ${n0(v)}`).join(', ')), ...row('Mejor aptitud', `${skill[0].toLowerCase()} ${n0(skill[1])}`), ...row('En su oficio', adult && p.job !== 'ninguno' && levelOf(p)), ...row('Lleva', gear.join(', ')), ...row('Pareja', name(sim, p.spouse)), ...row('Hijos vivos', kids > 0 && n0(kids)), ...row('Fe', sim.religion(p.religion)?.name), ...row('Gremio', org?.name), ...row('Ánimo', `${n0(p.happy)} de 100`, p.happy < 25), ...row('Hambre', p.hunger > 60 && `${n0(Math.min(100, p.hunger))} de 100`, true), ...row('Lo último', last && `${yearOf(last.t)}: ${short(last.s)}`)] };
}
function host(sim: Sim, a: Army): Glance {
  const men = a.men.map((i) => sim.person(i)).filter((p): p is Person => !!p && !p.dead), g = sim.person(a.general), by = tops(men.map((p) => p.unit)).map(([u, n]) => `${UNITS[u].toLowerCase()} ${n}`), at = sim.setts.get(a.state === 'retirada' || a.state === 'reunion' ? a.from : a.target)?.name, gear = sim.st.machines.filter((m) => m.army === a.id), w = sim.st.wars.find((q) => q.id === a.war), days = Math.round((a.food / Math.max(1, men.length)) * 48);
  return { pic: ico('guerras', 'face'), title: hostName(sim, a), tag: 'hueste en campaña', rows: [...row('Reino', sim.king(a.kingdom)?.name), ...row('Manda', g ? `${fullName(g)}, ${rankName(g)}` : 'nadie', !g), ...row('Soldados', `${n0(men.length)}, de ${n0(a.size0)} que salieron`, men.length < a.size0 * 0.5), ...row('Composición', by.join(', ')), ...row('Moral', `${n0(Math.max(0, a.morale))} de 100`, a.morale < 35), ...row('Situación', a.bat ? `en batalla: ${PLANS[a.bat.plan][0].toLowerCase()}` : at ? `${STATE[a.state].toLowerCase()} ${at}` : STATE[a.state].toLowerCase(), !!a.bat)],
    more: [...row('Objetivo', GOALS[a.goal][0].toLowerCase()), ...row('Víveres', `para unos ${plural(days, 'día', 'días')}`, days < 10), ...row('Máquinas', gear.map((m) => def(m).name.toLowerCase()).join(', ')), ...row('Fuerza', `combate medio ${n0(men.reduce((n, p) => n + p.skills[S.COMBAT], 0) / Math.max(1, men.length))} de 100`), ...row('Cruce', a.sea ? 'cruza el mar' : ''), ...row('Guerra', w?.name), ...row('Bajas en la guerra', w && n0(w.a.includes(a.kingdom) ? w.lossA : w.lossD))] };
}
const guild = (sim: Sim, o: Org): Row[] => [...row('Gremio', o.name), ...row('Miembros', n0(folk(sim, o).length)), ...row('Reputación', n0(o.rep)), ...row('Encargos', `${o.done} cumplidos, ${o.failed} fallidos`), ...row('En aventura', n0(sim.st.parties.filter((q) => q.org === o.id && q.goal !== 'descanso').length))];
function port(sim: Sim, s: Settlement): Row[] { const l = shipsOf(sim, s), lvl = portLevel(sim, s), busy = tops(l.map((q) => sailing(sim, q)[0].toLowerCase())).map(([t, n]) => `${n} ${t}`); return [...row('Puerto', `${PORTS[lvl].name.toLowerCase()}, nivel ${lvl} de 3`), ...row('Barcos', KINDS.map((q) => [countOf(sim, s, q), capOf(sim, s, q), SHIPS[q]] as const).filter(([n, m]) => n || m).map(([n, m, d]) => `${n} de ${m} ${d.plural}`).join(', ') || 'ninguno'), ...row('Actividad', blockaded(sim, s) ? 'bloqueado por una flota' : busy.join(', ') || 'sin barcos', blockaded(sim, s))]; }
function building(sim: Sim, b: Building): Glance {
  const s = sim.sett(b.set), d = BUILDINGS[b.type], top = maxHp(b), home = b.type === 'casa', folks = home ? sim.mem(b.set).filter((p) => p.home === b.id && !p.dead) : sim.mem(b.set).filter((p) => !p.dead && p.x === b.x && p.y === b.y), org = b.type === 'casa_avent' && s ? sim.st.orgs.find((o) => o.kind === 'aventureros' && !o.dead && o.set === s.id) : undefined;
  const holds = s && b.lvl ? RES.map((n, r): [string, number] => [n.toLowerCase(), s.cap[r] ? (s.stock[r] * roomOf(b.type, r)) / s.cap[r] : 0]).filter(([, v]) => v >= 0.5).sort((x, y) => y[1] - x[1]).slice(0, 3) : [];
  return { pic: buildingPic(sim, b, 'face'), title: buildingName(b), tag: `edificio${b.lvl ? `, nivel ${b.lvl}` : ''}`, rows: [...row('Ciudad', s?.name), ...row('Dueño', b.own ? name(sim, b.own) : ''), ...row('Obra', working(b) && pct(b.prog / b.need)), ...row('Estado', `${pct(b.hp / top)} de solidez`, b.hp < top * 0.4), ...(b.type === 'puerto' && s ? port(sim, s) : []), ...(org ? guild(sim, org) : []), ...row(home ? 'Viven' : 'Adentro', plural(folks.length, 'persona', 'personas')), ...row('Guarda', holds.map(([n, v]) => `${n0(v)} de ${n}`).join(', ')), ...row('Acopiado', b.res >= 0 && b.lvl > 0 && `${n0(b.inv[b.res])} de ${RES[b.res].toLowerCase()}`)],
    more: [...row('Sirve para', d.desc), ...row(home ? 'Familia' : 'Quiénes', folks.slice(0, 4).map((p) => (home ? fullName(p) : `${fullName(p)} (${stateOf(sim, p).toLowerCase()})`)).join(', ')), ...row('Falta llevar', working(b) && b.mat.filter((m) => m[1] > 0.01).map(([r, n]) => `${Math.ceil(n)} de ${RES[r].toLowerCase()}`).join(', ')), ...row('Levantado', b.lvl > 0 && `año ${yearOf(b.born)}`)] };
}
function wall(sim: Sim, i: number): Glance | null {
  const s = sim.sett(sim.w.owner[i]); if (!s || !s.ring.t.includes(i)) return null; const gate = isGate(s, i), hp = hpAt(s, i), top = fullHp(s, i), kd = KINDS_[kindAt(s, i)], j = partAt(s, i), work = s.def.works.find((g) => g.i === i), b = breachText(sim, s), near = sim.st.machines.filter((m) => m.set === s.id).length;
  return { pic: ico('ladrillos', 'face'), title: gate ? 'Puerta de la muralla' : 'Lienzo de muralla', tag: kd.name.toLowerCase(), rows: [...row('Defiende', s.name), ...row('Resistencia', top > 0 && `${n0(hp)} de ${n0(top)}`, hp < top * 0.4), ...row('Obra', work && `${pct(work.prog / work.need)} de avance`), ...row('Levantado', s.ring.k[j] > 0 && s.ring.k[j] < 5 && `año ${yearOf(s.ring.y[j])}`), ...row('Estado', !top ? 'sin levantar: por ahí se pasa' : hp <= 0 ? s.def.st === 'abandonada' ? `en ruinas: ${kd.ruin}` : 'derribada: es una brecha' : hp >= top ? 'intacta' : `dañada, al ${pct(hp / top)}`, hp < top * 0.4), ...row('Todo el recinto', walls(sim, s))], more: [...row('Brechas', b.join(', '), true), ...row('Tramos y puertas', `${s.ring.t.length - s.ring.g.length} y ${s.ring.g.length}`), ...row('Artillería', near > 0 && plural(near, 'máquina', 'máquinas'))] };
}
/** De qué vive una especie, con las presas que existen hoy. */
export function foodOf(sim: Sim, sp: number): string { const d = ANIMALS[sp], p = web(sim, sp).prey.slice(0, 5).join(', '); return d.env === 'mar' || d.env === 'costa' ? `peces${p ? ` y ${p}` : ''}` : d.diet === 'h' ? 'pastos y brotes' : `${d.diet === 'o' ? 'pastos, frutos y ' : ''}${p || 'lo que encuentre'}`; }
function ground(sim: Sim, i: number): Glance {
  const w = sim.w, s = sim.sett(w.owner[i]), ore = ['', 'piedra', 'hierro', 'carbón', 'oro', 'cobre', 'estaño', 'arcilla'][w.ore[i]], v = survey(sim, i), g = regionAt(sim, i);
  return { pic: ico('terreno', 'face'), title: BIOMES[w.biome[i]].name, tag: `terreno en ${i % w.w}, ${(i / w.w) | 0}`, rows: [...(g ? regionRows(sim, g) : []), ...row('Territorio', s ? s.name : 'tierra de nadie'), ...row('Temperatura', `${n0(tempNow(sim, i))} °C, ${v.air}`), ...row('Fertilidad', !isWater(w.biome[i]) && `${n0(w.fert[i])} de 100`), ...row('Habitabilidad', !isWater(w.biome[i]) && `${n0(habitability(w, i))} de 100`), ...row('Yacimiento', w.oreN[i] > 0 && `${ore}, ${n0(w.oreN[i])}`), ...row('Peligros', v.peril.join(', '), true), ...row('Estado', v.state !== 'sano' && v.state, v.bad)], more: [...row('Suelo', v.soil), ...row('Humedad', pct(w.moist[i] / 255)), ...row('Recursos cerca', v.res.join(', ') || 'ninguno'), ...row('Animales cerca', v.fauna.join(', ') || 'ninguno a la vista')] };
}

/** Datos de lo que hay bajo el cursor, o nada si ya no existe. */
export function glance(sim: Sim, q: Ref): Glance | null {
  if (q.kind === 'persona') { const p = sim.person(q.id); return p && !p.dead ? folkOf(sim, p) : null; }
  if (q.kind === 'asentamiento') { const s = sim.sett(q.id); return s ? city(sim, s) : null; } if (q.kind === 'reino') { const k = sim.king(q.id); return k && !k.dead ? realm(sim, k) : null; }
  if (q.kind === 'hueste') { const a = sim.st.armies.find((o) => o.id === q.id); return a ? host(sim, a) : null; } if (q.kind === 'edificio') { const b = sim.buildings.get(q.id); return b ? building(sim, b) : null; }
  if (q.kind === 'muro') return wall(sim, q.id); if (q.kind === 'tile') return ground(sim, q.id);
  if (q.kind === 'barco') { const s = sim.st.ships.find((o) => o.id === q.id); if (!s) return null; const d = SHIPS[s.kind], t = sim.sett(s.set), [st, does] = sailing(sim, s), n = s.men?.length ?? 0;
    return { pic: ico('pez', 'face'), title: `«${s.name}»`, tag: d.name.toLowerCase(), rows: [...row('Bandera', t && sim.king(t.kingdom)?.name), ...row('Puerto', t?.name), ...row('Estado', st.toLowerCase()), ...row('Ahora', plain(does)), ...row('Capacidad', n ? `${n} de ${d.cap} a bordo` : plural(d.cap, 'persona', 'personas')), ...row('Casco', pct(s.hp / d.hp), s.hp < d.hp * 0.4)], more: [...row('Sirve para', d.desc), ...row('Viajes', n0(s.trips)), ...row('Pescado traído', s.fish >= 1 && n0(s.fish)), ...row('Vendido', s.gain >= 1 && `${n0(s.gain)} de valor`), ...row('Hundió', s.wins > 0 && plural(s.wins, 'barco', 'barcos')), ...row('Botado', `año ${yearOf(s.born)}`)] }; }
  if (q.kind === 'maquina') { const m = sim.st.machines.find((o) => o.id === q.id); if (!m) return null; const d = def(m), crew = m.crew.filter((i) => sim.person(i)).length; return { pic: machinePic(sim, m, 'face'), title: d.name, tag: m.set ? 'artillería de la plaza' : 'máquina de asedio', rows: [...row('Reino', sim.king(m.k)?.name), ...row('Dotación', `${crew} de ${d.crew}`, crew * 2 < d.crew), ...row('Solidez', pct(m.hp / d.hp), m.hp < d.hp * 0.4), ...row('Ahora', plain(busyOf(sim, m)))], more: [...row('Alcance', d.far > 1 && `${d.far} casillas`), ...row(m.set ? 'Aciertos' : 'Golpes', n0(m.hits)), ...row('Sirve para', d.desc)] }; }
  if (q.kind === 'criatura') { const c = sim.st.creatures.find((o) => o.id === q.id); if (!c || c.hp <= 0) return null; const d = MYTHS[c.sp], t = c.goal === 'ataque' ? sim.sett(c.aim) : undefined, l = sim.st.lairs.find((o) => o.id === c.lair), hp = c.hp / maxHpOf(c);
    return { pic: myth(d.id, 'face'), title: c.name || d.name, tag: `${c.name ? `${d.name.toLowerCase()}, ` : ''}${d.good ? 'bondadosa' : 'maligna'}`, rows: [...row('Peligro', `${d.rank} de 5`, !d.good && d.rank > 3), ...row('Salud', pct(hp), hp < 0.4), ...row(c.saga ? 'Edad' : 'Lleva aquí', plural(Math.floor((c.saga?.age ?? 0) + (sim.tick - c.born) / TPY), 'año', 'años')), ...row('Carácter', c.saga?.mood), ...row('Ahora', c.saga && !c.saga.awake ? 'duerme en su tierra' : t ? `va a atacar ${t.name}` : c.goal === 'huida' ? 'vuelve a su guarida' : c.goal === 'visita' ? 'se acerca en paz' : c.set ? `cuida ${sim.sett(c.set)?.name ?? 'una ciudad'}` : 'ronda su guarida', !!t)], more: [...row('Qué hace', d.does), ...row('Región', homeOf(sim, c)?.name), ...row('Guarida', l && lairName(l)), ...row('Hambre', c.lair ? `${n0(c.hunger ?? 0)} de 100` : '', (c.hunger ?? 0) > 70), ...row('Mató', c.kills > 0 && plural(c.kills, 'persona', 'personas')), ...row('Tesoro', c.gold >= 1 && `${n0(c.gold)} de oro`)] }; }
  if (q.kind === 'guarida') { const l = sim.st.lairs.find((o) => o.id === q.id); if (!l) return null; const own = dwellers(sim, l), boss = own.find((c) => c.id === l.lord); return { pic: lairPic(l, 'face'), title: lairName(l), tag: 'guarida', rows: [...row('Estado', { habitada: 'habitada', limpia: `saqueada en el año ${yearOf(l.cleared)}`, sola: 'vacía' }[l.state]), ...row('Peligro', `${danger(sim, l).toLocaleString('es-AR', { maximumFractionDigits: 1 })} de 10`, danger(sim, l) > 5), ...row('Adentro', tops(own.map((c) => c.sp)).map(([sp, n]) => `${n} ${(n > 1 ? MYTHS[sp].plural : MYTHS[sp].name).toLowerCase()}`).join(', ') || 'nadie'), ...row('Manda', boss?.name)], more: [...row('Oro guardado', l.gold >= 1 && n0(l.gold)), ...row('Vidas que costó', l.victims > 0 && n0(l.victims)), ...row('Le pagan', l.tribute.map((i) => sim.sett(i)?.name).filter(Boolean).join(', '))] }; }
  const a = sim.animals.get(q.id); if (q.kind !== 'animal' || !a) return null; const d = ANIMALS[a.sp];
  return { pic: beast(a.sp, 'face'), title: d.name, tag: `${{ h: 'herbívoro', c: 'carnívoro', o: 'omnívoro' }[d.diet]}, ${a.sex ? 'macho' : 'hembra'}`, rows: [...row('Edad', plural(Math.floor((sim.tick - a.born) / TPY), 'año', 'años')), ...row('Salud', pct(a.hp / d.hp), a.hp < d.hp * 0.4), ...row('Hambre', `${n0(Math.min(100, a.hunger))} de 100`, a.hunger > 75), ...row('Ahora', a.way !== undefined && 'migra en busca de comida'), ...row('Dueño', a.owner ? sim.sett(a.owner)?.name ?? 'ninguno' : 'vive en libertad')], more: [...row('Come', foodOf(sim, a.sp)), ...row('Lo cazan', web(sim, a.sp).foes.slice(0, 4).join(', ')), ...row('Quedan', `${n0(sim.st.wildlife[a.sp])} en el mundo`), ...row('Vive en', d.biomes.map((b) => BIOMES[b].name.toLowerCase()).join(', '))] };
}

/** Qué se está mirando: de cerca, personas y edificios; de lejos, ciudades y huestes; en el territorio, el reino. */
export function refAt(sim: Sim, hit: Pick, z: number, land: boolean): Ref | null {
  if (hit.kind === 'persona') { const p = sim.person(hit.id); if (p?.army && z < 1.6 && sim.st.armies.some((a) => a.id === p.army)) return { kind: 'hueste', id: p.army }; }
  if (z < 0.9 && (hit.kind === 'persona' || hit.kind === 'animal')) { const q = hit.kind === 'persona' ? sim.person(hit.id) : sim.animals.get(hit.id), s = q && sim.sett(sim.w.owner[sim.idx(q.x, q.y)]); if (s) return { kind: 'asentamiento', id: s.id }; }
  if (hit.kind === 'edificio') { const b = sim.buildings.get(hit.id); return b && z < 1.2 ? { kind: 'asentamiento', id: b.set } : hit; } if (hit.kind !== 'tile' || land || regionAt(sim, hit.id)) return hit;
  const i = hit.id, s = sim.sett(sim.w.owner[i]); if (!s) return hit; if (z > 0.6 && s.def.st !== 'ninguna' && s.ring.t.includes(i)) return { kind: 'muro', id: i };
  const d = Math.max(Math.abs((i % sim.w.w) - s.x), Math.abs(((i / sim.w.w) | 0) - s.y)); return d <= Math.max(3, Math.min(9, s.radius * 0.5)) ? { kind: 'asentamiento', id: s.id } : { kind: 'reino', id: s.kingdom };
}

export const TIPS = { more: 'Quedate quieto o apretá Shift para ver más', full: 'Clic: ficha completa' };
export function glanceHtml(g: Glance, deep: boolean): string {
  const l = (r: Row[]) => r.map(([k, v, bad]) => `<div class="kv"><dt>${esc(k)}</dt><dd${bad ? ' class="warn"' : ''}>${bad ? '<b aria-label="Atención">!</b> ' : ''}${esc(v)}</dd></div>`).join('');
  return `<header>${g.pic}<div><b>${esc(g.title)}</b><small>${esc(g.tag)}</small></div></header><dl>${l(g.rows)}</dl>${deep && g.more.length ? `<dl class="deep">${l(g.more)}</dl>` : ''}<footer>${!deep && g.more.length ? `${TIPS.more}. ` : ''}${TIPS.full}.</footer>`;
}

