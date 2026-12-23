import { TPY } from '../core/calendar';
import { fullName, relate } from '../entities/life';
import { BRANCHES, CATALOG, LAW } from '../law/catalog';
import { DELEGABLE, SEAT_NAMES, SEAT_NOTES, localLaws, mayRule, seatOf, setSeat } from '../law/seats';
import type { Branch, Seat } from '../law/types';
import { CITY_LAW, CITY_LAWS, cityFunds, mayAdopt } from '../law/city';
import { factionOf } from '../law/factions';
import { membersOf } from '../law/institutions';
import { allowed, fact, hasIn, shown } from '../law/legal';
import { OPS, politics, propose } from '../law/reform';
import { cityFits } from '../law/tiers';
import type { BillOp } from '../law/types';
import { enlist, general, milLock, military, rankName, troops } from '../politics/command';
import { makePeace, meetKingdoms, power, relOf } from '../politics/diplomacy';
import { startWar } from '../politics/war';
import type { Sim } from '../sim/sim';
import { P, R, S, type Kingdom, type Person } from '../sim/state';
import { motionName } from './ballots';
import { dist, no } from './me';
import { begin } from './still';
import type { Action, Motion, Opt } from './types';

export const rules = (sim: Sim, p: Person): boolean => { const k = sim.kingOf(p); return !!k && k.ruler === p.id; };
/** Con qué derecho puede presentar un proyecto de ley, o ''. */
export function lawmaker(sim: Sim, p: Person): string {
  const k = sim.kingOf(p); if (!k) return ''; if (k.ruler === p.id) return 'corona'; for (const i of k.legal.inst) if (i.k !== 'asamblea' && i.k !== 'corona' && membersOf(sim, k, i.k).some((q) => q.id === p.id)) return i.k; return p.job === 'jurista' ? 'jurista' : k.legal.fac.some((f) => f.leader === p.id) ? 'facción' : '';
}
const seated = (sim: Sim, p: Person): boolean => { const c = sim.sett(p.set)?.city; return !!c && c.council.includes(p.id); };
const mood = (v: number): string => (v > 12 ? 'Caería muy bien.' : v > 3 ? 'Tendría apoyo.' : v > -3 ? 'Dividiría opiniones.' : v > -12 ? 'Tendría resistencia.' : 'Caería muy mal.');
const nudge = (d: [string, number, number, number, number, string], cur: number, up: boolean): number => { const n = Math.max(1, Math.round((d[3] - d[2]) / d[4] / 6)); return Math.max(d[2], Math.min(d[3], Math.round((cur + (up ? 1 : -1) * d[4] * n) * 1000) / 1000)); };

function bills(sim: Sim, p: Person): Opt[] {
  const k = sim.kingOf(p)!, out: Opt[] = [], busy = (id: string) => (k.legal.bills.some((b) => b.law === id) ? 'Ya se discute un proyecto sobre esta ley.' : '');
  for (const l of k.legal.laws) { const d = LAW[l.id], v = politics(k, l.id); if (d.p) for (const up of [true, false]) { const n = nudge(d.p, l.p, up); if (n !== l.p) out.push({ v: `reforma|${l.id}|${n}`, group: 'Leyes vigentes', name: `${up ? 'Subir' : 'Bajar'}: ${d.name}`, note: `${d.p[0]}: de ${shown(d, l.p)} a ${shown(d, n)}. ${mood(up ? v : -v)}`, off: busy(l.id) }); } out.push({ v: `derogacion|${l.id}|0`, group: 'Leyes vigentes', name: `Derogar: ${d.name}`, note: `${d.desc} ${mood(-v)}`, off: busy(l.id) }); }
  for (const d of CATALOG) if (!k.legal.laws.some((l) => l.id === d.id) && allowed(sim, k, d)) out.push({ v: `sancion|${d.id}|${d.p?.[1] ?? 0}`, group: BRANCHES[d.branch], name: d.name, note: `${d.desc} ${mood(politics(k, d.id))}`, off: busy(d.id) });
  return out;
}
function motions(sim: Sim, p: Person): Opt[] {
  const s = sim.sett(p.set)!, k = sim.kingOf(p)!, c = s.city, out: Opt[] = [];
  for (const d of CITY_LAWS) { const o = c.ord.find((q) => q.id === d.id); if (o) { if (d.p) for (const up of [true, false]) { const n = nudge(d.p, o.p, up); if (n !== o.p) out.push({ v: `tasa|${d.id}|${n}`, group: 'Ordenanzas vigentes', name: `${up ? 'Subir' : 'Bajar'}: ${d.name}`, note: d.desc }); } out.push({ v: `baja|${d.id}|0`, group: 'Ordenanzas vigentes', name: `Derogar: ${d.name}`, note: d.desc }); }
    else out.push({ v: `alta|${d.id}|${d.p?.[1] ?? 0}`, group: 'Ordenanzas nuevas', name: d.name, note: d.desc, off: d.slot && c.ord.some((q) => CITY_LAW[q.id].slot === d.slot) ? 'Choca con otra ordenanza vigente.' : !cityFits(sim, s, d.id) ? 'La ciudad no puede llevar más normas de este tipo.' : d.cost && cityFunds(c) < d.cost * s.pop ? 'La ciudad no tiene con qué pagarla.' : '' }); }
  for (const id of localLaws()) { if (!mayRule(k, id, c.auto) || c.fuero[id]) continue; const on = hasIn(sim, s, id), d = LAW[id]; out.push({ v: `${on ? 'excluir' : 'adoptar'}|${id}|${d.p?.[1] ?? 0}`, group: `Derecho propio: ${BRANCHES[d.branch].toLowerCase()}`, name: `${on ? 'Dejar sin efecto' : 'Adoptar'}: ${d.name}`, note: d.desc, off: on || cityFits(sim, s, id) ? (on || mayAdopt(sim, s, k, id) ? '' : 'Choca con una ley que sólo cambia el reino, o falta el saber para aplicarla.') : 'La ciudad no puede llevar más normas de este tipo.' }); }
  return out;
}

