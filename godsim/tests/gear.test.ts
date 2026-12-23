import { describe, expect, it } from 'vitest';
import { A, ARMS, arm, blow, chooseArm, loot } from '../src/entities/gear';
import { hasTech, TECHS } from '../src/politics/tech';
import { legalCase } from '../src/sim/cases';
import { R } from '../src/sim/state';
import type { Person } from '../src/sim/state';

const sim = legalCase('militar', 11), s = sim.livingSetts()[0], k = sim.king(s.kingdom)!;
const [p, f] = sim.mem(s.id).filter((q) => !q.dead && sim.adult(q)) as [Person, Person];
const set = (q: Person, o: Partial<Person>) => Object.assign(q, { arm: 1, weapon: 1, armor: 0, shield: 0, unit: 0, army: 0, charge: 0, kills: 0 }, o);
const mean = (fp = 0, ff = 0) => { let n = 0; for (let i = 0; i < 40; i++) { const sh = f.shield; p.charge = 0; n += blow(sim, p, f, fp, ff).dmg; f.shield = sh; } return n / 40; };

describe('armas y armaduras', () => {
  it('cada arma sirve para algo distinto', () => {
    set(f, { unit: 2, army: 99 }); set(p, { arm: A.pica }); const pike = mean(); set(p, { arm: A.espada }); expect(pike).toBeGreaterThan(mean() * 1.4);
    set(f, { armor: 3 }); set(p, { arm: A.maza }); const mace = mean(); set(p, { arm: A.espada }); expect(mace).toBeGreaterThan(mean());
    set(f, { shield: 1 }); set(p, { arm: A.hacha }); let broke = false; for (let i = 0; i < 80; i++) { blow(sim, p, f, 0, 0); if (!f.shield) broke = true; } expect(broke).toBe(true);
    set(f, {}); set(p, { arm: A.lanza_cab, unit: 2, army: 99 }); const first = blow(sim, p, f, 0, 0).dmg; expect(first).toBeCloseTo(blow(sim, p, f, 0, 0).dmg * 2);
  });
  it('mejor armadura, menos daño; el escudo estorba a las flechas', () => {
    set(p, { arm: A.espada }); const d = [0, 1, 2, 3].map((armor) => (set(f, { armor }), mean())); expect(d).toEqual([...d].sort((a, b) => b - a)); expect(new Set(d).size).toBe(4);
    set(p, { arm: A.arco }); set(f, { shield: 1 }); expect(blow(sim, p, f, 0, 0).hit).toBeLessThan(0);
  });
  it('las formaciones cambian el combate', () => {
    set(p, { arm: A.arco }); set(f, { shield: 1 }); expect(mean(0, 1)).toBeLessThan(mean(0, 0) * 0.6); set(p, { arm: A.lanza_cab, unit: 2, army: 99 }); expect(mean(0, 4)).toBeLessThan(mean(0, 0) * 0.6); expect(mean(2, 0)).toBeGreaterThan(mean(0, 0));
  });
  it('armarse gasta del depósito y sin él no hay arma', () => {
    set(p, { arm: 0, weapon: 0 }); p.job = 'soldado'; s.stock[R.WEAPONS] = 0; s.stock[R.ARMOR] = 0; s.stock[R.LEATHER] = 0; s.stock[R.PLANKS] = 0; arm(sim, p, s); expect([p.weapon, p.armor, p.shield]).toEqual([0, 0, 0]);
    s.stock[R.WEAPONS] = 2; s.stock[R.LEATHER] = 5; s.stock[R.PLANKS] = 9; arm(sim, p, s); expect(p.weapon).toBeGreaterThan(0); expect(s.stock[R.WEAPONS]).toBe(1); expect(p.armor).toBe(1); expect(s.stock[R.LEATHER]).toBeCloseTo(3.5);
  });
  it('nadie elige un arma que su reino no conoce, y toda arma pide un saber que existe', () => {
    for (const a of ARMS) if (a.tech) expect(TECHS.some((t) => t.id === a.tech), a.tech).toBe(true);
    for (const q of sim.mem(s.id)) { const t = ARMS[chooseArm(sim, q, k)].tech; if (t) expect(hasTech(k, t)).toBe(true); }
  });
  it('el vencedor se queda con lo mejor del caído', () => { set(p, { weapon: 1 }); set(f, { weapon: 2, arm: A.espada, armor: 3 }); loot(p, f); expect([p.weapon, p.arm, p.armor]).toEqual([2, A.espada, 3]); });
  it('una hueste sale armada, con máquinas si el blanco tiene murallas, y elige formación', () => {
    const w = legalCase('republica', 5), [a, b] = w.livingKings().sort((x, y) => y.pop - x.pop); a.techs.ingenieria = 0; a.techs.estrategia = 0;
    for (const t of w.livingSetts(b.id)) t.walls = 100; for (const t of w.livingSetts(a.id)) { t.stock[R.PLANKS] = 60; t.stock[R.WEAPONS] = 40; }
    const kinds = new Set<number>(); let engine = 0, armed = 0; w.send({ k: 'trato', op: 'guerra', a: a.id, b: b.id });
    for (let i = 0; i < 240; i++) { w.step(); for (const q of w.st.armies) { kinds.add(q.form); if (q.kingdom === a.id) { engine = Math.max(engine, q.engine); armed = Math.max(armed, q.men.filter((id) => w.person(id)?.weapon).length); } } }
    expect(armed).toBeGreaterThan(5); expect(engine).toBeGreaterThan(0); expect(kinds.size).toBeGreaterThan(1);
  });
});
