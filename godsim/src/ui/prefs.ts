/**
 * Preferencias de quien juega: cómo quiere ver y manejar el juego. No son parte de la partida ni tocan la simulación.
 * Se guardan en el navegador; si no se puede, duran lo que dura la sesión.
 */
export type Mode = 'basico' | 'avanzado' | 'admin';
export type Dock = 'izquierda' | 'centro' | 'derecha';
export interface Prefs {
  mode: Mode; /** Tamaño de la interfaz, 1 es el normal. */ scale: number;
  /** Ficha al pasar el cursor, milisegundos hasta que aparece y hasta que se amplía. */ hover: boolean; delay: number; more: number;
  /** Preguntar antes de un desastre que alcance a gente o edificios. */ ask: boolean;
  /** Achicar la bandeja a una línea al tomar un poder. */ shrink: boolean; /** En Mundo, las ventanas de «Más» a la vista. */ world: boolean; /** Bandeja abierta. */ open: boolean;
  /** Dónde se abren las fichas y los paneles grandes. */ sheet: Dock; board: Dock; /** De qué lado van los avisos; el minimapa va del otro. */ feed: 'izquierda' | 'derecha' | 'no'; mini: boolean; counts: boolean;
  /** El mapa va hasta lo que se abre desde un enlace. */ travel: boolean; /** Cuánto detalle se dibuja. */ detail: 'auto' | 'completo' | 'liviano';
  fav: string[]; recent: string[]; /** Orden propio, por subcategoría. */ order: Record<string, string[]>;
  /** Tecla de cada herramienta y de cada acción cambiada. */ keys: Record<string, string>;
}
export const MODES: [Mode, string, string][] = [
  ['basico', 'Básico', 'Las herramientas y las secciones esenciales. Lo demás sigue a un toque o en el buscador.'],
  ['avanzado', 'Avanzado', 'Todas las herramientas, secciones y estadísticas.'],
  ['admin', 'Administración', 'Primero lo que sirve para gobernar: indicadores, economía, leyes, diplomacia y ejércitos.'],
];
export const DELAYS: [number, string][] = [[150, 'Enseguida'], [350, 'Normal'], [700, 'Con calma'], [1200, 'Lento']];
export const SCALES: [number, string][] = [[0.85, 'Chica'], [1, 'Normal'], [1.15, 'Grande'], [1.3, 'Muy grande']];
export const defaults = (): Prefs => ({ mode: 'avanzado', scale: 1, hover: true, delay: 350, more: 1500, ask: true, shrink: true, world: false, open: true, sheet: 'derecha', board: 'centro', feed: 'izquierda', mini: true, counts: true, travel: false, detail: 'auto', fav: [], recent: [], order: {}, keys: {} });

const DOCKS = ['izquierda', 'centro', 'derecha'], strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((q): q is string => typeof q === 'string') : []);
/** Lee lo guardado sin confiar en que esté sano: lo que no se entiende vuelve a su valor inicial.
 * Lo de versiones anteriores sigue valiendo, porque se guarda por identificador. `fold`, que plegaba la barra al tomar un poder, ya no existe: ahora se achica sola. */
export function read(raw: string | null): Prefs {
  const p = defaults(); let o: Record<string, unknown>; try { o = JSON.parse(raw ?? '{}') as Record<string, unknown>; } catch { return p; } if (!o || typeof o !== 'object') return p;
  for (const k of ['hover', 'ask', 'shrink', 'world', 'open', 'mini', 'counts', 'travel'] as const) if (typeof o[k] === 'boolean') p[k] = o[k];
  const num = (k: 'scale' | 'delay' | 'more', a: number, b: number) => { const v = o[k]; if (typeof v === 'number' && Number.isFinite(v)) p[k] = Math.max(a, Math.min(b, v)); }; num('scale', 0.7, 1.6); num('delay', 0, 5000); num('more', 200, 10000);
  if (MODES.some(([m]) => m === o.mode)) p.mode = o.mode as Mode; if (DOCKS.includes(o.sheet as string)) p.sheet = o.sheet as Dock; if (DOCKS.includes(o.board as string)) p.board = o.board as Dock; if (['izquierda', 'derecha', 'no'].includes(o.feed as string)) p.feed = o.feed as Prefs['feed'];
  if (['auto', 'completo', 'liviano'].includes(o.detail as string)) p.detail = o.detail as Prefs['detail'];
  p.fav = strs(o.fav); p.recent = strs(o.recent).slice(0, RECENT);
  if (o.order && typeof o.order === 'object') for (const [k, v] of Object.entries(o.order)) p.order[k] = strs(v); if (o.keys && typeof o.keys === 'object') for (const [k, v] of Object.entries(o.keys)) if (typeof v === 'string') p.keys[k] = v;
  return p;
}
export const RECENT = 8;
const KEY = 'godsim.interfaz';
const stored = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const prefs: Prefs = read(typeof localStorage === 'undefined' ? null : stored());
export function keep(): void { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* sin almacenamiento: dura la sesión */ } }

