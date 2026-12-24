import { describe, expect, it } from 'vitest';
import { PSY, attrBase, injure, psy } from '../src/entities/body';
import { sk } from '../src/entities/practice';
import { SPECIES } from '../src/entities/species';
import { fromText, toText } from '../src/persistence/serialize';
import { foundGuild } from '../src/orgs/guilds';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { orgLock, speciesLock } from '../src/sim/edit';
import { editView } from '../src/ui/edit';
import { PTABS, personSheet } from '../src/ui/person';
import type { Person } from '../src/sim/state';
import { run, sound } from './helpers';

const ed = (sim: Sim, p: Person, f: string, v: number | string, i?: number | string) => { sim.send({ k: 'editar', what: 'persona', id: p.id, f, i, v }); sim.flush(); };
const adult = (sim: Sim, f: (p: Person) => boolean = () => true): Person => sim.st.people.find((p) => sim.adult(p) && !p.army && !p.party && !p.master && f(p))!;

describe('ficha y editor', () => {
  it('las catorce solapas se escriben para cualquiera, vivo, chico o muerto, sin huecos', () => {
    const sim = legalCase('republica', 4); run(sim, 200); const a = adult(sim); injure(sim, a, 40, 'corte', 'un lobo'); const l = [a, ...sim.st.people.slice(0, 25), ...sim.st.graves.slice(-5)]; expect(PTABS).toHaveLength(14);
    const before = toText(sim); for (const p of l) for (const [t] of PTABS) { const h = personSheet(sim, p, t); expect(h, `${t} de ${p.name}`).not.toMatch(/undefined|NaN|\[object|null/); expect(h.length).toBeGreaterThan(900); } expect(toText(sim)).toBe(before);
  }, 60000);
  it('cada edición cambia lo que dice, respeta límites y sobrevive al guardado', () => {
    const sim = legalCase('ciudad', 4), p = adult(sim); p.traits = []; const was = attrBase(p, 0);
    ed(sim, p, 'gen', 95, 0); expect(attrBase(p, 0)).toBeGreaterThan(was); ed(sim, p, 'gen', 9999, 1); expect(p.gen![1]).toBe(95); ed(sim, p, 'gen', 50, 40); expect(p.gen).toHaveLength(9);
    ed(sim, p, 'sk', 88, 'espadas'); expect(sk(p, 'espadas')).toBe(88); ed(sim, p, 'sk', 88, 'volar'); expect(p.sk).not.toHaveProperty('volar');
    for (const d of PSY) { ed(sim, p, 'bent', 20, d.id); if (p.bent?.[d.id] !== undefined) expect(Math.abs(psy(p, d.id) - 20), d.id).toBeLessThan(1.5); }
    ed(sim, p, 'nick', 'el <b>Zurdo'); expect(p.nick).toBe('el bZurdo'); ed(sim, p, 'look', 2); expect(p.look! & 3).toBe(2); ed(sim, p, 'look', 9); expect(p.look! & 3).toBe(2); ed(sim, p, 'ink', 'una sierpe'); ed(sim, p, 'ink', 'tres olas'); ed(sim, p, 'ink', 0, 0); expect(p.ink).toEqual(['tres olas']);
    ed(sim, p, 'trait', 1, 'valiente'); ed(sim, p, 'trait', 1, 'cobarde'); expect(p.traits).toEqual(['cobarde']);
    const q = adult(sim, (x) => x.id !== p.id && x.set === p.set); ed(sim, p, 'bond', -70, q.id); expect(q.rel.find((r) => r.id === p.id)!.v).toBe(-70); expect(p.rel.find((r) => r.id === q.id)!.v).toBe(-70);
    injure(sim, p, 40, 'corte', 'una prueba'); ed(sim, p, 'heal', 1); expect(p.body!.w).toHaveLength(0); expect(editView(sim, 'persona', p.id)).not.toMatch(/undefined|NaN/); const c = fromText(toText(sim)).person(p.id)!; expect([c.nick, c.gen, c.sk, c.bent, c.ink]).toEqual([p.nick, p.gen, p.sk, p.bent, p.ink]); run(sim, 60); sound(sim);
  });
  it('la especie sólo cambia si no rompe una familia, y el gremio si está disponible', () => {
    const sim = legalCase('ciudad', 6); const kin = adult(sim, (p) => p.children.length > 0 || p.spouse > 0), free = adult(sim, (p) => !speciesLock(sim, p)), was = kin.sp; expect(speciesLock(sim, kin)).not.toBe(''); ed(sim, kin, 'sp', 1); expect(kin.sp).toBe(was);
    expect(free).toBeTruthy(); ed(sim, free, 'sp', 1); expect(free.sp).toBe(1); expect(sim.adult(free)).toBe(true); expect(sim.age(free)).toBeLessThan(SPECIES[1].life * 1.3); ed(sim, free, 'sp', 77); expect(free.sp).toBe(1);
    const s = sim.sett(free.set)!, o = sim.st.orgs.find((g) => g.kind === 'aventureros' && !g.dead) ?? foundGuild(sim, s); expect(orgLock(sim, free)).toBe(''); if (o) { ed(sim, free, 'org', o.id); expect(o.men).toContain(free.id); ed(sim, free, 'org', 0); expect(o.men).not.toContain(free.id); expect(free.adv!.org).toBe(0); } run(sim, 60); sound(sim);
  });
});
