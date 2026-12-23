import { CITY_LAW, resolveMotion } from '../law/city';
import { INST_NAMES, LAW } from '../law/catalog';
import { CRIMES } from '../law/crime';
import { membersOf } from '../law/institutions';
import { sentence } from '../law/justice';
import { cash, has, hasIn, named, shown } from '../law/legal';
import { NAMES, OPS, RESULT } from '../law/reform';
import type { Bill, BillOp, Case, InstKind } from '../law/types';
import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import { S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { actor, avatar, manual, say } from './me';
import type { Ballot, Motion } from './types';

/** Días que se guarda el lugar de quien juega antes de contar su ausencia. */
export const TERM = 30;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const blank = (sim: Sim, o: Partial<Ballot>): Ballot => ({ id: sim.id(), kind: 'ley', t: sim.tick, due: sim.tick + TERM, ref: 0, body: '', law: '', op: '', p: 0, by: 0, why: '', motion: null, vote: null, speech: false, ...o });

// ------------------------------------------------------------------ leyes del reino
/** ¿Hay que esperar el voto de quien juega en este cuerpo? La primera vez le abre la boleta. */
export function holdVote(sim: Sim, k: Kingdom, b: Bill, i: InstKind): boolean {
  const av = avatar(sim); if (!av) return false; let q = av.ballots.find((x) => x.kind === 'ley' && x.ref === b.id && x.body === i);
  if (!q) {
    if (!membersOf(sim, k, i).some((p) => p.id === av.id)) return false;
    q = blank(sim, { ref: b.id, body: i, law: b.law, op: b.op, p: b.p, by: b.by, why: b.why }); if (b.by === av.id) q.vote = 1; av.ballots.push(q);
    if (q.vote === null) say(sim, i === 'corona' ? `Te traen a la firma: ${OPS[b.op].toLowerCase()} «${LAW[b.law].name}».` : `${cap(NAMES[i] ?? INST_NAMES[i])}: hay que votar «${LAW[b.law].name}».`);
  }
  return q.vote === null && sim.tick < q.due;
}
export const castFor = (sim: Sim, bill: number, body: InstKind): Ballot | null => avatar(sim)?.ballots.find((q) => q.kind === 'ley' && q.ref === bill && q.body === body) ?? null;
/** Cuánto inclina a los demás un discurso de quien juega: depende de su mando y su saber. */
export function swayOf(sim: Sim, q: Ballot | null): number { const p = q?.speech && q.vote ? actor(sim) : undefined; return p ? (q!.vote === 1 ? 1 : -1) * (4 + p.skills[S.LEAD] * 0.16 + p.skills[S.LORE] * 0.05) : 0; }
const mineWas = (q: Ballot): string => (q.vote === null ? 'No llegaste a votar.' : q.vote === 2 ? 'Vetaste.' : q.vote === 1 ? 'Votaste a favor.' : q.vote ? 'Votaste en contra.' : 'Te abstuviste.');
export function closeVote(sim: Sim, _k: Kingdom, b: Bill, i: InstKind, v: { yes: number; no: number; veto: boolean }): void {
  const q = castFor(sim, b.id, i); if (!q) return; drop(sim, q); const d = `la ${RESULT[b.op]} de «${LAW[b.law].name}»`, pl = i === 'magistrados' || i === 'tribunado' ? 'n' : '';
  if (i === 'corona') { say(sim, v.yes > v.no ? `Firmaste ${d}.` : `Rechazaste ${d}.`); return; }
  say(sim, `${cap(NAMES[i] ?? INST_NAMES[i])} ${v.veto ? `veta${pl} ${d}` : i === 'tribunado' ? `dejan pasar ${d}` : `${v.yes > v.no ? 'aprueba' : 'rechaza'}${pl} ${d}, ${v.yes} a ${v.no}`}. ${mineWas(q)}`);
}
const drop = (sim: Sim, q: Ballot) => { const a = sim.st.player; if (a) a.ballots = a.ballots.filter((x) => x !== q); };

// ------------------------------------------------------------------ concejo municipal
/** Guarda la moción hasta que vote quien juega. false si no tiene banca y se puede votar ya. */
export function holdMotion(sim: Sim, s: Settlement, m: Motion): boolean {
  const av = avatar(sim); if (!av || !s.city.council.includes(av.id)) return false; if (av.ballots.some((q) => q.motion?.set === s.id && q.motion.id === m.id)) return true;
  av.ballots.push(blank(sim, { kind: 'concejo', law: m.id, op: m.op, p: m.np, by: m.by, motion: m })); say(sim, `El concejo de ${s.name} debate «${motionName(m)}».`); return true;
}
export const motionName = (m: Motion): string => (CITY_LAW[m.id] ?? LAW[m.id]).name;
/** Mociones ya votadas por quien juega, o que vencieron. */
export function councilVotes(sim: Sim, s: Settlement, k: Kingdom, adults: Person[], comfort: number): void {
  const av = sim.st.player; if (!av?.ballots.length) return;
  for (const q of av.ballots.filter((b) => b.motion?.set === s.id)) {
    const off = av.auto || !s.city.council.includes(av.id); if (!off && q.vote === null && sim.tick < q.due) continue; drop(sim, q);
    const [yes, no] = resolveMotion(sim, s, k, adults, comfort, q.motion!, off ? null : q); if (!off && yes + no) say(sim, `El concejo de ${s.name} ${yes > no ? 'aprueba' : 'rechaza'} la moción sobre «${motionName(q.motion!)}», ${yes} a ${no}. ${mineWas(q)}`);
  }
}

// ------------------------------------------------------------------ juicios
/** Terminada la audiencia, la sentencia la dicta quien juega. */
export function openTrial(sim: Sim, c: Case, k: Kingdom): boolean {
  const av = avatar(sim); if (!av || (c.stage !== 'juicio' && c.stage !== 'apelacion')) return false; const s0 = sim.sett(c.set); if (s0 && hasIn(sim, s0, 'jurado') && !av.ballots.some((q) => q.ref === c.id)) say(sim, 'El jurado te deja la última palabra.');
  if (!av.ballots.some((q) => q.kind === 'juicio' && q.ref === c.id)) { av.ballots.push(blank(sim, { kind: 'juicio', ref: c.id, law: c.crime, by: c.accuser || c.victim, due: sim.tick + TERM })); say(sim, `Escuchaste a las partes. Falta tu sentencia contra ${named(sim, c.suspect)}.`); } return true;
}
const rulingFor = (sim: Sim, q: Ballot): Case | undefined => sim.st.cases.find((c) => c.id === q.ref && (c.stage === 'juicio' || c.stage === 'apelacion'));
function judge(sim: Sim, q: Ballot): void {
  const c = rulingFor(sim, q), p = actor(sim), k = c && sim.king(c.k); drop(sim, q); if (!c || !p || !k) return; const who = named(sim, c.suspect);
  if (q.vote === null) { sentence(sim, c, p, k); say(sim, `La causa contra ${who} se resolvió sin tu palabra.`, false); return; }
  sentence(sim, c, p, k, { guilty: q.vote === 1, bribe: q.vote === 3 }); say(sim, q.vote === 1 ? `Condenaste a ${who}${c.pen.length ? `: ${c.pen.join(', ')}` : c.stage === 'apelacion' ? ', que apela' : ''}.` : q.vote === 3 ? `Absolviste a ${who} y te guardaste su oro. Ojalá nadie investigue.` : `Absolviste a ${who}.`);
}

/** Limpieza diaria: vencen las causas y se caen las boletas que perdieron sentido. */
export function ballotsDay(sim: Sim): void {
  const av = sim.st.player; if (!av?.ballots.length) return; const p = actor(sim), k = p && sim.kingOf(p);
  for (const q of [...av.ballots]) {
    if (q.kind === 'juicio') { if (!rulingFor(sim, q)) drop(sim, q); else if (sim.tick >= q.due) judge(sim, q); }
    else if (q.kind === 'ley' && (!k || !k.legal.bills.some((b) => b.id === q.ref))) drop(sim, q); else if (q.motion && p?.set !== q.motion.set) drop(sim, q);
  }
}
export function vote(sim: Sim, id: number, v: number, speech: boolean): void {
  const av = avatar(sim), q = av?.ballots.find((b) => b.id === id); if (!q || q.vote !== null || !choices(sim, q).some((c) => c.v === v && !c.off)) return;
  q.vote = v; q.speech = speech && q.kind !== 'juicio' && q.body !== 'corona' && !!v && v !== 2; const p = actor(sim); if (q.speech && p) p.fame = Math.min(100, p.fame + 1); if (q.kind === 'juicio') judge(sim, q);
}

// ------------------------------------------------------------------ lo que ve quien vota
export interface Choice { v: number; name: string; note?: string; bad?: boolean; off?: string }
export function choices(sim: Sim, q: Ballot): Choice[] {
  if (q.kind === 'juicio') { const c = rulingFor(sim, q), a = c && sim.person(c.suspect); return [{ v: 1, name: 'Condenar', bad: true }, { v: -1, name: 'Absolver' }, ...(a && cash(a) > 14 ? [{ v: 3, name: 'Absolver por oro', note: 'Es corrupción: si te descubren, el juicio será el tuyo.', bad: true }] : [])]; }
  if (q.body === 'corona') return [{ v: 1, name: 'Firmar' }, { v: -1, name: 'Vetar', bad: true }]; if (q.body === 'tribunado') return [{ v: 1, name: 'Dejar pasar' }, { v: 2, name: 'Vetar', bad: true }];
  const p = actor(sim), k = p && sim.kingOf(p); return [{ v: 1, name: 'A favor' }, { v: -1, name: 'En contra', bad: true }, { v: 0, name: 'Abstenerse' }, ...(q.body === 'magistrados' && k && has(k, 'veto_mag') ? [{ v: 2, name: 'Vetar', bad: true }] : [])];
}
export const canSpeak = (q: Ballot): boolean => q.kind !== 'juicio' && q.body !== 'corona' && q.body !== 'tribunado';
/** Título y explicación de una boleta, en palabras. */
export function explain(sim: Sim, q: Ballot): { title: string; where: string; text: string[] } {
  if (q.kind === 'juicio') {
    const c = rulingFor(sim, q)!; if (!c) return { title: 'Causa cerrada', where: '', text: [] }; const d = CRIMES[c.crime], v = c.ev, say = v >= 80 ? 'Las pruebas son abrumadoras' : v >= 60 ? 'Las pruebas son firmes' : v >= 42 ? 'Las pruebas son discutibles' : 'Las pruebas son muy flojas';
    return { title: `${d.name}: ${named(sim, c.suspect)}`, where: `Sentencia en ${sim.sett(c.set)?.name ?? ''}`, text: [`${c.victim ? `La víctima es ${named(sim, c.victim)}. ` : ''}${c.note ? cap(c.note) + '. ' : ''}Gravedad ${d.sev} de 10.`, `${say} (${Math.round(v)} de 100), con ${c.wit.length} ${c.wit.length === 1 ? 'testigo' : 'testigos'}.`] };
  }
  if (q.motion) { const m = q.motion, d = CITY_LAW[m.id] ?? LAW[m.id], s = sim.sett(m.set), OP = { alta: 'Aprobar', baja: 'Derogar', tasa: 'Cambiar', adoptar: 'Adoptar como fuero', excluir: 'Dejar sin efecto en la ciudad' }; return { title: `${OP[m.op]} «${d.name}»`, where: `Concejo de ${s?.name ?? ''}`, text: [d.desc, `Lo propone ${named(sim, m.by)}.${m.op === 'tasa' && CITY_LAW[m.id].p ? ` Pasaría a ${String(Math.round(m.np * 100) / 100).replace('.', ',')}.` : ''}`] }; }
  const d = LAW[q.law], op = q.op as BillOp, by = sim.anyone(q.by), p = actor(sim), k = p && sim.kingOf(p), cur = k?.legal.laws.find((l) => l.id === q.law);
  return { title: `${OPS[op]} «${d.name}»`, where: q.body ? INST_NAMES[q.body] : '', text: [d.desc, `Lo propone ${by ? (manual(sim, by.id) ? 'tu propia mano' : fullName(by)) : 'el gobierno'}. El motivo: ${q.why}.`, ...(d.p ? [`Valor propuesto: ${shown(d, q.p)}${cur && op === 'reforma' ? `. Hoy es ${shown(d, cur.p)}` : ''}.`] : [])] };
}
