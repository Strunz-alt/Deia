import { TECHS, TECH_BY_ID } from '../politics/tech';
import { R, type Job } from '../sim/state';

/**
 * Saberes. Las técnicas de un reino (politics/tech.ts) y las mejoras de un oficio viven en personas concretas:
 * quien las ejerce las lleva en `know`, de 0 a 100, y se van con esa persona si no se las enseñó a nadie ni quedaron por escrito.
 */
export const KNOWS = 30, MASTER = 58;
/** Qué oficios llevan cada técnica. El primero es el que la inventa con más facilidad. */
export const CRAFT_OF: Record<string, Job[]> = {
  agricultura: ['agricultor'], domesticacion: ['pastor', 'cazador', 'agricultor'], almacenaje: ['artesano', 'cocinero', 'agricultor'], redes: ['pescador'], irrigacion: ['agricultor', 'albañil'], medicina: ['médico', 'sacerdote'],
  construccion: ['albañil', 'carpintero', 'leñador'], metalurgia: ['herrero', 'minero'], comercio: ['comerciante', 'funcionario', 'gobernante'], navegacion: ['pescador', 'comerciante', 'carpintero'], moneda: ['comerciante', 'funcionario'], ingenieria: ['albañil', 'carpintero', 'herrero'], arquitectura: ['albañil', 'carpintero'],
  escritura: ['escriba', 'maestro', 'investigador', 'funcionario', 'jurista', 'juez', 'filósofo', 'sacerdote', 'médico', 'comerciante', 'gobernante'], matematicas: ['investigador', 'maestro', 'filósofo', 'funcionario'], filosofia: ['filósofo', 'maestro', 'sacerdote'], imprenta: ['escriba', 'artesano', 'investigador'],
  arqueria: ['soldado', 'cazador', 'guardia'], fortificacion: ['albañil', 'soldado'], equitacion: ['soldado', 'pastor'], armada: ['soldado', 'pescador'], estrategia: ['soldado', 'gobernante', 'guardia'], acero: ['herrero'],
};
/** Mejora de un oficio. `f`: técnica de la que nace; `req`: otras técnicas; `after`: mejora previa; `mat`: lo que se gasta en probarla y hace falta tener a mano; `gain`: cuánto rinde cada oficio en manos de quien la domina; `need`: qué apremio la empuja. */
export interface Craft { id: string; name: string; f: string; req: string[]; after?: string; mat: [number, number][]; gain: Partial<Record<Job, number>>; need?: 'hambre' | 'guerra' | 'peste' | 'obra' | 'frio'; does: string; eco: string; mil?: string; soc?: string }
const c = (id: string, name: string, f: string, gain: Craft['gain'], does: string, eco: string, o: Partial<Craft> = {}): Craft => ({ id, name, f, req: [], mat: [], gain, does, eco, ...o });
export const CRAFTS: Craft[] = [
  c('yunta', 'Arado con yunta', 'agricultura', { agricultor: 0.07 }, 'Los animales tiran del arado y el surco sale más hondo.', 'cada campo pide menos jornadas', { req: ['domesticacion'], mat: [[R.WOOD, 4]], need: 'hambre' }),
  c('reja', 'Reja de hierro', 'agricultura', { agricultor: 0.07 }, 'Una punta de metal abre tierras duras.', 'cada campo pide menos jornadas', { req: ['metalurgia'], after: 'yunta', mat: [[R.INGOTS, 2], [R.WOOD, 3]], need: 'hambre' }),
  c('rotacion', 'Rotación de cultivos', 'agricultura', { agricultor: 0.06 }, 'Un año grano, otro legumbre: la tierra no se cansa.', 'menos trabajo para la misma cosecha', { req: ['almacenaje'], mat: [[R.FOOD, 12]], need: 'hambre', soc: 'afloja el miedo al hambre' }),
  c('abono', 'Abono de corral', 'agricultura', { agricultor: 0.05 }, 'El estiércol vuelve a la tierra.', 'menos trabajo para la misma cosecha', { req: ['domesticacion'], need: 'hambre' }),
  c('noria', 'Noria', 'irrigacion', { agricultor: 0.05 }, 'Una rueda con cangilones sube el agua sola.', 'menos brazos para regar', { mat: [[R.PLANKS, 4]], need: 'hambre' }),
  c('cria', 'Cría selectiva', 'domesticacion', { pastor: 0.12 }, 'Se guardan para cría los mejores animales.', 'el pastor atiende más ganado'),
  c('cardado', 'Cardado de la lana', 'domesticacion', { pastor: 0.05, artesano: 0.06 }, 'La lana se peina antes de hilar.', 'más paño por jornada', { mat: [[R.WOOL, 3]], need: 'frio' }),
  c('palangre', 'Palangre', 'redes', { pescador: 0.12 }, 'Una línea larga con muchos anzuelos.', 'más pesca por jornada', { mat: [[R.WOOD, 2]], need: 'hambre' }),
  c('salazon', 'Salazón y ahumado', 'almacenaje', { cocinero: 0.05 }, 'La comida que se sala o se ahúma dura meses. Donde alguien lo sabe hacer, se pierde una quinta parte menos.', 'se echa a perder menos comida', { mat: [[R.FOOD, 8], [R.WOOD, 4]], need: 'hambre', mil: 'los víveres aguantan más' }),
  c('levadura', 'Masa madre', 'almacenaje', { cocinero: 0.1 }, 'Un poco de masa vieja levanta la nueva.', 'más pan por jornada', { mat: [[R.FOOD, 4]] }),
  c('fuelle', 'Horno de fuelle', 'metalurgia', { herrero: 0.13 }, 'Un fuelle sostiene el fuego fuerte y el metal sale limpio.', 'más metal, herramientas y armas por jornada', { mat: [[R.LEATHER, 2], [R.CLAY, 3], [R.COAL, 2]], need: 'guerra', mil: 'las armas se reponen antes' }),
  c('temple', 'Temple de la hoja', 'metalurgia', { herrero: 0.07 }, 'El hierro al rojo se enfría de golpe y queda duro.', 'menos piezas falladas', { after: 'fuelle', mat: [[R.INGOTS, 2], [R.WATER, 2]], need: 'guerra', mil: 'más armas para la hueste' }),
  c('entibado', 'Entibado de galerías', 'metalurgia', { minero: 0.13 }, 'Marcos de madera sostienen el techo de la mina.', 'más mineral por jornada', { req: ['construccion'], mat: [[R.WOOD, 6]] }),
  c('sierra', 'Sierra de marco', 'construccion', { carpintero: 0.12, 'leñador': 0.05 }, 'Dos personas y una hoja larga sacan tablas parejas.', 'más tablas por jornada', { req: ['metalurgia'], mat: [[R.INGOTS, 1], [R.WOOD, 3]], need: 'obra' }),
  c('mortero', 'Mortero de cal', 'construccion', { 'albañil': 0.09 }, 'Cal, arena y agua unen la piedra.', 'las obras avanzan más rápido', { mat: [[R.STONE, 5], [R.WATER, 2]], need: 'obra', mil: 'las murallas se levantan antes' }),
  c('grua', 'Grúa de rueda', 'ingenieria', { 'albañil': 0.12 }, 'Alguien camina dentro de una rueda y sube bloques enteros.', 'las obras avanzan más rápido', { after: 'mortero', mat: [[R.PLANKS, 5], [R.WOOD, 4]], need: 'obra' }),
  c('torno', 'Torno de pie', 'almacenaje', { artesano: 0.1 }, 'El pie da vueltas a la rueda y quedan libres las dos manos.', 'más piezas por jornada', { mat: [[R.CLAY, 4], [R.WOOD, 2]] }),
  c('telar', 'Telar de pedales', 'construccion', { artesano: 0.11 }, 'Los pedales cruzan los hilos.', 'más ropa por jornada', { after: 'cardado', mat: [[R.PLANKS, 3], [R.WOOL, 2]], need: 'frio' }),
  c('albarda', 'Albarda y recua', 'comercio', { comerciante: 0.12 }, 'La carga se reparte sobre el lomo y no lastima.', 'cada caravana lleva más', { req: ['domesticacion'], mat: [[R.LEATHER, 3]], mil: 'los víveres llegan mejor' }),
  c('partida', 'Partida doble', 'moneda', { comerciante: 0.08 }, 'Cada trato se anota dos veces: lo que entra y lo que sale.', 'quien comercia aprovecha mejor cada viaje', { req: ['escritura'] }),
  c('sutura', 'Sutura y vendaje limpio', 'medicina', { 'médico': 0.15 }, 'Las heridas se lavan, se cosen y se tapan con tela hervida.', 'vuelve antes a trabajar quien se enferma', { mat: [[R.CLOTH, 1], [R.WATER, 2]], need: 'peste', mil: 'sana más gente herida' }),
  c('partear', 'Arte de partear', 'medicina', {}, 'Manos limpias y saber cuándo intervenir. Donde alguien lo ejerce, muere un cuarto menos de recién nacidos.', 'más manos en la generación que viene', { soc: 'mueren menos recién nacidos' }),
  c('estribo', 'Estribo', 'equitacion', { soldado: 0.1 }, 'El jinete se afirma y carga con todo el peso del animal.', 'ninguno', { mat: [[R.INGOTS, 1], [R.LEATHER, 1]], need: 'guerra', mil: 'los jinetes que lo dominan pegan hasta un 10 % más fuerte' }),
  c('compuesto', 'Arco compuesto', 'arqueria', { soldado: 0.08, cazador: 0.08 }, 'Madera, cuerno y tendón pegados: más fuerza en menos arco.', 'la caza rinde más', { mat: [[R.WOOD, 2], [R.LEATHER, 1]], need: 'guerra', mil: 'los arqueros que lo dominan pegan hasta un 8 % más fuerte' }),
  c('abaco', 'Ábaco', 'matematicas', { investigador: 0.12, funcionario: 0.06, maestro: 0.05 }, 'Cuentas ensartadas para sumar sin equivocarse.', 'se calcula y se estudia más rápido', { mat: [[R.WOOD, 1]] }),
  c('almanaque', 'Almanaque de siembras', 'matematicas', { agricultor: 0.04, investigador: 0.06 }, 'Las estrellas dicen cuándo sembrar.', 'menos siembras perdidas', { req: ['agricultura'] }),
];
export const CRAFT: Record<string, Craft> = Object.fromEntries(CRAFTS.map((d) => [d.id, d]));
export const nameOf = (id: string): string => TECH_BY_ID[id]?.name ?? CRAFT[id]?.name ?? id;
export const isTech = (id: string): boolean => !!TECH_BY_ID[id];
/** Oficios que ejercen un saber. */
export const jobsOf = (id: string): Job[] => CRAFT_OF[id] ?? (CRAFT[id] ? [...(Object.keys(CRAFT[id].gain) as Job[]), ...(CRAFT_OF[CRAFT[id].f] ?? [])].filter((j, i, l) => l.indexOf(j) === i) : []);
/** Qué saberes toca cada oficio, y cuánto le rinde cada mejora. */
const byJob = new Map<Job, string[]>(), gains = new Map<Job, [string, number][]>();
for (const id of [...TECHS.map((t) => t.id), ...CRAFTS.map((d) => d.id)]) for (const j of jobsOf(id)) { const l = byJob.get(j); if (l) l.push(id); else byJob.set(j, [id]); }
for (const d of CRAFTS) for (const [j, v] of Object.entries(d.gain) as [Job, number][]) { const l = gains.get(j); if (l) l.push([d.id, v]); else gains.set(j, [[d.id, v]]); }
const NONE: string[] = [];
export const artsOf = (j: Job): string[] => byJob.get(j) ?? NONE;
/** Cuánto más rinde alguien en su oficio por las mejoras que domina. Quien las conoce a medias, las aprovecha a medias. */
export function mastered(p: { job: Job; know?: Record<string, number> }, j: Job = p.job): number {
  const k = p.know, l = k && gains.get(j); if (!l) return 1; let f = 1; for (const [id, g] of l) { const v = k[id]; if (v) f += (g * Math.min(100, v)) / 100; } return f;
}
/** ¿Alguien de la ciudad ejerce este saber? */
export const practised = (s: { edu: { n: Record<string, number> } } | undefined, id: string): boolean => !!s && (s.edu.n[id] ?? 0) > 0;
