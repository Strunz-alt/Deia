import { TPY } from '../core/calendar';
import { fullName } from '../entities/life';
import { hasBuilding } from '../economy/buildings';
import { troops } from '../politics/command';
import { relOf } from '../politics/diplomacy';
import { hasTech } from '../politics/tech';
import { has } from '../law/legal';
import type { Sim } from '../sim/sim';
import { P, S, type HistEvent, type Kingdom, type Medium, type MediumKind, type News, type Press, type Settlement } from '../sim/state';
import { catOf, levelOf, mix, nameIn, secret, type Cat } from './events';

/**
 * Quién cuenta las cosas. Cada medio nace donde hay con qué hacerlo, se entera de lo que le llega, elige qué contar,
 * se equivoca según su seriedad y tuerce lo que le conviene. Nunca crea un hecho: sólo publica sobre los registrados.
 */
export const blankPress = (): Press => ({ hush: false, media: [], news: [], read: 0, note: { on: true, min: 2, off: [], gap: 3, stop: false }, eye: -1 });
export interface Trade { name: string; desc: string; every: number; reach: number; cost: number; cats: Cat[] | null; style: string }
export const MEDIA: Record<MediumKind, Trade> = {
  pregon: { name: 'Pregonero', desc: 'Una voz en la plaza. No hace falta saber leer, pero no llega lejos.', every: 20, reach: 12, cost: 0.01, cats: null, style: 'anuncio' },
  boletin: { name: 'Boletín oficial', desc: 'Lo que el gobierno quiere que se sepa, con sello.', every: 30, reach: 80, cost: 0.06, cats: ['politica', 'diplomacia', 'derecho', 'economia', 'militar'], style: 'comunicado' },
  cronica: { name: 'Crónica real', desc: 'La versión de palacio, escrita para que dure.', every: TPY, reach: 60, cost: 0.2, cats: ['politica', 'diplomacia', 'militar', 'cultura', 'religion', 'sociedad'], style: 'reportaje' },
  parte: { name: 'Parte militar', desc: 'Noticias del frente, contadas por el Estado Mayor.', every: 20, reach: 70, cost: 0.05, cats: ['militar'], style: 'cronica_guerra' },
  hoja: { name: 'Hoja religiosa', desc: 'El mundo visto desde el templo.', every: 40, reach: 45, cost: 0.03, cats: ['cultura', 'religion', 'sociedad', 'mundo', 'politica', 'diplomacia'], style: 'breve' },
  gaceta: { name: 'Gaceta comercial', desc: 'Precios, rutas, impuestos y quiebras.', every: 30, reach: 90, cost: 0.05, cats: ['economia', 'politica', 'diplomacia', 'derecho', 'aventura'], style: 'desarrollada' },
  cronista: { name: 'Cronista independiente', desc: 'Una persona que escribe lo que ve y no le debe nada a nadie.', every: 50, reach: 50, cost: 0.02, cats: null, style: 'desarrollada' },
  periodico: { name: 'Periódico', desc: 'Con imprenta: tirada grande, varias plumas y lectores en todo el reino.', every: 10, reach: 140, cost: 0.12, cats: null, style: 'desarrollada' },
  informantes: { name: 'Red de informantes', desc: 'Viajeros y mercaderes que traen lo que se dice en otros reinos.', every: 40, reach: 200, cost: 0.04, cats: null, style: 'rumor' },
};
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v)), alive = (m: Medium) => !m.dead;
const NAMES: Record<MediumKind, string[]> = { pregon: ['La voz de {s}', 'Pregón de {s}'], boletin: ['Boletín de {k}', 'Gaceta oficial de {k}'], cronica: ['Anales de {k}', 'Crónica de palacio de {k}'], parte: ['Partes del ejército de {k}'], hoja: ['Hoja del templo de {s}', 'La lámpara de {s}'], gaceta: ['La Balanza de {s}', 'El Muelle de {s}', 'Gaceta del mercado de {s}'], cronista: ['Cuadernos de {p}', 'Lo que vio {p}'], periodico: ['El Heraldo de {s}', 'El Observador de {s}', 'La Mañana de {s}', 'El Correo de {s}'], informantes: ['Los caminantes de {s}'] };

