/** Enseñanza de una ciudad. `n`: cuánta gente ejerce cada saber; `via`: por dónde llegó el que todavía no se ejerce; `pages`: trabajo de copia acumulado; `focus`: saber que se enseña primero; `lit`: adultos que leen, 0-100; `kids`: lecciones dadas a chicos en el año. */
export interface Edu { n: Record<string, number>; via: Record<string, string>; pages: number; focus: string; lit: number; kids: number }
export const blankEdu = (): Edu => ({ n: {}, via: {}, pages: 0, focus: '', lit: 0, kids: 0 });
/** Lo que un reino sabe hacer. `keep`: último día en que alguien lo ejercía; `gone`: lo que se olvidó, cuándo, por qué y quién fue la última persona; `secret`: saberes que no se enseñan a gente de afuera; `how`: cómo llegó cada uno. */
export interface Wisdom { keep: Record<string, number>; gone: Record<string, { t: number; why: string; who: number; name: string }>; secret: string[]; how: Record<string, string>; hist: { t: number; s: string }[] }
export const blankWis = (): Wisdom => ({ keep: {}, gone: {}, secret: [], how: {}, hist: [] });
/** Una mejora: quién la ideó, dónde, cuándo y por qué, y a qué ciudades llegó. `end`: día en que murió la última persona que la ejercía. */
export interface Find { m: string; by: number; name: string; set: number; k: number; y: number; why: string; cause: Cause; at: { s: number; t: number; via: string }[]; end: number; again: number }
export type Cause = 'necesidad' | 'guerra' | 'accidente' | 'experimento' | 'investigacion' | 'intercambio' | 'divina';
