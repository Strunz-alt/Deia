import { WAYS, leansTo } from '../culture/defense';
import { FACTION_NAMES } from '../law/catalog';
import { KINDS, RISCO, made } from '../siege/forts';
import { CAUSES, FORT_OPS, MIN_FOLK, SIDE_WHY, START, bestKind, cultFort, fortLock, hired, pending, startLock, want, type FortOp } from '../siege/fortify';
import { patrols, pride, sectors } from '../siege/shelter';
import { mainKind } from '../siege/walls';
import type { Sim } from '../sim/sim';
import { RES, type Kingdom, type Settlement } from '../sim/state';
import { yearOf } from '../core/calendar';
import { cultLink } from './culture';
import { bar, esc, row, sec } from './html';

/** Todo lo que se sabe de las fortificaciones de una ciudad: en qué anda la obra, por qué, a quién cubre y qué le hace a la gente. */
const mute = (t: string) => `<p class="mute">${t}</p>`, cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), signed = (v: number) => (v > 0 ? `+${Math.round(v)}` : `−${Math.abs(Math.round(v))}`);
const moodOf = (v: number): string => (v < 15 ? 'nadie teme' : v < 35 ? 'hay algo de inquietud' : v < 55 ? 'la gente tiene miedo' : v < 75 ? 'mucho miedo' : 'terror');
export function stateOf(sim: Sim, s: Settlement): string {
  const d = s.def, kind = KINDS[mainKind(s) || d.k], left = d.st === 'obra' || d.st === 'pausada' ? pending(sim, s).length + d.works.length : 0, y = yearOf(d.since);
  if (d.st === 'ninguna') return d.why ? `Sin murallas: ${esc(d.why)}.` : 'Nunca tuvo murallas.'; if (d.st === 'abandonada') return s.walls ? `Nadie las cuida desde el año ${y}: ${CAUSES[d.why] ?? esc(d.why)}.` : `Sólo quedan ruinas. Se abandonaron en el año ${y}: ${CAUSES[d.why] ?? esc(d.why)}.`;
  if (d.st === 'sostenida') return `${cap(kind.one)}, terminada y cuidada.`; const what = d.plan ? `un recinto mayor, con ${KINDS[d.k].one}` : KINDS[d.k].one; return d.st === 'pausada' ? `La obra está parada desde el año ${y}: ${esc(d.why)}. ${left} tramos por hacer.` : `Se levanta ${what}: faltan ${left} ${left === 1 ? 'tramo' : 'tramos'}. Motivo: ${esc(d.why)}.`;
}
const btn = (sim: Sim, s: Settlement, op: FortOp): string => { const no = fortLock(sim, s, op); return no ? '' : `<button data-act="muro" data-id="${op}" title="${esc(FORT_OPS[op].desc)}">${FORT_OPS[op].name}</button>`; };
export function fortBox(sim: Sim, s: Settlement, k: Kingdom): string {
  const d = s.def, f = cultFort(sim, s), w = want(sim, s, k), lock = startLock(sim, s), all = s.ring.t.length, r = d.plan ?? s.ring, up = r.k.filter((q) => q > 0).length, moved = [d.priv ? `${d.priv} ${d.priv === 1 ? 'guardia que pagan' : 'guardias que pagan'} las familias ricas` : patrols(s) ? `${patrols(s)} ${patrols(s) === 1 ? 'vecino que patrulla' : 'vecinos que patrullan'} por turno` : ''].filter(Boolean);
  const need = new Map<number, number>(); for (const g of d.works) for (const [q, n] of g.mat) need.set(q, (need.get(q) ?? 0) + n); const main = w.parts.slice(0, 7), sides = w.sides.filter((q) => Math.abs(q[1]) > 0.02), l = all ? sectors(sim, s) : [], petition = sim.tick - d.plea < 240 && d.plea > 0, ops = (Object.keys(FORT_OPS) as FortOp[]).map((op) => btn(sim, s, op)).join('');
  return sec('Fortificaciones', `<p>${stateOf(sim, s)}</p>${d.st === 'obra' || d.st === 'pausada' ? bar('Tramos levantados', up, r.t.length) : ''}${s.wallsMax ? bar('Solidez de lo levantado', Math.round((s.walls / s.wallsMax) * 100), 100, s.walls < s.wallsMax * 0.4) : ''}${d.moat > 0.05 || d.dig ? bar('Foso', Math.round(d.moat * 100)) : ''}
  <dl>${row('Su cultura', `${cultLink(sim, s.culture)}: ${WAYS[f.way].name.toLowerCase()}, ${leansTo(f.v)}`)}${d.st === 'ninguna' && lock ? row('Hoy no puede empezar', esc(lock)) : s.pop <= MIN_FOLK && d.st !== 'ninguna' ? row('No puede ampliarlas', `hacen falta más de ${MIN_FOLK} habitantes`) : ''}${d.works.length ? row('En obra', `${d.works.length} ${d.works.length === 1 ? 'tramo' : 'tramos'}${need.size ? `; falta llevar ${[...need].map(([q, n]) => `${Math.ceil(n)} de ${RES[q].toLowerCase()}`).join(', ')}` : ', con todo el material en el lugar'}`) : ''}${d.st === 'ninguna' && !lock ? row('Si empezara', KINDS[bestKind(sim, s, w.total)].one) : ''}${d.tax > sim.tick ? row('Tributo de murallas', `hasta el año ${yearOf(d.tax)}; paga a ${hired(s)} ${hired(s) === 1 ? 'albañil' : 'albañiles'} de más`) : ''}${d.old.length ? row('Restos de otro recinto', `${d.old.length} tramos${d.keep ? ', que se conservan' : ''}`) : ''}${d.quarry ? row('Las piedras', 'los albañiles las sacan para otras obras') : ''}${d.done && d.st !== 'ninguna' ? row('Terminadas', `año ${yearOf(d.done)}`) : ''}</dl>${ops ? `<div class="acts wrap">${ops}</div>` : ''}`)
    + sec('Por qué sí o por qué no', `<p>${w.total >= START ? 'Hoy le conviene fortificarse.' : 'Hoy no le urge fortificarse.'} Suma ${w.total} y decide a partir de ${START}.</p><dl>${main.map(([t, v]) => row(t, signed(v))).join('')}</dl>${sides.length ? `<details class="fold" data-key="fort-sides"><summary>Qué quiere cada sector<span>${sides.length}</span></summary><dl>${sides.map(([q, v]) => row(FACTION_NAMES[q], `${v > 0 ? 'a favor' : 'en contra'}: ${SIDE_WHY[q] ?? ''}`)).join('')}</dl></details>` : ''}`)
    + (d.st === 'ninguna' && d.fear < 15 ? '' : sec('Cómo lo vive la gente', `${bar('Miedo', d.fear, 100, d.fear > 45)}<p>${cap(moodOf(d.fear))}.${petition ? ' Hay un reclamo de los vecinos para restaurar las murallas.' : ''}</p><dl>${moved.length ? row('Se protegen con', moved.join(', ')) : ''}${row('Recuerdan los muros en pie', `${Math.round(pride(sim, s) * 100)} % de los adultos`)}</dl>`))
    + (l.length ? sec('Barrio por barrio', `<table class="cmp"><thead><tr><th>Lado</th><th>Muro</th><th>En pie</th><th>Viven</th><th>Bienes</th></tr></thead><tbody>${l.filter((q) => q.parts).map((q) => `<tr><td>${q.name}</td><td>${q.kind ? KINDS[q.kind].name.toLowerCase() : q.up ? KINDS[RISCO].name.toLowerCase() : 'nada'}</td><td>${Math.round((q.up / q.parts) * 100)} %</td><td>${q.folk}${q.out ? ` (${q.out} afuera)` : ''}</td><td>${q.wealth.toFixed(1).replace('.', ',')}</td></tr>`).join('')}</tbody></table>${mute('Bienes: oro y grano de cada adulto, en promedio.')}`) : '');
}
/** De qué es un tramo y cómo está. */
export const segText = (k: number): string => (made(k) || k === RISCO ? KINDS[k].name.toLowerCase() : 'sin levantar');
