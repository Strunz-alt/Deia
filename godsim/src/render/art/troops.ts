import type { Person } from '../../sim/state';
import { FINE, canvas, memo, tone } from './base';
import { cut, ready, realm } from './atlas';
import { lay, stamp } from '../stamp';
import { ARMS } from '../../entities/gear';
import { ROLE, baseRole } from '../../military/tables';

/**
 * Cómo se reconoce de lejos a cada clase de tropa: por la silueta, lo que lleva y cómo lo lleva. El color sigue siendo el del reino.
 * Todo lo de acá son figuras chicas dibujadas por código, un reemplazo mientras no estén las de la hoja (`tropa_*`, ver docs/sprites/TROPAS.md). Se arman una vez por color y después sólo se estampan.
 */
export type Guise = 'pesado' | 'ligero' | 'lanza' | 'pica' | 'hacha' | 'arco' | 'ballesta' | 'honda' | 'vista' | 'jinete' | 'coraza' | 'jinete_arco' | 'carro' | 'obra' | 'mago';
const BY: Record<string, Guise> = { pesada: 'pesado', escuderos: 'pesado', mesnaderos: 'pesado', orden: 'pesado', real: 'pesado', guardia: 'pesado', campeones: 'hacha', espadachines: 'pesado', ligera: 'ligero', auxiliares: 'ligero', marina: 'ligero', milicia: 'lanza', lanceros: 'lanza', mercenarios: 'lanza', piqueros: 'pica', hacheros: 'hacha', cazadores: 'arco', arqueros: 'arco', ballesteros: 'ballesta', hostigadores: 'honda', honderos: 'honda', exploradores: 'vista', cab_ligera: 'jinete', cab_pesada: 'coraza', cab_arquera: 'jinete_arco', carros: 'carro', ingenieros: 'obra', zapadores: 'obra', artilleria: 'obra' };
/** Qué aspecto le toca a alguien de la clase `role`, según lo que de veras tiene en la mano: el dibujo no puede mentir sobre el arma. */
export function guise(role: string | undefined, p: Person): Guise {
  if (p.magic && p.job !== 'soldado') return 'mago'; const a = ARMS[p.arm], g = role ? BY[baseRole(role)] : undefined;
  if (p.unit === 2 || g === 'jinete' || g === 'coraza') /* El centauro es su propio caballo. */ return g === 'carro' ? 'carro' : a.reach > 3 ? 'jinete_arco' : g === 'coraza' || p.armor >= 3 ? 'coraza' : 'jinete';
  if (g === 'vista' || g === 'obra') return g; if (a.fam === 'ballesta') return 'ballesta'; if (a.fam === 'honda') return 'honda'; if (a.fam === 'arco') return 'arco';
  return g === 'pica' && a.fam !== 'asta' && a.id !== 'pica' ? 'lanza' : g && !['arco', 'ballesta', 'honda'].includes(g) ? g : a.id === 'pica' ? 'pica' : a.fam === 'hacha' ? 'hacha' : a.fam === 'lanza' ? 'lanza' : 'pesado';
}
/** Tropa escogida: lleva penacho dorado y capa del color del reino. */
export const picked = (role: string | undefined): boolean => !!role && (ROLE[role]?.unit === 3 || (ROLE[role]?.cost ?? 0) > 0 || role === 'orden' || role === 'mesnaderos');

