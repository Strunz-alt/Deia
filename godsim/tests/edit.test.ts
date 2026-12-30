import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { hasIn, has } from '../src/law/legal';
import { cityFunds, fallCity } from '../src/law/city';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Command } from '../src/sim/commands';
import { holders, landLock, postLock, publicStock } from '../src/sim/edit';
import type { Sim } from '../src/sim/sim';
import { R, S } from '../src/sim/state';
import { ORE } from '../src/world/world';
import { isWater } from '../src/world/biomes';
import { ARMS, SUITS } from '../src/entities/gear';
import { wardrobe } from '../src/ui/wardrobe';

const big = (sim: Sim) => sim.livingKings().sort((a, b) => b.pop - a.pop)[0], cap = (sim: Sim) => sim.sett(big(sim).capital)!;
const doer = (sim: Sim) => (...l: Command[]) => { for (const c of l) sim.send(c); sim.flush(); };
const free = (sim: Sim, post: Parameters<typeof postLock>[1], at: number, set: number) => sim.mem(set).find((p) => !p.dead && !postLock(sim, post, at, p))!;

test('cada ciudad forma sus instituciones y las usa', () => {
  const sim = legalCase('republica'); for (let i = 0; i < TPY * 4; i++) sim.step(); const l = sim.livingSetts().filter((s) => s.pop >= 30); expect(l.length).toBeGreaterThan(1);
  for (const s of l) {
    const c = s.city; expect(c.council.length).toBeGreaterThanOrEqual(3); expect(s.mayor).toBeGreaterThan(0); expect(c.clerk).toBeGreaterThan(0); expect(c.chief).toBeGreaterThan(0); expect(c.ord.length).toBeGreaterThan(0); expect(c.term).toBeGreaterThan(sim.tick); expect(Object.values(c.inc0).reduce((a, b) => a + b, 0)).toBeGreaterThan(0); expect(cityFunds(c)).toBeGreaterThanOrEqual(0);
    for (const id of [s.mayor, ...c.council, c.clerk, c.chief]) { const p = sim.person(id); if (p) expect(p.set).toBe(s.id); else expect(sim.anyone(id)!.dead).toBeGreaterThan(sim.tick - 30); } // Si murió hace menos de un mes, el cargo todavía no se cubrió.
  }
  expect(new Set(l.map((s) => s.city.ord.map((o) => o.id).sort().join())).size).toBeGreaterThan(1);
});

test('el fuero de una ciudad manda sobre la ley del reino, sólo ahí', () => {
  const sim = legalCase('republica'), k = big(sim), [a, b] = sim.livingSetts(k.id), go = doer(sim), was = has(k, 'quiebra');
  go({ k: 'fuero', s: a.id, id: 'quiebra', on: !was }); expect(hasIn(sim, a, 'quiebra')).toBe(!was); expect(hasIn(sim, b, 'quiebra')).toBe(was); expect(has(k, 'quiebra')).toBe(was);
  go({ k: 'fuero', s: a.id, id: 'quiebra', on: null }); expect(hasIn(sim, a, 'quiebra')).toBe(was); go({ k: 'fuero', s: a.id, id: 't_arancel', on: true }); expect(a.city.fuero.t_arancel).toBeUndefined();
});

test('las ordenanzas se imponen, se pagan y se derogan', () => {
  const sim = legalCase('aldea'), s = cap(sim), go = doer(sim); go({ k: 'editar', what: 'pueblo', id: s.id, f: 'chest', v: 900 }, { k: 'ordenanza', s: s.id, id: 'tasa_vecinal', on: true, p: 99 }, { k: 'ordenanza', s: s.id, id: 'limpieza', on: true });
  expect(s.city.ord.find((o) => o.id === 'tasa_vecinal')!.p).toBeLessThan(5); for (let i = 0; i < 25; i++) sim.step(); expect(s.city.out.limpieza).toBeGreaterThan(0); go({ k: 'ordenanza', s: s.id, id: 'limpieza', on: false }); expect(s.city.ord.some((o) => o.id === 'limpieza')).toBe(false);
});

test('una ciudad conquistada queda intervenida', () => {
  const sim = legalCase('republica'), s = sim.livingSetts()[0]; for (let i = 0; i < TPY; i++) sim.step(); expect(s.city.council.length).toBeGreaterThan(0); const funds = cityFunds(s.city); expect(funds).toBeGreaterThan(0); fallCity(sim, s, big(sim)); expect(s.city.council).toEqual([]); expect(s.city.held).toBeGreaterThan(sim.tick); expect(cityFunds(s.city)).toBeLessThan(funds);
  sim.step(); for (let i = 0; i < 15; i++) sim.step(); expect(s.city.council).toEqual([]);
});

