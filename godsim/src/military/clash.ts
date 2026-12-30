import { ARMS, cavalry, ranged } from '../entities/gear';
import type { Person, Unit } from '../sim/state';
import type { Role } from './tables';

/**
 * Qué pasa cuando una clase de tropa se encuentra con otra. Se calcula por golpe, sólo entre quien pega y quien recibe: nadie compara a todos con todos.
 * Son inclinaciones, no sentencias. El orden, el cansancio, el ánimo, el suelo y el costado se suman aparte (military/battle.ts) y pueden dar vuelta cualquiera de estas.
 */
export interface Clash { p: Person; f: Person; /** Casillas entre los dos. */ gap: number; /** Suelo quebrado o monte bajo quien pega, 0 a 1. */ rough: number; /** La unidad que recibe. */ V?: Unit; role?: Role; foe?: Role; /** Le pega de frente. */ front: boolean; /** Primer golpe de una carga. */ first: boolean; charging: boolean }
export function clash(c: Clash): { hit: number; dmg: number; /** Orden, ánimo y cansancio que se lleva quien recibe. */ ord: number; mor: number; fat: number } {
  const { p, f, gap, V } = c, o = { hit: 0, dmg: 1, ord: 0, mor: 0, fat: 0 }, far = ranged(p), horse = cavalry(p), mounted = cavalry(f), firm = !!V && V.ord > 45, open = c.rough < 0.5;
  if (far) {
    // Con el enemigo encima no hay tiro: se pelea con lo que se pueda. De lejos, cada paso cuesta puntería, y la armadura para lo que la punta no atraviesa.
    if (gap <= 1) { o.dmg *= horse ? 0.7 : 0.6; o.hit -= 0.06; } else { o.hit -= Math.max(0, gap - 2) * 0.014; const w = ARMS[p.arm]; o.dmg *= w.fam === 'honda' ? 1 - Math.min(3, f.armor) * 0.17 : (1 - (1 - w.pierce) * Math.min(3, f.armor) * 0.11) * (w.fam === 'ballesta' ? (f.armor >= 2 ? 1.12 : 0.9) : 1); /* La piedra magulla a quien va descubierto y rebota en el hierro; el virote no. */ if (mounted) o.hit -= 0.06; }
    // Tirar por encima de la propia línea es lo que hace valer al arco: el que está trabado en pelea no puede cubrirse arriba.
    if (gap > 1 && c.role?.post !== 'van') { o.dmg *= 1.2; if (f.cd > 0 && !ranged(f)) { o.dmg *= 1.5; o.hit += 0.05; } }
    // Quien hostiga no mata tanto como cansa: nadie avanza derecho bajo una lluvia de piedras.
    if (gap > 1) { const van = c.role?.post === 'van', m = ranged(f) ? (ARMS[p.arm].fam === 'honda' ? 0 : 0.6) : 1; if (!V || V.ord > 30) o.ord += (van ? 1.4 : 0.5) * m; if (!V || V.fat < 55) o.fat += (van ? 0.9 : 0.25) * m; }
  } else if (horse) {
    // Desde la silla se pega de arriba y con el peso del caballo, si el suelo deja correr.
    if (open) o.dmg *= 1.5; if (ranged(f)) { o.dmg *= open ? 1.25 : 1.1; o.mor += 0.8; o.ord += 1; } else if (firm && c.front && ARMS[f.arm].cav >= 0.3 && c.foe?.post !== 'van') { o.dmg *= 0.62; o.hit -= 0.05; } // Una fila de lanzas en orden no se atraviesa de frente.
    else if (c.first && open) { o.ord += 2; o.mor += 0.6; } if (!c.front && V) { o.dmg *= open ? 1.9 : 1.1; o.ord += 1.5; o.mor += 1.6; } // Los jinetes ganan por el costado.
  } else if (ranged(f) && !mounted) { o.dmg *= 1.12; o.mor += 0.35; } // Llegar hasta los tiradores es ganarles.
  if (mounted && !far) o.dmg *= ARMS[p.arm].cav >= 0.3 ? 1.05 : 0.66; else if (mounted) o.dmg *= 0.86; // El caballo aparta del filo corto; de la lanza no.
  // La infantería con armadura que carga abre la línea que toca.
  if (!far && !horse && c.charging && p.armor >= 2 && c.front) o.ord += 0.9; return o;
}
/** Quienes tiran y se corren: retroceden mientras cargan, en vez de esperar el choque. */
export const slips = (r: Role | undefined, u: Unit): boolean => !!r && r.unit !== 0 && (r.id === 'cab_arquera' || (r.like ?? r.id) === 'cab_arquera' || (r.unit === 1 && r.post === 'van')) && u.cmd?.k === 'hostigar' && u.fat < 65;