/** Funda un medio. Sale plata de quien lo sostiene. */
export function found(sim: Sim, kind: MediumKind, s: Settlement, k: Kingdom): Medium | null {
  const st = sim.st.press, adults = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)), used = new Set(st.media.filter(alive).map((m) => m.own)), pen = adults.filter((p) => !used.has(p.id) && p.id !== k.ruler).sort((a, b) => b.skills[S.LORE] - a.skills[S.LORE] || a.id - b.id)[0];
  const crown = kind === 'boletin' || kind === 'cronica' || kind === 'parte', who = kind === 'pregon' ? undefined : crown ? undefined : pen; if (!crown && kind !== 'pregon' && (!who || who.skills[S.LORE] < 25)) return null;
  const id = sim.id(), l = NAMES[kind], name = l[Math.floor(mix(id, s.id) * l.length)].replace('{s}', s.name).replace('{k}', k.base).replace('{p}', who ? fullName(who) : ''), start = crown ? Math.min(2, k.treasury * 0.03) : kind === 'pregon' ? 0.3 : Math.min(who!.gold * 0.3, 2) + 0.4; if (crown) k.treasury -= start; else if (who) who.gold -= Math.min(who.gold * 0.3, 2);
  // Las simpatías de quien escribe salen de cuánto quiere al gobierno.
  const lean = crown ? 85 : kind === 'pregon' ? 30 : clamp((who!.loyal - 50) * 1.6 + (kind === 'cronista' ? -12 : 0), -90, 90), cred = clamp(kind === 'cronista' ? 62 : kind === 'informantes' ? 34 : kind === 'pregon' ? 45 : 50 + (who ? who.skills[S.LORE] * 0.25 : 0) - Math.abs(lean) * 0.1);
  const m: Medium = { id, name, kind, set: s.id, k: k.id, own: who?.id ?? 0, ownT: crown ? 'corona' : kind === 'pregon' ? 'concejo' : kind === 'hoja' ? 'credo' : 'persona', ownN: crown ? k.name : kind === 'pregon' ? `el concejo de ${s.name}` : fullName(who!), cash: start, cred, lean, aud: 0, far: [], gag: 0, born: sim.tick, dead: 0, last: sim.tick, issues: 0, wrong: 0, told: [] };
  if (who) sim.bio(who, `Empezó a publicar «${name}».`); st.media.push(m); if (kind === 'periodico') sim.log('cultura', `${fullName(who!)} funda en ${s.name} un periódico: «${name}».`, 2, { set: s.id, k: [k.id], who: [who!.id], th: `m${id}` }); return m;
}
/** Qué falta para que exista cada medio en un lugar; '' si se puede. */
export function mediumLock(sim: Sim, kind: MediumKind, s: Settlement, k: Kingdom): string {
  const cap = s.id === k.capital, wrote = hasTech(k, 'escritura'); if (kind === 'pregon') return s.pop >= 20 ? '' : 'poca gente'; if (kind === 'informantes') return hasBuilding(sim, s, 'mercado') && Object.values(k.rel).some((r) => r.trade) ? '' : 'sin mercado ni comercio con otros reinos'; if (!wrote) return 'falta la escritura';
  switch (kind) { case 'boletin': return cap && s.pop >= 35 ? '' : 'sólo en la capital'; case 'cronica': return cap && s.pop >= 60 && (k.gov === 'monarquia' || k.gov === 'imperio' || k.gov === 'teocracia') ? '' : 'pide una corte'; case 'parte': return cap && troops(sim, k).length >= 16 ? '' : 'pide un ejército permanente'; case 'hoja': return hasBuilding(sim, s, 'templo') && s.pop >= 45 ? '' : 'pide un templo';
    case 'gaceta': return hasBuilding(sim, s, 'mercado') && hasTech(k, 'matematicas') ? '' : 'pide mercado y matemáticas'; case 'cronista': return hasBuilding(sim, s, 'biblioteca') || hasBuilding(sim, s, 'academia') ? '' : 'pide biblioteca o academia'; case 'periodico': return hasTech(k, 'imprenta') && s.pop >= 90 ? '' : 'pide imprenta y una ciudad grande'; default: return ''; }
}

