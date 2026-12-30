import { FEATURED_SP, isFeatured } from '../entities/featured';
import { SPECIES, type Clan } from '../entities/races';
import { BUILD_CATS, GROUPS, toolById, type Tool } from './tools';
import type { PanelId } from './panels';
import { FAV, ordered, prefs, type Mode, type Prefs } from './prefs';

/**
 * Cómo se reparten las herramientas en la barra. Son sólo datos: para sumar una categoría o mudar un poder se toca esta lista.
 * Cada herramienta vive en un solo lugar; `tests/ui.test.ts` exige que no falte ninguna.
 */
export interface Sub { id: string; name: string; tools: string[]; /** Se muestra en grupos con nombre, que pueden repetir algo de otra subcategoría. El orden propio se guarda por grupo. */ sets?: Omit<Sub, 'sets'>[]; /** Muestra cómo y con qué estilo se construye. */ works?: boolean; /** Ventanas que ayudan a esta tarea. */ panels?: PanelId[] }
export interface Category { id: string; name: string; icon: string; desc: string; subs: Sub[] }

const from = (g: string, i: number) => GROUPS.find((q) => q.id === g)!.sets[i].map((t) => t.id), built = (cat: string) => from('construir', 1 + BUILD_CATS.findIndex(([c]) => c === cat));
const CLAN_TAB: Record<Clan, string> = { clasica: 'Clásicas', monstruosa: 'Monstruosas', sobrenatural: 'Sobrenaturales', animal: 'Animales con habla', acuatica: 'Acuáticas' };
export const CATEGORIES: Category[] = [
  { id: 'creacion', name: 'Creación', icon: 'terreno', desc: 'Terreno, vegetación, agua, montañas y todo lo que se construye.', subs: [
    { id: 'relieve', name: 'Relieve', tools: ['subir', 'bajar', 'bosque', 'talar', 'fertil', 'r-campo', 'r-camino'] }, { id: 'suelos', name: 'Suelos y agua', tools: from('terreno', 1) }, { id: 'vetas', name: 'Yacimientos', tools: from('terreno', 2) }, { id: 'regiones', name: 'Regiones únicas', tools: from('regiones', 0), panels: ['criaturas'] },
    ...BUILD_CATS.filter(([c]) => c !== 'defensa').map(([c, n]): Sub => ({ id: c, name: c === 'culturas' ? 'De cada cultura' : n, tools: built(c), works: true })), { id: 'obras', name: 'Obras', tools: ['r-terminar', 'r-subir', 'r-arreglar', 'r-estilo'], works: true }] },
  { id: 'vida', name: 'Vida', icon: 'vida', desc: 'Pueblos, animales y lo que les pasa a sus cuerpos.', subs: [
    { id: 'destacadas', name: 'Destacadas', tools: FEATURED_SP.map((i) => 's' + i) }, { id: 'razas', name: 'Todas las razas', tools: SPECIES.flatMap((_, i) => (isFeatured(i) ? [] : ['s' + i])), sets: (Object.keys(CLAN_TAB) as Clan[]).map((c) => ({ id: c, name: CLAN_TAB[c], tools: SPECIES.flatMap((d, i) => (d.clan === c ? ['s' + i] : [])) })) }, { id: 'animales', name: 'Animales', tools: from('vida', 1), panels: ['datos'] }, { id: 'cuerpos', name: 'Salud y edad', tools: ['curacion', 'cordura', 'g-joven', 'g-viejo', 'c-hijos', 'copiar', 'resurreccion'] }] },
  { id: 'civilizaciones', name: 'Civilizaciones', icon: 'ciudades', desc: 'Ciudades, reinos, culturas y personajes.', subs: [
    { id: 'ciudades', name: 'Ciudades', tools: ['l-colonia', 'l-ampliar', 'l-nadie', 'transmitir', 'v-capital', 'v-ceder', 'v-independencia'], panels: ['ciudades', 'culturas'] }, { id: 'reinos', name: 'Reinos', tools: ['bandera', 't-unir', 't-vasallo', 't-liberar', 'motin', 'v-revuelta'], panels: ['reinos'] },
    { id: 'personas', name: 'Personas', tools: ['jugar', 'mano', 'iman', 'mudar', 'coronar', 'casar', 'predicar'], panels: ['personas', 'casas', 'credos'] }] },
  { id: 'naturaleza', name: 'Naturaleza', icon: 'clima', desc: 'Clima, agua y desastres naturales.', subs: [
    { id: 'tiempo', name: 'Clima', tools: ['calor', 'frio', 'lluvia', 'sequia', 'inundacion'], panels: ['normas'] }, { id: 'naturales', name: 'Desastres naturales', tools: ['rayo', 'fuego', 'tornado', 'terremoto', 'tsunami', 'volcan', 'plaga'] }] },
  { id: 'militar', name: 'Militar', icon: 'guerras', desc: 'Guerras, ejércitos, defensas y golpes.', subs: [
    { id: 'guerra', name: 'Guerra y paz', tools: ['t-guerra', 't-paz', 't-alianza', 't-romper'], panels: ['guerras'] }, { id: 'ejercito', name: 'Ejércitos', tools: ['g-reclutar', 'g-armar', 'g-entrenar', 'general', 'golpe', 'c-barco'], panels: ['ejercitos'] }, { id: 'defensa', name: 'Defensas', tools: built('defensa'), works: true }] },
  { id: 'magia', name: 'Magia', icon: 'magia', desc: 'Dones, criaturas fantásticas y aventureros.', subs: [
    { id: 'dones', name: 'Dones', tools: ['arcano', 'bendicion', 'purificar', 'inmortalidad', 'maldicion', 'locura'] }, { id: 'malignas', name: 'Criaturas malignas', tools: from('mitos', 0), panels: ['criaturas'] }, { id: 'bondadosas', name: 'Criaturas bondadosas', tools: from('mitos', 1), panels: ['criaturas'] }, { id: 'aventura', name: 'Aventureros', tools: ['partida'], panels: ['gremios'] }] },
  { id: 'destruccion', name: 'Destrucción', icon: 'desastres', desc: 'Lo que arrasa. Pregunta antes si va a alcanzar a gente o edificios.', subs: [
    { id: 'ruina', name: 'Ruina', tools: ['borrar', 'meteorito', 'bomba', 'atomica', 'lava', 'acido', 'radiacion', 'corrupcion', 'fuerza', 'vacio'] }] },
  { id: 'administracion', name: 'Administración', icon: 'normas', desc: 'Recursos, relaciones y condiciones del mundo.', subs: [
    { id: 'recursos', name: 'Recursos', tools: ['c-llenar', 'c-vaciar'], panels: ['comparar', 'datos'] }, { id: 'trato', name: 'Relaciones', tools: ['t-comercio', 't-tributo', 't-amistad', 't-rencor'], panels: ['guerras'] }, { id: 'mundo-reglas', name: 'El mundo', tools: [], panels: ['normas', 'tecnica'] }] },
];
export const catById = (id: string): Category | undefined => CATEGORIES.find((c) => c.id === id);
const HOME = new Map<string, [Category, Sub]>(CATEGORIES.flatMap((c) => c.subs.flatMap((s) => s.tools.map((t): [string, [Category, Sub]] => [t, [c, s]]))));
/** Dónde vive una herramienta. */
export const homeOf = (id: string): [Category, Sub] | undefined => HOME.get(id);

