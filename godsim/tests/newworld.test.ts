import { describe, expect, it } from 'vitest';
import { FEATURED, FEATURED_SP, isFeatured } from '../src/entities/featured';
import { SPECIES } from '../src/entities/races';
import { CASES } from '../src/sim/cases';
import { genesis } from '../src/sim/genesis';
import { roster, uncanny } from '../src/sim/peopling';
import { catById, homeOf, idsOf } from '../src/ui/catalog';
import { search } from '../src/ui/find';
import { forecastText, NEW_TABS, newWorldHtml, packed, readNewWorld } from '../src/ui/newworld';

const sp = (k: string) => SPECIES.findIndex((s) => s.key === k), ALL = SPECIES.map((_, i) => i);
/** Lo que mandaría la ventana tal como se abre, leído de su propio HTML. */
function asOpened(html: string): FormData {
  const d = new FormData(), at = (t: string, k: string) => t.match(new RegExp(` ${k}="([^"]*)"`))?.[1];
  for (const [t] of html.matchAll(/<input[^>]*>/g)) { const n = at(t, 'name'), k = at(t, 'type'); if (n && (!(k === 'radio' || k === 'checkbox') || / checked/.test(t))) d.append(n, at(t, 'value') ?? 'on'); }
  for (const [, n, o] of html.matchAll(/<select name="(\w+)"[^>]*>(.*?)<\/select>/g)) d.append(n, o.match(/value="([^"]*)" selected/)![1]);
  return d;
}
describe('Mundo nuevo', () => {
  const html = newWorldHtml(true), pane = (id: string) => html.split('data-pane="')[1 + NEW_TABS.findIndex(([t]) => t === id)];
  it('sin tocar nada se crea un mundo con seis pueblos de seis destacadas distintas', () => {
    const o = readNewWorld(asOpened(html)); expect([...o.species].sort((a, b) => a - b)).toEqual([...FEATURED_SP].sort((a, b) => a - b)); expect(o.name && o.god).toBeTruthy(); expect([o.w, o.h, o.popCap, o.how.civs, o.how.band, o.how.spread, o.lone]).toEqual([192, 144, 2200, 6, 40, 'apartadas', false]); expect(o.shape).toBe('continentes');
    for (const seed of [11, 12, 13]) { const l = roster(seed, o.species, o.how); expect(new Set(l).size).toBe(6); expect(l.every(isFeatured)).toBe(true); }
    const sim = genesis({ ...o, seed: 11 }, o.species, o.how); expect(new Set(sim.st.people.map((p) => p.sp)).size).toBe(6); for (let i = 0; i < 120; i++) sim.step(); expect(sim.livingSetts().length).toBeGreaterThan(3);
  }, 30000);
  it('las 45 razas están en Avanzado y cada una se manda una sola vez', () => {
    const named = [...html.matchAll(/name="sp" value="(\d+)"/g)].map((m) => +m[1]), adv = pane('avanzado'), there = [...adv.matchAll(/(?:data-twin|name="sp" value)="(\d+)"/g)].map((m) => +m[1]), byNum = (a: number, b: number) => a - b;
    expect(named.sort(byNum)).toEqual(ALL); expect(there.sort(byNum)).toEqual(ALL); for (const i of ALL) expect(adv).toContain(`name="f${i}"`); expect([...pane('crear').matchAll(/class="rcard"/g)].length).toBe(10);
  });
  it('elegir una raza alcanza: ya no hay un permiso aparte para las sobrenaturales', () => {
    expect(html).not.toContain('uncanny'); const d = asOpened(html); d.delete('sp'); d.set('sp', String(sp('esqueleto'))); d.set('civs', '3'); const o = readNewWorld(d); expect(o.species).toEqual([sp('esqueleto')]); const sim = genesis({ ...o, seed: 5 }, o.species, o.how); expect(sim.st.people.length).toBeGreaterThan(0); expect(sim.st.people.every((p) => p.sp === sp('esqueleto'))).toBe(true);
  });
  it('los botones de grupo prenden y apagan sin tocar lo demás', () => {
    const odd = ALL.filter(uncanny), on = packed('raras', [0, 1]); expect(on).toEqual(expect.arrayContaining([0, 1, ...odd])); expect(packed('raras', on)).toEqual([0, 1]); expect(packed('destacadas', [])).toEqual([...FEATURED_SP]); expect(packed('todas', []).length).toBe(45); expect(packed('ninguna', ALL)).toEqual([]); expect(new Set(packed('azar', [])).size).toBe(8);
  });
  it('dice de antemano qué va a pasar', () => {
    expect(forecastText([...FEATURED_SP], 6)).toMatch(/6 de las 10/); expect(forecastText([], 6)).toMatch(/vacío/); expect(forecastText([0], 0)).toMatch(/vacío/); expect(forecastText([0], 4)).toMatch(/humanos/); expect(forecastText([0, sp('drow')], 2)).toMatch(/drows/);
  });
  it('cada escenario tiene su botón, y nada de la ventana vieja se perdió', () => {
    for (const c of CASES) expect(pane('escenarios')).toContain(`data-act="case" data-id="${c.id}"`); for (const n of ['name', 'seed', 'god', 'shape', 'land', 'warmth', 'cap', 'spread', 'band', 'lone']) expect(pane('avanzado')).toContain(`name="${n}"`); for (const n of ['size', 'civs']) expect(pane('crear')).toContain(`name="${n}"`); expect(html.indexOf('Crear mundo')).toBeLessThan(html.indexOf('data-pane'));
  });
});
describe('razas en la barra', () => {
  const life = catById('vida')!, all = life.subs.find((s) => s.id === 'razas')!;
  it('primero las diez; el resto en «Todas las razas», por familia', () => {
    expect(life.subs[0].tools).toEqual(FEATURED_SP.map((i) => 's' + i)); expect(FEATURED.length).toBe(10); expect(FEATURED_SP).not.toContain(-1); expect(all.sets!.flatMap((q) => q.tools).sort()).toEqual(ALL.map((i) => 's' + i).sort()); expect(idsOf('clasica')).toContain('s0');
    for (const i of ALL) expect(homeOf('s' + i)![1].id).toBe(isFeatured(i) ? 'destacadas' : 'razas');
  });
  it('el buscador encuentra las 45', () => { const sim = genesis({ name: 'a', seed: 1, w: 64, h: 48, shape: 'continentes', land: 0.5, warmth: 0, popCap: 100 }, []); for (const d of SPECIES) expect(search(sim, d.plural).tools.map((t) => t.name)).toContain(d.plural); });
});
