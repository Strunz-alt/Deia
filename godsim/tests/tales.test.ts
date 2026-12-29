import { expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { hashSeed } from '../src/core/rng';
import { kill } from '../src/entities/life';
import { makeGoal } from '../src/mind/goals';
import { setFav } from '../src/news/favs';
import { fromText, toText } from '../src/persistence/serialize';
import { genesis } from '../src/sim/genesis';
import { valley } from '../src/sim/scenario';
import { VERSION, type Sim } from '../src/sim/sim';
import { GENRES, candidates, talesMonth, taleOrder, worth } from '../src/tales/index';
import { brief, meanwhile, soFar } from '../src/tales/recap';
import { sig } from '../src/tales/tell';
import { CHAPTERS, DONE, OPEN, blankTales, type Tale } from '../src/tales/types';
import { news, recapHtml, talesPanel } from '../src/ui/tales';
import { run } from './helpers';

const world = (seed: string, years: number) => { const sim = genesis({ name: 'x', seed: hashSeed(seed), w: 112, h: 84, shape: 'continentes', land: 0.5, warmth: 0, popCap: 700 }, [0, 1, 2, 3]); run(sim, TPY * years); return sim; };
const open = (seed = 3) => { const sim = valley(90, { seed }); run(sim, 20); return sim; };
const month = (sim: Sim, n = 1) => { for (let i = 0; i < n; i++) { sim.st.tick += 10; talesMonth(sim); } };
/** Dos adultos y una cuenta pendiente. */
function feud(sim: Sim) { const l = sim.st.people.filter((p) => sim.adult(p) && !p.spouse || sim.adult(p)); const [a, b, c] = [l[0], l.find((q) => q.house !== l[0].house || q !== l[0])!, l[5]]; for (const p of sim.st.people) if (p.goal?.k === 'venganza') p.goal = null; a.goal = makeGoal('venganza', sim.tick, b.id, `${b.name} ${b.fam}`, 0, 'por la muerte de Uno'); a.fame = 60; sim.st.tales = blankTales(); setFav(sim, 'persona', a.id, true); sim.st.tales.rest = 1e9; month(sim); sim.st.tales.rest = 0; return { a, b, c }; }
const tale = (sim: Sim, key: string): Tale => { const T = sim.st.tales, f = (t: Tale) => t.key === key; if (!T.open.some(f)) { T.open.length = 0; for (let i = 0; i < 12 && !T.open.some(f); i++) { T.open.length = 0; const c = candidates(sim)[0]; if (!c) break; taleOrder(sim, 'otra', 0); if (!T.open.some(f)) T.skip.push({ key: T.open[0]?.key ?? '', t: sim.tick }); } } return T.open.find(f)!; };

it('una venganza empieza, gira y se cierra con final y epílogo', () => {
  const sim = open(), { a, b } = feud(sim), t = tale(sim, `v${b.id}`); expect(t.k).toBe('venganza'); expect(t.ask).toMatch(/^(¿|Ya|Se cruzan)/); expect(t.cast.map((c) => c.id)).toEqual([a.id, b.id]);
  a.goal!.n = 1; month(sim); expect(t.ch.some((c) => c.p === 1 && /enfrenta/.test(c.s))).toBe(true); const n = t.ch.length; month(sim, 6); expect(t.ch.length).toBe(n);
  kill(sim, b, 'vejez'); month(sim); expect(sim.st.tales.open).not.toContain(t); expect(sim.st.tales.done).toContain(t); expect(t.end).toBe(sim.tick); expect(t.ask).toBe(''); expect(t.ch.some((c) => c.p === 2 && /no llegó a tiempo/.test(c.s))).toBe(true); expect(t.ch.at(-1)!.p).toBe(3);
  month(sim, 12); expect(sim.st.tales.done.filter((q) => q === t)).toHaveLength(1); expect(t.ch.at(-1)!.p).toBe(3);
});
it('si muere quien buscaba, la historia sigue en otra persona', () => {
  const sim = open(), { a, b, c } = feud(sim), t = tale(sim, `v${b.id}`); c.goal = makeGoal('venganza', sim.tick, b.id, `${b.name} ${b.fam}`, 0, 'por la muerte de Uno'); kill(sim, a, 'fiebre'); month(sim); expect(t.end).toBe(0); expect(t.n).toBe(1); expect(t.cast[0].id).toBe(c.id); expect(t.cast.find((q) => q.id === a.id)!.r).toContain('murió');
  c.goal = null; c.aims.push({ k: 'venganza', t: 0, e: sim.tick, ok: false, s: '', how: 'pasaron los años' }); month(sim); expect(t.end).toBeGreaterThan(0); expect(t.ch.find((q) => q.p === 2)!.s).toContain('dejó de buscar');
});
it('un acto de quien juega sobre un protagonista es un giro, con lo que la gente entendió', () => {
  const sim = open(), { b } = feud(sim), t = tale(sim, `v${b.id}`); sim.st.tick = Math.floor(sim.tick / 10) * 10; run(sim, 3); sim.send({ k: 'poder', p: 'curacion', x: Math.round(b.x), y: Math.round(b.y), r: 5 }); sim.flush(); run(sim, 20); const c = t.ch.find((q) => q.mine)!; expect(c).toBeTruthy(); expect(c.s).toMatch(/por voluntad tuya/); expect(c.s).toMatch(/creen que/);
});
it('fijar, descartar y pedir otra', () => {
  const sim = world('tres', 45), T = sim.st.tales; expect(T.open.length).toBeGreaterThan(0); const t = T.open[0]; taleOrder(sim, 'fijar', t.id); expect(t.pin).toBe(true); taleOrder(sim, 'fijar', t.id); taleOrder(sim, 'descartar', t.id); expect(T.open).not.toContain(t); expect(candidates(sim).some((c) => c.s.key === t.key)).toBe(false);
  for (let i = 0; i < 9; i++) taleOrder(sim, 'otra', 0); expect(T.open.length).toBeLessThanOrEqual(OPEN); expect(new Set(T.open.map((q) => q.key)).size).toBe(T.open.length); for (const q of T.open) q.pin = true; const ids = T.open.map((q) => q.id); if (ids.length === OPEN) { taleOrder(sim, 'otra', 0); expect(T.open.map((q) => q.id)).toEqual(ids); }
});
it('los favoritos pesan más y repetir tipo pesa menos', () => { const sim = open(), p = sim.st.people.find((q) => sim.adult(q))!, s = { key: `p${p.id}`, w: 10, who: [['persona', p.id]] as ['persona', number][] }, w = worth(sim, 'vida', s); setFav(sim, 'persona', p.id, true); expect(worth(sim, 'vida', s)).toBeGreaterThan(w + 30); sim.st.tales.open = [{ k: 'vida', cast: [] } as unknown as Tale]; expect(worth(sim, 'vida', s)).toBeLessThan(w + 30); });
it('el narrador no cambia el mundo: con y sin él, los mismos hechos y el mismo azar', () => {
  const a = world('uno', 0), b = world('uno', 0), bare = (s: Sim) => { const o = JSON.parse(toText(s)), st = o.st ?? o; delete st.tales; delete o.journal; return JSON.stringify(o); }; for (let i = 0; i < TPY * 14; i++) { a.step(); b.st.tales = { ...blankTales(), rest: 1e9 }; b.step(); } expect(a.st.tales.n).toBeGreaterThan(1); expect(b.st.tales.n).toBe(0); expect(bare(b)).toBe(bare(a));
  taleOrder(a, 'otra', 0); taleOrder(a, 'fijar', a.st.tales.open[0].id); expect(bare(a)).toBe(bare(b)); run(a, 200); for (let i = 0; i < 200; i++) { b.st.tales = { ...blankTales(), rest: 1e9 }; b.step(); } expect(bare(a)).toBe(bare(b));
}, 90000);
it('sesenta años: varias historias, cierres con epílogo, sin repetir ni pasarse de los límites', () => {
  const sim = world('dos', 60), T = sim.st.tales, all = [...T.done, ...T.open]; expect(T.done.length).toBeGreaterThan(4); expect(new Set(all.map((t) => t.k)).size).toBeGreaterThan(3); expect(T.open.length).toBeGreaterThan(1); expect(T.done.length).toBeLessThanOrEqual(DONE);
  for (const t of all) { expect(t.ch.length).toBeLessThanOrEqual(CHAPTERS + 1); expect(new Set(t.ch.map((c) => c.g)).size).toBe(t.ch.length); expect(t.ch.filter((c) => c.p === 0)).toHaveLength(1); for (const c of t.ch) expect(c.s).not.toMatch(/undefined|NaN|\bde el\b|\ba el\b| {2}| \./); if (t.end) expect(t.ch.some((c) => c.p === 2)).toBe(true); else expect(t.ask).toMatch(/\?$|\?/); expect(GENRES[t.k]).toBeTruthy(); }
  const c = fromText(toText(sim)); run(sim, 90); run(c, 90); expect(toText(c)).toBe(toText(sim));
  const r = soFar(sim); expect(r.points.length).toBeGreaterThanOrEqual(3); expect(r.points.length).toBeLessThanOrEqual(5); expect(r.ask).toContain('?'); const words = [...r.points.map((p) => `${p.b} ${p.s}`), ...r.who.map((w) => `${w.n} ${w.r}`), r.ask].join(' ').split(/\s+/).length; expect(words).toBeLessThan(150);
  const m = meanwhile(sim, sim.tick - TPY * 15); expect(m.when).toMatch(/15 años/); expect(m.points.length).toBeGreaterThanOrEqual(3); expect(m.points.length).toBeLessThanOrEqual(5); expect(recapHtml(sim, m)).toContain('Mientras tanto');
  expect(news(sim)).toBeGreaterThan(0); expect(talesPanel(sim, { tab: 'historias', fresh: {} })).toContain('Contame otra'); sim.send({ k: 'relato', op: 'leer', id: 0 }); sim.flush(); expect(news(sim)).toBe(0);
}, 90000);
it('una partida de la versión 31 abre sin historias inventadas', () => { const o = JSON.parse(toText(open())), st = o.st ?? o; st.version = 31; delete st.tales; const b = fromText(JSON.stringify(o)); expect(b.st.version).toBe(VERSION); expect(b.st.tales.open).toEqual([]); run(b, 30); expect(b.st.tales.open.every((t) => t.from >= b.tick - 30)).toBe(true); });
it('la firma de una frase no mira nombres ni números', () => { expect(sig('Lía va a Puertosol con 12.')).toBe(sig('Oto va a Monteluz con 40.')); expect(brief('Una. Dos. Tres.', 10)).toBe('Una. Dos.'); });
