import type { Lair } from '../sim/state';
import { lairSprite } from '../render/art/lairs';
import { mythSprite } from '../render/art/myths';
import { canvas, outline, type Cx } from '../render/art/base';
import { kcol } from '../render/palette';
import { animalSprite, buildingSprite, personSprite } from '../render/sprites';
import type { Sim } from '../sim/sim';
import type { Kingdom, Person, Settlement } from '../sim/state';

/** Íconos propios de 16x16, dibujados con cuatro trazos: rectángulo, disco, línea y polígono. Cada uno se pinta la primera vez que hace falta. */
class Pen {
  constructor(private x: Cx) {}
  r(x: number, y: number, w: number, h: number, c: string): this { this.x.fillStyle = c; this.x.fillRect(x, y, w, h); return this; }
  d(cx: number, cy: number, r: number, c: string, hole = -1): this { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const q = Math.hypot(x - cx, y - cy); if (q <= r + 0.2 && q > hole) this.r(x, y, 1, 1, c); } return this; }
  l(x0: number, y0: number, x1: number, y1: number, c: string, w = 1): this { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.r(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w, c); return this; }
  p(c: string, ...q: number[]): this { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { let s = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > y + 0.5 !== q[j + 1] > y + 0.5 && x + 0.5 < ((q[j] - q[i]) * (y + 0.5 - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) s = !s; if (s) this.r(x, y, 1, 1, c); } return this; }
}
const G = '#f5c542', g2 = '#c98f1f', W = '#f7f1e3', S = '#c9ced8', s2 = '#8a90a3', R = '#e04b3f', r2 = '#a02c33', B = '#4aa0e8', b2 = '#2c66b8', V = '#5fbf4a', v2 = '#36893a', M = '#8f5a34', m2 = '#65391f', K = '#3a2c48', O = '#f28a30', P = '#a864e0', p2 = '#6f3aa8', F = '#f0c090', Y = '#fff0a0';
const crown = (q: Pen, x: number, y: number, c = G, d = g2) => q.p(c, x, y, x + 3, y + 3, x + 5.5, y - 1, x + 8, y + 3, x + 11, y, x + 10, y + 8, x + 1, y + 8).r(x + 1, y + 6, 9, 1, d).r(x + 5, y + 4, 1, 1, R);
const castle = (q: Pen, x = 2, c = S, d = s2) => q.r(x, 5, 12, 9, c).r(x, 3, 2, 2, c).r(x + 3, 3, 2, 2, c).r(x + 7, 3, 2, 2, c).r(x + 10, 3, 2, 2, c).r(x + 5, 9, 3, 5, K).r(x, 12, 5, 1, d).r(x + 8, 12, 4, 1, d).r(x + 2, 7, 1, 2, d).r(x + 9, 7, 1, 2, d);
const swords = (q: Pen) => q.l(2, 2, 11, 11, S, 2).l(12, 2, 3, 11, W, 2).l(9, 13, 13, 9, g2, 1).l(2, 9, 6, 13, g2, 1).r(12, 12, 2, 2, M).r(2, 12, 2, 2, M);
const flame = (q: Pen, x = 0, y = 0) => q.p(O, 8 + x, 1 + y, 12 + x, 7 + y, 12 + x, 11 + y, 9 + x, 14 + y, 6 + x, 14 + y, 3 + x, 11 + y, 4 + x, 7 + y, 6 + x, 8 + y).p(G, 8 + x, 6 + y, 10 + x, 10 + y, 8 + x, 13 + y, 6 + x, 12 + y, 6 + x, 10 + y);
const heart = (q: Pen, c = R, d = r2) => q.d(5, 5.5, 3, c).d(10, 5.5, 3, c).p(c, 2, 6, 13.5, 6, 8, 14).r(4, 4, 2, 1, W).r(9, 11, 1, 1, d);
const cloud = (q: Pen, c = W, d = S) => q.d(5, 5, 3, c).d(9, 4, 3, c).d(11.5, 6, 2.5, c).r(3, 6, 10, 2, c).r(4, 8, 9, 1, d);
const drop = (q: Pen, x: number, y: number, c = B) => q.r(x, y, 1, 1, c).r(x - 1, y + 1, 3, 2, c).r(x, y + 1, 1, 1, W);
const boom = (q: Pen) => q.p(O, 8, 0, 10, 4, 14, 2, 12, 6, 16, 8, 12, 10, 14, 14, 10, 12, 8, 16, 6, 12, 2, 14, 4, 10, 0, 8, 4, 6, 2, 2, 6, 4).d(7.5, 7.5, 3, G).d(7.5, 7.5, 1.3, Y);
const book = (q: Pen, c = r2) => q.r(1, 3, 14, 11, c).r(2, 2, 6, 10, W).r(8, 2, 6, 10, W).r(7, 2, 1, 11, S).l(3, 5, 5, 5, s2).l(3, 7, 5, 7, s2).l(9, 5, 12, 5, s2).l(9, 7, 12, 7, s2);
const face = (q: Pen, c = F) => q.d(7.5, 7.5, 6, c).r(5, 6, 1, 2, K).r(9, 6, 1, 2, K);
const skull = (q: Pen, c = W) => q.d(7.5, 6.5, 5, c).r(5, 10, 6, 4, c).r(5, 6, 2, 2, K).r(9, 6, 2, 2, K).r(7, 9, 2, 1, K).r(6, 12, 1, 2, K).r(9, 12, 1, 2, K);
const hill = (q: Pen, c = V, d = v2) => q.p(c, 0, 15, 5, 8, 9, 7, 16, 15).p(d, 9, 15, 11, 10, 16, 15);
const arrow = (q: Pen, up: boolean, c = G) => (up ? q.p(c, 8, 0, 12.5, 5, 9.5, 5, 9.5, 9, 6.5, 9, 6.5, 5, 3.5, 5) : q.p(c, 6.5, 0, 9.5, 0, 9.5, 4, 12.5, 4, 8, 9, 3.5, 4, 6.5, 4));
const ring = (q: Pen, x: number, y: number, c = G) => q.d(x, y, 4, c, 2.4);
const thermo = (q: Pen, c: string, n: number) => q.r(6, 1, 4, 10, W).d(7.5, 12, 2.6, c).r(7, 11 - n, 2, n, c);
const figure = (q: Pen, x: number, c: string) => q.d(x, 4, 2, F).p(c, x - 2.5, 15, x - 2, 7, x + 3, 7, x + 3.5, 15);
const coin = (q: Pen, x: number, y: number) => q.d(x, y, 3, G).r(x, y - 1, 1, 3, g2);
const eye = (q: Pen, c = B) => q.p(W, 0, 8, 4, 4, 12, 4, 16, 8, 12, 12, 4, 12).d(7.5, 7.5, 2.8, c).d(7.5, 7.5, 1, K);
const world = (q: Pen) => q.d(7.5, 7.5, 6.5, B).p(V, 3, 3, 8, 2, 9, 5, 6, 8, 3, 7).p(V, 9, 8, 13, 7, 12, 12, 9, 13).r(4, 11, 2, 1, V);
const rock = (q: Pen, c: string) => q.p(s2, 1, 14, 2, 8, 6, 4, 11, 4, 15, 9, 15, 14).p(S, 3, 9, 6, 5, 9, 5, 6, 9).d(6, 11, 1.4, c).d(10.5, 7.5, 1.4, c).d(12, 11.5, 1.4, c);
const hand = (q: Pen) => q.r(4, 7, 8, 7, F).r(4, 2, 2, 6, F).r(7, 1, 2, 7, F).r(10, 2, 2, 6, F).r(12, 6, 2, 5, F).r(5, 14, 6, 1, W).r(6, 8, 1, 2, '#c98a5a');

