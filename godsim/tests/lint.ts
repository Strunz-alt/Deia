/** Defectos que no puede tener ningún texto del juego. Devuelve el nombre de cada uno y el trozo donde aparece. */
const SHE = 'casa|ciudad|liga|república|confederación|aldea|guerra|batalla|escuela|familia|tribu|horda|reina|hueste|compañía|teocracia|democracia|señoría|hermandad|peste|fiebre|tos|viruela|podredumbre';
const HE = 'reino|imperio|pueblo|gremio|círculo|templo|clan|rey|emperador|cónsul|ducado|principado|campamento|culto|sudor|mal(?= [a-z])';
const BAD: [string, RegExp][] = [
  ['palabra repetida', /(?<![\p{L}-])(\p{L}{2,}) \1(?![\p{L}-])/iu],
  ['valor sin nombre', /undefined|\bNaN\b|\[object|\bnull\b|Infinity|\$\{/],
  ['uno con plural', /(?<![\d.,:/-]|de cada |año |día )\b1 (años|meses|días|personas|muertos|habitantes|ciudades|soldados|vecinos|hijos|casas|monedas|votos|medidas|partidas|puntos|veces|hombres|heridos|refugiados|familias|reinos)(?!\p{L})/u],
  ['varios con singular', /(?<![\d.,])([2-9]|\d\d+) (año|mes|día|persona|muerto|habitante|ciudad|soldado|vecino|hijo|moneda|voto)(?!\p{L})/u],
  ['de el, a el', /(?<!\p{L})(de|a) el (?=\p{L})/u],
  ['y delante de i', / y (?=(?:h?[ií]|Y)(?![aeouáéóú])\p{L})/iu], ['o delante de o', / o (?=h?[oó]\p{L})/iu],
  ['puntuación', / [,.;:](?!\.)|,,|(?<!\.)\.\.(?!\.)|\.,|«»|\(\)|  /],
  ['artículo masculino', new RegExp(`(?<!\\p{L})(el|del|al|un) (${SHE})(?!\\p{L})`, 'iu')], ['artículo femenino', new RegExp(`(?<!\\p{L})(la|una) (${HE})(?!\\p{L})`, 'iu')],
  ['epidemia', /(sudor|mal) (negra|amarilla)|(fiebre|peste|tos|viruela|podredumbre) (negro|amarillo)/i], ['adjetivo', /(campamento|pueblo) (desarrollada|fundada)|(aldea|ciudad|capital) fundado/i],
];
export function defects(t: string): string[] { const out: string[] = []; for (const [n, r] of BAD) { const m = r.exec(t); if (m) out.push(`${n}: …${t.slice(Math.max(0, m.index - 40), m.index + 50)}…`); } return out; }
/** Todo lo que el mundo escribió: crónica, biografías, historiales, nombres propios y recuerdos. */
export function* written(o: unknown, key = ''): Generator<string> {
  if (typeof o === 'string') { if (o.includes(' ') && !/^(ev|bio|t):/.test(o) && !['nm', 'th'].includes(key)) yield o; } else if (Array.isArray(o)) { for (const v of o) yield* written(v, key); }
  else if (o && typeof o === 'object' && !ArrayBuffer.isView(o)) for (const [k, v] of Object.entries(o)) if (k !== 'w') yield* written(v, k);
}
/** Lo que se lee en una pantalla, sin etiquetas. Los bloques se separan para no juntar palabras de dos lugares. */
export const seen = (html: string): string[] => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<\/?(b|i|em|a|small|strong|mark|button|span)[^<>]*>/g, '').split(/<[^<>]*>/).map((s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim()).filter((s) => s.includes(' '));
