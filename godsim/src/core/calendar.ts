/**
 * Calendario propio. 1 tick = 1 día; 10 días = 1 mes; 12 meses = 1 año (120 ticks).
 * Un año corto permite ver siglos enteros sin perder el movimiento individual.
 */
export const DAYS_PER_MONTH = 10;
export const MONTHS = 12;
export const TPY = DAYS_PER_MONTH * MONTHS;

export const MONTH_NAMES = [
  'Brotal', 'Lluviar', 'Florecer', 'Solar', 'Mieses', 'Ardor',
  'Vendimia', 'Hojarasca', 'Brumal', 'Escarcha', 'Nevada', 'Vigilia',
];
export const SEASONS = ['Primavera', 'Verano', 'Otoño', 'Invierno'];

export const yearOf = (t: number) => Math.floor(t / TPY) + 1;
export const monthOf = (t: number) => Math.floor((((t % TPY) + TPY) % TPY) / DAYS_PER_MONTH);
export const dayOf = (t: number) => ((((t % TPY) + TPY) % TPY) % DAYS_PER_MONTH) + 1;
export const seasonOf = (t: number) => Math.floor(monthOf(t) / 3);
export const centuryOf = (t: number) => Math.floor((yearOf(t) - 1) / 100) + 1;

/** Desvío de temperatura por mes, en °C. */
export const MONTH_TEMP = [0, 2, 4, 7, 9, 8, 4, 1, -3, -8, -11, -7];

export function dateText(t: number): string {
  return `${dayOf(t)} de ${MONTH_NAMES[monthOf(t)]}, año ${yearOf(t)}`;
}
export function roman(n: number): string {
  const t: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of t) while (n >= v) { s += r; n -= v; }
  return s;
}
