/**
 * Pasos que pisan el suelo. No sabe de lienzos: dice qué cuadro va, dónde está el pie apoyado y cuánto se levanta el cuerpo.
 *
 * Un paso empieza al apoyar un pie adelante. Mientras el cuerpo le pasa por encima, ese pie no se mueve del lugar. Si el paso es más largo
 * que la pierna, sigue un tramo en el aire. Todo avanza con la distancia recorrida, nunca con el reloj. Las medidas van en píxeles de mundo.
 */
export interface Feet {
  /** Lo andado desde que apoyó el pie. */ g: number; /** Largo de este paso y tramo con el pie en el suelo. */ S: number; D: number; /** Con qué pie: 1 o 2. */ leg: number;
  /** Dónde está apoyado. */ fx: number; fy: number; /** Va de costado: se ven un pie adelante y otro atrás. */ side: boolean; /** Camina. */ on: boolean; /** Velocidad en pantalla, suavizada (por segundo). */ sp: number;
  /** Lo que lleva sin decidir si dio la vuelta, en segundos. */ hold: number;
}
export const FEET = (): Feet => ({ g: 0, S: 1, D: 1, leg: 1, fx: 0, fy: 0, side: true, on: false, sp: 0, hold: 9 });
/** Cómo anda una figura: alcance de la pierna hacia adelante, alto, y si va corriendo. */
export interface Build { reach: number; tall: number; run: boolean }

/** Cuántos pasos por segundo da alguien de este alto a esta velocidad: crece más despacio que la velocidad, así el resto lo pone el largo. */
const cadence = (b: Build, sp: number): number => Math.min(9, 5.2 * Math.sqrt(7.3 / b.tall) * Math.sqrt(Math.max(1, sp) / 20) * (b.run ? 0.78 : 1));
/** Cuánto puede subir o bajar el pie en pantalla respecto de la cadera, en partes del alcance: si no, la pierna se estira. */
const DEEP = 0.5;

function plant(q: Feet, x: number, y: number, ux: number, uy: number, b: Build, part: number): void {
  q.side = Math.abs(ux) > 0.45; q.D = Math.min(2 * b.reach, (2 * b.reach * DEEP) / Math.max(0.001, Math.abs(uy))); q.S = Math.max(q.D, q.sp / cadence(b, q.sp)); q.g = q.D * part; q.fx = x + ux * q.D * (0.5 - part); q.fy = y + uy * q.D * (0.5 - part);
}
/**
 * La figura avanzó `d` hasta (x, y) en `dt` segundos, con rumbo (ux, uy). Devuelve la parte de paso que dio.
 */
export function tread(q: Feet, x: number, y: number, d: number, ux: number, uy: number, dt: number, b: Build): number {
  if (d <= 0) { q.on = false; q.sp *= Math.exp(-dt * 6); return 0; } const now = d / Math.max(dt, 1e-4);
  if (!q.on) { q.on = true; q.sp = Math.max(q.sp, now, 12); plant(q, x, y, ux, uy, b, 0.5); } else { q.sp += (now - q.sp) * (1 - Math.exp(-dt * 8)); q.g += d; }
  if (q.g >= q.S) { const over = Math.min(q.g - q.S, q.D * 0.9); q.leg = 3 - q.leg; plant(q, x, y, ux, uy, b, 0); q.g = over; q.fx -= ux * over; q.fy -= uy * over; } return d / q.S;
}
/** Resultado de `pose`: se reusa para no crear un objeto por figura. */
export const P = { /** Cuadro: 0 juntos, 1 y 2 abiertos. */ f: 0, /** Pie que pisa: 1 el de adelante, -1 el de atrás, 0 bajo el cuerpo. */ foot: 0, /** Corrimiento del pie respecto del cuerpo. */ dx: 0, dy: 0, /** 0 en el suelo; de 0 a 1 y a 0 en el aire. */ air: 0, down: true };
export function pose(q: Feet, x: number, y: number): typeof P {
  if (!q.on) { P.f = P.foot = P.dx = P.dy = P.air = 0; P.down = true; return P; }
  if (q.g < q.D) { const u = q.g / q.D; P.down = true; P.air = 0; P.dx = q.fx - x; P.dy = q.fy - y; if (!q.side) { P.foot = 0; P.f = u < 0.5 ? q.leg : 0; return P; } P.foot = u < 0.32 ? 1 : u > 0.68 ? -1 : 0; P.f = u < 0.32 ? q.leg : u > 0.68 ? 3 - q.leg : 0; return P; }
  P.down = false; P.air = Math.sin(((q.g - q.D) / Math.max(1e-6, q.S - q.D)) * Math.PI); P.f = 3 - q.leg; P.foot = P.dx = P.dy = 0; return P;
}
/** Hacia dónde mira: sigue el rumbo de lo que falta caminar (`ahead`, en casillas) y no cambia varias veces por segundo aunque el camino zigzaguee. */
export function facing(q: Feet, face: number, ahead: number, dt: number): number { q.hold += dt; if (ahead * face < -0.45 && q.hold > 0.4) { q.hold = 0; return -face; } return face; }