test('una persona se edita dentro de sus límites', () => {
  const sim = legalCase('aldea'); for (let i = 0; i < TPY * 3; i++) sim.step(); /* un padre: a una madre se la puede llevar un parto en los sesenta días que siguen */ const p = sim.st.people.find((q) => sim.adult(q) && q.sex === 1 && q.children.length && !q.army && !q.office && sim.sett(q.set)?.mayor !== q.id && sim.kingOf(q)?.ruler !== q.id)!, go = doer(sim), e = (f: string, v: number | string, i?: number | string) => go({ k: 'editar', what: 'persona', id: p.id, f, i, v });
  e('skills', 88, S.LEAD); expect(p.skills[S.LEAD]).toBe(88); e('skills', 900, S.LEAD); expect(p.skills[S.LEAD]).toBe(100); e('pers', 12, 0); expect(p.pers[0]).toBe(12); e('skills', 5, 99); expect(p.skills.length).toBeLessThan(20); e('skills', NaN, S.LEAD); expect(p.skills[S.LEAD]).toBe(100);
  e('trait', 1, 'bendito'); e('trait', 1, 'maldito'); expect(p.traits).toContain('maldito'); expect(p.traits).not.toContain('bendito'); e('trait', 1, 'inventado'); expect(p.traits).not.toContain('inventado');
  e('name', '  <b>Ana</b> '); expect(p.name).toBe('bAna/b'); e('gold', -5); expect(p.gold).toBe(0); e('gold', 70); expect(p.gold).toBe(70);
  e('age', 1); const son = sim.anyone(p.children[0])!; expect(son.born - p.born).toBeGreaterThanOrEqual(13 * TPY); e('hunger', 0); expect(p.hunger).toBe(0); expect(p.bio.filter((b) => b.s.startsWith('Una voluntad superior cambió')).length).toBe(1);
  e('job', 'herrero'); expect(p.job).toBe('herrero'); for (let i = 0; i < 60 && !p.dead; i++) sim.step(); if (!p.dead && !p.army) expect(p.job).toBe('herrero'); e('job', ''); expect(p.fix).toBe('');
});

test('recursos, saberes y nombre de pueblos y reinos', () => {
  const sim = legalCase('republica'), k = big(sim), s = cap(sim), go = doer(sim), king = (f: string, v: number | string, i?: number | string) => go({ k: 'editar', what: 'reino', id: k.id, f, i, v });
  go({ k: 'editar', what: 'pueblo', id: s.id, f: 'stock', i: R.STONE, v: 321 }, { k: 'editar', what: 'pueblo', id: s.id, f: 'stock', i: 999, v: 5 }); expect(s.stock[R.STONE]).toBe(321); expect(s.stock.length).toBeLessThan(100);
  king('fisc', 500, R.IRON); expect(publicStock(sim, k, R.IRON)).toBeCloseTo(500); king('fisc', 40, R.IRON); expect(publicStock(sim, k, R.IRON)).toBeCloseTo(40); king('treasury', 1234); expect(k.treasury).toBe(1234); king('legit', 7); expect(k.legit).toBe(7);
  king('name', 'Ítaca'); expect(k.name).toContain('Ítaca'); go({ k: 'editar', what: 'pueblo', id: s.id, f: 'name', v: 'Nueva Roca' }); expect(s.name).toBe('Nueva Roca');
  const root = Object.keys(k.techs)[0]; king('tech', 1, 'inexistente'); expect(k.techs.inexistente).toBeUndefined(); expect(root).toBeTruthy();
  const o = sim.livingSetts(k.id).find((q) => q.id !== k.capital)!; king('capital', o.id); expect(k.capital).toBe(o.id); expect(o.status).toBe('propia');
  go({ k: 'editar', what: 'pueblo', id: o.id, f: 'auto', v: 90 }); for (let i = 0; i < 25; i++) sim.step(); expect(o.city.auto).toBe(90); go({ k: 'editar', what: 'pueblo', id: o.id, f: 'auto', v: -1 }); for (let i = 0; i < 25; i++) sim.step(); expect(o.city.auto).toBeLessThan(90);
});

test('el terreno acepta yacimientos y frena lo imposible', () => {
  const sim = legalCase('aldea'), w = sim.w, go = doer(sim), n = w.w * w.h, i = [...Array(n).keys()].find((q) => !landLock(sim, q, 'oreN') && !w.ore[q])!, sea = [...Array(n).keys()].find((q) => isWater(w.biome[q]))!;
  go({ k: 'editar', what: 'tierra', id: i, f: 'ore', v: ORE.GOLD }, { k: 'editar', what: 'tierra', id: i, f: 'oreN', v: 200 }, { k: 'editar', what: 'tierra', id: i, f: 'fert', v: 300 }); expect(w.ore[i]).toBe(ORE.GOLD); expect(w.oreN[i]).toBe(200); expect(w.fert[i]).toBe(100);
  go({ k: 'editar', what: 'tierra', id: sea, f: 'ore', v: ORE.IRON }, { k: 'editar', what: 'tierra', id: -4, f: 'fert', v: 3 }, { k: 'editar', what: 'tierra', id: n, f: 'fert', v: 3 }); expect(w.oreN[sea]).toBe(0);
});

