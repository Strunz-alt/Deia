/**
 * Movimiento a la vista: convierte los pasos de un día en un andar continuo. No sabe de lienzos ni toca la simulación.
 *
 * La simulación mueve de casilla en casilla, una vez por día. Acá cada figura tiene un recorrido (nodos unidos por tramos rectos)
 * y una cita: en qué punto del recorrido tiene que estar y cuándo. Entre dos citas avanza a velocidad pareja.
 * Los tiempos están en días y las distancias en casillas.
 */

/** Margen, en días, con el que se llega a cada cita: absorbe el arranque y que un día termine de calcularse tarde. */
export const LAG = 0.18;
/** Lo que duran el arranque y la frenada, en días. */
const RAMP = 0.36;
/** Radio con el que se redondean las esquinas. Menos de media casilla: la curva nunca sale de la casilla donde se dobla. */
const BEND = 0.42;

export interface Move {
  /** Dónde se la ve, en casillas. */ x: number; y: number;
  /** Recorrido: posición, distancia desde el comienzo y radio de la esquina de cada nodo. */ nx: number[]; ny: number[]; na: number[]; nr: number[];
  /** Nodos seguros: los que siguen son lo que piensa caminar y pueden cambiar. */ sure: number;
  /** Tramo donde está. */ k: number; /** Recorrido hecho. */ s: number;
  /** Cita: sale de `s0` en `t0` y llega a `s1` en `t1`; parte del tiempo que ocupan el arranque y la frenada. */ t0: number; s0: number; t1: number; s1: number; ri: number; ro: number;
  /** Último momento dibujado. */ at: number; /** Velocidad de crucero, en casillas por día. */ v: number; /** Último día en que cambió de lugar. */ last: number;
  /** Lo que recorrió en el último cuadro, en casillas. */ d: number;
  /** Ruta que venía siguiendo y por dónde iba. */ path: number[] | null; pi: number; /** Casilla real en la última cita. */ tx: number; ty: number;
}

export const still = (x: number, y: number, t: number): Move => ({ x, y, nx: [x], ny: [y], na: [0], nr: [0], sure: 1, k: 0, s: 0, t0: t, s0: 0, t1: t - 1, s1: 0, ri: 0, ro: 0, at: t, v: 0, last: -99, d: 0, path: null, pi: 0, tx: x, ty: y });

/** Traslado de verdad (nacer, un poder, subir a un barco): aparece ahí. */
export function place(m: Move, x: number, y: number): void {
  m.x = m.nx[0] = x; m.y = m.ny[0] = y; m.na[0] = m.nr[0] = 0; drop(m, 1); m.sure = 1; m.k = 0; m.s = m.s0 = m.s1 = 0; m.t1 = m.at - 1; m.v = 0; m.d = 0; m.path = null;
}
/** Empieza el recorrido de nuevo desde donde se la ve. */
function here(m: Move): void { m.nx[0] = m.x; m.ny[0] = m.y; m.na[0] = m.nr[0] = 0; drop(m, 1); m.sure = 1; m.k = 0; m.s = 0; }
/** Suma un nodo. El anterior deja de ser el final: si todavía no se llegó a él, se redondea. */
function push(m: Move, x: number, y: number): void {
  const n = m.nx.length - 1, l = Math.hypot(x - m.nx[n], y - m.ny[n]); if (l < 0.01) return;
  if (n > 0) m.nr[n] = Math.max(0, Math.min(BEND, l / 2, (m.na[n] - m.na[n - 1]) / 2, m.na[n] - m.s));
  m.nx.push(x); m.ny.push(y); m.na.push(m.na[n] + l); m.nr.push(0);
}
/** Se queda con los primeros `n` nodos. */
function drop(m: Move, n: number): void { m.nx.length = m.ny.length = m.na.length = m.nr.length = n; }
/** Olvida lo ya caminado, para que el recorrido no crezca. */
function trim(m: Move): void { const c = m.k - 1; if (c < 6) return; m.nx.splice(0, c); m.ny.splice(0, c); m.na.splice(0, c); m.nr.splice(0, c); m.k -= c; m.sure = Math.max(1, m.sure - c); }

