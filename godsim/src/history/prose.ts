/**
 * Pule las frases generadas: artículos («contra Reino de X» -> «contra el Reino de X»),
 * tratamientos («Muere Rey Juan» -> «Muere el rey Juan») y singulares («1 muertos» -> «1 muerto»).
 */
const ART: Record<string, string> = { Reino: 'el', Imperio: 'el', Tribu: 'la', República: 'la', Señoría: 'la', Confederación: 'la', 'Ciudad-Estado': 'la', Culto: 'el', Fe: 'la', Senda: 'la', Hijos: 'los', Orden: 'la', Democracia: 'la', Teocracia: 'la', Dictadura: 'la' };
const NOUN = new RegExp(`(^|[^\\s]+ )(${Object.keys(ART).join('|')})(?= de [A-ZÁÉÍÓÚÑ])`, 'g');
const TM = 'Cacique|Rey|Regente|Cónsul|Síndico|Emperador|Portavoz|Profeta|Estratego|Pontífice|Dictador', TF = 'Cacica|Reina|Síndica|Emperatriz|Profetisa|Estratega|Suma Sacerdotisa|Dictadora';
const TITLE = new RegExp(`(^|[^\\s]+ )(${TM}|${TF}) (?=[A-ZÁÉÍÓÚÑ])`, 'g');
const TITLE_END = new RegExp(`\\bcomo (${TM}|${TF})(?![a-záéíóú])`, 'g');
const FEM = new RegExp(`^(${TF})$`);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

function withArticle(pre: string, art: string): string {
  const p = pre.trim();
  if (!p || /[.:?]$/.test(p)) return pre + cap(art) + ' ';
  if (/^(el|la|los|del|al)$/i.test(p)) return pre;
  if (art === 'el' && (p === 'de' || p === 'a')) return (p === 'de' ? 'del' : 'al') + ' ';
  return pre + art + ' ';
}
/** Plurales que no se arreglan con quitar la ese. */
const ODD: Record<string, string> = { meses: 'mes', veces: 'vez', ciudades: 'ciudad', leyes: 'ley', mujeres: 'mujer', matrimonios: 'matrimonio', millones: 'millón', batallones: 'batallón', galeones: 'galeón', expediciones: 'expedición', acciones: 'acción', generaciones: 'generación', votaciones: 'votación', razones: 'razón', señores: 'señor', labradores: 'labrador', trabajadores: 'trabajador', cazadores: 'cazador', edades: 'edad', deudores: 'deudor', mercaderes: 'mercader', fieles: 'fiel', lugares: 'lugar', altares: 'altar', talleres: 'taller', hogares: 'hogar', jueces: 'juez', luces: 'luz', voces: 'voz' };
export const singular = (w: string): string => ODD[w] ?? w.replace(/s$/, '');
/** «1 casa», «3 casas»: el número y la palabra siempre concuerdan. */
export const count = (n: number, many: string, one = singular(many)): string => `${n} ${n === 1 ? one : many}`;
const NOUNS = 'años|habitantes|días|personas|casillas|leyes|caídos|soldados|combatientes|veces|unidades|meses|vecinos|parcelas|muertes|hechos|muertos|muertas|monedas|medidas|kilos|juristas|fieles|defensores|vidas|tripulantes|tramos|reinos|razas|puntos|pueblos|normas|mercenarios|hijos|heridas|heridos|encargos|deudas|ciudades|almas|árboles|votos|veteranos|usos|tablillas|saberes|refugiados|recursos|recuerdos|reclutas|rasgos|presos|pasos|partidas|ordenanzas|obras|miembros|lugares|jornadas|horas|hombres|mujeres|guerras|guardias|grados|familias|enfermos|enemigos|edificios|discípulos|descendientes|derrotas|victorias|capítulos|batallas|barcos|aventureros|asentamientos|armas|armaduras|adultos|colonos|causas|juicios|tratados|libros|escuelas|gremios|casas|talleres|animales|criaturas|alumnos|maestros|jueces|semanas|generaciones|cónyuges|esclavos|testigos|páginas|noticias|compañías|legiones|tiros|golpes|intentos|litros|raciones|cautivos|rehenes|noches|cuotas|yacimientos|sacerdotes';
const TAGS = '((?:<[^<>]*>)*)', LONE = new RegExp(`(?<![\\d.,:/-]|de cada |[Aa]ño |[Dd]ía )\\b1((?:</[^<>]*>)*) (${NOUNS})(?![a-záéíóúñ])`, 'g');
const AND = new RegExp(` y ${TAGS}(?=(?:[Hh]?[IiÍí]|Y)(?![aeouáéóú]))`, 'g'), OR = new RegExp(` o ${TAGS}(?=[Hh]?[OoÓó])`, 'g');
/** Lo que depende de la palabra de al lado, con o sin etiquetas en el medio: «e Isaldo», «u Osba», «1 año», «del Sudor». Se aplica a todo lo que se escribe o se muestra. */
export function polish(s: string): string {
  return s.replace(AND, ' e $1').replace(OR, ' u $1').replace(/\b([Dd])e el (?=[A-ZÁÉÍÓÚÑa-záéíóúñ])/g, '$1el ').replace(/\b([Aa]) el (?=[A-ZÁÉÍÓÚÑa-záéíóúñ])/g, '$1l ')
    .replace(/\ba los 1 años?\b/g, 'al año de vida').replace(/\ba los 0 años\b/g, 'antes de cumplir un año').replace(LONE, (_m, t: string, w: string) => `1${t} ${singular(w)}`);
}
/** Género de un nombre por su primera palabra. */
const SHE = /^(Fiebre|Peste|Tos|Fe|Orden|Hermandad|Ciudad|Libertad|Luz|Flor|Legión|Confederación|Federación|Unión|Capital|Nube|Nieve|Torre|Ley|Hueste|Podredumbre|Costumbre|Muchedumbre)$/i, HE = /^(Cometa|Día|Mapa|Planeta|Clima|Profeta|Poeta|Guardia|Patriarca)$/i;
export const fem = (name: string): boolean => { const w = name.trim().split(/[ -]/)[0]; return SHE.test(w) || (/as?$/i.test(w) && !HE.test(w)); };
/** El adjetivo sigue al nombre: «Sudor negro», «Peste negra», «pueblo fundado». Los que no cambian quedan igual. */
export const agree = (name: string, adj: string): string => (adj.includes(' ') || /^(escarlata|violeta|indígena|agrícola)$/.test(adj) ? adj : fem(name) ? adj.replace(/o$/, 'a') : adj.replace(/a$/, 'o'));
/** El nombre con su artículo: «el Reino de Sal», «la República de Sal», «los Hijos del Alba». Un nombre propio suelto va sin nada. */
export const the = (name: string, up = false): string => { const w = name.split(' ')[0], a = /^(Hijos|Hermanos)$/.test(w) ? 'los' : /^(Hijas|Hermanas)$/.test(w) ? 'las' : fem(name) ? 'la' : 'el'; return `${up ? cap(a) : a} ${name}`; };
export function prose(s: string): string {
  return polish(s
    .replace(NOUN, (_m, pre: string, n: string) => withArticle(pre, ART[n]) + n)
    .replace(TITLE, (_m, pre: string, t: string) => withArticle(pre, FEM.test(t) ? 'la' : 'el') + t.toLowerCase() + ' ')
    .replace(TITLE_END, (_m, t: string) => `como ${t.toLowerCase()}`));
}

/** Nombre de una epidemia con su artículo: «la Peste gris», «el Mal del sueño». */
export const plague = the;