// ------------------------------------------------------------------ trato con otros reinos
type Deal = 'guerra' | 'paz' | 'alianza' | 'comercio' | 'romper' | 'tributo' | 'regalo';
const CAUSES: [string, string][] = [['territorio', 'por tierras'], ['recursos', 'por recursos'], ['venganza', 'por viejos agravios'], ['religion', 'por la fe'], ['ambicion', 'por gloria']];
/** Cuánto le conviene al otro aceptar: opinión, miedo y cansancio de guerra. Positivo acepta. */
function wants(sim: Sim, a: Kingdom, b: Kingdom, d: Deal): number {
  const r = relOf(b, a.id), A = power(sim, a), B = Math.max(1, power(sim, b)), me = sim.person(a.ruler), charm = (me?.skills[S.LEAD] ?? 0) * 0.15 + a.legit * 0.05 - r.grudge * 0.4;
  if (d === 'paz') { const w = sim.st.wars.find((q) => !q.end && [...q.a, ...q.d].includes(a.id) && [...q.a, ...q.d].includes(b.id)), win = w ? w.score * (w.a.includes(b.id) ? 1 : -1) : 0; return b.exhaustion * 0.9 - 22 - win * 0.6 + (A / B - 1) * 22 + charm; }
  if (d === 'alianza') return r.op - 38 + charm; if (d === 'comercio') return r.op + 8 + charm; if (d === 'tributo') return (A / B - 1.8) * 40 - Math.max(0, -r.op) * 0.1; return 1;
}
const chance = (v: number): string => (v > 18 ? 'Casi seguro acepta.' : v > 4 ? 'Es probable que acepte.' : v > -8 ? 'Puede ir para cualquier lado.' : 'Difícil que acepte.');
function deals(sim: Sim, p: Person): Opt[] {
  const k = sim.kingOf(p)!, out: Opt[] = [];
  for (const b of sim.livingKings()) { if (b === k) continue; const r = k.rel[b.id]; if (!r?.met) continue; const g = `${b.name} (te ${r.op > 25 ? 'aprecian' : r.op < -25 ? 'detestan' : 'miran con recelo'})`, add = (d: string, name: string, note: string, off = '') => out.push({ v: `${d}|${b.id}`, group: g, name, note, off });
    if (sim.atWar(k.id, b.id)) { add('paz', 'Ofrecer la paz', chance(wants(sim, k, b, 'paz'))); continue; } const tie = k.overlord === b.id || b.overlord === k.id;
    if (!r.trade) add('comercio', 'Proponer un pacto comercial', chance(wants(sim, k, b, 'comercio'))); if (!r.ally && !tie) add('alianza', 'Proponer una alianza', chance(wants(sim, k, b, 'alianza'))); if (r.ally || r.trade) add('romper', 'Romper los acuerdos', 'No lo van a olvidar.');
    add('regalo', 'Mandar un regalo', 'Cuesta 3 de oro del tesoro y mejora el trato.', k.treasury < 3 ? 'El tesoro no alcanza.' : ''); if (!tie && b.tributeTo !== k.id) add('tributo', 'Exigir tributo', chance(wants(sim, k, b, 'tributo')));
    if (!tie) for (const [c, n] of CAUSES) add(`guerra:${c}`, `Declarar la guerra ${n}`, `Tu fuerza es ${(power(sim, k) / Math.max(1, power(sim, b))).toFixed(1).replace('.', ',')} veces la suya.`, r.ally ? 'Son aliados: primero hay que romper la alianza.' : r.truce > sim.tick ? `Hay tregua por ${Math.ceil((r.truce - sim.tick) / TPY)} años más.` : sim.st.off.includes('guerras') ? 'En este mundo no hay guerras.' : ''); }
  return out;
}
function deal(sim: Sim, p: Person, v: string): string {
  const [op, id] = v.split('|'), [d, cause] = op.split(':') as [Deal, string], k = sim.kingOf(p)!, b = sim.king(+id); if (!b || b.dead || b === k) return no('Ese reino ya no existe.'); if (deals(sim, p).find((o) => o.v === v)?.off !== '') return no('Eso ya no se puede.');
  meetKingdoms(sim, k, b); const r = relOf(k, b.id), q = relOf(b, k.id), log = (s: string, i = 3) => { const e = sim.log('tratado', s, i, { k: [k.id, b.id], set: k.capital, who: [p.id] }); for (const x of [k, b]) fact(sim, x, 'gobierno', e.s); }, ok = d === 'regalo' || d === 'romper' || d === 'guerra' || wants(sim, k, b, d) + sim.rng.float(-9, 9) > 0;
  if (d === 'guerra') { const w = startWar(sim, k, b, cause); return w ? `Empieza la ${w.name}.` : no('No se pudo declarar la guerra.'); }
  if (!ok) { r.op = Math.max(-100, r.op - 2); q.op = Math.max(-100, q.op - (d === 'tributo' ? 18 : 3)); if (d === 'tributo') q.grudge += 6; return no(`${b.name} dice que no.`); }
  if (d === 'paz') { const w = sim.st.wars.find((x) => !x.end && ((x.a.includes(k.id) && x.d.includes(b.id)) || (x.d.includes(k.id) && x.a.includes(b.id)))); if (!w) return no('Ya no están en guerra.'); makePeace(sim, w); return `Se firma la paz con ${b.name}.`; }
  if (d === 'romper') { r.ally = q.ally = r.trade = q.trade = false; r.op = Math.min(r.op, 0); q.op = Math.min(q.op, -10); q.grudge += 8; log(`${k.name} rompe sus acuerdos con ${b.name}.`); return `Rompiste los acuerdos con ${b.name}.`; }
  if (d === 'regalo') { k.treasury -= 3; b.treasury += 3; q.op = Math.min(100, q.op + 14); r.op = Math.min(100, r.op + 3); q.grudge = Math.max(0, q.grudge - 5); return `${b.name} agradece el regalo.`; }
  if (d === 'tributo') { b.tributeTo = k.id; b.tributeUntil = sim.tick + TPY * 10; q.grudge += 15; log(`${b.name} acepta pagar tributo a ${k.name} por diez años.`); return `${b.name} pagará tributo diez años.`; }
  r[d === 'alianza' ? 'ally' : 'trade'] = q[d === 'alianza' ? 'ally' : 'trade'] = true; r.op = Math.min(100, r.op + 10); q.op = Math.min(100, q.op + 10); log(`${k.name} y ${b.name} ${d === 'alianza' ? 'sellan una alianza' : 'firman un pacto comercial'}.`); return `${b.name} acepta.`;
}

