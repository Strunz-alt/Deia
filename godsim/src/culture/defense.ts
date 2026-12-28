import type { Culture } from '../sim/state';
import { PEOPLE } from './peoples';

/**
 * Cómo entiende la defensa cada cultura. No depende de la raza: sale de su cosmovisión, varía de un pueblo a otro
 * aunque sean parientes, y cambia con lo que les pasa (guerras, sitios, siglos de paz).
 */
export type Way = 'murallas' | 'empalizadas' | 'terraplenes' | 'abierta' | 'vigias' | 'ciudadela' | 'natural';
export const WAYS: Record<Way, { name: string; desc: string }> = {
  murallas: { name: 'Ciudad amurallada', desc: 'Rodea la ciudad con muro de piedra en cuanto sabe y puede; antes, con troncos.' },
  empalizadas: { name: 'Empalizadas', desc: 'Prefiere la madera, que se levanta rápido. Pasa a la piedra sólo si el peligro es grande.' },
  terraplenes: { name: 'Terraplenes y fosos', desc: 'Mueve tierra: zanja y lomo alrededor de la ciudad. Pide pocas cosas y muchas manos.' },
  abierta: { name: 'Ciudad abierta', desc: 'Desprecia los muros: su defensa son sus soldados, y mantiene más.' },
  vigias: { name: 'Puestos de vigilancia', desc: 'No cierra la ciudad: levanta más torres para ver venir al enemigo.' },
  ciudadela: { name: 'Ciudadela', desc: 'Fortifica sólo el corazón de la ciudad y deja afuera los barrios.' },
  natural: { name: 'Defensas naturales', desc: 'Se apoya en montes, ríos y mar, y cierra con tierra sólo lo que queda abierto.' },
};
/** Aprecio por los muros y forma preferida de cada cosmovisión, con las otras que alguna vez toma. */
const BASE: Record<string, [number, Way, Way[]]> = {
  mesopotamia: [78, 'murallas', ['ciudadela']], egipto: [44, 'ciudadela', ['natural', 'murallas']], atenas: [64, 'murallas', ['abierta', 'ciudadela']], esparta: [14, 'abierta', ['vigias']], roma: [68, 'murallas', ['terraplenes']],
  india: [58, 'ciudadela', ['terraplenes', 'murallas']], china: [84, 'terraplenes', ['murallas']], hebrea: [56, 'murallas', ['natural']], persia: [42, 'ciudadela', ['vigias']], germania: [48, 'empalizadas', ['terraplenes', 'abierta']],
  mexica: [32, 'natural', ['abierta', 'ciudadela']], andina: [52, 'ciudadela', ['natural', 'terraplenes']], japon: [40, 'ciudadela', ['empalizadas']], otomana: [54, 'murallas', ['vigias', 'ciudadela']],
};
/** Se deduce de la lengua y el número de la cultura, así dos pueblos de la misma raza y cosmovisión pueden ser distintos. */
export function doctrineOf(c: Pick<Culture, 'id' | 'lang' | 'cosmos'>, from?: Culture['fort']): Culture['fort'] {
  const [v, way, alt] = BASE[c.cosmos] ?? PEOPLE[c.cosmos]?.fort ?? [50, 'murallas', []], h = (c.lang * 37 + c.id * 101) % 1000, w = h % 10 < 3 && alt.length ? alt[h % alt.length] : way, n = Math.max(0, Math.min(100, (from ? (from.v + v) / 2 : v) + (h % 41) - 20)); return { v: Math.round(n), way: from && h % 10 > 3 ? from.way : w };
}
export const leansTo = (v: number): string => (v < 20 ? 'desprecia los muros' : v < 40 ? 'no confía mucho en los muros' : v < 60 ? 'los levanta si hacen falta' : v < 80 ? 'aprecia los muros' : 'no concibe una ciudad sin muros');
/** Formas de defenderse que encierran algo con muro. */
export const walled = (w: Way): boolean => w !== 'abierta' && w !== 'vigias';
