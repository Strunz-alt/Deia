import { TPY } from '../core/calendar';
import { fullName } from '../entities/life';
import { CRIMES } from '../law/crime';
import { remember } from '../mind/memory';
import { mix } from '../news/events';
import type { Sim } from '../sim/sim';
import { P, type HistEvent, type Person, type Settlement } from '../sim/state';
import { believes, hasMe, moodOf, stir, type Mood } from './awe';
import { keep } from './deeds';
import type { Act, Blame, Reading, Tone } from './types';

/**
 * Cómo interpreta la gente lo que pasa. Nadie lee la intención de quien juega: cada ciudad con testigos elige una explicación
 * según su credo, su devoción, su cultura, sus enemigos y lo imposible que haya parecido. Lo natural pasa por el mismo camino.
 */
const TOWNS = 5, MONTHLY = 6;
type Roll = () => number;
const pick = <T>(l: [T, number][], roll: Roll): T | undefined => { const all = l.reduce((n, [, w]) => n + Math.max(0, w), 0); if (!all) return undefined; let v = roll() * all; for (const [q, w] of l) { v -= Math.max(0, w); if (v < 0) return q; } return l.at(-1)?.[0]; };
/** Qué dios de un credo se ocupa de cada cosa. */
const DOMAIN: [RegExp, RegExp][] = [[/sequia|lluvia|fertil|inundacion/, /cosecha|tormenta|lluvia|sol|hogar/], [/fuego|volcan|lava|acido/, /fuego|fragua|volcán|sol/], [/plaga|curacion|resurreccion|vacio|maldicion/, /muerte|antepasados|tumba|sangre/], [/rayo|tornado|meteorito/, /tormenta|viento|cielo|estrellas/], [/tsunami|naufragio/, /mar|mareas|corrientes|profundidades/], [/terremoto|subir|bajar/, /montaña|roca|piedra|túneles/]];

const land = (sim: Sim, a: Act): Settlement | undefined => sim.sett(sim.w.owner[sim.idx(a.x, a.y)]) ?? sim.livingSetts().find((s) => Math.hypot(s.x - a.x, s.y - a.y) < s.radius + 4);
/** Lo que un pueblo se reprocha: sale de su situación de hoy. */
function faults(sim: Sim, a: Act, s: Settlement, crowd: Person[]): [string, number][] {
  const k = sim.king(s.kingdom)!, out: [string, number][] = [['sin que nadie sepa qué hicieron mal', 0.7]], creed = sim.religion(s.religion), st = sim.st;
  for (const id of a.hit) { const p = sim.anyone(id); if (!p?.record) continue; const c = [...st.cases].reverse().find((q) => q.author === id && q.stage === 'cerrado'); out.push([`por lo que hizo ${fullName(p)}, que tenía una condena${c ? ` por ${CRIMES[c.crime].name.toLowerCase()}` : ''}`, 6]); break; }
  const kill = [...st.events].reverse().slice(0, 300).find((e) => e.type === 'asesinato' && e.set === s.id && sim.tick - e.t < 3 * TPY && e.pub !== -1 && e.who.length > 1); if (kill) out.push([`por la muerte de ${kill.nm?.[`p${kill.who[1]}`] ?? 'alguien'}`, 3]);
  const foe = sim.livingKings().find((o) => sim.atWar(o.id, k.id)); if (foe) out.push([`por la guerra contra ${foe.name}`, 2]);
  if (crowd.filter((p) => p.master).length > 2) out.push(['por la gente que la ciudad tiene sin libertad', 1.6]); if (s.hungry > 20) out.push(['por los graneros vacíos mientras otros comen', 1.6]);
  const odd = crowd.filter((p) => p.religion && p.religion !== s.religion).length; if (s.religion && odd > crowd.length * 0.15) out.push(['porque en la ciudad hay quienes rezan a otros', 2]);
  const r = sim.person(k.ruler); if (r && k.legit < 42) out.push([`por culpa de ${fullName(r)}, que gobierna mal`, 2.5]); if (creed?.taboo === 'cazar') out.push(['porque se siguió cazando, que su credo prohíbe', 1.4]); return out;
}
/** Por qué creen merecer algo bueno. */
function merits(sim: Sim, a: Act, s: Settlement, crowd: Person[]): [string, number][] {
  const out: [string, number][] = [['sin que nadie lo hubiera pedido', 0.8]], creed = sim.religion(s.religion); if (s.hungry > 10) out.push(['porque la gente pasaba hambre', 3]); if (a.k === 'lluvia' && sim.st.droughts.some((d) => Math.hypot(d.x - s.x, d.y - s.y) < d.r + 6)) out.push(['porque los campos estaban secos', 4]);
  if (crowd.some((p) => p.sick)) out.push(['porque había enfermos en las casas', 2]); if (sim.tick - s.alarm < TPY) out.push(['porque la ciudad estaba en peligro', 2]); if (creed) out.push([`porque sus fieles ${creed.rite}`, 1.6]);
  const holy = a.hit.map((id) => sim.person(id)).find((p) => p && p.pers[P.PIE] > 65); if (holy) out.push([`por la devoción de ${fullName(holy)}`, 2.4]); return out;
}