const INK = '#2f262b', WOOD = '#7a5636', PALE = '#efe6d2', GOLD = '#e3b341', IRON = '#b9c0c8', GREEN = '#5d6b3c';
type R = [number, number, number, number, string];
/** Figura de rectángulos con borde oscuro de un píxel, en la escala del arte fino. */
const make = (id: string, w: number, h: number, rs: () => R[]): HTMLCanvasElement => cut('tropa_' + id.split('|')[0], 0, realm(id.split('|')[1] ?? '#888888')) ?? memo('tropa|' + id, () => { const [c, x] = canvas(w, h), l = rs(); x.fillStyle = INK; for (const [a, b, W, H] of l) x.fillRect(a - 1, b - 1, W + 2, H + 2); for (const [a, b, W, H, col] of l) { x.fillStyle = col; x.fillRect(a, b, W, H); } return c; });
const RAW = {
  escudo_torre: (c: string) => make('escudo_torre|' + c, 13, 19, () => [[1, 1, 11, 17, tone(c, -0.38)], [2, 2, 9, 15, c], [2, 2, 9, 3, tone(c, 0.28)], [5, 3, 3, 13, GOLD], [3, 8, 7, 2, GOLD]]),
  rodela: (c: string) => make('rodela|' + c, 10, 10, () => [[3, 1, 4, 8, c], [1, 3, 8, 4, c], [2, 2, 6, 6, tone(c, 0.28)], [4, 4, 2, 2, IRON]]),
  penacho: (c: string) => make('penacho|' + c, 13, 9, () => [[3, 1, 8, 3, tone(c, 0.28)], [1, 3, 9, 3, c], [1, 5, 3, 3, tone(c, -0.38)]]),
  penacho_oro: () => make('penacho_oro', 13, 11, () => [[4, 1, 7, 3, '#ffe08a'], [2, 3, 9, 3, GOLD], [1, 5, 4, 5, '#a87a22']]),
  capa: (c: string) => make('capa|' + c, 13, 19, () => [[4, 1, 7, 6, c], [2, 6, 9, 7, c], [1, 12, 9, 5, tone(c, -0.38)], [1, 16, 9, 2, GOLD]]),
  carcaj: () => make('carcaj', 9, 15, () => [[2, 5, 5, 9, '#8a5a34'], [2, 7, 5, 2, GOLD], [2, 1, 1, 4, PALE], [4, 1, 1, 4, PALE], [6, 2, 1, 3, PALE]]),
  capucha: (c: string) => make('capucha|' + c, 15, 12, () => [[4, 1, 7, 4, c], [2, 4, 4, 7, tone(c, -0.38)], [11, 3, 2, 2, c]]),
  jabalinas: () => make('jabalinas', 10, 27, () => [[2, 4, 1, 22, WOOD], [5, 5, 1, 21, WOOD], [7, 4, 1, 22, WOOD], [2, 1, 1, 4, IRON], [5, 2, 1, 4, IRON], [7, 1, 1, 4, IRON]]),
  pica: () => make('pica', 6, 62, () => [[2, 10, 2, 51, WOOD], [2, 10, 1, 51, '#a27a4e'], [1, 6, 4, 4, IRON], [2, 1, 2, 6, '#e6ebef']]),
  hachon: () => make('hachon', 15, 38, () => [[4, 3, 2, 34, WOOD], [6, 4, 7, 3, IRON], [6, 7, 8, 4, IRON], [6, 11, 6, 2, IRON], [12, 5, 2, 7, '#e6ebef'], [1, 6, 3, 4, IRON]]),
  arco: () => make('arco', 16, 34, () => [[3, 2, 4, 2, WOOD], [7, 3, 3, 3, WOOD], [10, 6, 2, 5, WOOD], [12, 11, 2, 12, '#a27a4e'], [10, 23, 2, 5, WOOD], [7, 28, 3, 3, WOOD], [3, 30, 4, 2, WOOD], [3, 4, 1, 26, PALE], [1, 16, 13, 1, PALE], [13, 15, 2, 3, IRON]]),
  ballesta: () => make('ballesta', 22, 15, () => [[2, 6, 16, 3, WOOD], [2, 7, 5, 4, '#5a3a26'], [15, 1, 2, 13, IRON], [13, 1, 2, 2, IRON], [13, 12, 2, 2, IRON], [18, 7, 3, 1, '#e6ebef']]),
  honda: () => make('honda', 20, 13, () => [[2, 6, 1, 1, PALE], [4, 3, 3, 1, PALE], [7, 2, 5, 1, PALE], [12, 3, 3, 1, PALE], [15, 5, 3, 3, '#9aa0a8'], [4, 8, 3, 1, PALE], [7, 9, 3, 1, PALE]]),
  lanza_gallardete: (c: string) => make('lanza_gallardete|' + c, 17, 48, () => [[2, 6, 2, 41, WOOD], [1, 1, 4, 5, IRON], [4, 8, 10, 3, tone(c, 0.28)], [4, 11, 7, 3, c], [4, 14, 4, 2, c]]),
  gualdrapa: (c: string) => make('gualdrapa|' + c, 27, 17, () => [[2, 1, 23, 9, c], [2, 1, 23, 2, tone(c, 0.28)], [3, 10, 7, 5, c], [17, 10, 7, 5, c], [3, 14, 7, 2, GOLD], [17, 14, 7, 2, GOLD], [10, 9, 7, 2, GOLD]]),
  carro: (c: string) => make('carro|' + c, 31, 24, () => [[3, 5, 17, 10, c], [3, 5, 17, 2, GOLD], [3, 13, 27, 2, WOOD], [5, 11, 12, 12, '#5a3a26'], [7, 13, 8, 8, '#c29763'], [10, 11, 2, 12, '#5a3a26'], [5, 16, 12, 2, '#5a3a26']]),
  mazo: () => make('mazo', 14, 33, () => [[6, 8, 2, 24, WOOD], [1, 2, 12, 7, '#8a8f98'], [1, 2, 12, 2, IRON]]),
  tablon: () => make('tablon', 8, 34, () => [[2, 1, 4, 32, '#a27a4e'], [2, 6, 4, 1, WOOD], [2, 26, 4, 1, WOOD]]),
  baculo: () => make('baculo', 13, 42, () => [[5, 11, 2, 30, WOOD], [3, 8, 6, 2, GOLD], [2, 4, 2, 5, GOLD], [8, 4, 2, 5, GOLD], [4, 2, 4, 5, '#9be7ff'], [5, 3, 2, 2, '#ffffff']]),
  toca: (c: string) => make('toca|' + c, 15, 15, () => [[6, 1, 3, 4, c], [4, 5, 7, 4, c], [1, 9, 13, 3, tone(c, -0.38)], [4, 8, 7, 1, GOLD]]),
} as const;
type Piece = keyof typeof RAW;
/** Cada pieza ya resuelta por color: armar la clave de texto en cada cuadro costaba más que dibujarla. */
const DONE: Record<string, Map<string, HTMLCanvasElement>> = {}; let from = false;
const piece = (id: Piece, c = ''): HTMLCanvasElement => { if (from !== ready()) { from = ready(); for (const k in DONE) delete DONE[k]; } const m = (DONE[id] ??= new Map()); let s = m.get(c); if (!s) m.set(c, (s = RAW[id](c))); return s; };
/** Estampa una pieza con su apoyo inferior en (x, y); `rot` la inclina hacia adelante. */
const put = (cx: CanvasRenderingContext2D, s: HTMLCanvasElement, x: number, y: number, k: number, rot = 0, b = 1): void => { const w = s.width * FINE * b, h = s.height * FINE * b; if (rot) lay(cx, s, x, y, k, rot, -w / 2, -h, w, h); else cx.drawImage(stamp(s, k), x - w / 2, y - h, w, h); };

