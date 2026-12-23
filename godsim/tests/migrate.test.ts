import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { fromText, toText } from '../src/persistence/serialize';
import { make, run, settle } from './helpers';

test('una partida de la versión 1 se abre y sigue andando', () => {
  const a = make('vieja'); settle(a); run(a, TPY * 8); const o = JSON.parse(toText(a)), drop = (x: Record<string, unknown>, ks: string[]) => { for (const k of ks) delete x[k]; };
  // Se le quita todo lo que la versión 1 no conocía.
  o.version = 1; drop(o.w, ['berry', 'fish']); drop(o, ['drops', 'ruins']); for (const p of [...o.people, ...o.graves]) drop(p, ['bag', 'armor', 'cloth', 'xp', 'past', 'pay']); for (const b of o.buildings) drop(b, ['mat', 'res', 'inv']); for (const q of o.animals) drop(q, ['ripe', 'rider']);
  for (const s of o.settlements) { for (const k of ['stock', 'price', 'prod', 'cons']) s[k].length = 9; drop(s, ['mayor', 'stage', 'quota', 'goal', 'cap', 'stores', 'ores', 'near', 'scouted', 'needs', 'next', 'crises', 'lastCrisis', 'escort', 'sold', 'bought']); } o.wildlife.length = 10; o.extinct.length = 10;
  const b = fromText(JSON.stringify(o)), pop = b.st.people.length; expect(pop).toBe(a.st.people.length); run(b, TPY * 3); expect(b.st.people.length).toBeGreaterThan(pop * 0.7); for (const s of b.livingSetts()) expect(s.stock.every(Number.isFinite)).toBe(true);
});
