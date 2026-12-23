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
export function prose(s: string): string {
  return s
    .replace(NOUN, (_m, pre: string, n: string) => withArticle(pre, ART[n]) + n)
    .replace(TITLE, (_m, pre: string, t: string) => withArticle(pre, FEM.test(t) ? 'la' : 'el') + t.toLowerCase() + ' ')
    .replace(TITLE_END, (_m, t: string) => `como ${t.toLowerCase()}`)
    .replace(/\b1 (muert[oe]|caído|refugiado|enfermo|habitante|combatiente|soldado|colono|año)s\b/g, '1 $1');
}

/** Nombre de una epidemia con su artículo: «la Peste gris», «el Mal del sueño». */
export const plague = (name: string, cap = false): string => { const a = /^(Mal|Sudor) /.test(name) ? 'el' : 'la'; return `${cap ? (a === 'el' ? 'El' : 'La') : a} ${name}`; };