/** ¿Está quieta? */
export const resting = (m: Move): boolean => m.at > m.t1 || m.s1 - m.s0 < 1e-6;
function date(m: Move, s1: number, t1: number, rest: boolean, stop: boolean): void {
  m.t0 = m.at; m.s0 = m.s; m.s1 = s1; m.t1 = Math.max(t1, m.at + 0.02); const l = m.t1 - m.t0; m.ri = rest ? Math.min(0.5, RAMP / l) : 0; m.ro = stop ? Math.min(0.5, RAMP / l) : 0;
}

/** Lo que se sabe de quien sigue una ruta: por dónde va, cuánto entró en la próxima casilla (0-1) y a qué paso camina. */
export interface Trek { path: number[] | null; pi: number; into: number; /** Casillas por día, por si todavía no se la vio andar. */ pace: number }
const cheb = (a: number, b: number, c: number, d: number) => Math.max(Math.abs(a - c), Math.abs(b - d));
type Open = (x: number, y: number) => boolean;
/** ¿Se puede ir derecho de donde se la ve hasta (x, y) sin pisar agua, muro ni edificio? */
function clear(m: Move, x: number, y: number, ox: number, oy: number, open: Open): boolean { for (let j = 1; j < 6; j++) if (!open(Math.round(m.x + (x - m.x) * j / 6 - ox), Math.round(m.y + (y - m.y) * j / 6 - oy))) return false; return true; }

/**
 * Terminó el día `done` y la figura está en la casilla (x, y) siguiendo la ruta `w`. `ox`, `oy` la corren del centro.
 * Lo que ya entró en la casilla siguiente cuenta como camino hecho: así un paso de varios días avanza todo ese tiempo.
 */