/** Lo que muestra el modo básico; el resto queda detrás de un botón y en el buscador. */
const BASIC = new Set(['subir', 'bajar', 'bosque', 'fertil', 'b5', 'b7', 'b14', 'b15', 'b3', 'b2', 'b1', 'm1', 'm2', 'm4', 'e-casa', 'e-pozo', 'e-granja', 'e-almacen', 'e-herreria', 'e-mercado', 'e-puerto', 'e-taberna', 'e-ayuntamiento', 'e-palacio', 'e-templo', 'e-biblioteca', 'e-hospital', 'e-muralla', 'e-torre', 'e-cuartel', 'r-terminar', 'r-arreglar', ...SPECIES.map((_, i) => 's' + i), 'a1', 'a2', 'a4', 'a6', 'a7', 'curacion', 'g-joven', 'resurreccion', 'l-colonia', 'l-ampliar', 'bandera', 'jugar', 'mano', 'coronar', 'casar', 'lluvia', 'calor', 'frio', 'sequia', 'rayo', 'fuego', 'tornado', 'terremoto', 'volcan', 'plaga', 't-guerra', 't-paz', 't-alianza', 'g-armar', 'g-reclutar', 'arcano', 'bendicion', 'maldicion', 'm-dragon', 'm-gigante', 'm-trol', 'm-esqueleto', 'm-unicornio', 'm-hada', 'm-golem', 'partida', 'borrar', 'meteorito', 'bomba', 'atomica', 'c-llenar', 't-comercio', 't-amistad', 't-rencor']);
export const isBasic = (id: string): boolean => BASIC.has(id);
/** Herramientas de una subcategoría, en el orden de quien juega y según el modo. */
export const toolsOf = (s: Sub, p: Prefs = prefs, all = false): Tool[] => ordered(p, s.id, s.tools).map(toolById).filter((t): t is Tool => !!t && (all || p.mode !== 'basico' || BASIC.has(t.id)));
export const hiddenIn = (s: Sub, p: Prefs = prefs): number => (p.mode === 'basico' ? s.tools.length - toolsOf(s, p).length : 0);
const ADMIN = ['administracion', 'civilizaciones', 'militar', 'creacion', 'vida', 'naturaleza', 'magia', 'destruccion'];
/** Orden de las categorías: en administración van primero las de gobernar. */
export const categories = (mode: Mode = prefs.mode): Category[] => (mode === 'admin' ? ADMIN.map((id) => catById(id)!) : CATEGORIES);
export const handy = (p: Prefs = prefs): { fav: Tool[]; recent: Tool[] } => { const f = (l: string[]) => l.map(toolById).filter((t): t is Tool => !!t); return { fav: f(p.fav), recent: f(p.recent.filter((q) => !p.fav.includes(q))) }; };
/** Ids del grupo que se está ordenando. */
export const idsOf = (group: string): string[] => (group === FAV ? prefs.fav : CATEGORIES.flatMap((c) => c.subs.flatMap((s) => [s, ...(s.sets ?? [])])).find((s) => s.id === group)?.tools ?? []);

