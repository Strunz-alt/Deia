import { Rng, hashSeed } from '../core/rng';
import { SPECIES } from '../entities/species';

/** Cómo se puebla un mundo nuevo: qué razas, cuántas civilizaciones, con qué frecuencia y qué tan juntas. */
export interface Peopling { /** Civilizaciones iniciales; sin dato, una por raza. */ civs?: number; /** Frecuencia de cada raza: 0,4 rara, 1 normal, 2,5 abundante. */ weight?: Record<number, number>; spread?: Spread; /** Personas con que nace cada civilización; sin dato, FOUNDERS. */ band?: number }
/** De cuánta gente parte cada civilización. Con más gente hay reinos, ciudades y huestes más grandes, y la máquina trabaja más. */
export const FOUNDERS = 16;
export const BANDS: [number, string, string][] = [[16, 'Familias', '16 personas. Las primeras guerras las pelean partidas de diez.'], [40, 'Tribu', '40 personas. Hay huestes de decenas en pocas décadas.'], [80, 'Pueblo', '80 personas. Reinos grandes desde el principio. Pide más a la máquina.']];
/** Nadie funda un mundo ya lleno: entre todos no pasan de la mitad del tope de población. */
export const bandSize = (how: Peopling, civs: number, cap: number): number => { const n = how.band ?? FOUNDERS; return n <= FOUNDERS ? n : Math.max(FOUNDERS, Math.min(n, Math.floor((cap * 0.5) / Math.max(1, civs)))); };
export type Spread = 'apartadas' | 'vecinas' | 'mezcladas';
export const SPREADS: [Spread, string, string][] = [['apartadas', 'Apartadas', 'Cada civilización nace lejos de las demás.'], ['vecinas', 'Vecinas', 'Todas nacen en la misma región y se van a cruzar enseguida.'], ['mezcladas', 'Mezcladas', 'Cada ciudad nace con gente de dos razas que conviven.']];
export const FREQ: [number, string][] = [[0.4, 'rara'], [1, 'normal'], [2.5, 'abundante']];
/** Nacen, viven o vuelven por algo que no es natural. */
export const uncanny = (sp: number): boolean => SPECIES[sp].clan === 'sobrenatural' || SPECIES[sp].breed === 'taller' || SPECIES[sp].breed === 'rito';

/** Reparte las civilizaciones: primero una por raza, las más frecuentes antes; lo que sobra se sortea por frecuencia. Azar propio de la semilla. */
export function roster(seed: number, species: number[], how: Peopling): number[] {
  const n = how.civs ?? species.length; if (!species.length || (n === species.length && !how.weight)) return species; const rng = new Rng(hashSeed('pueblos:' + seed)), w = (s: number) => how.weight?.[s] ?? 1, out: number[] = [];
  const draw = (l: number[]) => { let t = rng.next() * l.reduce((a, s) => a + w(s), 0); for (const s of l) if ((t -= w(s)) <= 0) return s; return l[l.length - 1]; };
  while (out.length < n) { const fresh = species.filter((s) => !out.includes(s)); out.push(draw(fresh.length ? fresh : species)); } return out;
}