export function trek(m: Move, x: number, y: number, ox: number, oy: number, w: Trek, W: number, done: number, open: Open): void {
  const live = !!w.path && w.pi < w.path.length, old = m.path, at = y * W + x; let from = m.pi;
  // Casillas pisadas desde la última cita: salen de la ruta que traía; si no era ésa, se va derecho.
  let to = -1; if (old) { if (w.path === old && w.pi >= m.pi) to = w.pi; else for (let j = m.pi; j < old.length && j < m.pi + 40; j++) if (old[j] === at) { to = j + 1; break; } if (to < 0 && m.tx === x && m.ty === y) to = m.pi; }
  if (to < 0 && cheb(x, y, m.tx, m.ty) > 3) { place(m, x + ox, y + oy); m.tx = x; m.ty = y; }
  const rest = resting(m), was = m.s1; let j = m.sure, off = false, cut = false;
  /** Pone el próximo nodo, si no estaba ya. */
  const node = (i: number): void => {
    const nx = (i % W) + ox, ny = ((i / W) | 0) + oy; if (!off && j < m.nx.length && Math.abs(m.nx[j] - nx) < 0.01 && Math.abs(m.ny[j] - ny) < 0.01) { j++; return; }
    if (!off && j < m.nx.length) { // Cambió de idea: lo que falta del recorrido ya no vale.
      if (m.s > m.na[j - 1] + 0.01) { here(m); cut = true; if (i !== at && !clear(m, nx, ny, ox, oy, open)) push(m, x + ox, y + oy); } else drop(m, j);
    }
    off = true; push(m, nx, ny); j = m.nx.length;
  };
  if (to >= 0) for (; from < to; from++) node(old![from]); else if (m.tx !== x || m.ty !== y) node(at);
  m.sure = j; let end = m.na[j - 1];
  if (live) {
    const b = w.path![w.pi], c = w.path![w.pi + 1]; node(b); m.sure = Math.max(1, j - 1); end = m.na[j - 1] - (1 - w.into) * Math.hypot((b % W) - x, ((b / W) | 0) - y); if (c !== undefined) node(c); end = Math.max(end, m.s);
  } else if (m.nx.length > j) { // Se quedó a mitad de un paso. Cerca del centro no se corrige; lejos, vuelve.
    if (m.s <= end + 0.01) drop(m, j); else { here(m); cut = true; end = 0; if (cheb(m.x, m.y, x + ox, y + oy) > 0.5) { push(m, x + ox, y + oy); m.sure = m.nx.length; end = m.na[m.sure - 1]; } }
  }
  m.path = live ? w.path : null; m.pi = w.pi; m.tx = x; m.ty = y; const rem = end - m.s;
  if (rem < 0.004) { if (rest) { m.t1 = m.at - 1; m.s0 = m.s1 = m.s; } else date(m, m.s, done + LAG, false, false); return; }
  // Si casi no avanzó hoy, es que llegó y todavía no salió hacia lo próximo: frena.
  if (live) { const day = end - was, slow = !rest && !cut && day < m.v * 0.35; m.v = !rest && !cut && day > 0.05 && day < 6 ? day : m.v || w.pace; date(m, end, slow ? m.at + rem / Math.max(0.3, m.v, w.pace * 0.5) + LAG : done + LAG, rest, slow); }
  else date(m, end, m.at + rem / Math.max(0.3, m.v || w.pace) + LAG, rest, true);
  m.last = done; trim(m);
}
/** Primera vez que se la ve: si ya venía andando, aparece andando. */
export function meet(x: number, y: number, ox: number, oy: number, w: Trek, W: number, done: number, t: number): Move {
  const m = still(x + ox, y + oy, t), p = w.path; m.tx = x; m.ty = y; if (!p || w.pi >= p.length) return m; const at = y * W + x;
  if (w.pi > 1 && p[w.pi - 1] === at) { const i = p[w.pi - 2]; m.nx[0] = (i % W) + ox; m.ny[0] = ((i / W) | 0) + oy; push(m, x + ox, y + oy); } m.sure = m.nx.length;
  const b = p[w.pi], c = p[w.pi + 1], n = m.nx.length; push(m, (b % W) + ox, ((b / W) | 0) + oy); if (m.nx.length === n) return m; const end = m.na[n] - (1 - w.into) * (m.na[n] - m.na[n - 1]); if (c !== undefined) push(m, (c % W) + ox, ((c / W) | 0) + oy);
  m.v = w.pace; m.path = p; m.pi = w.pi; m.last = done; m.at = t - 1e-6; date(m, end, done + LAG, false, false); m.s0 = Math.max(0, end - w.pace * Math.max(0, done + LAG - t)); flow(m, t); m.d = 0; return m;
}

/**
 * Terminó el día y la figura no tiene ruta (animales, criaturas, máquinas, soldados en su fila): sólo se sabe dónde está.
 * Va hacia ahí a la velocidad de sus pasos: `span`, los días que tarda en dar uno, o `v`, la velocidad del grupo con el que marcha.
 */
export function glide(m: Move, x: number, y: number, done: number, span: number, v = 0): void {
  const rest = resting(m); if (m.nx.length > m.sure) { if (m.s > m.na[m.sure - 1] + 0.01) here(m); else drop(m, m.sure); } m.path = null;
  const n = m.nx.length - 1, l = Math.hypot(x - m.nx[n], y - m.ny[n]); if (l > 4) { place(m, x, y); return; }
  if (l < 0.02) { if (!rest && m.s1 !== m.na[n]) date(m, m.na[n], m.at + (m.na[n] - m.s) / Math.max(0.2, m.v), false, false); return; }
  push(m, x, y); m.sure = m.nx.length; const want = v || l / span, rem = m.na[m.sure - 1] - m.s; m.v = rest || v ? want : m.v + (want - m.v) * 0.5;
  // Si se atrasa más de un paso y medio, apura.
  const go = Math.max(m.v, rem / (1.7 * Math.max(l / want, span))); date(m, m.na[m.sure - 1], m.at + rem / go + (rest ? LAG : 0), rest, false); m.last = done; trim(m);
}

