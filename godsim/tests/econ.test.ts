import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { barred, borrow, debtMonth, debtOf, rateFor, repay } from '../src/econ/debt';
import { accounts, past, reading } from '../src/econ/explain';
import { updatePrices } from '../src/econ/market';
import { bestRate, capitalGain, clearing, debtDrift, dodgeOdds, effort, giniOf, hiring, landed, lendRate, moneyLevel, revenue, shortfall, velocity, wageCurve, wantedCapital } from '../src/econ/models';
import { debase, fineness, recoin, snapshot } from '../src/econ/realm';
import { SHEETS } from '../src/econ/sheets';
import { tariffMonth, tariffOf } from '../src/econ/tariff';
import { publicInvest } from '../src/econ/town';
import { BASE_PRICE } from '../src/economy/planning';
import { CATALOG } from '../src/law/catalog';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { P, R, type Kingdom } from '../src/sim/state';
import { realmEconomy, budget, townEconomy } from '../src/ui/econ';
import { run } from './helpers';

const big = (sim: Sim): Kingdom => sim.livingKings().sort((a, b) => b.pop - a.pop)[0];
const law = (sim: Sim, k: Kingdom, id: string, p?: number) => { sim.send({ k: 'ley', r: k.id, op: 'sancion', law: id, p, now: true }); sim.flush(); };
/** Todo lo que se parece a dinero o grano en manos de alguien. */
const wealth = (sim: Sim) => sim.st.people.reduce((a, p) => a + p.grain + p.gold * 20, 0) + sim.st.settlements.reduce((a, s) => a + s.stock[R.FOOD] + s.fisc[R.FOOD] + (s.stock[R.GOLD] + s.fisc[R.GOLD]) * 20, 0) + sim.st.kingdoms.reduce((a, k) => a + k.treasury * 20, 0);

