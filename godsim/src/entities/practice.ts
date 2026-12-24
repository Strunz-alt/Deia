import { AT } from './attrs';
import { attrBase, edge, has, psy } from './body';
import { ARMS } from './gear';
import { SPECIES } from './species';
import type { Sim } from '../sim/sim';
import { S, type Job, type Person, type Settlement } from '../sim/state';

/** Habilidades que sólo crecen usándolas. Mientras nadie las practicó, salen de las seis aptitudes generales. */
export interface SkDef { id: string; name: string; group: 'Armas' | 'Defensa' | 'Cuerpo' | 'Oficios y mundo'; /** Aptitud general de la que parte y peso. */ from: [number, number]; /** Atributo que fija su techo. */ at: number; does: string }
const D = (id: string, name: string, group: SkDef['group'], from: [number, number], at: number, does: string): SkDef => ({ id, name, group, from, at, does });
export const SKS: SkDef[] = [
  D('espadas', 'Espadas', 'Armas', [S.COMBAT, 0.5], AT.DES, 'acierto y daño con espadas'), D('hachas', 'Hachas', 'Armas', [S.COMBAT, 0.5], AT.FUE, 'acierto y daño con hachas'), D('mazas', 'Mazas y bastones', 'Armas', [S.COMBAT, 0.5], AT.FUE, 'acierto y daño con mazas, martillos y bastones'), D('lanzas', 'Lanzas', 'Armas', [S.COMBAT, 0.5], AT.DES, 'acierto y daño con lanzas, picas y alabardas'), D('dagas', 'Dagas', 'Armas', [S.COMBAT, 0.45], AT.DES, 'acierto y daño con dagas'), D('arcos', 'Arcos', 'Armas', [S.COMBAT, 0.5], AT.PER, 'acierto y daño a distancia'),
  D('defensa', 'Defensa', 'Defensa', [S.COMBAT, 0.45], AT.VOL, 'cuánto frena al bloquear'), D('esquiva', 'Esquiva', 'Defensa', [S.COMBAT, 0.4], AT.DES, 'golpes que evita'),
  D('fuerza', 'Fuerza', 'Cuerpo', [S.FIELD, 0], AT.FUE, 'suma al atributo Fuerza'), D('resistencia', 'Resistencia', 'Cuerpo', [S.FIELD, 0], AT.CON, 'suma a Constitución y recupera antes el aliento'), D('velocidad', 'Velocidad', 'Cuerpo', [S.FIELD, 0], AT.DES, 'paso más rápido'),
  D('supervivencia', 'Supervivencia', 'Oficios y mundo', [S.FIELD, 0.5], AT.SAB, 'los víveres de una partida rinden más'), D('exploracion', 'Exploración', 'Oficios y mundo', [S.LORE, 0.3], AT.PER, 'la partida viaja más rápido'), D('caza', 'Caza', 'Oficios y mundo', [S.COMBAT, 0.4], AT.PER, 'acierta más a las presas'), D('sigilo', 'Sigilo', 'Oficios y mundo', [S.TRADE, 0.25], AT.DES, 'deja menos testigos y sorprende'),
  D('medicina', 'Medicina', 'Oficios y mundo', [S.LORE, 0.4], AT.INT, 'cura más y deja menos secuelas'), D('alquimia', 'Alquimia', 'Oficios y mundo', [S.LORE, 0.25], AT.INT, 'pociones mejores'), D('magia', 'Magia', 'Oficios y mundo', [S.LORE, 0.4], AT.SAB, 'conjuros más fuertes'), D('persuasion', 'Persuasión', 'Oficios y mundo', [S.TRADE, 0.5], AT.CAR, 'convence más y cae mejor'), D('herreria', 'Herrería', 'Oficios y mundo', [S.CRAFT, 0.5], AT.FUE, 'trabaja más rápido en la fragua y repara mejor'),
];
export const SK = Object.fromEntries(SKS.map((d) => [d.id, d])) as Record<string, SkDef>;
export const sk = (p: Person, id: string): number => { const d = SK[id]; return Math.max(p.sk?.[id] ?? 0, p.skills[d.from[0]] * d.from[1]); };
const slow = (sim: Sim, p: Person) => sim.age(p) > SPECIES[p.sp].life * 0.75;
/** Hasta dónde puede llegar alguien, según su cabeza y su cuerpo. */
export const cap = (p: Person, id: string): number => Math.min(100, 48 + attrBase(p, AT.INT) * 0.25 + attrBase(p, SK[id].at) * 0.35);
/** Practica: cuanto más sabe, menos avanza. `n` 1 es una jornada provechosa. */
export function practice(sim: Sim, p: Person, id: string, n = 1): void {
  const v = sk(p, id), top = cap(p, id); if (v >= top) return;
  const g = n * Math.pow(1 - v / top, 1.15) * (1 + edge(p, AT.INT) + (psy(p, 'disciplina') - 50) / 220) * (has(p, 'talentoso') ? 1.33 : has(p, 'torpe') ? 0.7 : 1) * (slow(sim, p) ? 0.5 : 1); if (g <= 0) return; (p.sk ??= {})[id] = Math.round((v + g) * 100) / 100;
}
const CLASS: Record<string, string> = { espada: 'espadas', jopesh: 'espadas', xifos: 'espadas', gladio: 'espadas', tachi: 'espadas', yatagan: 'espadas', macuahuitl: 'espadas', mandoble: 'espadas', hacha: 'hachas', hacha_pico: 'hachas', francisca: 'hachas', daga: 'dagas', arco: 'arcos', ballesta: 'arcos', honda: 'arcos', arco_recurvo: 'arcos', lanza: 'lanzas', pica: 'lanzas', alabarda: 'lanzas', dori: 'lanzas', ge: 'lanzas', lanza_cab: 'lanzas' };
export const armSkill = (arm: number): string => CLASS[ARMS[arm].id] ?? 'mazas';
/** Manejo del arma que empuña. */
export const mastery = (p: Person): number => sk(p, armSkill(p.arm));