const DRAW: Record<string, (q: Pen) => Pen> = {
  jugar: (q) => figure(q, 7, B).p(G, 4, 0, 11, 0, 7.5, 3),
  espada: (q) => q.p(S, 13, 0, 16, 0, 16, 3, 7, 12, 4, 9).l(13, 2, 6, 9, W).l(3, 7, 8, 12, g2, 2).l(1, 13, 4, 10, M, 2).r(0, 14, 2, 2, G),
  pez: (q) => q.p(B, 1, 8, 5, 4, 10, 4, 13, 8, 10, 12, 5, 12).p(b2, 11, 8, 16, 3, 16, 13).r(4, 6, 2, 2, W).r(4, 7, 1, 1, K).l(7, 5, 7, 10, b2),
  justicia: (q) => q.r(7, 1, 2, 12, g2).r(4, 13, 8, 2, g2).r(1, 3, 14, 1, G).l(3, 4, 1, 8, S).l(3, 4, 5, 8, S).l(12, 4, 10, 8, S).l(12, 4, 14, 8, S).p(G, 0, 8, 7, 8, 5, 11, 2, 11).p(G, 9, 8, 16, 8, 14, 11, 11, 11),
  guardia: (q) => q.p(s2, 3, 8, 3, 4, 6, 1, 10, 1, 13, 4, 13, 8).r(3, 8, 10, 6, S).r(4, 8, 8, 2, K).r(7, 8, 2, 7, S).r(7, 0, 2, 3, R),
  candado: (q) => q.d(7.5, 5.5, 4, S, 2.4).r(3, 7, 10, 8, G).r(3, 13, 10, 2, g2).d(7.5, 10, 1.2, K).r(7, 10, 1, 3, K),
  habla: (q) => q.p(W, 1, 2, 15, 2, 15, 11, 8, 11, 4, 15, 4, 11, 1, 11).r(4, 6, 2, 2, K).r(7, 6, 2, 2, K).r(10, 6, 2, 2, K),
  instituciones: (q) => q.p(W, 1, 6, 8, 1, 15, 6).r(1, 6, 14, 2, G).r(2, 8, 2, 5, W).r(7, 8, 2, 5, W).r(12, 8, 2, 5, W).r(1, 13, 14, 2, W),
  mundo: world, terreno: (q) => hill(q).p(s2, 3, 13, 8, 2, 13, 13).p(W, 6, 6, 8, 2, 10, 6), vida: (q) => q.d(7.5, 8.5, 5, W).d(7.5, 6.5, 3.6, W).d(5.5, 9, 1, V).d(9.5, 7, 1, V).r(8, 11, 2, 1, V), reinos: (q) => crown(q, 2, 4), personas: hand, dones: (q) => q.d(7.5, 7.5, 3.6, G).l(7.5, 0, 7.5, 2, G).l(7.5, 13, 7.5, 15, G).l(0, 7.5, 2, 7.5, G).l(13, 7.5, 15, 7.5, G).l(2, 2, 3, 3, G).l(12, 2, 13, 3, G).l(2, 13, 3, 12, G).l(12, 12, 13, 13, G), desastres: skull, vista: (q) => eye(q),
  cronica: (q) => book(q), ciudades: (q) => castle(q), guerras: swords, tecnica: (q) => q.d(7.5, 6, 4.4, Y).r(5, 11, 5, 2, S).r(6, 13, 3, 1, s2).r(7, 6, 1, 4, O).r(6, 6, 3, 1, O), credos: (q) => q.r(6, 7, 4, 8, W).p(O, 8, 1, 10, 5, 8, 7, 6, 5).r(3, 14, 10, 2, g2).r(7, 4, 1, 2, Y), datos: (q) => q.r(1, 14, 14, 1, W).r(2, 9, 3, 5, B).r(6, 5, 3, 9, V).r(10, 2, 3, 12, O), normas: (q) => q.r(7, 1, 2, 12, g2).r(2, 3, 12, 1, G).r(4, 13, 8, 2, g2).p(G, 0, 9, 6, 9, 5, 11, 1, 11).p(G, 10, 9, 16, 9, 15, 11, 11, 11).l(3, 4, 1, 8, S).l(3, 4, 5, 8, S).l(12, 4, 10, 8, S).l(12, 4, 14, 8, S),
  nuevo: (q) => world(q).r(10, 9, 2, 6, W).r(8, 11, 6, 2, W), partidas: (q) => q.r(1, 5, 14, 9, M).r(1, 3, 14, 3, m2).r(1, 7, 14, 1, G).r(7, 6, 2, 4, G).r(3, 8, 1, 6, m2).r(12, 8, 1, 6, m2), ayuda: (q) => q.d(7.5, 7.5, 6.6, b2).r(5, 4, 5, 1, W).r(9, 5, 2, 2, W).r(7, 7, 2, 2, W).r(7, 11, 2, 2, W),
  subir: (q) => arrow(hill(q), true), bajar: (q) => arrow(hill(q), false, O), bosque: (q) => q.r(7, 10, 2, 5, M).d(7.5, 6, 5, V).d(6, 4, 2, '#8fe06a'), talar: (q) => q.l(4, 14, 10, 4, M, 2).p(S, 8, 1, 14, 3, 14, 8, 10, 7), fertil: (q) => q.r(1, 12, 14, 3, m2).l(7, 12, 7, 6, v2, 2).p(V, 8, 7, 9, 3, 14, 2, 12, 6).p(V, 7, 9, 2, 8, 1, 4, 5, 5), calor: (q) => thermo(q, R, 8), frio: (q) => thermo(q, B, 3), borrar: (q) => q.l(11, 1, 7, 8, M, 2).p(G, 3, 8, 9, 10, 8, 15, 1, 14).l(3, 12, 6, 13, g2),
  mitos: (q) => q.p(R, 1, 9, 5, 3, 8, 7, 12, 2, 15, 5, 13, 7, 15, 9, 10, 10, 8, 14, 3, 14, 5, 11).r(12, 4, 1, 1, Y).l(3, 13, 1, 15, r2), criaturas: (q) => q.p(R, 1, 9, 5, 3, 8, 7, 12, 2, 15, 5, 13, 7, 15, 9, 10, 10, 8, 14, 3, 14, 5, 11).r(12, 4, 1, 1, Y).l(3, 13, 1, 15, r2),
  criatura: (q) => q.p(R, 1, 9, 5, 3, 8, 7, 12, 2, 15, 5, 13, 7, 15, 9, 10, 10, 8, 14, 3, 14, 5, 11).r(12, 4, 1, 1, Y), arcano: (q) => q.l(3, 15, 9, 6, M, 2).d(10, 4.5, 3.4, P).d(9.4, 3.8, 1.2, W).l(14, 9, 14, 11, G, 1).l(13, 10, 15, 10, G, 1).l(3, 3, 3, 5, G, 1).l(2, 4, 4, 4, G, 1), magia: (q) => q.l(3, 15, 9, 6, M, 2).d(10, 4.5, 3.4, P).d(9.4, 3.8, 1.2, W),
  aventura: (q) => q.r(2, 2, 12, 12, '#e9d3a0').r(2, 2, 12, 1, '#fff2cc').l(4, 11, 7, 7, R, 1).l(7, 7, 10, 9, R, 1).l(11, 3, 14, 6, R, 1).l(14, 3, 11, 6, R, 1).r(4, 4, 2, 2, V),
  guerra: swords, paz: (q) => q.r(3, 1, 2, 14, M).p(W, 5, 2, 14, 3, 12, 5.5, 14, 8, 5, 8), alianza: (q) => ring(ring(q, 5, 7.5), 10, 7.5, S).r(9, 5, 1, 2, G), romper: (q) => ring(ring(q, 4, 9), 11, 6, S).l(9, 0, 6, 15, R, 1), vasallo: (q) => { crown(q, 2, 1); return q.p(S, 4, 11, 6, 13, 8, 10.5, 10, 13, 12, 11, 11, 16, 5, 16); }, liberar: (q) => q.d(4, 5, 3, S, 1.5).d(11, 11, 3, S, 1.5).l(8, 5, 11, 2, G, 1).l(5, 13, 8, 9, G, 1).l(7, 8, 9, 7, R), tributo: (q) => q.d(7.5, 10, 5, M).r(5, 3, 6, 3, M).r(5, 5, 6, 1, G).d(7.5, 10, 2, G), comercio: (q) => coin(coin(q, 4, 4), 11, 11).p(V, 8, 2, 13, 2, 13, 0, 16, 3.5, 13, 7, 13, 5, 8, 5).p(V, 8, 10, 3, 10, 3, 8, 0, 11.5, 3, 15, 3, 13, 8, 13), amistad: (q) => heart(q), rencor: (q) => heart(q, K, p2).l(7, 4, 9, 7, R).l(9, 7, 6, 9, R).l(6, 9, 8, 12, R), unir: (q) => q.p(R, 0, 2, 6, 2, 6, 8, 3, 11, 0, 8).p(B, 10, 2, 16, 2, 16, 8, 13, 11, 10, 8).p(G, 5, 7, 11, 7, 11, 12, 8, 15.5, 5, 12),
  ceder: (q) => castle(q, 0).p(G, 8, 6, 12, 6, 12, 3, 16, 8, 12, 13, 12, 10, 8, 10), independencia: (q) => q.r(2, 1, 2, 14, M).p(V, 4, 2, 15, 2, 12, 5, 15, 9, 4, 9).p(Y, 8, 3, 9, 5, 11, 5, 9.5, 6, 10, 8, 8, 7, 6, 8, 6.5, 6, 5, 5, 7, 5), revuelta: (q) => flame(q, 0, -1).r(7, 11, 2, 5, M), capital: (q) => castle(q).p(G, 8, 0, 9.5, 3, 13, 3, 10, 5, 11, 9, 8, 7, 5, 9, 6, 5, 3, 3, 6.5, 3), golpe: (q) => crown(q, 2, 7).l(13, 0, 6, 9, W, 2).l(9, 1, 13, 5, g2),
  mano: hand, iman: (q) => q.d(7.5, 6.5, 6, R, 2.8).r(0, 7, 16, 9, '#000').r(1, 7, 4, 5, R).r(10, 7, 4, 5, R).r(1, 12, 4, 3, S).r(10, 12, 4, 3, S), mudar: (q) => q.p(R, 0, 7, 5, 2, 10, 7).r(1, 7, 8, 7, W).r(4, 10, 2, 4, M).p(G, 9, 8, 12, 8, 12, 5, 16, 9.5, 12, 14, 12, 11, 9, 11), casar: (q) => ring(ring(q, 5, 10), 10, 10).d(7, 2.5, 1.4, R).d(9, 2.5, 1.4, R).p(R, 5.5, 3, 11, 3, 8, 6), coronar: (q) => crown(q, 2, 1).d(7.5, 12, 3, F), general: (q) => q.d(7.5, 6.5, 5, S).r(3, 7, 10, 5, S).r(5, 7, 2, 2, K).r(9, 7, 2, 2, K).r(7, 7, 1, 6, s2).p(R, 6, 0, 9, 0, 11, 3, 5, 3), predicar: (q) => book(q, p2).r(7, 0, 2, 7, G).r(5, 2, 6, 2, G), seguir: (q) => eye(q, V), persona: (q) => figure(q, 7, B),
  lluvia: (q) => drop(drop(drop(cloud(q), 4, 10), 8, 12), 12, 10), bendicion: (q) => q.p(G, 8, 0, 10, 6, 16, 8, 10, 10, 8, 16, 6, 10, 0, 8, 6, 6).d(7.5, 7.5, 1.5, W), curacion: (q) => q.r(1, 1, 14, 14, W).r(6, 3, 4, 10, R).r(3, 6, 10, 4, R), purificar: (q) => q.p(B, 8, 0, 13, 8, 12, 13, 8, 15.5, 4, 13, 3, 8).r(5, 9, 2, 3, W).p(Y, 13, 0, 14, 2, 16, 3, 14, 4, 13, 6, 12, 4, 10, 3, 12, 2), inmortalidad: (q) => q.d(7.5, 4, 3.8, G, 1.8).r(6, 8, 3, 8, G).r(2, 9, 11, 2, G), resurreccion: (q) => q.r(3, 5, 10, 10, s2).d(7.5, 5.5, 4.5, s2).r(7, 5, 2, 7, W).r(5, 7, 6, 2, W).r(0, 14, 16, 2, V), cordura: (q) => face(q, V).l(5, 10, 6, 11, K).l(6, 11, 9, 11, K).r(10, 10, 1, 1, K),
  rayo: (q) => q.p(Y, 9, 0, 3, 9, 7, 9, 5, 16, 13, 6, 9, 6, 12, 0).p(G, 5, 16, 13, 6, 9, 6, 8, 9), fuego: (q) => flame(q), tornado: (q) => q.r(1, 1, 14, 2, S).r(3, 4, 11, 2, s2).r(4, 7, 8, 2, S).r(6, 10, 5, 2, s2).r(8, 13, 2, 2, S), terremoto: (q) => q.r(0, 7, 16, 8, M).p(K, 7, 7, 10, 7, 8, 10, 10, 12, 8, 15, 6, 12, 7, 10).r(0, 7, 6, 1, V).r(11, 7, 5, 1, V).l(3, 2, 3, 4, W).l(8, 1, 8, 4, W).l(13, 2, 13, 4, W), tsunami: (q) => q.p(B, 0, 16, 0, 9, 5, 2, 11, 1, 15, 5, 13, 7, 9, 5, 8, 9, 16, 14, 16, 16).p(W, 5, 2, 11, 1, 15, 5, 13, 5, 10, 3, 6, 4), inundacion: (q) => q.p(R, 2, 8, 8, 2, 14, 8).r(4, 8, 8, 4, W).r(0, 10, 16, 6, B).r(1, 11, 4, 1, W).r(9, 13, 4, 1, W), sequia: (q) => q.d(11, 4, 3, G).r(0, 9, 16, 7, '#d8a45a').l(4, 9, 6, 15, M).l(6, 12, 11, 13, M).l(11, 9, 12, 15, M),
  meteorito: (q) => q.p(O, 15, 0, 13, 7, 8, 12, 3, 7, 8, 2).p(G, 13, 2, 10, 8, 7, 5).d(5, 10, 4, s2).r(3, 9, 2, 2, K).r(6, 12, 1, 1, K), volcan: (q) => q.p('#6a4a52', 0, 16, 5, 6, 11, 6, 16, 16).r(5, 6, 6, 2, O).l(7, 8, 6, 13, O, 1).d(8, 3, 2, O).r(4, 1, 2, 2, G).r(11, 2, 2, 2, G), plaga: (q) => q.d(7.5, 7.5, 4, V).l(7.5, 0, 7.5, 15, V).l(0, 7.5, 15, 7.5, V).l(2, 2, 13, 13, V).l(13, 2, 2, 13, V).d(6, 6, 1, v2).d(9, 9, 1, v2), radiacion: (q) => q.d(7.5, 7.5, 7, G).p(K, 7, 6, 3, 1, 12, 1, 9, 6).p(K, 6, 8, 0, 8, 4, 14).p(K, 10, 8, 15, 8, 11, 14).d(7.5, 7.5, 1.4, K), corrupcion: (q) => q.d(7.5, 9, 5, p2).d(4, 5, 2, P).d(11, 4, 2.4, P).d(8, 9, 2, K).r(3, 13, 2, 3, p2).r(10, 13, 2, 3, p2), maldicion: (q) => skull(q, P),
  locura: (q) => face(q, G).l(4, 5, 6, 7, K).l(6, 5, 4, 7, K).l(9, 5, 11, 7, K).l(11, 5, 9, 7, K).r(5, 10, 6, 2, r2), acido: (q) => drop(drop(drop(cloud(q, '#b8e04a', '#7fae2a'), 4, 10, V), 8, 12, V), 12, 10, V), lava: (q) => q.r(0, 8, 16, 8, R).p(O, 0, 8, 4, 6, 8, 9, 12, 6, 16, 8, 16, 11, 0, 11).d(5, 13, 1, G).d(11, 12, 1.3, G).d(8, 4, 1.4, O), fuerza: (q) => q.d(7.5, 7.5, 7, B, 5.6).d(7.5, 7.5, 4, W, 2.8).d(7.5, 7.5, 1.4, G), bomba: (q) => q.d(7, 9.5, 5.4, K).r(4, 7, 2, 2, s2).r(9, 3, 3, 2, s2).l(11, 3, 14, 1, M).d(14, 1, 1, O), atomica: (q) => q.d(7.5, 5, 5, O).d(7.5, 4, 3, G).r(6, 9, 4, 5, O).r(3, 13, 10, 3, G).r(4, 9, 8, 1, r2), vacio: (q) => q.d(7.5, 7.5, 7, p2, 4.6).d(7.5, 7.5, 4.4, '#140a20').r(6, 6, 1, 1, W).r(9, 9, 1, 1, P), explosion: boom,
  natural: (q) => hill(q).d(12, 3.5, 2.2, G), politica: (q) => q.p(R, 0, 1, 7, 1, 9, 7, 5, 15, 0, 15).p(B, 7, 1, 16, 1, 16, 9, 9, 7).p(V, 9, 7, 16, 9, 16, 15, 5, 15), recursos: (q) => rock(q, G), poblacion: (q) => figure(figure(figure(q, 3, V), 12, O), 7, B), temperatura: (q) => thermo(q, O, 6), religion: (q) => q.d(7.5, 3, 3, G, 1.6).r(6, 6, 3, 10, W).r(3, 8, 9, 2, W), conflictos: (q) => swords(q.d(7.5, 7.5, 7, r2)), cultura: (q) => q.p(M, 1, 2, 15, 2, 12, 12, 8, 15, 4, 12).r(4, 5, 3, 2, W).r(9, 5, 3, 2, W).r(5, 9, 6, 2, R), fertilidad: (q) => q.l(8, 15, 8, 4, g2).d(6, 5, 1.4, G).d(10, 5, 1.4, G).d(6, 8, 1.4, G).d(10, 8, 1.4, G).d(6, 11, 1.4, G).d(10, 11, 1.4, G).d(8, 2, 1.4, G), habitabilidad: (q) => q.p(R, 1, 8, 8, 1, 15, 8).r(3, 8, 10, 7, W).r(7, 10, 3, 5, M).r(4, 9, 2, 2, B), propiedad: (q) => q.r(2, 1, 12, 14, W).l(4, 4, 11, 4, s2).l(4, 6, 11, 6, s2).l(4, 8, 9, 8, s2).d(10, 11, 2, R),
  nombres: (q) => q.r(1, 4, 14, 8, W).l(3, 10, 5, 6, K).l(5, 6, 7, 10, K).r(4, 9, 3, 1, K).r(9, 6, 3, 4, K).r(10, 7, 1, 1, W), noche: (q) => q.d(7.5, 7.5, 6.5, Y).d(10.5, 5.5, 5, K).r(12, 11, 1, 1, W), clima: (q) => cloud(q.d(11, 3.5, 3, G)).l(5, 11, 4, 14, B).l(10, 11, 9, 14, B), vinculos: (q) => q.l(3, 12, 12, 3, V, 1).d(3, 12, 2.6, R).d(12, 3, 2.6, B).d(12, 12, 2.6, G).l(5, 12, 10, 12, R),
  oro: (q) => coin(coin(coin(q, 4, 11), 11, 11), 7.5, 5), escudo: (q) => q.p(B, 1, 1, 15, 1, 15, 8, 8, 16, 1, 8).p(W, 7, 1, 9, 1, 9, 14, 7, 14).r(1, 5, 14, 2, W), pan: (q) => q.p('#d99a4e', 1, 11, 2, 6, 8, 3, 14, 6, 15, 11).r(4, 6, 1, 3, Y).r(7, 5, 1, 3, Y).r(10, 6, 1, 3, Y).r(1, 11, 14, 2, M), gota: (q) => q.p(B, 8, 0, 13, 8, 12, 13, 8, 15.5, 4, 13, 3, 8).r(5, 9, 2, 3, W), casa: (q) => q.p(R, 1, 8, 8, 1, 15, 8).r(3, 8, 10, 7, W).r(7, 10, 3, 5, M).r(4, 9, 2, 2, B), animo: (q) => face(q, G).l(5, 10, 6, 11, K).l(6, 11, 9, 11, K).r(10, 10, 1, 1, K), edad: (q) => q.r(3, 0, 10, 2, M).r(3, 14, 10, 2, M).p(W, 4, 2, 12, 2, 8.5, 8, 12, 14, 4, 14, 7.5, 8).p(G, 5, 4, 11, 4, 8, 8).p(G, 5, 14, 11, 14, 8, 10), animal: (q) => q.d(5, 4, 1.6, M).d(10, 4, 1.6, M).d(2.6, 7.5, 1.6, M).d(12.6, 7.5, 1.6, M).d(7.5, 11, 3.4, M), energia: (q) => q.p(Y, 9, 0, 3, 9, 7, 9, 5, 16, 13, 6, 9, 6, 12, 0), familia: (q) => figure(figure(q, 4, R), 11, B), carta: (q) => q.r(3, 1, 10, 13, W).l(5, 4, 10, 4, s2).l(5, 6, 10, 6, s2).l(5, 8, 10, 8, s2).d(10, 12, 2, R), martillo: (q) => q.l(4, 14, 9, 5, M, 2).p(S, 5, 2, 9, 0, 14, 5, 12, 8), cara: (q) => face(q).r(3, 1, 9, 3, M).l(6, 11, 9, 11, K), libro: (q) => book(q),
};
for (const [n, c] of [['piedra', W], ['hierro', '#d8703a'], ['carbon', K], ['oro_m', G], ['cobre', '#3cc8a0'], ['estano', '#a8c0f0'], ['arcilla', '#d08850']] as const) DRAW['mena_' + n] = (q) => rock(q, c);