/** La mueve hasta el momento `t`. Llamarla dos veces en el mismo cuadro no hace nada. */
export function flow(m: Move, t: number): void {
  if (t === m.at) return; m.at = t; const prev = m.s; let s = m.s1;
  if (t < m.t1) { const u = Math.max(0, (t - m.t0) / (m.t1 - m.t0)), { ri, ro } = m, V = 1 / (1 - (ri + ro) / 2); s = m.s0 + (m.s1 - m.s0) * (u < ri ? (V * u * u) / (2 * ri) : u > 1 - ro ? 1 - (V * (1 - u) * (1 - u)) / (2 * ro) : V * (u - ri / 2)); }
  if (s < prev) s = prev; m.d = s - prev; m.s = s; if (!m.d) return;
  const { nx, ny, na, nr } = m, z = nx.length - 1; let k = m.k; while (k < z - 1 && na[k + 1] <= s) k++; m.k = k; if (!z) return;
  const l = na[k + 1] - na[k], f = l > 0 ? Math.min(1, (s - na[k]) / l) : 1, back = s - na[k], left = na[k + 1] - s;
  if (k + 1 < z && left < nr[k + 1]) bend(m, k + 1, 0.5 - left / (2 * nr[k + 1])); else if (k > 0 && back < nr[k]) bend(m, k, 0.5 + back / (2 * nr[k]));
  else { m.x = nx[k] + (nx[k + 1] - nx[k]) * f; m.y = ny[k] + (ny[k + 1] - ny[k]) * f; }
}
/** Curva de una esquina, con `w` de 0 (entra) a 1 (sale). */
function bend(m: Move, i: number, w: number): void {
  const { nx, ny, na, nr } = m, r = nr[i], a = r / (na[i] - na[i - 1]), b = r / (na[i + 1] - na[i]), p = (1 - w) * (1 - w) * a, q = w * w * b;
  m.x = nx[i] + (nx[i - 1] - nx[i]) * p + (nx[i + 1] - nx[i]) * q; m.y = ny[i] + (ny[i - 1] - ny[i]) * p + (ny[i + 1] - ny[i]) * q;
}

/**
 * Qué momento del mundo se está mostrando: un día detrás de lo ya calculado. Avanza con el tiempo real y no con los cuadros.
 * Si los días cuestan más de lo que duran, se atrasa un poco más o baja el ritmo, sin saltar.
 */
export class Clock {
  t = NaN; private late = 0; private g = 0; private slow = 0; private vel = 0;
  /** `days`: los que pasaron en este cuadro (0 en pausa). `done`: último día completo. `acc`: días que se deben, con su fracción. */
  tick(dt: number, days: number, done: number, acc: number): number {
    const g = done + acc - 1; if (Number.isNaN(this.t)) { this.t = g; this.g = g; return this.t; } const dg = g - this.g; this.g = g; if (!days) return this.t;
    const over = acc - 1 - LAG + 0.04; this.late = over > this.late ? Math.min(2, over) : Math.max(0, this.late - days * 0.01);
    if (dg < days * 0.97) { if (!this.slow) this.vel = days / dt; this.slow = 1; } else this.slow = Math.max(0, this.slow - dt); if (this.slow) this.vel += (Math.max(0, dg) / dt - this.vel) * Math.min(1, dt * 3);
    // Con más días pedidos de los que se pueden calcular, manda el ritmo real y se queda a medio día del último completo.
    if (this.slow) { const step = Math.min(days, this.vel * dt), k = Math.max(-0.3, Math.min(0.3, (done - 0.4 - this.t) * 0.4)); return (this.t = done - this.t > 5 ? done : Math.max(this.t, Math.min(done + LAG, this.t + step * (1 + k)))); }
    const err = g - this.late - this.t - days, k = Math.abs(err) > 2 ? 0.5 : 0.06; if (err > 5) return (this.t = Math.min(done + LAG, g - this.late)); // Pasaron muchos días de golpe.
    this.t = Math.max(this.t, Math.min(done + LAG, this.t + days + Math.max(-k * days, Math.min(k * days, err)))); return this.t;
  }
}