/** Qué enseña cada oficio con sólo ejercerlo. */
const TRADE: Partial<Record<Job, [string, number][]>> = { herrero: [['herreria', 0.5], ['fuerza', 0.25]], minero: [['fuerza', 0.4], ['resistencia', 0.3]], leñador: [['fuerza', 0.4], ['hachas', 0.1]], 'albañil': [['fuerza', 0.3], ['resistencia', 0.2]], agricultor: [['resistencia', 0.25]], pastor: [['supervivencia', 0.25]], cazador: [['caza', 0.5], ['sigilo', 0.3], ['arcos', 0.2]], pescador: [['supervivencia', 0.2]], comerciante: [['persuasion', 0.45], ['velocidad', 0.1]], 'médico': [['medicina', 0.55], ['alquimia', 0.3]], hechicero: [['magia', 0.5], ['alquimia', 0.2]], sacerdote: [['persuasion', 0.3], ['medicina', 0.1]], 'filósofo': [['persuasion', 0.35]], jurista: [['persuasion', 0.35]], gobernante: [['persuasion', 0.3]], aventurero: [['supervivencia', 0.35], ['exploracion', 0.35], ['velocidad', 0.2]] };
export function practiceMonth(sim: Sim, p: Person, s: Settlement, yard: boolean): void {
  for (const [id, n] of TRADE[p.job] ?? []) practice(sim, p, id, n * 2);
  if (p.job !== 'soldado' && p.job !== 'guardia' && p.job !== 'aventurero') return; const id = armSkill(p.arm);
  // Se aprende de quien sabe más: el mejor de la ciudad enseña, y un patio de armas lo hace rendir.
  let best = 0; const l = sim.mem(s.id); for (let i = 0; i < 6 && l.length; i++) { const q = l[(p.id * 7 + sim.tick + i * 31) % l.length]; if (!q.dead && q !== p) best = Math.max(best, sk(q, id)); }
  const n = (yard ? 1.1 : 0.6) * (best > sk(p, id) + 10 ? 1.6 : 1); practice(sim, p, id, n); practice(sim, p, 'defensa', n * 0.7); practice(sim, p, 'esquiva', n * 0.5); practice(sim, p, 'resistencia', n * 0.4); practice(sim, p, 'fuerza', n * 0.3);
}
/** Nivel en palabras. */
export const levelName = (v: number): string => (v < 8 ? 'Sin práctica' : v < 25 ? 'Principiante' : v < 45 ? 'Aprendiz' : v < 65 ? 'Diestro' : v < 82 ? 'Experto' : 'Maestro');
