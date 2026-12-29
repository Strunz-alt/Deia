import { describe, expect, it } from 'vitest';
import { PSY, attrBase, injure, psy } from '../src/entities/body';
import { SKS, sk } from '../src/entities/practice';
import { SPECIES } from '../src/entities/species';
import { fromText, toText } from '../src/persistence/serialize';
import { foundGuild } from '../src/orgs/guilds';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { orgLock, speciesLock } from '../src/sim/edit';
import { editView } from '../src/ui/edit';
import { PARTS, PLACES, PTABS, personSheet, place, type PersonTab } from '../src/ui/person';
import type { Person } from '../src/sim/state';
import { run, sound } from './helpers';

const ed = (sim: Sim, p: Person, f: string, v: number | string, i?: number | string) => { sim.send({ k: 'editar', what: 'persona', id: p.id, f, i, v }); sim.flush(); };
const adult = (sim: Sim, f: (p: Person) => boolean = () => true): Person => sim.st.people.find((p) => sim.adult(p) && !p.army && !p.party && !p.master && f(p))!;

describe('ficha y editor', () => {
  it('las cinco solapas se escriben para cualquiera, vivo, chico o muerto, sin huecos', () => {
    const sim = legalCase('republica', 4); run(sim, 200); const a = adult(sim); injure(sim, a, 40, 'corte', 'un lobo'); const l = [a, ...sim.st.people.slice(0, 25), ...sim.st.graves.slice(-5)]; expect(PTABS).toHaveLength(5);
    const before = toText(sim); for (const p of l) for (const [t] of PTABS) { const h = personSheet(sim, p, t); expect(h, `${t} de ${p.name}`).not.toMatch(/undefined|NaN|\[object|null/); expect(h.length).toBeGreaterThan(900); } expect(toText(sim)).toBe(before);
  }, 60000);
  it('todo lo que decían las catorce solapas viejas sigue en alguna sección', () => {
    const OLD: Record<string, string[]> = {
      identidad: ['Nacimiento', 'Raza', 'Cultura', 'Lengua', 'Nacionalidad', 'Residencia', 'Religión', 'Ubicación'], aspecto: ['Altura', 'Peso', 'Complexión', 'Piel', 'Cabello', 'Ojos', 'Miembros', 'Cicatrices', 'Tatuajes'], atributos: ['Fuerza', 'Destreza', 'Constitución'], caracter: PSY.map((d) => d.name),
      habilidades: ['Aptitudes generales', ...SKS.map((d) => d.name)], combate: ['Golpe', 'Defensa', 'Aliento', 'Muertes', 'Heridas', 'Arma', 'Manejo', 'Alcance', 'Un golpe cada', 'Precisión', 'Esquiva', 'Bloqueo', 'Golpe crítico', 'Resistencia a la magia', 'Paso', 'Movilidad', 'Brazo del arma', 'Brazo del escudo', 'Lucidez', 'Protección por zona'],
      mando: ['Grado', 'Puesto'], inventario: ['Peso', 'Arma'], vinculos: ['Madre', 'Padre', 'Pareja', 'Hijos', 'Hermanos'], memoria: ['Olvidar'], historia: ['class="bio"'], necesidades: ['Hambre', 'Sed', 'Cansancio', 'Dolor', 'Ánimo', 'Tensión', 'Lealtad', 'Temperatura', 'Seguridad', 'Techo', 'Compañía', 'Afecto'], organizaciones: ['Tribunal de', 'Trayectoria de aventurero'], reputacion: ['Prestigio', 'Popularidad', 'Autoridad', 'Influencia'],
    }, NEW: Record<string, string[]> = { ahora: ['Oficio', 'Estado', 'Lugar', 'Horario', 'Paga', 'Antes fue'], quiere: ['Avance'], raza: ['Alimento', 'Descendencia', 'Clima', 'Tierras que prefiere'], linaje: ['Casa'], ley: ['Condición'], tiene: ['Oro', 'Grano propio', 'Herramienta', 'Ropa de abrigo', 'Riqueza', 'Impuestos que debe'], ultimo: ['Todos sus recuerdos'] };
    expect(Object.keys(PLACES)).toHaveLength(14); expect(Object.keys(PLACES).sort()).toEqual(Object.keys(OLD).sort());
    const sim = legalCase('republica', 4); run(sim, 200); const p = adult(sim, (q) => !!q.house), foe = adult(sim, (q) => q !== p); injure(sim, p, 40, 'corte', 'un lobo'); p.body!.w.push({ ...p.body!.w[0], sev: 0 }); p.ink = ['tres olas']; p.job = 'soldado'; p.arm = 1; p.due = 3; p.adv = { org: 0, done: 2, failed: 1, slain: 0 } as never; sim.sett(p.set)!.judges.push(p.id); p.rel = [{ id: foe.id, v: 50 }];
    sim.send({ k: 'mente', id: p.id, op: 'recordar', v: 'agravio', n: foe.id } as never); sim.flush(); p.mem[0].t = sim.tick; p.goal = { k: 'venganza', t: 0, a: foe.id, an: '', n: 0, why: 'le robaron' };
    const cut = (id: string): string => { const [t, at] = place(id), h = personSheet(sim, p, t), i = h.indexOf(`data-part="${at}"`); expect(i, id).toBeGreaterThan(0); const j = h.indexOf('data-part="', i + 12); return h.slice(i, j < 0 ? undefined : j); };
    for (const [id, l] of [...Object.entries(OLD), ...Object.entries(NEW)]) { const h = cut(id); for (const w of l) expect(h, `${w} en ${id}`).toContain(w); }
    const menu = personSheet(sim, p, 'resumen', { menu: true }), shut = personSheet(sim, p, 'resumen'); for (const w of ['data-id="mudar"', 'data-id="casar"', 'data-act="heal"', 'data-act="immortal"', 'data-act="curse"', 'Darle una meta', 'Que se vengue de', 'Que recuerde un agravio de']) { expect(menu).toContain(w); expect(shut).not.toContain(w); } expect(shut).toContain('aria-expanded="false"'); expect(shut).toContain('data-play="tomar'); expect(shut).toContain('data-act="follow"');
  }, 60000);
  it('los enlaces entre secciones llevan a una que existe, lo vacío no se muestra y nada figura dos veces', () => {
    const sim = legalCase('republica', 4); run(sim, 200); const known = new Set([...Object.keys(PLACES), ...Object.values(PARTS).flat()]), tabs = Object.keys(PARTS) as PersonTab[]; expect(tabs).toEqual(PTABS.map(([t]) => t)); for (const [t, at] of Object.values(PLACES)) expect(PARTS[t]).toContain(at); expect(place('cualquiera')).toEqual(['resumen', '']); expect(place('toString')).toEqual(['resumen', '']); expect(place('persona')).toEqual(['persona', '']);
    for (const p of [...sim.st.people.slice(0, 60), ...sim.st.graves.slice(-5)]) for (const t of tabs) {
      const h = personSheet(sim, p, t), ids = [...h.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]), keys = [...h.matchAll(/data-key="([^"]+)"/g)].map((m) => m[1]).filter((k) => k.startsWith('p-')); expect(ids).toEqual(PARTS[t].filter((q) => ids.includes(q))); expect(new Set(keys).size).toBe(keys.length); expect(h).not.toMatch(/<\/summary><div><\/div>/); for (const m of h.matchAll(/data-act="part" data-id="([^"]+)"/g)) expect(known.has(m[1]), m[1]).toBe(true);
      const deep = personSheet(sim, p, t, { brief: true }); expect((deep.match(/fold part"[^>]* open/g) ?? []).length).toBeLessThanOrEqual(2);
    }
    const plain = adult(sim, (q) => q.job !== 'soldado' && !sim.st.brass[q.id] && !q.oath && !q.band && !(q.sk?.instruccion)); expect(personSheet(sim, plain, 'bienes')).not.toContain('data-part="mando"'); const kid = sim.st.people.find((q) => !sim.adult(q))!; expect(personSheet(sim, kid, 'resumen', { menu: true })).not.toContain('Darle una meta');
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