test('las fórmulas se comportan como dice la teoría', () => {
  const e = [0.5, 0.5] as const; expect(clearing(2, 10, 10, e, 6)).toBeCloseTo(2); expect(clearing(2, 20, 5, e, 6)).toBeGreaterThan(4); expect(clearing(2, 20, 5, [1.5, 1.5], 6)).toBeLessThan(clearing(2, 20, 5, e, 6)); // Más elástico, menos salta el precio.
  expect(shortfall(3, 2, e)).toBe(0); expect(shortfall(1, 2, e)).toBeCloseTo(0.5); // Un tope sobre el equilibrio no hace nada.
  const g = [0.5, 1, 1.5, 2].map((q) => capitalGain(q * 5, 1, 5, 0.22)); expect(g[1]).toBeCloseTo(1); expect(g[1] - g[0]).toBeGreaterThan(g[2] - g[1]); expect(g[2] - g[1]).toBeGreaterThan(g[3] - g[2]);
  expect(wantedCapital(0.05, 0.08, 1, 1, 0.22)).toBeGreaterThan(wantedCapital(0.2, 0.08, 1, 1, 0.22)); expect(wantedCapital(0.05, 0.08, 1, 1, 0.22)).toBeGreaterThan(wantedCapital(0.05, 0.08, 0.3, 1, 0.22));
  expect(effort(0.5)).toBeLessThan(effort(0.1)); expect(wageCurve(0.3)).toBeLessThan(1); expect(hiring(1.5, 1, 1)).toBeLessThan(hiring(0.9, 1, 1)); expect(moneyLevel(2, 1, 1, 1, 1)).toBeCloseTo(2); expect(moneyLevel(2, 1, 1, 1, 0.1)).toBeLessThan(1.1); expect(velocity(0.3)).toBeGreaterThan(velocity(0));
  const top = bestRate(0.7); expect(top).toBeGreaterThan(0.2); expect(top).toBeLessThan(0.95); expect(revenue(top, 100, 0.7)).toBeGreaterThan(revenue(0.98, 100, 0.7)); expect(revenue(top, 100, 0.7)).toBeGreaterThan(revenue(0.05, 100, 0.7)); expect(dodgeOdds(50, 50, 0.4, 0.3, 0)).toBeGreaterThan(dodgeOdds(50, 50, 0.4, 0.9, 0));
  expect(lendRate(100, 50, 0, 0.6, 0)).toBeGreaterThan(lendRate(10, 50, 0, 0.6, 0)); expect(debtDrift(0.5, 0.1, 0.02, 0)).toBeGreaterThan(0); expect(debtDrift(0.5, 0.02, 0.1, 0)).toBeLessThan(0); expect(landed(10, 2, 0.2)).toBeCloseTo(15); expect(giniOf([1, 1, 1, 1])).toBeCloseTo(0); expect(giniOf([0, 0, 0, 10])).toBeCloseTo(0.75);
});
test('cada política e impuesto económico tiene su ficha completa', () => {
  const need = CATALOG.filter((d) => d.id.startsWith('ec_')).map((d) => d.id).concat('precios_reg', 'precios_lib', 'sal_minimo', 'moneda_oficial', 'banca', 'deuda_pub', 't_arancel', 't_export'); expect(need.length).toBeGreaterThan(20);
  for (const id of need) { expect(SHEETS[id], id).toBeTruthy(); for (const v of Object.values(SHEETS[id])) expect(v.length, id).toBeGreaterThan(5); } for (const id of Object.keys(SHEETS)) expect(CATALOG.some((d) => d.id === id), id).toBe(true);
});
test('un tope de precios sólo muerde bajo el equilibrio, y según cuánto controla el Estado', () => {
  const sim = legalCase('republica', 7), k = big(sim); run(sim, 40); const s = sim.sett(k.capital)!; law(sim, k, 'precios_reg'); s.goal[R.TOOLS] = 40; s.stock[R.TOOLS] = 1; s.goal[R.WOOD] = 20; s.stock[R.WOOD] = 60; k.eco.able = 0.9; for (let i = 0; i < 20; i++) updatePrices(sim, s);
  expect(s.eco.gap[R.TOOLS]).toBeGreaterThan(0.2); expect(s.eco.gap[R.WOOD]).toBe(0); expect(s.price[R.TOOLS]).toBeLessThan(s.eco.eq[R.TOOLS]); const strict = s.price[R.TOOLS]; k.eco.able = 0.1; for (let i = 0; i < 20; i++) updatePrices(sim, s); expect(s.price[R.TOOLS]).toBeGreaterThan(strict); expect(s.eco.gap[R.TOOLS]).toBeLessThan(0.2);
});
test('envilecer la moneda pide metal, rinde al Estado y los precios llegan después', () => {
  const sim = legalCase('ciudad', 7), k = big(sim); run(sim, 60); const s = sim.sett(k.capital)!; k.eco.coin = 100; for (const r of [R.COPPER, R.TIN, R.IRON, R.INGOTS]) { s.stock[r] = 0; s.fisc[r] = 0; } expect(debase(sim, k)).toBe(0); expect(fineness(k)).toBe(1);
  s.stock[R.COPPER] = 50; const t = k.treasury, n = debase(sim, k); expect(n).toBeGreaterThan(0); expect(k.treasury).toBeCloseTo(t + n); expect(s.stock[R.COPPER]).toBeCloseTo(50 - n); expect(fineness(k)).toBeLessThan(1); expect(k.legal.infl).toBeLessThan(1.02); k.treasury = 100; const b = k.eco.base; recoin(sim, k); expect(k.eco.base).toBeLessThan(b); expect(k.treasury).toBeLessThan(100);
  const [a, c] = [0, 1].map((on) => { const z = legalCase('ciudad', 7), q = big(z); if (on) { law(z, q, 'moneda_oficial'); law(z, q, 'ec_moneda'); } run(z, TPY); const y1 = q.legal.infl; run(z, TPY * 1.5); return { y1, y2: q.legal.infl, fine: fineness(q) }; });
  expect(c.fine).toBeLessThan(0.9); expect(c.y2).toBeGreaterThan(a.y2 + 0.05); expect(c.y2 - c.y1).toBeGreaterThan(c.y1 - 1); // Primero la plata, después los precios.
}, 90000);
test('un arancel recarga lo importado y puede traer represalias', () => {
  const sim = legalCase('estrecho', 7), [a, b] = sim.livingKings(); if (!b) throw new Error('hacen falta dos reinos'); a.rel[b.id].met = b.rel[a.id].met = 1 as never; sim.send({ k: 'recargo', r: a.id, o: b.id, v: 0.3 }); sim.flush(); expect(tariffOf(a, b.id)).toBeGreaterThanOrEqual(0.3); expect(b.eco.tar[a.id]).toBeUndefined();
  b.techs.comercio ??= 0; const o = b.legal.inst.find((i) => i.k === 'funcionarios'); if (o) o.members = [b.ruler]; else b.legal.inst.push({ ...b.legal.inst[0], k: 'funcionarios', members: [b.ruler] }); sim.person(b.ruler)!.pers[P.AGR] = 95; b.eco.flow[a.id] = [60, 60]; for (let i = 0; i < 40 && !b.eco.tar[a.id]; i++) { b.eco.flow[a.id] = [60, 60]; a.eco.tar[b.id] = 0.3; tariffMonth(sim, b); }
  expect(b.eco.tar[a.id]).toBeGreaterThan(0); expect(b.eco.log.some((l) => l.s.includes('aranceles'))).toBe(true); sim.send({ k: 'recargo', r: a.id, o: b.id, v: 0 }); sim.flush(); expect(a.eco.tar[b.id]).toBeUndefined();
});
test('la deuda sale de ahorros reales, se paga con intereses y el impago deja marca', () => {
  const sim = legalCase('republica', 7), k = big(sim); run(sim, 60); const s = sim.sett(k.capital)!; expect(barred(k)).not.toBe(''); expect(borrow(sim, k, 50, 'para probar')).toBe(0); law(sim, k, 'deuda_pub'); k.eco.bonds = []; for (const p of sim.mem(s.id).filter((q) => !q.dead).slice(0, 12)) { p.grain = 60; p.loyal = 80; }
  const all = wealth(sim), got = borrow(sim, k, 80, 'para probar'); expect(got).toBeGreaterThan(20); expect(wealth(sim)).toBeCloseTo(all, 3); expect(debtOf(k)).toBeCloseTo(got, 1); const r = rateFor(k); repay(sim, k, got / 2); expect(debtOf(k)).toBeLessThan(got * 0.6); expect(rateFor(k)).toBeLessThan(r); expect(wealth(sim)).toBeCloseTo(all, 3);
  const owed = debtOf(k), trust = k.legal.trust; for (let i = 0; i < 8 && !k.eco.fails; i++) { k.treasury = 0; for (const q of sim.livingSetts(k.id)) { q.fisc[R.FOOD] = 0; q.fisc[R.GOLD] = 0; } for (const p of sim.st.people) { p.grain = Math.min(p.grain, 5); p.gold = 0; } debtMonth(sim, k); }
  expect(k.eco.fails).toBe(1); expect(debtOf(k)).toBeLessThan(owed * 0.6); expect(k.legal.trust).toBeLessThan(trust); expect(barred(k)).toContain('prestamistas'); // Con el recuerdo del impago fresco, no hay crédito.
});
test('el fomento cuesta grano del fisco y materiales del depósito, y sin ellos no hace nada', () => {
  const sim = legalCase('republica', 7), k = big(sim); run(sim, 60); const s = sim.sett(k.capital)!; s.fisc[R.FOOD] = 0; const kf = s.eco.kf; expect(publicInvest(sim, s, k, 'kf', 50)).toBe(0); expect(s.eco.kf).toBe(kf);
  s.fisc[R.FOOD] = 500; for (const r of [R.TOOLS, R.WOOD]) s.stock[r] = 0; expect(publicInvest(sim, s, k, 'kf', 50)).toBeCloseTo(0); s.stock[R.WOOD] = 200; s.goal[R.WOOD] = 50; const f = s.fisc[R.FOOD], out = publicInvest(sim, s, k, 'kf', 50); expect(out).toBeGreaterThan(5); expect(s.fisc[R.FOOD]).toBeCloseTo(f - out); const add = s.eco.kf - kf; expect(add).toBeCloseTo((200 - s.stock[R.WOOD]) * BASE_PRICE[R.WOOD]); expect(add).toBeLessThanOrEqual(out + 0.01);
});
test('las cuentas cierran, se explican y sobreviven a guardar y cargar', () => {
  const sim = legalCase('tributaria', 7), k = big(sim); run(sim, TPY * 2); const s = sim.sett(k.capital)!, e = s.eco; expect(e.y).toBeCloseTo(e.sec.reduce((a, b) => a + b, 0), 3); const now = snapshot(sim, k); for (const v of Object.values(now)) expect(Number.isFinite(v)).toBe(true); expect(now.pc).toBeGreaterThan(1);
  for (const a of accounts(k, past(k, 4)!, now)) expect(a.causes.reduce((x, c) => x + c.add, 0)).toBeCloseTo(Math.log(a.to / a.from) * 100, 3);
  const html = realmEconomy(sim, k) + Object.values(budget(sim, k)).join('') + townEconomy(sim, s) + reading(sim, k).join(' '); expect(html).not.toMatch(/NaN|undefined|Infinity/); expect(html).toContain('Por qué cambió');
  const b = fromText(toText(sim)); run(sim, 60); run(b, 60); expect(JSON.stringify(b.st.kingdoms.map((q) => q.eco))).toBe(JSON.stringify(sim.st.kingdoms.map((q) => q.eco))); expect(JSON.stringify(b.st.settlements.map((q) => q.eco))).toBe(JSON.stringify(sim.st.settlements.map((q) => q.eco)));
}, 60000);
test('una partida de la versión 21 recibe su economía', () => {
  const sim = legalCase('aldea', 7); run(sim, 20); const o = JSON.parse(toText(sim)); const st = o.st ?? o; st.version = 21; for (const s of st.settlements) delete s.eco; for (const k of st.kingdoms) { delete k.eco; k.legal.infl = 1.5; } const b = fromText(JSON.stringify(o)); expect(b.st.version).toBe(34); expect(b.livingSetts()[0].eco.kf).toBe(-1); run(b, 30); expect(b.livingSetts()[0].eco.kf).toBeGreaterThan(0); expect(Number.isFinite(b.livingKings()[0].legal.infl)).toBe(true);
});