const urls = new Map<string, string>(), byCanvas = new WeakMap<HTMLCanvasElement, string>();
/** Sin documento (en las pruebas) no hay dibujo: el texto de las fichas sale igual. */
const BLIND = typeof document === 'undefined';
const url = (c: HTMLCanvasElement): string => { let u = byCanvas.get(c); if (!u) byCanvas.set(c, (u = c.toDataURL())); return u; };
export function iconUrl(id: string): string {
  if (BLIND) return ''; let u = urls.get(id); if (u) return u; const [c, x] = canvas(16, 16); (DRAW[id] ?? DRAW.mundo)(new Pen(x));
  if (id === 'iman') { const im = x.getImageData(0, 0, 16, 16); for (let i = 0; i < im.data.length; i += 4) if (!im.data[i] && !im.data[i + 1] && !im.data[i + 2]) im.data[i + 3] = 0; x.putImageData(im, 0, 0); }
  u = outline(c, 0.8).toDataURL(); urls.set(id, u); return u;
}
export const hasIcon = (id: string) => id in DRAW;
/** Dibujo de una guarida para fichas y listas. */
export const lairPic = (l: Lair, cls = 'face') => `<img class="${cls} pix" src="${BLIND ? '' : lairSprite(l.kind, l.state === 'habitada').toDataURL()}" alt="">`;
export const ico = (id: string, cls = '') => `<img class="ico ${cls}" src="${iconUrl(id)}" alt="">`;