// ------------------------------------------------------------------ enterarse
/** Días que tarda una noticia en llegar. Con imprenta y mercado hay postas: el doble de rápido. */
const lag = (sim: Sim, m: Medium, e: HistEvent): number => { const s = sim.setts.get(m.set); if (!s || e.x < 0) return 4; return Math.hypot(e.x - s.x, e.y - s.y) / (m.kind === 'periodico' || m.kind === 'gaceta' ? 6 : 3); };
/** ¿Le llega a este medio? Lo propio siempre; lo ajeno, si hay trato entre los reinos y pesa lo suficiente. */
export function hears(sim: Sim, m: Medium, e: HistEvent): boolean {
  if (sim.tick < Math.max(e.t, e.pub ?? 0) + lag(sim, m, e)) return false; const s = sim.setts.get(m.set)!, d = MEDIA[m.kind], far = e.x < 0 ? 0 : Math.hypot(e.x - s.x, e.y - s.y), lv = levelOf(e);
  if (d.cats && !d.cats.includes(catOf(e))) return false; if (e.k.includes(m.k) || !e.k.length) return far <= d.reach * (0.4 + lv * 0.3) || lv >= 3; const k = sim.king(m.k); if (!k || !e.k.some((id) => k.rel[id]?.met)) return false; return lv >= (m.kind === 'informantes' ? 2 : 3) && far <= d.reach;
}

// ------------------------------------------------------------------ contar
/** Rumores sobre algo que nadie probó. Señalan a gente real; que acierten o no, queda anotado aparte. */
function gossip(sim: Sim, m: Medium, e: HistEvent): News['ver'] {
  const r = mix(e.id, m.id, 7), [a, b] = e.who, k = sim.king(e.k[0] || m.k), ruler = k && sim.person(k.ruler), crown = m.ownT === 'corona', who = (id: number) => nameIn(sim, e, 'p', id);
  if (e.type === 'asesinato') { const v = sim.anyone(b), foe = v && sim.st.people.filter((p) => p.id !== a && p.id !== b && p.rel.some((q) => q.id === b && q.v < -30)).sort((p, q) => p.id - q.id)[0];
    if (crown) return { k: 'oficial', s: `La muerte de ${who(b)} se investiga y no hay motivo para desconfiar de nadie.`, ok: false }; if (r < 0.4) return { k: 'rumor', s: `En voz baja se nombra a ${who(a)} por la muerte de ${who(b)}. Nadie se anima a declararlo.`, ok: true };
    if (foe && r < 0.75) return { k: 'rumor', s: `Se dice que ${fullName(foe)} tenía cuentas pendientes con ${who(b)}. No hay pruebas.`, ok: false }; if (ruler && r < 0.88 && ruler.id !== b) return { k: 'rumor', s: `Corre la versión de que la orden de matar a ${who(b)} salió del gobierno.`, ok: false }; return { k: 'rumor', s: `Todos hablan de la muerte de ${who(b)} y nadie sabe quién fue.`, ok: true }; }
  if (crown) return { k: 'propaganda', s: `El gobierno desmiente cualquier división: la tropa es leal a ${ruler ? fullName(ruler) : 'la corona'}.`, ok: false };
  if (r < 0.35) return { k: 'rumor', s: `Se comenta que ${who(a)} se reúne de noche con otros mandos.`, ok: true }; const other = k && troops(sim, k).filter((p) => p.id !== a && p.rank >= 2).sort((p, q) => q.rank - p.rank || p.id - q.id)[0]; if (other && r < 0.65) return { k: 'rumor', s: `Aseguran que ${fullName(other)} prepara algo contra el gobierno.`, ok: false }; return { k: 'rumor', s: `Hay nervios en los cuarteles de ${k?.name ?? 'el reino'}. Nadie da nombres.`, ok: true };
}
/** Cómo tuerce un hecho público según de quién dependa. */
function spin(sim: Sim, m: Medium, e: HistEvent): News['ver'] {
  const k = sim.king(m.k); if (!k || !e.k.includes(m.k) || e.type !== 'rebelion' && !e.num) return undefined; if (e.num) return undefined; const r = mix(e.id, m.id, 3), force = Math.abs(m.lean) / 100;
  if (r > force * 0.8) return undefined; const place = e.set ? nameIn(sim, e, 's', e.set) : k.name; if (m.lean > 40 && !/Golpe|Triunfa|derroca/.test(e.s)) return { k: 'propaganda', s: `Unos pocos revoltosos alteraron el orden en ${place}. El gobierno tiene la situación en sus manos.`, ok: false }; if (m.lean < -40) return { k: 'propaganda', s: `Todo el pueblo de ${place} está en la calle y el gobierno tiembla.`, ok: false }; return undefined;
}
const STYLE = (m: Medium, e: HistEvent, saga: number): string => { const c = catOf(e), r = mix(e.id, m.id, 11), lv = levelOf(e); if (m.kind === 'boletin' || m.kind === 'pregon') return m.kind === 'pregon' ? 'anuncio' : 'comunicado'; if (lv <= 1) return 'breve'; if (Math.abs(m.lean) > 25 && lv >= 3 && r < 0.3 && (c === 'politica' || c === 'derecho' || c === 'economia' || (c === 'militar' && e.k.includes(m.k)))) return 'editorial'; if (e.type === 'muerte' && lv >= 3) return 'biografia'; if (c === 'militar') return 'cronica_guerra'; if (c === 'derecho') return 'cronica_judicial'; if (saga > 3 && r > 0.6) return 'reportaje'; if (c === 'politica') return 'informe'; return lv >= 3 ? 'desarrollada' : 'breve'; };