export const RULE: Action[] = [
  { id: 'proponer', name: 'Proponer una ley', icon: 'normas', desc: 'Elegís qué sancionar, reformar o derogar. Después se vota en los cuerpos que correspondan.', cd: 30, show: (sim, p) => !!lawmaker(sim, p) && !p.army, pick: bills,
    run: (sim, p, a) => { const [op, id, v] = a.v.split('|'), k = sim.kingOf(p)!, who = lawmaker(sim, p); if (!LAW[id] || !who) return no('No podés proponer eso.'); const b = propose(sim, k, { law: id, op: op as BillOp, p: +v || undefined, by: p.id, fac: factionOf(sim, k, p), why: who === 'corona' ? 'así lo quiere quien gobierna' : who === 'jurista' ? 'lo aconseja el estudio del derecho' : `lo impulsa ${fullName(p)}` }); if (!b) return no('Ese proyecto ya no se puede presentar.'); p.fame = Math.min(100, p.fame + 1); return `Presentaste el proyecto: ${OPS[b.op].toLowerCase()} «${LAW[id].name}». Se vota dentro de unos días.`; } },
  { id: 'mocion', name: 'Presentar una moción', icon: 'instituciones', desc: 'Llevás una ordenanza al concejo de tu ciudad. Se vota en la próxima sesión.', cd: 30, show: (sim, p) => !p.army && seated(sim, p), pick: motions,
    run: (sim, p, a) => { const [op, id, v] = a.v.split('|') as [Motion['op'], string, string], s = sim.sett(p.set)!, av = sim.st.player!; if (av.ballots.some((q) => q.motion?.id === id)) return no('Ya se debate una moción sobre eso.'); if (motions(sim, p).find((o) => o.v === a.v)?.off) return no('Esa moción no se puede presentar ahora.'); const m: Motion = { set: s.id, by: p.id, id, op, np: +v }; av.ballots.push({ id: sim.id(), kind: 'concejo', t: sim.tick, due: sim.tick + 30, ref: 0, body: '', law: id, op, p: +v, by: p.id, why: '', motion: m, vote: 1, speech: true }); return `Presentaste la moción sobre «${motionName(m)}».`; } },
  { id: 'competencias', name: 'Repartir competencias', icon: 'ciudades', desc: 'Decidís qué ramas del derecho dicta el reino y cuáles deja a las ciudades. Ceder suma lealtad; quitar borra las normas locales y molesta.', cd: 120, show: rules, pick: (sim, p) => { const k = sim.kingOf(p)!; return DELEGABLE.flatMap((b) => (['reino', 'compartida', 'ciudad'] as Seat[]).map((v) => ({ v: `${b}|${v}`, group: BRANCHES[b], name: SEAT_NAMES[v], note: SEAT_NOTES[v], off: seatOf(k, b) === v ? 'Ya es así.' : '' }))); },
    run: (sim, p, a) => { const [b, v] = a.v.split('|') as [Branch, Seat], k = sim.kingOf(p)!; if (!DELEGABLE.includes(b) || !(v in SEAT_NAMES) || seatOf(k, b) === v) return no('Eso ya es así.'); setSeat(sim, k, b, v, 'reino'); return `El derecho ${BRANCHES[b].toLowerCase()} queda así: ${SEAT_NAMES[v].toLowerCase()}.`; } },
  { id: 'campaña', name: 'Hablarle al pueblo', icon: 'predicar', desc: 'Diez días en la plaza: quien te escuche te va a apreciar más. Así se ganan los cargos y las bancas.', cd: 14, show: (sim, p) => !p.army && sim.adult(p) && !p.master && p.job !== 'sacerdote', run: (sim, p) => { begin(sim, p, 'campaña', 10); return 'Te subís a un cajón y empezás a hablar.'; } },
  { id: 'graneros', name: 'Abrir los graneros', icon: 'pan', desc: 'Repartís comida del depósito: calma el hambre y sube la lealtad.', cd: 60, show: (sim, p) => !p.army && (rules(sim, p) || sim.sett(p.set)?.mayor === p.id), run: (sim, p) => { const s = sim.sett(p.set)!, l = sim.mem(s.id).filter((q) => !q.dead && !q.army && dist(q, s.x, s.y) <= s.radius), cost = l.length * 0.6; if (s.stock[R.FOOD] < cost + 10) return no('El granero no tiene bastante para repartir.'); s.stock[R.FOOD] -= cost; for (const q of l) { q.hunger = Math.max(0, q.hunger - 45); q.happy = Math.min(100, q.happy + 7); q.loyal = Math.min(100, q.loyal + 4); relate(q, p.id, 5); } s.loyalty = Math.min(100, s.loyalty + 5); if (rules(sim, p)) { const k = sim.kingOf(p)!; k.legit = Math.min(100, k.legit + 2); } return `Comen ${l.length} vecinos a tu cuenta. Se gastan ${Math.round(cost)} de grano.`; } },
  { id: 'embajada', name: 'Tratar con otro reino', icon: 'alianza', desc: 'Paz, guerra, alianzas, comercio, regalos y tributos. El otro reino decide si acepta.', cd: 15, show: rules, lock: (sim, p) => (deals(sim, p).length ? '' : 'Tu reino todavía no conoce a ningún otro.'), pick: deals, run: (sim, p, a) => deal(sim, p, a.v) },
  { id: 'general', name: 'Nombrar general', icon: 'general', desc: 'Ponés a alguien al frente de las armas del reino.', cd: 60, show: rules, pick: (sim, p) => { const k = sim.kingOf(p)!, g = general(sim, k); return troops(sim, k).filter((q) => q !== p && !q.army).sort((a, b) => b.skills[S.LEAD] + b.skills[S.COMBAT] + b.rank * 12 - a.skills[S.LEAD] - a.skills[S.COMBAT] - a.rank * 12 || a.id - b.id).slice(0, 12).map((q) => ({ v: String(q.id), name: fullName(q), note: `${rankName(q)[0].toUpperCase()}${rankName(q).slice(1)}. Mando ${q.skills[S.LEAD]}, combate ${q.skills[S.COMBAT]}, lealtad ${Math.round(q.loyal)}, ambición ${q.pers[P.AMB]}.`, off: g === q ? 'Ya es general.' : '' })); }, run: (sim, p, a) => { const q = sim.person(+a.v), k = sim.kingOf(p)!; if (!q || q.dead || q.army || sim.kingOf(q) !== k) return no('No se puede nombrar a esa persona.'); enlist(sim, k, q, 4, `por decisión de ${fullName(p)}`); relate(q, p.id, 25); q.loyal = Math.min(100, q.loyal + 8); return `${fullName(q)} manda ahora las armas del reino.`; } },
  { id: 'paga', name: 'Pagar a la tropa', icon: 'oro', desc: 'Una paga extra del tesoro: la tropa se vuelve más leal y es más difícil un golpe.', cd: 60, show: rules, lock: (sim, p) => { const w = milLock(sim, sim.kingOf(p)!, 'paga'); return w ? `${w[0].toUpperCase()}${w.slice(1)}.` : ''; }, run: (sim, p) => { const k = sim.kingOf(p)!, g = k.treasury; military(sim, k, 'paga'); return g > k.treasury ? `Repartiste ${(g - k.treasury).toFixed(1).replace('.', ',')} de oro entre la tropa.` : no('El tesoro no alcanza para una paga.'); } },
  { id: 'heredero', name: 'Elegir sucesión', icon: 'coronar', desc: 'Decidís quién gobernará cuando falte quien gobierna hoy.', show: rules, pick: (sim, p) => { const k = sim.kingOf(p)!, kids = new Set(sim.st.people.filter((q) => q.father === p.id || q.mother === p.id).map((q) => q.id)); return sim.st.people.filter((q) => !q.dead && q !== p && sim.kingOf(q) === k && !q.master && (kids.has(q.id) || q.fam === p.fam || q.id === p.spouse)).sort((a, b) => Number(kids.has(b.id)) - Number(kids.has(a.id)) || b.skills[S.LEAD] - a.skills[S.LEAD] || a.id - b.id).slice(0, 14).map((q) => ({ v: String(q.id), name: fullName(q), note: `${kids.has(q.id) ? 'De tu sangre' : q.id === p.spouse ? 'Tu pareja' : 'De tu familia'}. ${sim.age(q)} años, mando ${q.skills[S.LEAD]}.`, off: k.legal.heir === q.id ? 'Ya está en la sucesión.' : '' })); }, run: (sim, p, a) => { const q = sim.person(+a.v), k = sim.kingOf(p)!; if (!q || q.dead || sim.kingOf(q) !== k) return no('No se puede elegir a esa persona.'); k.legal.heir = q.id; k.legal.heirFix = 1; relate(q, p.id, 15); fact(sim, k, 'gobierno', `${fullName(p)} deja la sucesión en manos de ${fullName(q)}.`); return `${fullName(q)} te va a suceder.`; } },
  { id: 'indultar', name: 'Indultar', icon: 'liberar', desc: 'Sacás a alguien de la cárcel. Se lo agradece; su víctima, no.', cd: 20, show: rules, pick: (sim, p) => sim.st.people.filter((q) => !q.dead && q !== p && q.jail > sim.tick && sim.kingOf(q) === sim.kingOf(p)).slice(0, 14).map((q) => ({ v: String(q.id), name: fullName(q), note: `Le quedan ${Math.ceil((q.jail - sim.tick) / 10)} meses. Está en ${sim.sett(q.set)?.name ?? 'una celda'}.` })), run: (sim, p, a) => { const q = sim.person(+a.v); if (!q || q.jail <= sim.tick) return no('Esa persona ya está libre.'); q.jail = 0; q.task = null; relate(q, p.id, 40); q.loyal = Math.min(100, q.loyal + 20); return `${fullName(q)} vuelve a la calle.`; } },
];