/** Escudo de armas propio de cada reino: su color, una partición y una figura que salen de su número. */
export function crest(k: Kingdom, cls = ''): string {
  const id = `crest:${k.id}:${k.color}`; let u = BLIND ? '' : urls.get(id);
  if (u === undefined) {
    const [c, x] = canvas(16, 16), q = new Pen(x), a = kcol(k.color), b = [W, G, K, S][(k.id * 7) % 4], n = (k.id * 5) % 6; q.p(a, 1, 0, 15, 0, 15, 9, 8, 16, 1, 9);
    const inside = new Set<number>(), im = x.getImageData(0, 0, 16, 16).data; for (let i = 0; i < 256; i++) if (im[i * 4 + 3]) inside.add(i);
    if (n === 0) q.r(8, 0, 8, 16, b); else if (n === 1) q.p(b, 0, 9, 8, 3, 16, 9, 16, 13, 8, 7, 0, 13); else if (n === 2) q.r(6, 0, 4, 16, b).r(0, 5, 16, 4, b); else if (n === 3) q.r(0, 3, 16, 3, b).r(0, 9, 16, 3, b); else if (n === 4) q.d(7.5, 6.5, 4, b); else q.p(b, 0, 0, 16, 16, 16, 10, 6, 0);
    const e = x.getImageData(0, 0, 16, 16); for (let i = 0; i < 256; i++) if (!inside.has(i)) e.data[i * 4 + 3] = 0; x.putImageData(e, 0, 0); u = outline(c, 0.85).toDataURL(); urls.set(id, u);
  }
  return `<img class="crest ${cls}" src="${u}" alt="">`;
}
export const pic = (f: () => HTMLCanvasElement, cls: string) => BLIND ? '' : `<img class="${cls}" src="${url(f())}" alt="">`;
/** Retrato: la misma figura que camina por el mapa. */
export function portrait(sim: Sim, p: Person, cls = 'face'): string { const kid = sim.age(p) < (p.sp === 1 ? 14 : 9) && !p.dead; return pic(() => personSprite(p.sp, p.job, p.sex, p.look ?? p.id >> 2, 0, kid, kcol(sim.kingOf(p)?.color ?? 7), !kid && p.job === 'soldado'), cls + (p.dead ? ' gone' : '')); }
export const myth = (id: string, cls = 'face') => pic(() => mythSprite(id, 0), cls);
export const beast = (sp: number, cls = 'face') => pic(() => animalSprite(sp, 0), cls);
export function townPic(sim: Sim, s: Settlement, cls = 'face'): string { const col = kcol(sim.king(s.kingdom)?.color ?? 7), seat = sim.king(s.kingdom)?.capital === s.id; return pic(() => buildingSprite(s.dead ? 'casa' : seat ? 'palacio' : s.pop > 120 ? 'ayuntamiento' : 'casa', s.dead ? 1 : Math.max(1, Math.min(3, s.stage)), s.sp, col, 1), cls + (s.dead ? ' gone' : '')); }
export const buildingTypePic = (t: import('../sim/state').BuildingType, sp = 0, cls = 'face') => pic(() => buildingSprite(t, 1, sp, kcol(7), 1), cls);
export const buildingPic = (sim: Sim, b: import('../sim/state').Building, cls = 'face') => { const s = sim.setts.get(b.set); return pic(() => buildingSprite(b.type, Math.max(1, Math.min(3, b.lvl)), s?.sp ?? 0, kcol(sim.king(s?.kingdom ?? 0)?.color ?? 7), 1), cls); };

