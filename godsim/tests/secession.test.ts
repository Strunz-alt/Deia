import { describe, expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { has } from '../src/law/legal';
import { fromText, restore, snapshot, toText } from '../src/persistence/serialize';
import { relOf } from '../src/politics/diplomacy';
import { trouble } from '../src/politics/order';
import { kingdomFall, rebel } from '../src/politics/kingdom';
import { ignite, limit, triumph } from '../src/politics/revolt';
import { TRUCE_FREE, answer, held, pact, quitText, recognise, repress, retake, scar, tired, weigh } from '../src/politics/secession';
import { makePeace } from '../src/politics/diplomacy';
import { startWar } from '../src/politics/war';
import { autonomyParts } from '../src/law/city';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { P, R, type Kingdom, type Settlement } from '../src/sim/state';
import { revoltTab } from '../src/ui/revolt';

const run = (sim: Sim, d: number) => { for (let i = 0; i < d; i++) sim.step(); };
const world = (id = 'republica', seed = 7): { sim: Sim; k: Kingdom; s: Settlement } => { const sim = legalCase(id as 'republica', seed); run(sim, 3); const k = sim.livingKings().sort((a, b) => sim.livingSetts(b.id).length - sim.livingSetts(a.id).length)[0], s = sim.livingSetts(k.id).filter((q) => q.id !== k.capital).sort((a, b) => b.pop - a.pop)[0]; s.quit = null; return { sim, k, s }; };
const temper = (sim: Sim, k: Kingdom, agr: number, amb: number): void => { const r = sim.person(k.ruler)!; r.pers[P.AGR] = agr; r.pers[P.AMB] = amb; };
const last = (sim: Sim, re: RegExp) => sim.st.events.filter((e) => re.test(e.s)).at(-1)?.s;

describe('la respuesta de la corona', () => {
  it('depende de quién gobierna, de su fuerza y de su legitimidad', () => {
    const { sim, k, s } = world(); temper(sim, k, 90, 90); const hard = weigh(sim, s, k); temper(sim, k, 15, 20); const soft = weigh(sim, s, k); expect(hard.fuerza).toBeGreaterThan(soft.fuerza); expect(soft.autonomia).toBeGreaterThan(hard.autonomia); expect(soft.autonomia).toBeGreaterThan(soft.fuerza);
    k.legit = 90; const a = weigh(sim, s, k); k.legit = 10; k.exhaustion = 60; const b = weigh(sim, s, k); expect(b.reconocer).toBeGreaterThan(a.reconocer); expect(b.fuerza).toBeLessThan(a.fuerza); expect(['reconocer', 'autonomia', 'fuerza']).toContain(answer(sim, s, k));
  });
  it('el fuero es gobierno propio de verdad y la ciudad no se va', () => {
    const { sim, k, s } = world(); s.quit = null; s.status = 'provincia'; s.conquered = 5; const lead = sim.mem(s.id).find((p) => sim.adult(p) && !p.army && !p.master && p.id !== k.ruler)!, n = sim.livingKings().length, sum = () => autonomyParts(sim, s).reduce((a, q) => a + q[1], 0), was = sum(); pact(sim, s, k, lead);
    expect(s.kingdom).toBe(k.id); expect(sim.livingKings()).toHaveLength(n); expect(s.status).toBe('municipio'); expect(s.city.ord.some((o) => o.id === 'carta')).toBe(true); expect(s.mayor).toBe(lead.id); expect(sum()).toBeGreaterThanOrEqual(was + 20); expect(scar(sim, s)).toBeGreaterThan(0); expect(tired(sim, s, k)).not.toBe(''); expect(quitText(sim, s)).toMatch(/fuero propio/);
  });
  it('la represión compra años de calma, cuesta legitimidad y gente, y el rencor vuelve después', () => {
    const { sim, k, s } = world(); temper(sim, k, 90, 60); for (const p of sim.mem(s.id)) p.loyal = 20; k.legit = 70; const n = sim.mem(s.id).filter((p) => !p.dead && p.set === s.id).length, base = limit(sim, s); repress(sim, s, k); expect(k.legit).toBeLessThan(67); expect(sim.mem(s.id).filter((p) => !p.dead && p.set === s.id).length).toBeLessThan(n);
    expect(last(sim, /castiga a/)).toMatch(/ejecuci/); const q = s.quit!; expect(q.how).toBe('represion'); expect((q.calm - sim.tick) / TPY).toBeGreaterThanOrEqual(12); expect(tired(sim, s, k)).not.toBe(''); expect(limit(sim, s)).toBeGreaterThan(base + 10); for (const t of sim.livingSetts(k.id)) t.fisc[R.FOOD] = 900; sim.st.tick++; expect(held(sim, s)).toBe(true); expect(trouble(sim, s)).toBeGreaterThanOrEqual(0.3);
    expect(scar(sim, s)).toBeGreaterThan(0); sim.st.tick = q.calm + TPY; expect(scar(sim, s)).toBeLessThan(-8); expect(held(sim, s)).toBe(false);
  });
});

describe('la memoria de la ciudad', () => {
  it('sobrevive a la muerte del reino que fundó, y cuenta las veces', () => {
    const { sim, k, s } = world(); rebel(sim, s, k, undefined, true); const nk = sim.king(s.kingdom)!; expect(nk).not.toBe(k); expect(s.quit).toMatchObject({ foe: k.id, n: 1, name: k.name }); temper(sim, k, 95, 95); s.kingdom = k.id; kingdomFall(sim, nk, k); retake(sim, s, k); expect(nk.dead).toBeTruthy(); expect(s.quit).toMatchObject({ foe: k.id, n: 1, how: 'represion' }); expect(s.quit!.end).toBe(sim.tick);
    expect(Object.values(revoltTab(sim, s)!).join('')).toMatch(/Lo que recuerda de su separación/); const b = restore(snapshot(sim)); expect(b.sett(s.id)!.quit).toEqual(s.quit); run(sim, 40); run(b, 40); expect(b.sett(s.id)!.quit).toEqual(sim.sett(s.id)!.quit); expect(b.st.people.map((p) => [p.id, p.x, p.y])).toEqual(sim.st.people.map((p) => [p.id, p.x, p.y]));
    rebel(sim, s, k, undefined, true); expect(s.quit!.n).toBe(2);
  }, 60000);
  it('una partida vieja se abre sin separaciones anotadas', () => { const { sim } = world(), v = JSON.parse(toText(sim)), st = (v.st ?? v) as { version: number; settlements: { quit?: unknown }[] }; st.version = 29; for (const s of st.settlements) delete s.quit; const b = fromText(JSON.stringify(v)); expect(b.st.version).toBe(34); expect(b.st.settlements.every((s) => s.quit === null)).toBe(true); run(b, 30); });
  it('quien gana una revuelta por dominio sin gente para fundar un reino se queda con un fuero, y el reclamo se cierra', () => {
    const { sim, k, s } = world(); for (const p of sim.mem(s.id)) p.loyal = 10; s.riots = [{ t: 0, end: sim.tick - 30, cause: 'dominio', foe: 'corona', n: 5, dead: 0, res: '' }]; expect(tired(sim, s, k)).not.toBe(''); expect(ignite(sim, s, k, 'mando')).toBe(''); const r = s.riot!; r.cause = 'dominio'; r.foe = 'corona'; r.who = k.ruler; const n = sim.livingKings().length;
    triumph(sim, s, k, sim.person(r.lead)!, r.in.map((id) => sim.person(id)!)); expect(s.kingdom).toBe(k.id); expect(sim.livingKings()).toHaveLength(n); expect(s.quit!.how).toBe('autonomia'); expect(s.riots.at(-1)!.res).toMatch(/fuero propio/); expect(s.riot).toBeNull();
  });
  it('una ciudad agotada no se alza: hace falta gente, alguien y un motivo', () => {
    const { sim, k, s } = world(); s.hungry = 60; const ok = tired(sim, s, k); expect(ok).toBe(''); for (const p of sim.mem(s.id).slice(6)) p.hp = 10; expect(tired(sim, s, k)).toMatch(/no le queda gente/);
  });
});

describe('reconocimiento y guerra', () => {
  it('quien es reconocido tiene una tregua larga que el reino no rompe por su cuenta', () => {
    const { sim, k, s } = world(); rebel(sim, s, k, undefined, true); const nk = sim.king(s.kingdom)!; if (sim.atWar(k.id, nk.id)) makePeace(sim, sim.st.wars.at(-1)!); recognise(sim, k, nk); expect(relOf(k, nk.id).truce).toBe(sim.tick + TRUCE_FREE); expect(s.quit!.how).toBe('reconocida'); temper(sim, k, 95, 95); relOf(k, nk.id).op = -90; for (let y = 0; y < 3; y++) run(sim, TPY); expect(sim.st.wars.some((w) => !w.end && w.a[0] === k.id && w.d.includes(nk.id) && w.causeKey !== 'sucesion')).toBe(false);
  }, 60000);
  it('una guerra de independencia que termina con los dos en pie deja reconocida a la ciudad', () => { const { sim, k, s } = world(); sim.st.off.push('guerras'); rebel(sim, s, k, undefined, true); sim.st.off.pop(); const nk = sim.king(s.kingdom)!; relOf(k, nk.id).truce = 0; const w = startWar(sim, nk, k, 'independencia')!; expect(w).not.toBeNull(); makePeace(sim, w); if (!nk.dead) { expect(s.quit!.how).toBe('reconocida'); expect(relOf(nk, k.id).truce).toBeGreaterThanOrEqual(sim.tick + TPY * 14); } });
  it('el nombre de guerra se guarda para fuerzas de verdad', () => { const { sim, k, s } = world(); sim.st.off.push('guerras'); rebel(sim, s, k, undefined, true); sim.st.off.pop(); const nk = sim.king(s.kingdom)!; for (const p of sim.mem(s.id)) if (p.job === 'soldado') p.job = 'ninguno'; s.adults = 12; expect(startWar(sim, nk, k, 'independencia')!.name).toMatch(/^Contienda de Independencia/); });
  it('con «Guerra y paz sólo por tu mano» un alzamiento no abre ninguna guerra', () => { const { sim, k, s } = world(); temper(sim, k, 99, 99); sim.st.off.push('pactos'); const n = sim.st.wars.length; rebel(sim, s, k, undefined, true); expect(sim.st.wars).toHaveLength(n); expect(s.quit!.end).toBeGreaterThan(0); expect(has(k, 'nada')).toBe(false); });
});