function write(sim: Sim, m: Medium, e: HistEvent): News {
  const hid = secret(e), slip = mix(e.id, m.id, 5) * 100 > m.cred + 12, own = e.num ? (e.num[0] === m.k ? 1 : e.num[2] === m.k ? 3 : 0) : 0, saga = e.th ? 5 : 0;
  const f = own ? (m.lean > 20 ? Math.round((1 - (m.lean / 100) * 0.55) * 100) / 100 : slip ? 1.5 : 1) : slip && e.num ? 1.4 : 1, ver = hid ? gossip(sim, m, e) : spin(sim, m, e);
  return { id: sim.id(), ev: e.id, med: m.id, t: sim.tick, sty: hid ? (ver!.k === 'rumor' ? 'rumor' : 'comunicado') : STYLE(m, e, saga), f, ...(ver ? { ver } : {}) };
}
/** Saca una edición con lo más importante que llegó desde la última. */
export function issue(sim: Sim, m: Medium): News[] {
  const st = sim.st, d = MEDIA[m.kind], done = new Set<number>(); for (let i = st.press.news.length - 1; i >= 0 && st.press.news[i].t > sim.tick - TPY * 2; i--) if (st.press.news[i].med === m.id) done.add(st.press.news[i].ev); for (const q of m.told) if (q[1] > sim.tick - TPY * 2) done.add(q[0]);
  const from = sim.tick - Math.max(d.every * 2, 60), l: [HistEvent, number][] = []; for (let i = st.events.length - 1; i >= 0; i--) { const e = st.events[i]; if (e.t < from - TPY * 2) break; const when = Math.max(e.t, e.pub ?? 0); if (when < from && !secret(e) || done.has(e.id) || !hears(sim, m, e)) continue;
    if (secret(e)) { if (m.kind === 'parte' || m.kind === 'gaceta' || m.kind === 'cronica' || sim.tick - e.t < 10 || mix(e.id, m.id, sim.tick) > (m.kind === 'informantes' || m.kind === 'pregon' ? 0.35 : 0.18)) continue; } l.push([e, levelOf(e) * 10 + (e.k.includes(m.k) ? 4 : 0) - (sim.tick - when) * 0.03 + (secret(e) ? 3 : 0)]); }
  const out = l.sort((a, b) => b[1] - a[1] || a[0].id - b[0].id).slice(0, m.kind === 'periodico' ? 5 : m.kind === 'cronica' ? 6 : 3).filter(([e]) => levelOf(e) > 1 || m.kind === 'pregon' || m.kind === 'periodico').map(([e]) => write(sim, m, e)); if (st.press.hush) m.told.push(...out.map((n): [number, number, number] => [n.ev, n.t, (n.ver && !n.ver.ok) || n.f !== 1 ? 1 : 0])); else st.press.news.push(...out); if (m.told.length && m.told[0][1] < sim.tick - TPY * 2) m.told = m.told.filter((q) => q[1] > sim.tick - TPY * 2); m.last = sim.tick; if (out.length) m.issues++; return out;
}

