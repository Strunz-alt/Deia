import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { deeds, figures } from '../src/news/books';
import { fromText, toText } from '../src/persistence/serialize';
import { flagOf } from '../src/politics/flag';
import { ringOf } from '../src/politics/ring';
import { kcol } from '../src/render/palette';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { newNewsUi, newsPanel, newsControls } from '../src/ui/news';
import { editView } from '../src/ui/edit';

const run = (sim: Sim, d: number) => { for (let i = 0; i < d; i++) sim.step(); }, all = () => true;

test('cada reino y cada ciudad tienen sus dos libros, ciertos y al día', () => {
  const sim = legalCase('republica', 3), k = sim.livingKings()[0], s = sim.sett(k.capital)!; run(sim, TPY * 3); const b = { k: 'r' as const, id: k.id }, c = { k: 's' as const, id: s.id };
  const d0 = deeds(sim, b, all), f0 = figures(sim, b, all); expect(d0.length).toBeGreaterThan(0); expect(f0.some((f) => f.p.id === k.ruler)).toBe(true);
  for (const ch of d0) for (const e of ch.events) expect(e.k).toContain(k.id); for (const ch of deeds(sim, c, all)) for (const e of ch.events) expect(e.set).toBe(s.id);
  for (const f of [...f0, ...figures(sim, c, all)]) { expect(f.life.join(' ')).not.toMatch(/undefined|NaN|null/); expect(f.life.length).toBeGreaterThan(1); }
  // Un hecho nuevo aparece sin tocar nada.
  const e = sim.log('fundacion', 'Un hecho de prueba.', 5, { k: [k.id], set: s.id }); expect(deeds(sim, b, all)[0].events.some((q) => q.id === e.id)).toBe(true); expect(deeds(sim, c, all)[0].events.some((q) => q.id === e.id)).toBe(true);
  const u = newNewsUi(); u.tab = 'libros'; for (const shelf of ['mundo', `r:${k.id}`, `s:${s.id}`, 's:99999']) for (const book of ['hechos', 'gente', 'nombrados'] as const) { u.shelf = shelf; u.book = book; const h = newsControls(sim, u) + newsPanel(sim, u, () => 'siglos'); expect(h).not.toMatch(/undefined|NaN/); }
}, 60000);

test('color y bandera de un reino se cambian, se validan y se guardan', () => {
  const sim = legalCase('antiguo', 5), k = sim.livingKings()[0], ed = (f: string, v: number | string, i?: string) => { sim.send({ k: 'editar', what: 'reino', id: k.id, f, i, v }); sim.flush(); };
  const was = flagOf(k); ed('color', '#12ab9f'); expect(kcol(k.color)).toBe('#12ab9f'); ed('color', 'rojo'); ed('color', 77); ed('color', -1); expect(kcol(k.color)).toBe('#12ab9f'); ed('flag', 7, 'p'); ed('flag', 99, 'e'); ed('flag', 3, 'zz'); expect(flagOf(k)).toEqual({ ...was, p: 7 });
  const b = fromText(toText(sim)).king(k.id)!; expect(flagOf(b)).toEqual(flagOf(k)); expect(b.color).toBe(k.color); ed('color', 2); expect(k.color).toBe(2); expect(editView(sim, 'reino', k.id)).toContain('Bandera y color');
});

test('la muralla sigue a la frontera cuando la ciudad crece', () => {
  const sim = legalCase('militar', 3); run(sim, 5); const s = sim.livingSetts()[0], far = () => Math.max(...ringOf(sim, s).tiles.map((i) => Math.abs((i % sim.w.w) - s.x))), a = far(); for (let y = s.y - 2; y <= s.y + 2; y++) for (let x = s.x + s.radius; x <= s.x + s.radius + 3; x++) sim.w.owner[sim.idx(x, y)] = s.id; s.reach = s.radius + 4; expect(far()).toBeGreaterThanOrEqual(a); expect(ringOf(sim, s).tiles.length).toBeGreaterThan(10);
});