/** Anota el uso de una herramienta: la más nueva adelante. */
export function used(p: Prefs, id: string): void { p.recent = [id, ...p.recent.filter((q) => q !== id)].slice(0, RECENT); }
export function star(p: Prefs, id: string): boolean { const on = !p.fav.includes(id); p.fav = on ? [...p.fav, id] : p.fav.filter((q) => q !== id); return on; }
/** Aplica el orden propio: lo ordenado primero y después lo que todavía no estaba cuando se ordenó. */
export function ordered(p: Prefs, group: string, ids: string[]): string[] { const o = p.order[group]; if (!o) return ids; const have = new Set(ids), first = o.filter((q) => have.has(q)), done = new Set(first); return [...first, ...ids.filter((q) => !done.has(q))]; }
/** Pone `id` en el lugar de `to` dentro de su grupo. */
export function moveTo(p: Prefs, group: string, ids: string[], id: string, to: number): void { const l = ordered(p, group, ids).filter((q) => q !== id); l.splice(Math.max(0, Math.min(l.length, to)), 0, id); if (group === FAV) p.fav = l; else p.order[group] = l; }
export const FAV = 'favoritas';

/** Acciones con tecla propia. Las de moverse, la velocidad y Escape son fijas. */
export const ACTIONS: [string, string, string][] = [['pausa', 'Pausar y seguir', ' '], ['buscar', 'Buscar', 'b'], ['anterior', 'Herramienta anterior', 'q'], ['barra', 'Plegar o abrir la barra', 'g'], ['volver', 'Volver a la ficha anterior', 'backspace'], ['favorito', 'Marcar como favorito', 'v'], ['fijar', 'Fijar la ventana', 'f'], ['achicar', 'Achicar la ventana', 'm'], ['cronica', 'Abrir la crónica', 'n'], ['comparar', 'Comparar ciudades y reinos', 'c'], ['nombres', 'Mostrar u ocultar nombres', 'l'], ['menos', 'Achicar el pincel', '['], ['mas', 'Agrandar el pincel', ']']];
/** Teclas que ya tienen un uso fijo. */
const FIXED = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'escape', 'enter', 'shift', 'control', 'alt', 'meta', '0', '1', '2', '3', '4', '5', '+', '-', '=', 'dead', 'unidentified', 'process']);
export const keyOf = (p: Prefs, id: string): string => p.keys[id] ?? ACTIONS.find(([a]) => a === id)?.[2] ?? '';
export const keyName = (k: string): string => ({ ' ': 'Espacio', backspace: 'Retroceso', delete: 'Supr' })[k] ?? k.toUpperCase();
/** Quién usa una tecla: id de acción o de herramienta, o vacío. */
export const owner = (p: Prefs, k: string): string => (k ? ACTIONS.find(([a]) => keyOf(p, a) === k)?.[0] ?? Object.keys(p.keys).find((q) => p.keys[q] === k) ?? '' : '');
/** Asigna una tecla y se la saca a quien la tuviera. Devuelve por qué no se puede, o vacío. */
export function bindKey(p: Prefs, id: string, k: string): string { if (k && FIXED.has(k)) return `La tecla ${keyName(k)} ya tiene un uso fijo.`; const was = owner(p, k); if (was && was !== id) { if (ACTIONS.some(([a]) => a === was)) p.keys[was] = ''; else delete p.keys[was]; } if (k || ACTIONS.some(([a]) => a === id)) p.keys[id] = k; else delete p.keys[id]; return ''; }