/** Las explicaciones posibles en una ciudad, con su peso. */
export function views(sim: Sim, a: Act, s: Settlement, crowd: Person[], mood: Mood): [Blame, number][] {
  const creed = sim.religion(s.religion), mine = hasMe(creed), others = !!creed && creed.gods.some((g) => !g.me), pie = crowd.reduce((n, p) => n + p.pers[P.PIE], 0) / Math.max(1, crowd.length), known = mood.n / Math.max(1, mood.all), k = sim.king(s.kingdom)!;
  const sage = (sim.culture(s.culture)?.values.includes('erudita') ? 1.5 : 1) * (k.techs.filosofia !== undefined ? 1.3 : 1) * (creed?.virtue === 'sabiduría' ? 1.2 : 1), war = sim.livingKings().some((o) => sim.atWar(o.id, k.id)), deep = 0.4 + pie / 90;
  // A quien juega sólo le cargan algo natural si ya lo conocen.
  const me = a.mine ? (0.12 + a.clear * 0.95 + known * 1.6 + (mine ? 1.4 : 0)) * deep * (others && !mine ? 0.5 : 1) : known || mine ? (known * 1.3 + (mine ? 0.9 : 0)) * deep * (others && !mine ? 0.6 : 1) : 0;
  return [['dios', me], ['otro', others ? (0.45 + a.clear * 0.4) * deep * (mine ? 0.3 : 1) : 0], ['gente', a.mood < 0 ? (war ? 0.45 : 0.1) * (/fuego|plaga|bomba|vaciar|maldicion|locura/.test(a.k) ? 1.8 : 0.6) * (1 - a.clear * 0.6) : 0], ['nadie', (1 - a.clear) * Math.max(0.15, 1.25 - pie / 90) * sage]];
}
function reading(sim: Sim, a: Act, s: Settlement, who: Blame, crowd: Person[], mood: Mood, roll: Roll): Reading {
  const creed = sim.religion(s.religion), k = sim.king(s.kingdom)!, site = land(sim, a), foe = site && site.kingdom !== k.id && sim.atWar(site.kingdom, k.id) ? sim.king(site.kingdom) : undefined; let to = '', tone: Tone = '', why = '';
  if (who === 'gente') { const o = sim.livingKings().find((q) => sim.atWar(q.id, k.id)); to = o ? `gente de ${o.name}` : 'alguien que hace magia a escondidas'; why = o ? 'con quien están en guerra' : ''; }
  else if (who !== 'nadie') {
    const gods = creed?.gods.filter((g) => !g.me) ?? [], fit = DOMAIN.find(([q]) => q.test(a.k))?.[1]; to = who === 'dios' ? sim.st.god.name : (gods.find((g) => fit?.test(g.domain)) ?? gods[0])?.name ?? '';
    if (foe) { tone = a.mood < 0 ? 'favor' : 'aviso'; why = a.mood < 0 ? `porque golpea a ${foe.name}, su enemigo` : `porque ayuda a ${foe.name}, su enemigo`; }
    else if (a.mood < 0) { const trial = creed?.view === 'oculto' || creed?.view === 'protector' || (mood.n > 0 && mood.l > mood.m + 15); tone = trial && roll() < 0.6 ? 'prueba' : 'castigo'; why = tone === 'prueba' ? 'para ver quién se mantiene firme' : pick(faults(sim, a, s, crowd), roll)!; }
    else if (a.mood > 0) { tone = 'favor'; why = pick(merits(sim, a, s, crowd), roll)!; } else { tone = 'aviso'; why = 'aunque nadie sabe de qué'; }
  }
  return { s: s.id, sn: s.name, r: s.religion, who, to, k: tone, why, n: 0 };
}
/** Quien se lo atribuye a quien juega cambia lo que siente. */
function feel(sim: Sim, p: Person, a: Act, tone: Tone): void {
  const w = (0.6 + p.pers[P.PIE] / 125) * (a.mine ? 1 : 0.5) * (a.hit.includes(p.id) ? 1.5 : 1), f = (12 + a.clear * 26) * w, hurt = a.hit.includes(p.id) && tone !== 'favor';
  const [l, m] = tone === 'favor' ? [18 + a.clear * 14, 3] : tone === 'castigo' ? [hurt ? -14 : -5, 20 + a.clear * 14] : tone === 'prueba' ? [3, 10] : [2, 8]; stir(p, sim.tick, a.id, 0, f, l * w, m * w);
}
/** Interpreta un acto o un hecho natural. */
export function interpret(sim: Sim, a: Act): void {
  a.done = true; const by = new Map<number, Person[]>(); if (a.mine) for (const id of a.eyes) { const p = sim.person(id); if (!p || p.dead || sim.age(p) < 6) continue; const l = by.get(p.set); if (l) l.push(p); else by.set(p.set, [p]); } else for (const id of a.eyes) by.set(id, sim.mem(id).filter((p) => !p.dead && sim.age(p) >= 6)); a.eyes = [];
  const towns = [...by].map(([id, l]) => [sim.sett(id), l] as const).filter((q): q is [Settlement, Person[]] => !!q[0] && q[1].length > 1).sort((u, v) => v[1].length - u[1].length || u[0].id - v[0].id).slice(0, TOWNS); if (!a.mine) a.saw = towns.reduce((n, [, l]) => n + l.length, 0);
  for (const [s, l] of towns) {
    const mood = moodOf(sim.mem(s.id)), real = a.mine || mood.f > 0 || l.some((p) => hasMe(sim.religion(p.religion))); let i = 0;
    // Si no puede cambiarle nada a nadie, es puro relato: no gasta azar del mundo.
    const roll: Roll = real ? () => sim.rng.next() : () => mix(a.ev, s.id, ++i), opts = views(sim, a, s, l, mood), one = pick(opts, roll) ?? 'nadie', rest = opts.filter(([q, w]) => q !== one && w > 0), two = l.length > 5 && rest.length ? pick(rest, roll) : undefined;
    const main = reading(sim, a, s, one, l, mood, roll), alt = two && reading(sim, a, s, two, l, mood, roll), split = alt ? Math.min(0.45, 0.5 * opts.find(([q]) => q === two)![1] / opts.reduce((n, [, w]) => n + w, 0) + 0.1) : 0;
    if (!real) { alt && (alt.n = Math.round(l.length * split)); main.n = l.length - (alt?.n ?? 0); }
    else for (const p of l) {
      let r = alt && roll() < split ? alt : main; if (believes(p) && alt?.who === 'dios' && p.awe!.f > 50) r = alt; r.n++;
      if (r.who === 'dios') feel(sim, p, a, r.k); else if (r.who === 'otro' && p.awe && !believes(p)) stir(p, sim.tick, 0, p.awe.s, -4, 0, 0);
    }
    if (a.mine && a.mood > 0 && a.clear >= 0.7 && main.who !== 'nadie') for (const p of [...l].sort((u, v) => v.pers[P.PIE] - u.pers[P.PIE] || u.id - v.id).slice(0, 3)) if (!p.mem.some((q) => q.k === 'milagro' && sim.tick - q.t < TPY)) remember(sim, p, 'milagro', { s: 'vio algo que nadie supo explicar', set: s });
    if (main.n) a.reads.push(main); if (alt?.n) a.reads.push(alt);
  }
}
/** Hechos naturales que piden una explicación. */
const KIND: [RegExp, string, string, number][] = [[/sequía/i, 'sequia', 'Sequía', -1], [/volcán/i, 'volcan', 'Volcán', -1], [/Se hunde/, 'naufragio', 'Naufragio', -1], [/^Estalla/, 'plaga', 'Epidemia', -1], [/se recupera/, 'fertil', 'Tierra recuperada', 1], [/empobrecen/, 'sequia', 'Tierra agotada', -1], [/inviernos|era más fría/, 'frio', 'Años de frío', -1], [/hielos|era más cálida/, 'calor', 'Años de calor', 1]];
function nature(sim: Sim): void {
  const g = sim.st.god, l = sim.st.events, fresh: HistEvent[] = []; for (let i = l.length - 1; i >= 0 && l[i].id > g.upto; i--) fresh.push(l[i]); if (l.length) g.upto = Math.max(g.upto, l.at(-1)!.id); let n = 0;
  for (const e of fresh.reverse()) {
    if ((e.type !== 'catastrofe' && !(e.type === 'epidemia' && /^Estalla/.test(e.s))) || g.acts.some((a) => a.ev === e.id) || n >= MONTHLY) continue; const q = KIND.find(([re]) => re.test(e.s)); if (!q) continue;
    const reach = q[1] === 'sequia' || q[1] === 'volcan' ? 18 : 6, at = sim.livingSetts().filter((s) => s.id === e.set || (e.x >= 0 ? Math.hypot(s.x - e.x, s.y - e.y) < reach : true)).sort((a, b) => b.pop - a.pop || a.id - b.id).slice(0, TOWNS); if (!at.length) continue; n++;
    keep(sim, { id: -e.id, t: e.t, k: q[1], name: q[2], mine: false, mood: q[3], clear: 0.25, x: e.x >= 0 ? e.x : at[0].x, y: e.y >= 0 ? e.y : at[0].y, r: 0, ev: e.id, hit: [...e.who].slice(0, 8), n: 0, dead: 0, saw: 0, eyes: at.map((s) => s.id), done: false, reads: [] });
  }
}
/** Una vez por mes: se habla de lo que pasó. */
export function godMonth(sim: Sim): void { nature(sim); for (const a of [...sim.st.god.acts]) if (!a.done) interpret(sim, a); }

const TONE: Record<Tone, string> = { favor: 'un favor de', castigo: 'un castigo de', prueba: 'una prueba de', aviso: 'un aviso de', '': 'obra de' };
/** «34 creen que fue un castigo de Aldara por la guerra contra…» */
export const saying = (r: Reading): string => { const n = `${r.n} ${r.n === 1 ? 'cree' : 'creen'} que fue `; return n + (r.who === 'nadie' ? 'cosa del azar' : r.who === 'gente' ? `obra de ${r.to}${r.why ? `, ${r.why}` : ''}` : `${TONE[r.k]} ${r.to}${r.why ? (/^(por|sin|para)/.test(r.why) ? ` ${r.why}` : `, ${r.why}`) : ''}`); };
/** ¿Acertaron? Sólo quien juega puede saberlo. */
export const right = (a: Act, r: Reading): boolean => (a.mine ? r.who === 'dios' : r.who === 'nadie');
