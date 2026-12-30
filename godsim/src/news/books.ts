import { the as withThe } from '../history/prose';
import { TPY, yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import type { EventType, HistEvent, Kingdom, Person, Settlement } from '../sim/state';
import { levelOf } from './events';

/**
 * Los dos libros de cada ciudad y cada reino: el de sus hechos y el de su gente ilustre.
 * No se guardan: se arman cada vez que se abren con la crónica y las biografías, así que siempre están al día.
 */
export interface Shelf { k: 'mundo' | 'r' | 's'; id: number }
export interface Chapter { title: string; intro: string; events: HistEvent[]; more: number }
export interface Figure { p: Person; score: number; role: string; life: string[]; events: HistEvent[] }

export const shelfOf = (v: string): Shelf => { const [k, id] = v.split(':'); return (k === 'r' || k === 's') && +id ? { k, id: +id } : { k: 'mundo', id: 0 }; };
export const exists = (sim: Sim, b: Shelf): boolean => b.k === 'mundo' || (b.k === 'r' ? !!sim.king(b.id) : sim.setts.has(b.id));
const mine = (b: Shelf, e: HistEvent) => (b.k === 'mundo' ? true : b.k === 'r' ? e.k.includes(b.id) : e.set === b.id);
/** Lo que siempre entra en el libro de un lugar, por chico que sea. */
const ROOT: Partial<Record<EventType, 1>> = { fundacion: 1, reino: 1, coronacion: 1, caida: 1, guerra: 1, extincion: 1 };
const weight = (e: HistEvent) => levelOf(e) * 10 + e.imp * 3 + (ROOT[e.type] ? 12 : 0) + (e.fav ? 30 : 0);
const count = (l: HistEvent[], t: EventType, one: string, many: string) => { const n = l.filter((e) => e.type === t).length; return n ? `${n === 1 ? one : `${n} ${many}`}` : ''; };
const list = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
const years = (a: number, b: number) => (a === b ? `Año ${a}` : `Años ${a} a ${b}`);

function chapter(sim: Sim, title: string, all: HistEvent[], from: number, to: number, stats?: number[][], max = 14): Chapter | null {
  const l = all.filter((e) => e.t >= from && e.t < to); if (!l.length) return null; const top = [...l].sort((a, b) => weight(b) - weight(a) || a.t - b.t).slice(0, max).sort((a, b) => a.t - b.t || a.id - b.id);
  const what = [count(l, 'guerra', 'una guerra', 'guerras'), count(l, 'batalla', 'un combate', 'combates'), count(l, 'ley', 'un cambio de ley', 'cambios de ley'), count(l, 'rebelion', 'un levantamiento', 'levantamientos'), count(l, 'tecnologia', 'un saber nuevo', 'saberes nuevos'), count(l, 'epidemia', 'noticias de una epidemia', 'noticias de epidemias')].filter(Boolean).slice(0, 4), y0 = yearOf(from), y1 = yearOf(Math.min(sim.tick, to - 1));
  const st = stats?.filter((s) => s[0] >= y0 && s[0] <= y1) ?? [], a = st[0]?.[1], b = st.at(-1)?.[1], pop = st.length > 1 && a !== b ? ` La población pasó de ${a} a ${b}.` : ''; return { title, intro: `${what.length ? `Hubo ${list(what)}.` : ''}${pop}`.trim(), events: top, more: l.length - top.length };
}
/** Libro de los hechos, de lo más nuevo a lo más viejo: un reino se cuenta por gobierno; una ciudad, cada veinticinco años. */
export function deeds(sim: Sim, b: Shelf, ok: (e: HistEvent) => boolean): Chapter[] {
  const all = sim.st.events.filter((e) => mine(b, e) && (levelOf(e) >= 2 || ROOT[e.type]) && ok(e)), out: Chapter[] = []; if (!all.length) return out; const first = all[0].t;
  if (b.k === 'r') {
    const k = sim.king(b.id)!, end = k.dead || sim.tick + 1; let at = Math.min(first, k.founded); for (const r of k.rulers) {
      if (r.from > at + 1) { const c = chapter(sim, out.length ? 'Tiempo sin gobierno' : 'Los comienzos', all, at, r.from, k.stats); if (c) out.push(c); }
      const p = sim.anyone(r.id), to = Math.min(end, r.to || end), c = chapter(sim, `El gobierno de ${p ? fullName(p) : 'alguien que la historia olvidó'}. ${years(yearOf(r.from), yearOf(Math.max(r.from, to - 1)))}`, all, Math.max(at, r.from), Math.max(to, r.from + 1), k.stats); if (c) out.push(c); at = Math.max(at, to, r.from + 1);
    }
    const c = chapter(sim, k.dead ? 'El final' : 'Últimos sucesos', all, at, sim.tick + 1, k.stats); if (c) out.push(c); return out.reverse();
  }
  const span = 25, lastY = yearOf(sim.tick); for (let y = Math.floor((yearOf(first) - 1) / span) * span + 1; y <= lastY; y += span) { const c = chapter(sim, years(y, Math.min(lastY, y + span - 1)), all, (y - 1) * TPY, (y - 1 + span) * TPY); if (c) out.push(c); } return out.reverse();
}

const g = (p: Person, m: string, f: string) => (p.sex ? m : f);
/** Lo cotidiano no hace ilustre a nadie: estas entradas quedan fuera de la biografía corta. */
const PLAIN = /^(Nació|Murió|Se unió en matr|Se casó|Tuvo a su|Trabó|Se enemistó|Enviudó|Abrazó|Abandonó su fe|Empezó a trabajar|Alcanzó la mayoría|Recibió una dote|Recibió su primera|Se separó|Pidió prestado|Le quedó una secuela|Se lastimó|Dejó |Se anotó|Quedó bajo la tutela|Fue adoptad|Sobrevivió a|Se estableció|Emigró|Una voluntad|Marchó a la|Vivió la caída|Obtuvo la ciudadanía|Se instaló|Ha visto)/;
const GREAT = /(Fundó|gobierno|Tomó [A-ZÁÉÍÓÚ]|Mató a|Venció|Escribió|estudios|Encabezó|victoria|Impulsó|mando|juez|concejo|Descubrió|derrocad|libertad|Declaró)/;
/** Biografía corta, escrita con lo que de verdad le pasó. */
export function biography(sim: Sim, p: Person, role = ''): string[] {
  const born = p.bio.find((b) => b.s.startsWith('Nació en '))?.s.match(/^Nació en (.+?), /)?.[1], ma = sim.anyone(p.mother), pa = sim.anyone(p.father), age = Math.floor(((p.dead || sim.tick) - p.born) / TPY), out: string[] = [];
  let a = p.born >= 0 ? `Nació en el año ${yearOf(p.born)}${born ? ` en ${born}` : ''}` : 'Nació antes de que empezara esta historia'; if (ma || pa) a += `, ${g(p, 'hijo', 'hija')} de ${list([ma, pa].filter((q): q is Person => !!q).map(fullName))}`; a += '.'; if (role) a += ` ${role}`; else if (p.job !== 'ninguno') a += ` Se ganó la vida como ${p.job.replace(/_/g, ' ')}.`; out.push(a);
  const l = p.bio.filter((b) => !PLAIN.test(b.s) && b.s !== role), seen = new Set<string>(), pick = l.map((b, i) => ({ b, v: (GREAT.test(b.s) ? 10 : 0) + i / l.length })).sort((x, y) => y.v - x.v).filter(({ b }) => { const k = b.s.slice(0, 14); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 4).sort((x, y) => x.b.t - y.b.t); if (pick.length) out.push(pick.map(({ b }) => `En el año ${yearOf(b.t)}: ${b.s}`).join(' '));
  const wed = sim.anyone(p.spouse) ?? sim.anyone(p.children.map((c) => sim.anyone(c)).map((c) => (c ? (c.mother === p.id ? c.father : c.mother) : 0)).find(Boolean) ?? 0), kids = p.children.length, home = wed || kids ? `Formó familia${wed ? ` con ${fullName(wed)}` : ''}${kids ? ` y tuvo ${kids === 1 ? 'un descendiente' : `${kids} descendientes`}` : ''}. ` : '';
  out.push(`${home}${p.kills > 2 ? `Dio muerte a ${p.kills} enemigos. ` : ''}${p.dead ? `Murió en el año ${yearOf(p.dead)}, a los ${age} años${p.cause ? `. Causa: ${p.cause}` : ''}.` : `Hoy tiene ${age} años y sigue con vida.`}`); return out;
}
/** Un reino con cargo lleva artículo; un nombre propio, no. */
const the = (n: string): string => (/^(República|Tribu|Ciudad|Señoría|Democracia|Teocracia|Dictadura|Confederación|Liga|Federación|Oligarquía|Aristocracia|Reino|Imperio|Principado|Sultanato|Califato|Estado|Consejo)/.test(n) ? withThe(n) : n);
const homeKing = (sim: Sim, p: Person): number => sim.setts.get(p.set)?.kingdom ?? 0;
/** Libro de la gente: quienes gobernaron, fundaron, vencieron, enseñaron o dieron más que hablar. */
export function figures(sim: Sim, b: Shelf, ok: (e: HistEvent) => boolean, max = 24): Figure[] {
  const sc = new Map<number, number>(), role = new Map<number, string>(), ev = new Map<number, HistEvent[]>(), add = (id: number, n: number) => { if (id) sc.set(id, (sc.get(id) ?? 0) + n); }, reign = (k: Kingdom) => { const by = new Map<number, [number, number][]>(); for (const r of k.rulers) { const t: [number, number] = [yearOf(r.from), r.to || k.dead ? yearOf(r.to || k.dead) : 0], l = by.get(r.id); if (l) l.push(t); else by.set(r.id, [t]); add(r.id, 40 + Math.min(40, ((t[1] || yearOf(sim.tick)) - t[0]) * 2)); }
    for (const [id, l] of by) { const [y0, y1] = l.at(-1)!, past = l.length > 1 ? `, ${l.length === 2 ? 'dos' : l.length} veces` : ''; if (!role.has(id) || !y1) role.set(id, !y1 ? `Gobierna ${the(k.name)} desde el año ${y0}${l.length > 1 ? '; ya lo había hecho antes' : ''}.` : `Gobernó ${the(k.name)}${past}${y0 === y1 && l.length < 2 ? ` en el año ${y0}` : ` entre los años ${l[0][0]} y ${y1}`}.`); } }, founder = (s: Settlement) => { add(s.founder, 45); if (!role.has(s.founder)) role.set(s.founder, `Fundó ${s.name}.`); };
  const kings = b.k === 'mundo' ? sim.st.kingdoms : b.k === 'r' ? [sim.king(b.id)!] : [], towns = b.k === 's' ? [sim.setts.get(b.id)!] : sim.st.settlements.filter((s) => b.k === 'mundo' || s.kingdom === b.id); for (const k of kings) reign(k); for (const s of towns) founder(s);
  const here = (p: Person) => b.k === 'mundo' || (b.k === 'r' ? homeKing(sim, p) === b.id : p.set === b.id);
  for (const e of sim.st.events) { if (!e.who.length || !mine(b, e) || levelOf(e) < 2 || !ok(e)) continue; for (const id of e.who) { const l = ev.get(id); if (l) l.push(e); else ev.set(id, [e]); } }
  for (const [id, l] of ev) { const p = sim.anyone(id); if (p && (sc.has(id) || here(p))) add(id, Math.min(60, l.reduce((n, e) => n + levelOf(e) * 4, 0))); }
  for (const l of [sim.st.people, sim.st.graves]) for (const p of l) if (p.fame >= 15 && (sc.has(p.id) || here(p))) add(p.id, Math.min(90, p.fame));
  const out: Figure[] = []; for (const [id, score] of [...sc].sort((x, y) => y[1] - x[1] || x[0] - y[0])) { if (out.length >= max || score < 20) break; const p = sim.anyone(id); if (!p) continue; const r = role.get(id) ?? ''; out.push({ p, score, role: r, life: biography(sim, p, r), events: (ev.get(id) ?? []).sort((x, y) => weight(y) - weight(x)).slice(0, 3).sort((x, y) => x.t - y.t) }); }
  return out;
}
