import { describe, expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { W } from '../src/economy/jobs';
import { SIGN, bandsMonth, crew, found, refuse, sign } from '../src/military/bands';
import { known } from '../src/military/battle';
import { captivesMonth, captivesOf, lostBy, release, seize } from '../src/military/captives';
import { corpsMonth, corpsOf, corpsUnits, oathSide } from '../src/military/corps';
import { callLock, postLock } from '../src/military/orders';
import { parley, policyMonth, scorch, setWay, tideOf } from '../src/military/policy';
import { borrow, reformMonth } from '../src/military/reform';
import { ban, drilled, fit, musterDays, roll, rollOf } from '../src/military/service';
import { WAYS, type Way } from '../src/military/tables';
import { docOf, living, soldiersOf } from '../src/military/units';
import { fromText, toText } from '../src/persistence/serialize';
import { makePeace } from '../src/politics/diplomacy';
import { muster, startWar } from '../src/politics/war';
import { legalCase } from '../src/sim/cases';
import { found as foundHouse } from '../src/society/houses';
import type { Command } from '../src/sim/commands';
import type { Sim } from '../src/sim/sim';
import { P, R, S, type Army, type Kingdom, type War } from '../src/sim/state';
import { census, companies, corps, craft, levy, prisoners, strategy } from '../src/ui/forces';
import { run, sound } from './helpers';

const send = (sim: Sim, ...l: Command[]) => { for (const c of l) sim.send(c); sim.flush(); };
/** Dos reinos vecinos en guerra, con despensa. */
function war(seed = 3): { sim: Sim; k: Kingdom; o: Kingdom; w: War } { const sim = legalCase('antiguo', seed), [k, o] = sim.livingKings(); sim.st.off = ['rebeliones', 'plagas']; for (const s of sim.livingSetts()) s.stock[R.FOOD] = Math.max(s.stock[R.FOOD], s.pop * 200); const w = startWar(sim, k, o, 'venganza')!; return { sim, k, o, w }; }
const men = (sim: Sim, k: Kingdom, n: number) => sim.mem(k.capital).filter((p) => fit(sim, p) && !p.army && !p.rank && !p.office).slice(0, n);

describe('de dónde salen los soldados', () => {
  it('el censo cuadra: nadie es dos cosas a la vez y los aptos son parte de los adultos', () => {
    const { sim, k } = war(); const t = rollOf(sim, k); let pop = 0; for (const s of sim.livingSetts(k.id)) { const r = roll(sim, s); pop += sim.mem(s.id).filter((p) => !p.dead).length; expect(r.adults).toBeLessThanOrEqual(r.pop); expect(r.fit + r.away + r.hired).toBeLessThanOrEqual(r.adults); expect(r.call + r.soldiers + r.guards).toBeLessThanOrEqual(r.adults); expect(r.reserve).toBeLessThanOrEqual(r.fit); }
    expect(t.pop).toBe(pop); expect(t.call).toBeGreaterThan(0);
  });
  it('el llamado crece con la ley y se achica con el hambre, el cansancio y el desgano', () => {
    const { sim, k } = war(), s = sim.sett(k.capital)!, base = ban(sim, k, s).share; expect(base).toBeLessThanOrEqual(0.62);
    const food = s.stock[R.FOOD]; s.stock[R.FOOD] = 0; expect(ban(sim, k, s).share).toBeLessThan(base); s.stock[R.FOOD] = food; k.exhaustion = 90; expect(ban(sim, k, s).share).toBeLessThan(base); k.exhaustion = 0; const l = s.loyalty; s.loyalty = 0; expect(ban(sim, k, s).share).toBeLessThan(base); s.loyalty = l;
    expect(ban(sim, k, s, true).share).toBeGreaterThan(base * 0.99);
  });
  it('no vacía los campos ni deja a los chicos solos', () => {
    const { sim, k } = war(), s = sim.sett(k.capital)!, b = ban(sim, k, s), all = sim.mem(s.id).filter((p) => fit(sim, p) && !p.army && p.job === 'agricultor'), out = new Set(b.list.map((p) => p.id)); if (all.length > 3) expect(all.filter((p) => out.has(p.id)).length).toBeLessThanOrEqual(all.length * 0.5 + 1);
    for (const p of b.list) { expect(fit(sim, p)).toBe(true); const kid = p.children.map((id) => sim.person(id)).some((c) => c && !c.dead && sim.age(c) < 9); if (kid) { const q = sim.person(p.spouse); expect(q && !q.dead && !out.has(q.id)).toBeTruthy(); } }
  });
  it('una hueste está hecha de gente que ya vivía ahí, y al terminar vuelve a su trabajo', () => {
    const { sim, k, o, w } = war(), n0 = sim.st.people.length, jobs = new Map(sim.st.people.map((p) => [p.id, p.job])), a = muster(sim, k, w, [o.id])!; expect(a).toBeTruthy(); expect(sim.st.people.length).toBe(n0); expect(new Set(a.men).size).toBe(a.men.length); for (const id of a.men) { expect(jobs.has(id)).toBe(true); expect(sim.person(id)!.army).toBe(a.id); }
    const mil = a.men.map((id) => sim.person(id)!).filter((p) => !['soldado', 'guardia'].includes(jobs.get(p.id)!) && !p.band), had = [...new Set(mil.map((p) => jobs.get(p.id)))]; expect(mil.length).toBeGreaterThan(0); expect(had.length).toBeGreaterThan(0);
    run(sim, 1); makePeace(sim, w); run(sim, 150); const back = mil.filter((p) => !p.dead && !p.army); expect(back.length).toBeGreaterThan(mil.length * 0.6); expect(back.filter((p) => p.job !== 'soldado').length).toBeGreaterThan(back.length * 0.6); sound(sim);
  });
  it('practicar es trabajo que se deja de hacer, y enseña a formar', () => {
    const { sim, k } = war(), s = sim.sett(k.capital)!; let cited = 0; for (let i = 0; i < 6; i++) { for (const p of sim.mem(s.id)) p.task = null; sim.st.tick = Math.floor(sim.tick / TPY) * TPY + TPY + 10 * i + 30; s.alarm = -999; musterDays(sim, k, s); cited = Math.max(cited, sim.mem(s.id).filter((p) => p.task?.b === W.DRILL || p.task?.a === W.DRILL).length); }
    expect(cited).toBeGreaterThan(0); expect(cited).toBeLessThan(s.adults * 0.5);
  });
});

describe('quién sostiene su propia tropa', () => {
  it('una casa con oro arma su mesnada, la paga de sus arcas y la pierde cuando se le acaba', () => {
    const { sim, k } = war(5); k.mil.doc = 'feudal'; expect(corpsOf(sim, k).find((q) => q.k === 'mesnada')).toBeUndefined(); const s = sim.sett(k.capital)!; let h = sim.st.houses.find((q) => !q.dead && q.seat === s.id && !!sim.person(q.head)); if (!h) h = foundHouse(sim, sim.mem(s.id).find((p) => !p.dead && sim.adult(p) && p.id !== k.ruler && p.civ > 0 && !p.army)!, 'en la prueba');
    h!.gold = 60; const t0 = k.treasury; corpsMonth(sim, k); const l = sim.mem(s.id).filter((p) => p.oath?.k === 'mesnada' && p.oath.to === h!.id); expect(l.length).toBeGreaterThanOrEqual(3); corpsUnits(sim, k, s, living(sim, k.id)); expect(living(sim, k.id).some((u) => u.corps === 'mesnada' && u.own === h!.id)).toBe(true);
    const g = h!.gold; corpsMonth(sim, k); expect(h!.gold).toBeLessThan(g); expect(k.treasury).toBeGreaterThan(t0 - 3); expect(oathSide(sim, k, l[0], sim.person(h!.head)!)).toBe(1); h!.gold = 0; corpsMonth(sim, k); expect(sim.mem(s.id).some((p) => p.oath?.k === 'mesnada' && p.oath.to === h!.id)).toBe(false);
  });
  it('la guardia de quien gobierna existe mientras el tesoro la pague', () => {
    const { sim, k } = war(6); for (const p of men(sim, k, 14)) { p.job = 'soldado'; p.loyal = 80; } k.treasury = 80; corpsMonth(sim, k); expect(corpsOf(sim, k).find((q) => q.k === 'real')?.n ?? 0).toBeGreaterThanOrEqual(3); k.treasury = 0; corpsMonth(sim, k); expect(corpsOf(sim, k).find((q) => q.k === 'real')).toBeUndefined();
  });
});

describe('compañías mercenarias', () => {
  const troop = (seed = 4) => { const q = war(seed), { sim, k } = q, s = sim.sett(k.capital)!; for (const p of men(sim, k, 10)) { p.job = 'cazador'; p.skills[S.COMBAT] = 40; p.hp = 100; p.x = s.x; p.y = s.y; } const b = found(sim, s.x, s.y, 20, 10)!; expect(b).toBeTruthy(); return { ...q, b }; };
  it('se arman con gente que existe, piden un precio y no firman si no ven el oro', () => {
    const { sim, o, b } = troop(); const l = crew(sim, b); expect(l.length).toBeGreaterThanOrEqual(5); b.rep = 20; o.treasury = 0.1; expect(refuse(sim, b, o)).toMatch(/pide/); expect(sign(sim, b, o)).toHaveLength(0);
    o.treasury = 100; const g = l.reduce((n, p) => n + p.gold, 0); expect(sign(sim, b, o).length).toBe(l.length); expect(o.treasury).toBeCloseTo(100 - l.length * SIGN); expect(l.reduce((n, p) => n + p.gold, 0)).toBeCloseTo(g + l.length * SIGN); expect(b.boss).toBe(o.id);
  });
  it('si no cobran se van, bajan la fama de quien no paga y no vuelven a firmarle', () => {
    const { sim, k, o, w, b } = troop(7); b.rep = 60; k.treasury = 200; send(sim, { k: 'tropa', op: 'contratar', id: k.id, n: b.id }); expect(b.boss).toBe(k.id); const a = muster(sim, k, w, [o.id])!; expect(a).toBeTruthy(); const u = sim.st.units.find((q) => q.corps === 'banda' && q.own === b.id && !q.dead); expect(u?.army).toBe(a.id);
    for (let i = 0; i < 80 && b.boss === k.id; i++) { k.treasury = 0; for (const s of sim.livingSetts(k.id)) s.fisc[R.FOOD] = s.stock[R.FOOD] = 0; run(sim, 1); } expect(b.boss).not.toBe(k.id); if (!b.boss) expect(b.shun).toContain(k.id); k.treasury = 500; expect(refuse(sim, b, k)).not.toBe('');
  });
  it('sin gente se deshacen', () => { const { sim, b } = troop(8); for (const p of crew(sim, b).slice(2)) p.band = undefined; sim.st.tick = 10; bandsMonth(sim); expect(b.dead).toBeGreaterThan(0); });
});

describe('prisioneros', () => {
  it('se entregan vivos, dejan el arma, faltan en su casa y vuelven con la paz', () => {
    const { sim, k, o, w } = war(9), l = men(sim, k, 5), cap = sim.sett(o.capital)!; for (const p of l) { p.weapon = 1; } const g = cap.stock[R.WEAPONS]; expect(seize(sim, l, o)).toBe(5); expect(cap.stock[R.WEAPONS]).toBe(g + 5); expect(captivesOf(sim, o)).toHaveLength(5); expect(lostBy(sim, k)).toHaveLength(5); for (const p of l) { expect(fit(sim, p)).toBe(false); expect(p.dead).toBeFalsy(); }
    run(sim, 30); makePeace(sim, w); captivesMonth(sim); expect(captivesOf(sim, o)).toHaveLength(0); expect(l.filter((p) => !p.dead).every((p) => sim.kingOf(p) === k || !p.pow)).toBe(true);
  });
  it('el rescate sale de un tesoro y entra en otro', () => { const { sim, k, o } = war(10), l = men(sim, k, 6); seize(sim, l, o); k.treasury = 500; const sum = () => k.treasury + o.treasury; o.treasury = 0; sim.st.tick += 30; const t = sum(); for (let i = 0; i < 30 && !o.treasury; i++) captivesMonth(sim); expect(o.treasury).toBeGreaterThan(0); expect(sum()).toBeLessThanOrEqual(t + 1e-6 + 60); expect(k.treasury).toBeLessThan(500.01); });
  it('quien gobierna puede soltarlos', () => { const { sim, k, o } = war(11); seize(sim, men(sim, k, 4), o); send(sim, { k: 'tropa', op: 'soltar', id: o.id }); expect(captivesOf(sim, o)).toHaveLength(0); void release; });
});

describe('estrategia de guerra', () => {
  it('cada reino elige una, distinta según su situación, y la abandona si sólo trae pérdidas', () => {
    const seen = new Set<Way>(); for (let i = 0; i < 14; i++) { const { sim, k, o } = war(20 + i); if (i % 2) for (const p of sim.mem(k.capital).slice(40)) if (p.job === 'soldado') p.job = 'ninguno'; policyMonth(sim, k); policyMonth(sim, o); for (const q of [k, o]) { expect(q.mil.war).toBeTruthy(); expect(q.mil.war!.why.length).toBeGreaterThan(5); seen.add(q.mil.war!.way); } } expect(seen.size).toBeGreaterThanOrEqual(3);
    const { sim, k, w } = war(3); policyMonth(sim, k); const first = k.mil.war!.way; let changed = false; for (let i = 0; i < 12 && !changed; i++) { sim.st.tick += Math.ceil(TPY * 0.7); w.score += w.a.includes(k.id) ? -14 : 14; policyMonth(sim, k); changed = k.mil.war!.way !== first; } expect(changed).toBe(true); expect(k.mil.book[`w:${first}`]?.[0]).toBeGreaterThan(0); expect(tideOf(w, k)).toBeLessThan(0);
  });
  it('la elegida por el gobierno queda fija hasta que la suelte', () => { const { sim, k } = war(4); send(sim, { k: 'tropa', op: 'estrategia', id: k.id, v: 'guerrilla' }); expect(k.mil.war!.way).toBe('guerrilla'); for (let i = 0; i < 4; i++) { sim.st.tick += TPY; policyMonth(sim, k); } expect(k.mil.war!.way).toBe('guerrilla'); send(sim, { k: 'tropa', op: 'estrategia', id: k.id, v: '' }); expect(k.mil.war!.fix).toBeFalsy(); });
  it('quemar los campos propios los pierde de verdad y se paga con lealtad', () => {
    const { sim, k, o, w } = war(5), s = sim.sett(k.capital)!; for (const i of s.fields.slice(0, 12)) sim.w.crop[i] = 200; const a = muster(sim, o, w, [k.id])!; const g = sim.person(a.general)!; g.x = s.x + 6; g.y = s.y; a.state = 'marcha'; setWay(sim, k, 'arrasada', 'prueba'); const l = s.loyalty; expect(scorch(sim, k, w)).toBeGreaterThan(0); expect(s.fields.every((i) => sim.w.crop[i] <= 20)).toBe(true); expect(s.loyalty).toBeLessThan(l);
  });
  it('una plaza sin esperanza negocia; una fuerte y leal, no', () => {
    const trial = (strong: boolean) => { let n = 0; for (let i = 0; i < 6; i++) { const { sim, k, o, w } = war(30 + i), t = sim.sett(o.capital)!, a = muster(sim, k, w, [o.id]) as Army; if (!a) continue; const g = sim.person(a.general)!; g.x = t.x + 3; g.y = t.y; a.state = 'asedio'; a.target = t.id; a.since = sim.tick - 60; t.loyalty = strong ? 95 : 5; t.stock[R.FOOD] = strong ? 1e5 : 0; if (!strong) for (const p of sim.mem(t.id)) if (['soldado', 'guardia'].includes(p.job)) p.job = 'ninguno'; for (let d = 0; d < 300; d++) { sim.st.tick++; a.since = sim.tick - 60; if (parley(sim, a, t)) { n++; break; } } } return n; };
    const weak = trial(false), strong = trial(true); expect(weak).toBeGreaterThan(strong); expect(strong).toBeLessThanOrEqual(1);
  });
});

describe('se aprende del otro', () => {
  it('un reino puede adoptar una formación o una tropa ajena, y queda anotado', () => { const { sim, k } = war(6); for (const q of sim.livingKings()) reformMonth(sim, q); let got = ''; for (let i = 0; i < 20 && !got; i++) { const q = sim.livingKings()[i % 4]; if (q !== k) got = borrow(sim, k, q, 1, true); } expect(got).not.toBe(''); expect(k.mil.arts.length).toBeGreaterThan(0); const f = k.mil.arts.find((q) => q[0] === 'f'); if (f) { expect(known(k)).toContain(+f.slice(1)); expect(docOf(k).forms).not.toContain(+f.slice(1)); } });
});

describe('mandar la guerra', () => {
  it('movilizar pide una guerra y gente; elegir general y mudar una guarnición funcionan', () => {
    const { sim, k, w } = war(12); w.end = 1; expect(callLock(sim, k)).toBe('no está en guerra'); const n = sim.st.armies.length; send(sim, { k: 'tropa', op: 'movilizar', id: k.id }); expect(sim.st.armies.length).toBe(n); w.end = 0; expect(callLock(sim, k)).toBe(''); send(sim, { k: 'tropa', op: 'movilizar', id: k.id }); const a = sim.st.armies.find((q) => q.kingdom === k.id)!; expect(a).toBeTruthy();
    const p = a.men.map((id) => sim.person(id)!).find((q) => q.id !== a.general)!; send(sim, { k: 'tropa', op: 'general', id: a.id, n: p.id }); expect(a.general).toBe(p.id); send(sim, { k: 'tropa', op: 'general', id: a.id, n: 999999 }); expect(a.general).toBe(p.id);
    const u = living(sim, k.id).find((q) => !q.kind && !q.army && !q.levy), t = sim.livingSetts(k.id).find((s) => u && s.id !== u.set); if (u && t && !postLock(sim, u, t.id)) { send(sim, { k: 'tropa', op: 'guarnicion', id: u.id, n: t.id }); expect(soldiersOf(sim, u).every((q) => q.set === t.id)).toBe(true); }
  });
  it('las fichas muestran datos verdaderos y sin huecos', () => {
    const { sim, k, o } = war(13); policyMonth(sim, k); seize(sim, men(sim, o, 3), k); const s = sim.sett(k.capital)!, h = [census(sim, k), strategy(sim, k), corps(sim, k), prisoners(sim, k), companies(sim, k), companies(sim), craft(k), levy(sim, s)].join(''); expect(h).not.toMatch(/undefined|NaN|\[object/); expect(h).toContain(WAYS[k.mil.war!.way].name); expect(census(sim, k)).toContain(`<td>${rollOf(sim, k).fit}</td>`);
  });
});

it('guardar y abrir conserva compañías, juramentos, prisioneros y estrategia; una partida vieja se actualiza', () => {
  const { sim, k, o } = war(14); policyMonth(sim, k); seize(sim, men(sim, o, 3), k); const a = men(sim, k, 1)[0]; a.oath = { k: 'real', to: k.id }; const c = fromText(toText(sim)); expect(c.king(k.id)!.mil.war).toEqual(k.mil.war); expect(captivesOf(c, c.king(k.id)!)).toHaveLength(3); expect(c.person(a.id)!.oath).toEqual(a.oath); run(sim, 20); run(c, 20); expect(toText(c)).toBe(toText(sim));
  const v = JSON.parse(toText(sim)), st = v.st ?? v; st.version = 24; delete st.bands; for (const q of st.kingdoms) { delete q.mil.war; delete q.mil.book; delete q.mil.arts; } for (const u of st.units) { delete u.corps; delete u.own; } const m = fromText(JSON.stringify(v)); expect(m.st.version).toBe(25); expect(m.st.bands).toEqual([]); run(m, 60); sound(m); expect(drilled(m.st.people[0])).toBeGreaterThanOrEqual(0); expect(P.COU).toBeDefined();
});