export interface Kit { g: Guise; elite: boolean; /** Trabado en pelea: baja la pica o la lanza. */ busy: boolean; helm: boolean; /** Lo que distingue su dibujo del de otro: clase, color, arma, tamaño. */ id: string; back?: Layer; rest?: Layer; fight?: Layer }
/** Capa ya armada y recortada, con su corrimiento respecto de los pies, mirando a la derecha. */
export interface Layer { s: HTMLCanvasElement; dx: number; dy: number }
const BAKED = new Map<string, Layer>();
/** Junta en una sola imagen todo lo que `draw` ponga alrededor de (0, 0). Girar y estampar cinco piezas por soldado en cada cuadro duplicaba el costo de una batalla. */
export function bake(key: string, draw: (cx: CanvasRenderingContext2D) => void): Layer {
  let l = BAKED.get(key); if (l) return l; if (BAKED.size > 3000) BAKED.clear(); const W = 180, H = 200, X = 90, Y = 140, z = 1 / FINE, [c, x] = canvas(W, H); x.imageSmoothingEnabled = false; x.setTransform(z, 0, 0, z, X, Y); draw(x); x.setTransform(1, 0, 0, 1, 0, 0);
  const d = x.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  if (x1 < 0) { x0 = y0 = x1 = y1 = 0; } const [s, q] = canvas(x1 - x0 + 1, y1 - y0 + 1); q.drawImage(c, -x0, -y0); BAKED.set(key, (l = { s, dx: (x0 - X) * FINE, dy: (y0 - Y) * FINE })); return l;
}
export const layer = (cx: CanvasRenderingContext2D, l: Layer, x: number, y: number, k: number): void => { if (l.s.width < 2) return; const w = l.s.width * FINE; cx.drawImage(stamp(l.s, k), k > 0 ? x + l.dx : x - l.dx - w, y + l.dy, w, l.s.height * FINE); };
/** Lo que va detrás del cuerpo: capa, carcaj, tablones, el carro. */
export function troopBack(cx: CanvasRenderingContext2D, t: Kit, x: number, y: number, k: number, col: string, b: number): void {
  if (t.g === 'carro') { put(cx, piece('carro', col), x - 6.5 * k, y + 0.6, k); return; }
  if (t.elite) put(cx, piece('capa', col), x - 1.9 * k * b, y - 0.8, k, 0, b);
  if (t.g === 'arco' || t.g === 'jinete_arco' || t.g === 'ballesta') put(cx, piece('carcaj'), x - 2.9 * k * b, y - 3 * b, k, -0.25, b); else if (t.g === 'ligero') put(cx, piece('jabalinas'), x - 2.2 * k * b, y - 1.6 * b, k, -0.18, b); else if (t.g === 'obra') put(cx, piece('tablon'), x - 2 * k * b, y - 0.8 * b, k, -0.3, b);
}
/** Montado: la tela que cubre al caballo de la caballería pesada. */
export const troopMount = (cx: CanvasRenderingContext2D, t: Kit, x: number, y: number, k: number, col: string): void => { if (t.g === 'coraza') put(cx, piece('gualdrapa', col), x - 0.5 * k, y - 2, k); };
/** Lo que va delante: tocado, arma y escudo, cada cual con su postura. Devuelve si ya dibujó el arma; si no, la dibuja `drawArms`. `sw` va de 0 a 1 en el golpe. */
export function troopFront(cx: CanvasRenderingContext2D, t: Kit, x: number, y: number, k: number, head: number, sw: number, col: string, b: number, spin: number): boolean {
  if (t.elite) put(cx, piece('penacho_oro'), x - 0.4 * k, head + 1.4 * b, k, 0, b); else if ((t.g === 'pesado' || t.g === 'coraza') && t.helm) put(cx, piece('penacho', col), x - 0.4 * k, head + 1.2 * b, k, 0, b);
  else if (t.g === 'vista') put(cx, piece('capucha', GREEN), x - 0.3 * k, head + 3.4 * b, k, 0, b); else if (t.g === 'mago') put(cx, piece('toca', col), x, head + 2.4 * b, k, 0, b);
  switch (t.g) {
    case 'pesado': put(cx, piece('escudo_torre', col), x + 1.7 * k * b, y - 0.3, k, 0, b); return false;
    case 'ligero': put(cx, piece('rodela', col), x + 0.4 * k * b, y - 1.6 * b, k, 0, b); return false;
    // En marcha o a la espera, la pica es un mástil; trabada, se tiende hacia adelante.
    case 'pica': put(cx, piece('pica'), x + (t.busy ? 0 : 2.6) * k * b, y + (t.busy ? -3.4 : 1) * b, k, t.busy ? 1.38 + sw * 0.15 : 0, b); return true;
    case 'hacha': put(cx, piece('hachon'), x + 1.4 * k * b, y - 1.4 * b, k, sw ? -0.9 + sw * 2.6 : -0.55, b); return true;
    case 'arco': case 'jinete_arco': put(cx, piece('arco'), x + 2.9 * k * b, y - (sw ? 1.4 : 3.2) * b, k, sw || t.busy ? 0 : -0.42, b); return true; // En alto mientras espera; de frente al soltar.
    case 'ballesta': put(cx, piece('ballesta'), x + 2.6 * k * b, y - 2.6 * b, k, 0, b); return true;
    case 'honda': put(cx, piece('honda'), x + (t.busy ? Math.cos(spin) * 1.6 : 1.2) * k, head - 0.2, Math.sin(spin) > 0 || !t.busy ? k : -k, 0, b); return true;
    case 'jinete': case 'coraza': put(cx, piece('lanza_gallardete', col), x + 2.2 * k * b, y + (t.busy ? -2.6 : 1.2) * b, k, t.busy ? 1.3 : 0.12, b); return true;
    case 'carro': return false;
    case 'obra': put(cx, piece('mazo'), x + 2.4 * k * b, y - 1.2 * b, k, sw ? -0.6 + sw * 2 : 0.1, b); return true;
    case 'mago': put(cx, piece('baculo'), x + 2.8 * k * b, y + 0.6 + (sw ? -1.6 : 0), k, 0, b); return true;
    default: return false;
  }
}