test('mandatarios y funcionarios se nombran y se destituyen', () => {
  const sim = legalCase('republica'), k = big(sim), s = cap(sim), go = doer(sim), set = (post: Parameters<typeof postLock>[1], at: number, id: number, on = true) => go({ k: 'cargo', post, at, id, on }); for (let i = 0; i < 40; i++) sim.step();
  for (const [post, at] of [['alcalde', s.id], ['concejal', s.id], ['tesorero', s.id], ['alguacil', s.id], ['juez', s.id], ['senador', k.id], ['heredero', k.id], ['gobernante', k.id]] as const) { const p = free(sim, post, at, s.id); expect(p, post).toBeTruthy(); set(post, at, p.id); expect(holders(sim, post, at), post).toContain(p.id); if (post === 'gobernante') { expect(k.ruler).toBe(p.id); expect(s.mayor).not.toBe(p.id); expect(s.city.council).not.toContain(p.id); } }
  const r = k.ruler; set('gobernante', k.id, r, false); expect(k.ruler).toBeGreaterThan(0); expect(k.ruler).not.toBe(r); const c = s.city.council[0]; set('concejal', s.id, c, false); expect(s.city.council).not.toContain(c);
  const kid = sim.mem(s.id).find((p) => !p.dead && !sim.adult(p)); if (kid) { set('alcalde', s.id, kid.id); expect(s.mayor).not.toBe(kid.id); } for (let i = 0; i < TPY; i++) sim.step(); expect(k.ruler).toBeGreaterThan(0);
});

test('quien queda designado hereda el mando', () => {
  const sim = legalCase('imperio' as never), k = big(sim), go = doer(sim), p = free(sim, 'heredero', k.id, k.capital); go({ k: 'cargo', post: 'heredero', at: k.id, id: p.id, on: true }); go({ k: 'cargo', post: 'gobernante', at: k.id, id: k.ruler, on: false }); expect(k.ruler).toBe(p.id);
});

test('una partida editada se guarda, se abre y sigue igual', () => {
  const sim = legalCase('aldea'), s = cap(sim), p = free(sim, 'alcalde', s.id, s.id); doer(sim)({ k: 'cargo', post: 'alcalde', at: s.id, id: p.id, on: true }, { k: 'editar', what: 'persona', id: p.id, f: 'skills', i: 0, v: 91 }, { k: 'ordenanza', s: s.id, id: 'fiesta', on: true }); for (let i = 0; i < 30; i++) sim.step();
  const b = fromText(toText(sim)); for (let i = 0; i < TPY; i++) { sim.step(); b.step(); } expect(toText(b)).toBe(toText(sim));
});
test('una partida de la versión 3 recibe gobierno de ciudad', () => {
  const a = legalCase('republica'), o = JSON.parse(toText(a)); o.version = 3; for (const s of o.settlements) delete s.city; for (const p of [...o.people, ...o.graves]) delete p.fix; for (const k of o.kingdoms) delete k.legal.heirFix;
  const b = fromText(JSON.stringify(o)); for (let i = 0; i < TPY; i++) b.step(); expect(b.livingSetts().filter((s) => s.pop >= 30).every((s) => s.city.council.length > 0)).toBe(true);
});

test('el vestidor muestra todas las piezas y cada ficha viste a la persona', () => {
  const sim = legalCase('republica'), p = sim.st.people.find((q) => sim.adult(q))!, go = doer(sim), at = (f: string, v: number) => new RegExp(`data-id="${f}" data-n="${v}" aria-pressed="true"`); const h = () => wardrobe(sim, p);
  const n = (f: string) => h().split(`data-id="${f}"`).length - 1; expect(n('arm')).toBe(ARMS.length + 1); expect(n('alt')).toBe(ARMS.length); expect(n('suit')).toBe(SUITS.length + 3);
  go({ k: 'editar', what: 'persona', id: p.id, f: 'arm', v: 2 }); expect([p.weapon > 0, p.arm]).toEqual([true, 2]); expect(h()).toMatch(at('arm', 2)); go({ k: 'editar', what: 'persona', id: p.id, f: 'arm', v: -1 }); expect(p.weapon).toBe(0); expect(h()).toMatch(at('arm', -1));
  go({ k: 'editar', what: 'persona', id: p.id, f: 'suit', v: -2 }); expect([p.armor, p.suit]).toEqual([2, 0]); expect(h()).toMatch(at('suit', -2)); go({ k: 'editar', what: 'persona', id: p.id, f: 'suit', v: 5 }); expect(p.suit).toBe(5); expect(h()).toMatch(at('suit', 5));
});
