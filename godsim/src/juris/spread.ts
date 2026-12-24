import { TPY } from '../core/calendar';
import { nearestBuilding } from '../economy/buildings';
import { fullName } from '../entities/life';
import { LAW } from '../law/catalog';
import { doctrine } from '../law/thought';
import { note as cityNote } from '../law/city';
import type { Case, Code } from '../law/types';
import { GOVS, setGov } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { S, type Government, type Kingdom, type Person, type Settlement } from '../sim/state';
import { CONCEPT, CONCEPTS, knows } from './concepts';
import { causes, ceiling, influenceOf, learn, mindMonth, mindYear, note, upheaval } from './mind';
import { benchMonth } from './schools';
import type { Origin } from './types';
import { carry, codeBooks, shelf, worksIn } from './works';

/** Cómo viajan las ideas, qué dejan las sentencias, quién pierde con un código y cuándo una doctrina derriba un gobierno. */
/** Un reino se encuentra con una idea ajena: la adopta, la adapta o la rechaza. */
export function receive(sim: Sim, k: Kingdom, from: Kingdom | undefined, id: string, v: number, how: Origin, via: string, by = 0): boolean {
  const { rng } = sim, m = k.legal.mind; if (m.inf.some((i) => i.id === id && sim.tick - i.t < TPY * 8) || knows(k, id) * 100 >= Math.min(v, ceiling(sim, k, id) - 12)) return false; const op = (from && k.rel[from.id]?.op) ?? 0, kin = from && sim.sett(from.capital)?.culture === sim.sett(k.capital)?.culture;
  const need = m.need[id] ?? 0, ok = 0.35 + need / 90 + (how === 'libro' ? 0.2 : 0) + (kin ? 0.15 : 0) + op / 300 - (k.gov === 'teocracia' && ['derechos', 'limite', 'natural'].includes(id) ? 0.4 : 0) - (k.gov === 'dictadura' && ['derechos', 'limite', 'garantias'].includes(id) ? 0.35 : 0) - Math.max(0, doctrine(k, 'custom')) * 0.2, d = CONCEPT[id], src = from ? ` de ${from.name}` : '';
  if (!rng.chance(Math.max(0.05, ok))) { influenceOf(k, { t: sim.tick, from: from?.id ?? 0, id, how, res: 'rechazada' }); note(sim, k, 'influencia', `${k.name} conoce «${d.name}» ${via}, pero no lo acepta: ${need < 15 ? 'nadie ve para qué sirve' : 'choca con sus propias ideas'}.`); return false; }
  const res = kin || rng.chance(0.4) ? 'adoptada' : 'adaptada'; learn(sim, k, id, Math.min(ceiling(sim, k, id), v * (res === 'adaptada' ? 0.45 : 0.6)), how, by, from?.id ?? 0); influenceOf(k, { t: sim.tick, from: from?.id ?? 0, id, how, res }); note(sim, k, 'influencia', `${k.name} ${res === 'adoptada' ? 'toma' : 'adapta a su modo'} «${d.name}»${src} ${via}.`, 2); return true;
}
function trade(sim: Sim, k: Kingdom): void {
  const { rng, st } = sim; if (!rng.chance(0.12)) return; const l = st.routes.filter((r) => sim.tick - r.last < 120).map((r) => [sim.sett(r.a), sim.sett(r.b)] as const).filter(([a, b]) => a && b && a.kingdom !== b.kingdom && (a.kingdom === k.id || b.kingdom === k.id)); if (!l.length) return; const [a, b] = rng.pick(l), o = a!.kingdom === k.id ? b! : a!, me = o === a ? b! : a!, f = sim.king(o.kingdom); if (!f || sim.atWar(f.id, k.id)) return;
  const c = f.legal.mind.con.filter((q) => q.v > 30 && knows(k, q.id) * 100 < q.v * 0.4 && CONCEPT[q.id].req.every((r) => knows(k, r) >= 0.12)).sort((x, y) => y.v + (k.legal.mind.need[y.id] ?? 0) - x.v - (k.legal.mind.need[x.id] ?? 0) || (x.id < y.id ? -1 : 1))[0]; if (c) receive(sim, k, f, c.id, c.v, 'comercio', `por los mercaderes que van de ${o.name} a ${me.name}`);
}
/** Alguien lee un libro que nadie leía. Así vuelve el derecho de pueblos que ya no existen. */
function reading(sim: Sim, k: Kingdom): void {
  const { rng } = sim; if (!rng.chance(0.09)) return; for (const w of worksIn(sim, k)) { const id = w.con.find((c) => knows(k, c) < 0.08 && CONCEPT[c].req.every((r) => knows(k, r) >= 0.1 || w.con.includes(r))); if (!id) continue; const s = w.at.map((q) => sim.sett(q)).find((q) => q?.kingdom === k.id), p = s && sim.mem(s.id).filter((q) => !q.dead && (q.job === 'jurista' || q.job === 'juez') && q.skills[S.LORE] > 25).sort((a, b) => b.skills[S.LORE] - a.skills[S.LORE])[0]; if (!p) continue; const f = sim.st.kingdoms.find((q) => q.id === w.king); receive(sim, k, f === k ? undefined : f, id, 34, 'libro', `leyendo «${w.t}», de ${w.name}${f?.dead ? `, escrito en un reino que ya no existe` : ''}`, p.id); return; }
}
/** Una conquista mezcla derechos: el vencedor se queda con los libros, aprende de los juristas vencidos y deja una ciudad con normas ajenas. */
export function onTaken(sim: Sim, win: Kingdom, old: Kingdom, s: Settlement): void {
  const cap = sim.sett(win.capital), best = old.legal.mind.con.filter((c) => c.v > 14 && knows(win, c.id) * 100 < c.v * 0.6).sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)).slice(0, 2); for (const c of best) receive(sim, win, old, c.id, c.v, 'conquista', `al conquistar ${s.name}`); if (cap && shelf(sim, cap)) for (const w of sim.st.texts) if (w.at.includes(s.id) && !w.ban.includes(win.id) && sim.rng.chance(0.6)) carry(sim, w, s, cap);
  s.bench ??= 0; if (!win.legal.mind.forums.includes('pueblos') && (s.statute?.length || s.culture !== cap?.culture)) { win.legal.mind.forums = [...win.legal.mind.forums, 'pueblos']; note(sim, win, 'fuero', `${s.name} pasa a ${win.name}${s.statute?.length ? ` y conserva ${s.statute.length} normas propias` : ' con su gente, sus usos y sus jueces'}: hay dos derechos en un mismo reino.`, 2, { set: s.id, type: 'ley' }); }
}
/** Lo que un código terminado deja: a quién desplaza, quién gana y qué libros quedan. La resistencia es de las ciudades cuyas costumbres borra. */
export function onCode(sim: Sim, k: Kingdom, c: Code): void {
  const why = causes(k, c.b), lost: string[] = [], hit: Settlement[] = []; for (const s of sim.livingSetts(k.id)) { let n = 0; for (const u of s.usage) if (LAW[u.id].branch === c.b && u.v > 30 && !c.arts.includes(u.id)) { u.v -= 30; n++; if (!lost.includes(u.id)) lost.push(u.id); } if (s.statute?.some((id) => LAW[id].branch === c.b && !c.arts.includes(id))) { const g = s.statute.filter((id) => LAW[id].branch === c.b && !c.arts.includes(id)); for (const id of g) if (!lost.includes(id)) lost.push(id); s.statute = s.statute.filter((id) => !g.includes(id)); n += g.length * 2; } if (n && s.id !== k.capital) { s.loyalty = Math.max(0, s.loyalty - Math.min(14, 4 + n * 3)); s.unrest = Math.min(100, s.unrest + Math.min(16, 5 + n * 3)); hit.push(s); cityNote(sim, s, `«${c.name}» deja sin efecto costumbres de la ciudad. Hay protestas.`); } }
  let sore = 0; if (c.arts.includes('igualdad')) { for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) if (!p.dead && p.civ === 2) { p.loyal = Math.max(0, p.loyal - 8); sore++; } }
  const who = [hit.length ? `${hit.slice(0, 3).map((s) => s.name).join(', ')} ${hit.length > 1 ? 'resisten' : 'resiste'}: pierde${hit.length > 1 ? 'n' : ''} ${lost.slice(0, 2).map((id) => `«${LAW[id].name}»`).join(' y ')}` : '', sore ? 'la nobleza pierde privilegios' : ''].filter(Boolean).join('; '); note(sim, k, 'codigo', `Rige «${c.name}»${c.ed > 1 ? `, ${c.ed}.ª edición` : ''}, con ${c.arts.length} leyes.${why.length ? ` Se hizo porque ${why.slice(0, 2).join(' y ')}.` : ''}${who ? ` ${who.charAt(0).toUpperCase()}${who.slice(1)}.` : ''}`, hit.length ? 3 : 0, { type: 'ley', who: [c.by] }); codeBooks(sim, k, c);
}
const TOPIC: Record<string, string[]> = { deuda: ['obligacion', 'contrato'], linderos: ['posesion', 'propiedad'], usurpacion: ['propiedad'], falsedad: ['propiedad', 'prueba'], homicidio: ['culpa', 'garantias'], lesiones: ['culpa'], corrupcion: ['funcion', 'responsabilidad'], malversacion: ['funcion'] };
/** Una sentencia bien razonada sobre un tema que la doctrina discute queda como referencia: pesa en las que siguen. */
export function onVerdict(sim: Sim, k: Kingdom, s: Settlement, c: Case, j: Person, guilty: boolean): void {
  const m = k.legal.mind, id = (TOPIC[c.crime] ?? ['prueba']).find((q) => knows(k, q) > 0.1); if (!id || j.skills[S.LORE] < 34 || m.rulings.some((r) => r.con === id && sim.tick - r.t < TPY * 4) || !sim.rng.chance(0.06 + j.skills[S.LORE] / 900)) return; const p = sim.person(c.suspect), d = CONCEPT[id], q = k.legal.prec[c.crime]; learn(sim, k, id, 4, 'propio'); if (q) k.legal.prec = { ...k.legal.prec, [c.crime]: { n: Math.min(60, q.n + 4), g: Math.min(60, q.g + (guilty ? 4 : 0)) } }; j.fame += 3;
  const text = `${fullName(j)} ${guilty ? 'falla en contra de' : 'da la razón a'} ${p ? fullName(p) : 'quien acusaban'} y escribe por qué: ${d.desc.charAt(0).toLowerCase()}${d.desc.slice(1)}`; m.rulings.push({ t: sim.tick, set: s.id, judge: j.id, crime: c.crime, con: id, s: text }); if (m.rulings.length > 30) m.rulings.shift(); note(sim, k, 'sentencia', text, 1, { set: s.id, type: 'justicia', who: [j.id, c.suspect] });
}
/** Una doctrina del poder limitado, un gobierno sin crédito y un reino inestable: así empiezan las revoluciones de juristas. */
function revolution(sim: Sim, k: Kingdom): void {
  const v = upheaval(k); if (v < 0.9 || ['republica', 'democracia', 'confederacion'].includes(k.gov) || sim.tick - (k.reform ?? -9e9) < TPY * 10 || !sim.rng.chance(0.02 + v * 0.02)) return; const to: Government = knows(k, 'representacion') > 0.5 ? 'democracia' : 'republica', old = GOVS[k.gov].label.toLowerCase(), p = sim.person(k.legal.mind.con.find((c) => c.id === 'limite')?.by ?? 0); k.reform = sim.tick; setGov(sim, k, to, `ya nadie acepta un poder sin límites${p ? `, como enseñó ${fullName(p)}` : ''}`); k.legit = Math.min(100, k.legit + 14); note(sim, k, 'revolucion', `La idea de que el poder tiene límites convierte la ${old} de ${k.base} en ${GOVS[to].label.toLowerCase()}.`, 4, { type: 'reino' });
}
/** Reloj mensual de un reino. */

export function realmClock(sim: Sim, k: Kingdom): void { for (const s of sim.livingSetts(k.id)) if (s.bench || s.juris || nearestBuilding(sim, s, 'esc_derecho', s.x, s.y)) benchMonth(sim, s, k); mindMonth(sim, k); trade(sim, k); reading(sim, k); revolution(sim, k); }
export { CONCEPTS, mindYear };
