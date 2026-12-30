import { SPECIES } from './races';

/** Razas que el juego muestra primero, porque cada una cambia una regla distinta. Es un dato aparte: no toca la tabla de razas ni el orden de `Person.sp`. */
export interface Featured { key: string; /** Lo que la distingue, en dos o tres palabras. */ mark: string; /** Una frase para elegirla. */ line: string }
export const FEATURED: readonly Featured[] = [
  { key: 'humano', mark: 'Crecen rápido', line: 'Versátiles y de vida corta. Se adaptan a casi todo.' },
  { key: 'elfo', mark: 'Muy longevos', line: 'Viven 170 años y tienen pocos hijos.' },
  { key: 'enano', mark: 'Mina y fragua', line: 'Cómodos en la altura y el frío, de vida larga.' },
  { key: 'orco', mark: 'Hechos para pelear', line: 'Fuertes y numerosos. Mueren jóvenes.' },
  { key: 'centauro', mark: 'Los más veloces', line: 'Dueños del llano, torpes en la montaña.' },
  { key: 'aviaro', mark: 'Vuelan', line: 'Cruzan montes y agua. En el suelo son frágiles.' },
  { key: 'triton', mark: 'Nadan sin barcos', line: 'Viven en la orilla y pelean mejor que comercian.' },
  { key: 'insectoide', mark: 'Colmena', line: 'Unas pocas reinas ponen por toda la ciudad.' },
  { key: 'golem', mark: 'Se construyen', line: 'Comen piedra, no se enferman y duran siglos.' },
  { key: 'esqueleto', mark: 'No comen', line: 'No nacen: vuelven por un rito.' },
];
/** Sus números de raza, en el orden en que se muestran. */
export const FEATURED_SP: readonly number[] = FEATURED.map((f) => SPECIES.findIndex((s) => s.key === f.key));
export const isFeatured = (sp: number): boolean => FEATURED_SP.includes(sp);
