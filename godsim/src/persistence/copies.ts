import type { SaveMeta } from './storage';

/** Cuántas copias automáticas guarda cada mundo, cada cuánto envejece la segunda y cuánto espacio pueden ocupar todas juntas. */
export const COPIES = 3, GAP = 5 * 60_000, SPACE = 240 * 1024 * 1024;
export const worldOf = (m: SaveMeta): string => m.world ?? m.id;
/** Las copias automáticas de un mundo, de la más nueva a la más vieja. */
export const copiesOf = (l: SaveMeta[], world: string): SaveMeta[] => l.filter((m) => m.auto && worldOf(m) === world).sort((a, b) => b.at - a.at);
/**
 * Dónde escribir la próxima copia. Primero se pisa la que no abre; después se llenan los tres lugares.
 * Con los tres llenos, la segunda queda quieta hasta tener cinco minutos: si se rotara siempre, las tres serían del último minuto y medio.
 */
export function slotFor(l: SaveMeta[], world: string, now: number, bad: ReadonlySet<string> = new Set()): string {
  const c = copiesOf(l, world), broken = c.find((m) => bad.has(m.id)); if (broken) return broken.id;
  if (c.length < COPIES) { for (let i = 0; ; i++) if (!c.some((m) => m.id === `${world}#${i}`)) return `${world}#${i}`; }
  return now - c[1].at < GAP ? c[0].id : c[c.length - 1].id;
}
/** La copia anterior a una que no abrió. */
export const before = (l: SaveMeta[], id: string, bad: ReadonlySet<string> = new Set()): SaveMeta | undefined => { const m = l.find((q) => q.id === id); return m && copiesOf(l, worldOf(m)).find((q) => q.id !== id && !bad.has(q.id) && q.at <= m.at); };
/**
 * Qué copias automáticas borrar para entrar en el límite: primero las repetidas de otros mundos, después las repetidas de este y al final mundos viejos enteros.
 * Nunca toca lo que se guardó a mano, ni la última copia del mundo en curso, ni la del anterior.
 */
export function spare(l: SaveMeta[], world: string, limit = SPACE): string[] {
  const autos = l.filter((m) => m.auto).sort((a, b) => a.at - b.at), out: string[] = []; let sum = autos.reduce((n, m) => n + (m.bytes ?? 0), 0);
  const newest = (m: SaveMeta) => copiesOf(l, worldOf(m))[0].id === m.id, prev = [...autos].reverse().find((m) => worldOf(m) !== world);
  for (const pick of [(m: SaveMeta) => worldOf(m) !== world && !newest(m), (m: SaveMeta) => worldOf(m) === world && !newest(m), (m: SaveMeta) => worldOf(m) !== world && worldOf(m) !== (prev && worldOf(prev))]) for (const m of autos) { if (sum <= limit) return out; if (!out.includes(m.id) && pick(m)) { out.push(m.id); sum -= m.bytes ?? 0; } }
  return out;
}
/** Volver a una copia vieja abre otra rama: si siguiera en el mismo mundo, pisaría lo que vino después. */
export const branches = (l: SaveMeta[], m: SaveMeta, bad: ReadonlySet<string> = new Set()): boolean => copiesOf(l, worldOf(m)).some((q) => q.id !== m.id && !bad.has(q.id) && q.at > m.at);
