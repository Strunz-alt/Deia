import { expect, test } from 'vitest';
import { A, ARMS } from '../src/entities/gear';
import { ROLES, baseRole } from '../src/military/tables';
import { BADGE, badgeOf, guise, picked } from '../src/render/art/troops';
import type { Person } from '../src/sim/state';

const man = (role: string, arm: string, o: Partial<Person> = {}): Person => ({ unit: ROLES.find((r) => r.id === role)!.unit, arm: A[arm], armor: 1, magic: '', job: 'soldado', ...o }) as unknown as Person;

test('cada clase con su arma se dibuja como lo que es', () => {
  for (const r of ROLES) for (const arm of r.arms) {
    const b = BADGE[guise(r.id, man(r.id, arm))], base = baseRole(r.id);
    if (r.unit === 2 || base.startsWith('cab_')) expect(b, r.id).toBe('jinete');
    else if (base === 'exploradores') expect(b).toBe('vista'); else if (['ingenieros', 'zapadores', 'artilleria'].includes(base)) expect(b, r.id).toBe('asedio');
    else expect(b, `${r.id} con ${arm}`).toBe(ARMS[A[arm]].reach > 3 ? 'tirador' : 'infante');
  }
});

test('el dibujo no miente: un arquero que quedó con lanza no se ve como arquero', () => {
  expect(guise('arqueros', man('arqueros', 'lanza'))).toBe('lanza'); expect(guise('piqueros', man('piqueros', 'pica'))).toBe('pica'); expect(guise('ligera', man('ligera', 'daga', { magic: 'fuego', job: 'sacerdote' }))).toBe('mago');
});

test('el signo sale para todas las clases y las escogidas se marcan', () => {
  for (const r of ROLES) expect(badgeOf(r.id), r.id).toBeTruthy(); expect(badgeOf('cab_pesada')).toBe('jinete'); expect(picked('real')).toBe(true); expect(picked('milicia')).toBe(false);
});