// ------------------------------------------------------------------ mensual
/** Mide a los medios contra lo que terminó sabiéndose: mentir cuesta lectores cuando la verdad sale a la luz. */
function judge(sim: Sim, m: Medium, by: Map<number, HistEvent>): void { let bad = 0, n = 0; for (let i = sim.st.press.news.length - 1; i >= 0 && sim.st.press.news[i].t > sim.tick - TPY; i--) { const q = sim.st.press.news[i]; if (q.med !== m.id) continue; const e = by.get(q.ev); if (!e || secret(e)) continue; n++; if ((q.ver && !q.ver.ok) || q.f !== 1) bad++; } for (const [ev, t, no] of m.told) { const e = t > sim.tick - TPY ? by.get(ev) : undefined; if (!e || secret(e)) continue; n++; bad += no; } m.wrong = bad; if (n) m.cred = clamp(m.cred + (0.4 - bad / n) * 1.6, 5, 95); }
const KINDS = Object.keys(MEDIA) as MediumKind[];
export function pressMonth(sim: Sim): void {
  const { rng } = sim, st = sim.st.press, live = st.media.filter(alive);
  for (const s of sim.livingSetts()) { const k = sim.king(s.kingdom); if (!k || (sim.tick / 10 + s.id) % 3 >= 1) continue; const here = live.filter((m) => m.set === s.id); for (const kind of KINDS) { if (here.some((m) => m.kind === kind) || mediumLock(sim, kind, s, k) || !rng.chance(kind === 'pregon' ? 0.25 : 0.05)) continue; const m = found(sim, kind, s, k); if (m) live.push(m); break; } }
  if (!live.length) return; const by = new Map<number, HistEvent>(); for (let i = sim.st.events.length - 1; i >= 0 && sim.st.events[i].t > sim.tick - TPY * 3; i--) by.set(sim.st.events[i].id, sim.st.events[i]);
  const close = (m: Medium, why: string) => { m.dead = sim.tick; if (m.kind === 'periodico' || m.issues > 20) sim.log('cultura', `Deja de salir «${m.name}»: ${why}.`, 2, { set: m.set, k: [m.k], th: `m${m.id}` }); };
  const pull = new Map<number, number>(); for (const m of live) pull.set(m.set, (pull.get(m.set) ?? 0) + m.cred + 10);
  for (const m of live) {
    const s = sim.sett(m.set), k = s && sim.king(s.kingdom), d = MEDIA[m.kind]; if (!s || !k || k.dead) { close(m, 'no queda nadie en su ciudad'); continue; } if (k.id !== m.k) { if (m.ownT === 'corona') { close(m, `la ciudad cambió de manos`); continue; } m.k = k.id; m.lean = clamp(m.lean - 40, -90, 90); }
    if (m.ownT === 'persona' || m.ownT === 'credo') { const p = sim.person(m.own); if (!p || p.dead) { const heir = sim.mem(s.id).filter((q) => !q.dead && sim.adult(q) && q.id !== k.ruler && q.skills[S.LORE] > 30 && !live.some((o) => o.own === q.id)).sort((a, b) => b.skills[S.LORE] - a.skills[S.LORE] || a.id - b.id)[0]; if (!heir || m.kind === 'cronista') { close(m, `murió ${m.ownN}`); continue; } m.own = heir.id; m.ownN = fullName(heir); m.lean = clamp(m.lean * 0.5 + (heir.loyal - 50) * 0.8, -90, 90); sim.bio(heir, `Quedó al frente de «${m.name}».`); } }
    // Compiten por los mismos lectores: gana quien resulta creíble. El reino entero cuenta si el medio llega lejos.
    const crowd = m.kind === 'pregon' || m.kind === 'hoja' ? s.pop : m.kind === 'periodico' || m.ownT === 'corona' ? k.pop * 0.5 : s.pop * 0.6 + k.pop * 0.1; m.aud = Math.round(m.aud + (Math.min(crowd, crowd * ((m.cred + 10) / Math.max(40, pull.get(m.set)!)) * 1.4) - m.aud) * 0.2); m.far = Object.keys(k.rel).map(Number).filter((id) => { const o = sim.king(id), r = relOf(k, id); return !!o && !o.dead && r.met > 0 && (r.trade || m.kind === 'informantes' || m.kind === 'periodico'); });
    const cost = d.cost * (1 + s.pop / 300); if (m.ownT === 'corona') { if (k.treasury < Math.max(0.5, cost)) { m.cash -= cost; } else { k.treasury -= cost; m.cash = Math.min(3, m.cash); } } else m.cash = Math.min(20, m.cash + m.aud * 0.0009 - (m.kind === 'pregon' ? 0 : cost)); if (m.cash < (m.ownT === 'corona' ? -2 : -1)) { close(m, 'no le alcanza la plata'); continue; }
    if (m.gag > sim.tick) continue; const ruler = sim.person(k.ruler); if (m.lean < -35 && ruler && m.kind !== 'pregon' && (k.gov === 'dictadura' || has(k, 'poderes_emerg') || ruler.pers[P.AGR] > 72) && rng.chance(0.03)) { m.gag = sim.tick + TPY; m.cred = clamp(m.cred + 6); k.legal.trust = clamp(k.legal.trust - 1); sim.log('ley', `${fullName(ruler)} hace callar a «${m.name}» por un año.`, 2, { set: m.set, k: [k.id], who: [ruler.id, m.own].filter(Boolean), th: `m${m.id}` }); continue; }
    if (sim.tick % TPY < 10) judge(sim, m, by); if (sim.tick - m.last < d.every) continue; const out = issue(sim, m); if (!out.length) continue;
    // Lo que se lee cambia un poco lo que se piensa de quien gobierna.
    const weight = (m.aud / Math.max(30, k.pop)) * (m.cred / 100); let push = 0; for (const n of out) { const e = by.get(n.ev); if (e && e.k.includes(k.id) && levelOf(e) >= 2) push += m.lean / 100; } k.legit = clamp(k.legit + clamp(push * weight * 0.35, -0.6, 0.6));
  }
  if (st.news.length > 6000) { const keep = new Set(sim.st.events.filter((e) => e.fav || levelOf(e) >= 3).map((e) => e.id)); let drop = st.news.length - 5500; st.news = st.news.filter((n) => drop <= 0 || keep.has(n.ev) || !drop--); if (st.news.length > 9000) st.news = st.news.slice(-8000); }
  if (st.media.length > 300) { const used = new Set(st.news.map((n) => n.med)); st.media = st.media.filter((m) => !m.dead || used.has(m.id)); }
}
/** ¿Lo sabe la gente de un reino? Lo público de su propia tierra, o lo que publicó un medio que llega ahí. */
export const reaches = (m: Medium, k: number): boolean => m.k === k || m.far.includes(k);