/** Las ventanas de Mundo: las de todos los días a la vista y el resto detrás de «Más», por tema. Cada una está una sola vez. */
export const FRONT: PanelId[] = ['cronica', 'favoritos', 'historias', 'reinos', 'ciudades', 'personas', 'guerras'];
export const BEHIND: [string, PanelId[]][] = [['Poder', ['ejercitos', 'casas', 'destacados']], ['Saber y fe', ['tecnica', 'credos', 'culturas']], ['Fantasía', ['criaturas', 'gremios']], ['Análisis', ['comparar', 'datos', 'normas']]];
/** En administración se adelanta lo que sirve para gobernar. */
const RULE: PanelId[] = ['comparar', 'datos', 'reinos', 'ciudades', 'guerras'];
export function windows(mode: Mode = prefs.mode): { front: PanelId[]; behind: [string, PanelId[]][] } { if (mode !== 'admin') return { front: FRONT, behind: BEHIND }; return { front: [...RULE, ...FRONT.filter((p) => !RULE.includes(p))], behind: BEHIND.map(([n, l]): [string, PanelId[]] => [n, l.filter((p) => !RULE.includes(p))]) }; }

/** Poderes que arrasan: preguntan antes si hay algo que perder. Los que se pintan arrastrando no preguntan. */
export const RUINOUS = new Set(['fuego', 'tornado', 'terremoto', 'tsunami', 'inundacion', 'sequia', 'meteorito', 'volcan', 'plaga', 'radiacion', 'corrupcion', 'acido', 'bomba', 'atomica', 't-unir', 'c-vaciar']);
