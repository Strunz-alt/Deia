import { yearOf, dateText } from '../core/calendar';
import { psy } from '../entities/body';
import { fullName } from '../entities/life';
import { GOALS, goalName, progress, type GoalKind } from '../mind/goals';
import { CAP, MEM, charge, told } from '../mind/memory';
import { IMPLANT, openGoals, type MindOp } from '../mind/orders';
import type { Sim } from '../sim/sim';
import type { Memory, Person, Settlement } from '../sim/state';
import { more } from './fold';
import { bar, esc, row, sec } from './html';
import { ico } from './icons';
import { who } from './inspector';

/** Lo que una persona recuerda y lo que busca. Sólo lee el estado: los cambios salen como órdenes `mente`. */
const mute = (s: string) => `<p class="mute">${s}</p>`, cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const act = (op: MindOp, id: number, text: string, icon: string, n?: number, tip = '') => `<button data-act="mente" data-id="${id}" data-op="${op}"${n === undefined ? '' : ` data-n="${n}"`}${tip ? ` title="${esc(tip)}"` : ''}>${ico(icon)}${esc(text)}</button>`;
const pick = (d: string, id: number, label: string, l: [string | number, string][]) => (l.length ? `<label class="kv"><dt>${esc(label)}</dt><dd><select data-mente="${d}" data-id="${id}" aria-label="${esc(label)}"><option value="">Elegir</option>${l.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></dd></label>` : '');
/** Qué siente al recordarlo, en palabras. */
export const feeling = (m: Memory): string => { const v = charge(m); return v < -60 ? 'le quema como el primer día' : v < -35 ? 'le duele' : v < -12 ? 'le pesa' : v < 12 ? 'lo recuerda sin emoción' : v < 35 ? 'le gusta recordarlo' : 'le llena de orgullo o de cariño'; };
const tone = (m: Memory): string => { const v = charge(m); return v < -12 ? 'bad' : v > 12 ? 'good' : ''; };
function entry(sim: Sim, p: Person, m: Memory, i: number, edit: boolean): string {
  const own = m.o === p.id, links = [m.a, m.b].filter((id, n, l) => id && id !== p.id && l.indexOf(id) === n && sim.anyone(id)).map((id) => who(sim, id)).join(', ');
  return `<details class="fold mem ${tone(m)}" data-key="mem-${m.k}-${m.t}-${m.b || m.a}"><summary>${esc(told(m, own))}<span>${yearOf(m.t) > 0 ? yearOf(m.t) : ''}</span></summary>${bar('Peso', m.w)}<p class="does">${cap(feeling(m))}.${own ? '' : ` Se lo contó ${esc(m.via)}${m.g > 1 ? `, y antes pasó por ${m.g - 1 === 1 ? 'otra persona' : `otras ${m.g - 1} personas`}` : ''}.`}</p>${links ? `<dl>${row('Quiénes', links)}</dl>` : ''}${edit ? `<div class="acts">${act('olvidar', p.id, 'Olvidar', 'borrar', i)}${m.a && m.e < 0 ? act('perdonar', p.id, 'Perdonar', 'paz', i) : ''}</div>` : ''}</details>`;
}
const grown = (sim: Sim, p: Person): boolean => !p.dead && sim.adult(p);
/** Lo que busca hoy y lo que buscó antes. */
export function goalBox(sim: Sim, p: Person): string {
  const g = p.goal, past = p.aims.length ? `<ol class="bio">${[...p.aims].reverse().map((a) => `<li><time>${yearOf(a.e)}</time>${esc(cap(a.s))}: ${a.ok ? 'lo logró' : 'no llegó'}${a.how === 'lo consiguió' ? '' : `, ${esc(a.how)}`}.</li>`).join('')}</ol>` : ''; if (!g && !past && !grown(sim, p)) return '';
  return `${g ? `<p class="goal">${ico(GOALS[g.k].icon)}<b>${esc(cap(goalName(g)))}</b></p>${bar('Avance', progress(sim, p) * 100)}<p class="does">${esc(cap(g.why))}. ${esc(GOALS[g.k].how)}</p><dl>${row('Desde', dateText(g.t))}${g.k === 'venganza' ? row('Busca a', who(sim, g.a)) : ''}</dl><div class="acts">${act('soltar', p.id, 'Quitarle esa idea', 'borrar')}</div>` : mute(p.dead ? 'Ya no persigue nada.' : 'Hoy vive al día: nada le importa tanto como para proponérselo.')}${more('metas', `Metas anteriores (${p.aims.length})`, past)}`;
}
/** Lo que vivió y lo que le contaron, empezando por lo que más pesa. */
export function memoryBox(sim: Sim, p: Person): string {
  const order = p.mem.map((m, i) => [m, i] as const).sort((a, b) => b[0].w - a[0].w), own = order.filter(([m]) => m.o === p.id), heard = order.filter(([m]) => m.o !== p.id), l = (q: typeof order) => q.map(([m, i]) => entry(sim, p, m, i, !p.dead)).join('');
  return `${l(own) || mute(p.dead ? 'Nadie sabe qué recordaba.' : 'Todavía no le pasó nada que valga la pena recordar.')}${sec('Lo que le contaron', l(heard))}${p.dead ? '' : mute(`Guarda hasta ${CAP} recuerdos. ${psy(p, 'compasion') > 56 ? 'Con los años tiende a perdonar.' : psy(p, 'orgullo') > 60 ? 'Le cuesta soltar un agravio.' : 'El tiempo le va gastando los más leves.'}`)}`;
}
/** Lo último de peso que vivió. */
export const lastBig = (p: Person): Memory | undefined => p.mem.filter((m) => m.o === p.id && m.w >= 30).sort((a, b) => b.t - a.t)[0];
/** Lo que se le puede poner en la cabeza: una meta, una venganza, un recuerdo. */
export function implantBox(sim: Sim, p: Person): string {
  if (!grown(sim, p)) return ''; const known = [...new Set([p.spouse, p.mother, p.father, ...p.children, ...p.rel.map((r) => r.id)])].map((id) => sim.person(id)).filter((q): q is Person => !!q && !q.dead && q !== p).slice(0, 24), names = known.map((q) => [q.id, fullName(q)] as [number, string]), young = known.filter((q) => sim.age(q) >= 5 && q.set === p.set).map((q) => [q.id, fullName(q)] as [number, string]);
  return `${pick('meta', p.id, 'Darle una meta', openGoals(sim, p).filter((k) => k !== p.goal?.k).map((k) => [k, { volver: 'Volver a su tierra', oficio: 'Dominar su oficio', trono: 'Llegar al trono' }[k as string] ?? cap(GOALS[k as GoalKind].name({ k, t: 0, a: 0, an: '', n: 0, why: '' }))]))}${pick('venganza', p.id, 'Que se vengue de', names)}${p.mem.length ? pick('contar', p.id, 'Que le cuente lo suyo a', young) : ''}${IMPLANT.map((k) => pick(`recordar:${k}`, p.id, `Que recuerde ${{ favor: 'una ayuda', maestro: 'una enseñanza', agravio: 'un agravio', traicion: 'una traición' }[k as string]} de`, names)).join('')}`;
}
/** Lo que una ciudad se cuenta a sí misma. */
export function loreBox(sim: Sim, s: Settlement): string {
  const l = [...s.lore].sort((a, b) => b.w - a.w); if (!l.length) return sec('Lo que cuentan los mayores', mute('El pueblo todavía no tiene una historia que todos conozcan.')); const m = sim.mem(s.id).filter((p) => !p.dead), knows = (q: Memory) => m.filter((p) => p.mem.some((o) => o.k === q.k && ((o.o === q.o && o.t === q.t) || (!q.o && o.kg === q.kg && o.pl === q.pl)))).length;
  return sec('Lo que cuentan los mayores', l.map((q) => `<div class="kv"><dt>${MEM[q.k].name}</dt><dd>${esc(told(q, false))} <span class="mute">${yearOf(q.t) > 0 ? `Año ${yearOf(q.t)}. ` : ''}${q.via ? `Está en ${esc(q.via)}. ` : ''}${knows(q)} de ${m.length} lo saben.</span></dd></div>`).join(''));
}