// ------------------------------------------------------------------ signos
export type Badge = 'infante' | 'tirador' | 'jinete' | 'asedio' | 'mago' | 'vista';
export const BADGE: Record<Guise, Badge> = { pesado: 'infante', ligero: 'infante', lanza: 'infante', pica: 'infante', hacha: 'infante', arco: 'tirador', ballesta: 'tirador', honda: 'tirador', vista: 'vista', jinete: 'jinete', coraza: 'jinete', jinete_arco: 'jinete', carro: 'jinete', obra: 'asedio', mago: 'mago' };
/** El signo de una clase por su nombre, sin mirar a nadie en particular. */
export const badgeOf = (role: string): Badge => { const g = BY[baseRole(role)]; return g ? BADGE[g] : 'infante'; };
const MARK: Record<Badge, string[]> = {
  infante: ['.#######.', '.#######.', '.###.###.', '.#.....#.', '.###.###.', '.###.###.', '..##.##..', '...###...', '....#....'],
  tirador: ['..###....', '....##...', '.#...##..', '..#...#..', '########.', '..#...#..', '.#...##..', '....##...', '..###....'],
  jinete: ['.....#...', '....###..', '...#####.', '..#######', '.####.###', '.###.....', '.####....', '.#####...', '.######..'],
  asedio: ['.........', '#......#.', '##....##.', '.#######.', '..#####..', '.#######.', '.........', '.##...##.', '.##...##.'],
  mago: ['....#....', '....#....', '...###...', '#.#####.#', '.#######.', '#.#####.#', '...###...', '....#....', '....#....'],
  vista: ['.........', '..#####..', '.#.....#.', '#...#...#', '#..###..#', '#...#...#', '.#.....#.', '..#####..', '.........'],
};
/** Signo de una clase, oscuro sobre transparente, para poner junto a un estandarte o un cartel. */
export const badge = (b: Badge, ink = '#1b1d22'): HTMLCanvasElement => cut('icono_tropa_' + b) ?? memo('signo|' + b + ink, () => { const [c, x] = canvas(9, 9); x.fillStyle = ink; MARK[b].forEach((r, j) => { for (let i = 0; i < 9; i++) if (r[i] === '#') x.fillRect(i, j, 1, 1); }); return c; });
