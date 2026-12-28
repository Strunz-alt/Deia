import type { ArmDef, Look } from '../../entities/arsenal';
import { RACE_MAT, RACE_TINT } from '../../entities/racearms';
import { canvas, tone } from './base';

/** Dibujos del arsenal de cada cultura: armas por silueta y armaduras sobre el cuerpo. Los datos están en `entities/arsenal.ts`. */
export type Q = (x: number, y: number, w: number, h: number, c: string) => void;
const INK = '#2f262b', WOOD = '#6d4f34', GOLD = '#c9a24a', BRONZE = '#b9853f', STONE = '#a29c90', BONE = '#e9dfc4', GLASS = '#2c3b46';
/** Barra con contorno. */
const b = (q: Q, x: number, y: number, w: number, h: number, c: string) => { q(x - 0.35, y - 0.35, w + 0.7, h + 0.7, INK); q(x, y, w, h, c); };
/** Asta de pie: `up` por encima del puño y `down` por debajo. */
const pole = (q: Q, up: number, down = 2.5, c = WOOD) => b(q, -0.3, -up, 0.6, up + down, c);
/** Hoja por tramos de medio píxel: ancho y desvío según la altura (0 en la guarda, 1 en la punta). */
const edge = (q: Q, y0: number, len: number, wide: (t: number) => number, off: (t: number) => number, c: string, lit = '#f4f7f8') => { const n = Math.round(len / 0.5); for (const k of [0, 1]) for (let i = 0; i <= n; i++) { const t = i / n, w = wide(t), x = off(t) - w / 2, y = y0 - i * 0.5 - 0.5; if (!k) q(x - 0.35, y - (i === n ? 0.35 : 0), w + 0.7, 0.55 + (i ? 0 : 0.3), INK); else { q(x, y, w, 0.55, c); if (w > 0.7) q(x + w - 0.28, y, 0.28, 0.55, lit); } } };
const flat = () => 0, leaf = (w: number) => (t: number) => w * Math.sin(Math.min(1, 0.22 + t * 0.78) * Math.PI) + 0.2, point = (w: number) => (t: number) => (t > 0.8 ? w * (1 - t) * 4 + 0.2 : w);
/** Empuñadura: guarda y puño. */
const hilt = (q: Q, w: number, guard = GOLD, wrap = WOOD, end = '') => { q(-w / 2 - 0.2, -0.9, w + 0.4, 1, INK); q(-w / 2, -0.7, w, 0.6, guard); q(-0.35, -0.1, 0.7, 1.5, wrap); if (end) q(-0.6, 1.3, 1.2, 0.8, end); };
/** Arco: palas a cada lado del puño, con la curva que diga `f` (0 en el centro, 1 en la punta). */
const bow = (q: Q, up: number, down: number, f: (t: number) => number, c: string, tip = c, w = 0.8) => { for (const [n, s] of [[up, -1], [down, 1]]) for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2), x = -f(t); q(x - 0.2, (s * i) / 2 - 0.25, w + 0.4, 0.6, INK); q(x, (s * i) / 2 - 0.25, w, 0.55, t > 0.8 ? tip : c); } const x = -f(1) - 0.1; q(x, -up, 0.22, up + down, '#efe6d2'); };
const moon = (q: Q, x: number, y: number, r: number, c: string) => { for (const k of [0, 1]) for (let i = -r * 2; i <= r * 2; i++) { const t = i / (r * 2), w = Math.sqrt(1 - t * t) * r * 1.05 + 0.3; if (!k) q(x - 0.35, y + i / 2 - 0.35, w + 0.8, 1.1, INK); else q(x, y + i / 2, w, 0.55, c); } };
const ball = (q: Q, y: number, r: number, c: string) => { for (const k of [0, 1]) for (let i = -r * 2; i <= r * 2; i++) { const w = Math.sqrt(1 - (i / (r * 2)) ** 2) * r * 2 + 0.4; if (!k) q(-w / 2 - 0.35, y + i / 2 - 0.35, w + 0.7, 1.15, INK); else q(-w / 2, y + i / 2, w, 0.55, c); } q(-r * 0.5, y - r * 0.55, r * 0.5, r * 0.5, tone(c, 0.5)); };
const stock = (q: Q, len: number, span: number, m: string, lath = WOOD) => { b(q, -1, -1.3, len, 0.8, WOOD); b(q, len - 1.6, -1 - span / 2, 0.6, span, lath); q(len - 3.2, -1 - span / 2, 0.22, span, '#efe6d2'); q(len - 3.2, -1.5, 2.6, 0.35, m); };
const plume = (q: Q, y: number, c: string) => { q(-0.9, y, 1.8, 1.5, INK); q(-0.65, y + 0.2, 1.3, 1.1, c); };

export const ARSENAL: Record<string, (q: Q, m: string) => void> = {
  mandoble: (q, m) => { edge(q, -1, 9.6, point(1.5), flat, m); hilt(q, 3.4, GOLD, WOOD); b(q, -0.35, 1.2, 0.7, 2, WOOD); q(-0.6, 3, 1.2, 0.8, GOLD); }, martillo: (q, m) => { pole(q, 6.4, 2.2); b(q, -2, -7.8, 3.4, 2, m); b(q, 1.5, -7.2, 1.4, 0.8, m); b(q, -0.25, -9.2, 0.5, 1.2, m); },
  // Mesopotamia
  lanza_sumer: (q) => { pole(q, 9); edge(q, -9, 3.6, (t) => (t < 0.35 ? 2.2 : 2.2 * (1 - t) * 1.4 + 0.2), flat, BRONZE); }, maza_piedra: (q) => { pole(q, 5, 1.4); ball(q, -6, 1.6, STONE); },
  sapara: (q) => { edge(q, -0.8, 7, (t) => 1.1 + t * 0.5 - (t > 0.9 ? 0.9 : 0), (t) => Math.sin(t * 2.6) * 1.7, BRONZE); hilt(q, 1.8, BRONZE); }, arco_sitio: (q) => { bow(q, 7, 6, (t) => t * t * 1.6, '#4c3322', BRONZE, 1.1); b(q, -0.3, -1, 1.5, 2, '#8f3f3a'); }, punal_ur: (q) => { edge(q, -0.7, 3.2, leaf(1.3), flat, GOLD); hilt(q, 1.4, '#3f5fa0', '#3f5fa0', GOLD); },
  // Egipto
  hacha_epsilon: (q) => { pole(q, 8, 2); moon(q, 0.5, -6, 2.6, BRONZE); q(0.3, -7, 0.9, 0.7, INK); q(0.3, -5.4, 0.9, 0.7, INK); }, arco_angular: (q) => { bow(q, 5, 5, (t) => t * 3, '#8a5a32', '#2f262b'); }, palo_arrojadizo: (q) => { edge(q, 1, 6.4, () => 1, (t) => (t > 0.55 ? (t - 0.55) * 5 : 0), WOOD, '#9a7450'); },
  maza_hoja: (q) => { pole(q, 5.4, 1.4); moon(q, 0.2, -5, 2, BRONZE); ball(q, -6, 1.2, '#efe9da'); }, lanza_nilo: (q) => { pole(q, 6); edge(q, -6, 3.4, leaf(1.9), flat, BRONZE); },
  // Atenas
  kopis: (q, m) => { edge(q, -0.7, 6, (t) => 0.8 + Math.sin(t * 2.7) * 1.1 * t * 1.4, (t) => Math.sin(t * 4) * 0.7 + t * 0.7, m); hilt(q, 1.4, WOOD); q(-1.2, 0.3, 0.5, 1.4, WOOD); }, sarisa: (q, m) => { pole(q, 14, 5, '#8c6a42'); edge(q, -14, 2, leaf(1.1), flat, m); q(-0.6, 4.4, 1.2, 1.4, BRONZE); },
  gastrafetes: (q, m) => { stock(q, 7.4, 8.4, m, '#4c3322'); b(q, -2, -2.2, 0.9, 2.8, WOOD); }, parazonio: (q, m) => { edge(q, -0.7, 3.6, (t) => 1.9 * (1 - t) + 0.3, flat, m); hilt(q, 2.2, BONE, BONE, GOLD); }, acontio: (q, m) => { pole(q, 5, 4, '#a9845a'); edge(q, -5, 1.4, leaf(0.8), flat, m); },
  // Esparta
  sauroter: (q, m) => { pole(q, 9, 4); edge(q, -9, 2.8, leaf(1.6), flat, m); edge(q, 6.6, 2, (t) => 0.4 + t * 0.7, flat, BRONZE); }, labris: (q, m) => { pole(q, 7.4, 2.4); moon(q, 0.4, -6, 2.4, m); for (const k of [0, 1]) for (let i = -4; i <= 4; i++) { const w = Math.sqrt(1 - (i / 4.8) ** 2) * 2.5; if (!k) q(-0.8 - w, -6.3 + i / 2, w + 0.5, 1.1, INK); else q(-0.5 - w, -6 + i / 2, w, 0.55, m); } },
  bakterion: (q) => { pole(q, 6.4, 3, '#7c5a38'); b(q, -1.6, -7.2, 3.2, 0.9, '#7c5a38'); q(-0.6, -3, 1.2, 0.7, INK); }, enquiridion: (q, m) => { edge(q, -0.7, 2.4, leaf(1.5), flat, m); hilt(q, 1.6, '#9c2f2a'); }, amiento: (q, m) => { pole(q, 6, 3); edge(q, -6, 1.8, leaf(1), flat, m); for (let i = 0; i < 3; i++) q(-0.7, -0.4 - i, 1.4, 0.45, '#c8433a'); q(0.5, 0.4, 0.4, 2, '#c8433a'); },
  // Roma
  pilo: (q, m) => { b(q, -0.4, -2, 0.8, 5, WOOD); b(q, -0.75, -3.6, 1.5, 1.8, WOOD); b(q, -0.15, -9.4, 0.3, 5.8, m); q(-0.5, -10.2, 1, 1.2, m); }, espata: (q, m) => { edge(q, -0.8, 8.4, point(1.1), flat, m); hilt(q, 2.2, WOOD, BONE, WOOD); }, hasta: (q, m) => { pole(q, 8.6, 3.4); edge(q, -8.6, 2.4, leaf(1.3), flat, m); b(q, -0.8, -6.4, 1.6, 0.6, '#8a2f2a'); },
  pugio: (q, m) => { edge(q, -0.7, 3.2, (t) => (t < 0.35 ? 1.2 - t * 1.4 : leaf(1.7)((t - 0.35) / 0.65)), flat, m); hilt(q, 1.8, m, WOOD, m); q(-0.1, -3, 0.2, 2, INK); }, dolabra: (q, m) => { pole(q, 6.4, 2); b(q, 0.4, -6.4, 2.4, 2.4, m); b(q, -1.6, -5.8, 1.6, 0.8, m); b(q, -2.5, -5.4, 1, 0.5, m); }, manubalista: (q, m) => { stock(q, 6.6, 5.2, m, m); b(q, 3.6, -4, 1.4, 1.2, m); b(q, 3.6, 0.8, 1.4, 1.2, m); },
  // India
  khanda: (q, m) => { edge(q, -0.9, 6.6, (t) => 1.3 + t * 0.5, flat, m); hilt(q, 2.6, GOLD, '#8f3f3a', GOLD); b(q, 1.2, -0.8, 0.35, 2.4, GOLD); }, katar: (q, m) => { edge(q, -1.4, 4, (t) => 2.4 * (1 - t) + 0.2, flat, m); b(q, -1.3, -1.2, 0.4, 2.6, GOLD); b(q, 0.9, -1.2, 0.4, 2.6, GOLD); b(q, -0.9, -0.2, 1.8, 0.45, GOLD); }, arco_bambu: (q) => { bow(q, 7.4, 7, (t) => t * t * 2.2, '#b39a4e', '#7d6a2e'); q(-0.1, -4, 1, 0.4, INK); q(-0.1, 4, 1, 0.4, INK); },
  parashu: (q, m) => { pole(q, 6.6, 2.4, '#8f3f3a'); moon(q, 0.6, -5.2, 2.9, m); q(-0.7, -7.4, 1.4, 1, GOLD); }, trisula: (q, m) => { pole(q, 9); b(q, -1.9, -9.6, 3.8, 0.6, m); for (const x of [-1.9, -0.25, 1.4]) b(q, x, x === -0.25 ? -13 : -12, 0.5, x === -0.25 ? 3.6 : 2.6, m); q(-0.7, -8.8, 1.4, 0.6, GOLD); },
  // China
  jian: (q, m) => { edge(q, -0.8, 7.4, point(0.9), flat, m); hilt(q, 1.6, GOLD, '#2f6f5a', GOLD); q(-0.3, 2, 0.6, 2, '#c8433a'); }, dao: (q, m) => { edge(q, -0.8, 6.4, (t) => 1 + t * 0.9 - (t > 0.88 ? 1 : 0), (t) => t * t * 1.1, m); hilt(q, 1.6, GOLD, '#8f2b28', GOLD); q(-0.9, 1.9, 0.5, 1.6, '#c8433a'); }, nu: (q, m) => { stock(q, 6, 5.6, m); b(q, 0.6, -3, 2.8, 1.5, '#8f3f3a'); b(q, -1, -0.4, 0.7, 1.4, BRONZE); },
  qiang: (q, m) => { pole(q, 8.4, 4, '#d0b680'); edge(q, -8.4, 2.4, leaf(1.3), flat, m); plume(q, -8.6, '#d2362e'); q(-1, -7.4, 2, 0.8, '#d2362e'); }, chui: (q, m) => { pole(q, 6, 2.6); ball(q, -7.2, 2.2, m); q(-0.2, -9.4, 0.4, 4.4, tone(m, -0.4)); q(-0.8, -5.2, 1.6, 0.6, GOLD); },
  // Hebrea
  ehud: (q, m) => { edge(q, -0.4, 4.4, point(1), flat, m); q(-0.55, -0.4, 1.1, 1.7, INK); q(-0.3, -0.2, 0.6, 1.3, WOOD); }, romaj: (q, m) => { pole(q, 8, 2.4, '#8c7048'); edge(q, -8, 1.6, leaf(1), flat, m); q(-0.6, -6.6, 1.2, 0.8, '#3d5f8f'); }, aguijada: (q) => { pole(q, 9.6, 3.6, '#a07c50'); edge(q, -9.6, 1.4, (t) => 0.7 * (1 - t) + 0.15, flat, '#4a372a'); b(q, -0.7, 2.6, 1.4, 1.2, STONE); }, queshet: (q) => { bow(q, 4.2, 4.2, (t) => Math.sin(t * 1.6) * 1.8, '#7a5a34', '#3d5f8f'); }, macabeo: (q, m) => { pole(q, 5.4, 1.8); b(q, -2, -7, 4, 2.4, m); q(-2, -7, 0.7, 2.4, tone(m, -0.35)); q(-0.3, -7, 0.6, 2.4, '#3d5f8f'); },
  // Persia
  acinaces: (q, m) => { edge(q, -0.8, 3.4, point(1), flat, m); hilt(q, 2, GOLD, GOLD); b(q, -1.2, 1.4, 2.4, 0.7, GOLD); }, shamshir: (q, m) => { edge(q, -0.8, 7.6, (t) => 0.9 * (1 - t * 0.7) + 0.2, (t) => t * t * 3.6, m); hilt(q, 2.2, GOLD, '#2f262b'); b(q, 0, 1.2, 1.2, 0.6, GOLD); }, lanza_granada: (q, m) => { pole(q, 8.6, 3); edge(q, -8.6, 2.4, leaf(1.3), flat, m); b(q, -1, 3, 2, 1.8, '#d9dde2'); q(-0.4, 4.9, 0.8, 0.6, '#d9dde2'); }, sagaris: (q, m) => { pole(q, 7.4, 2); b(q, 0.4, -7, 1.7, 1.1, m); b(q, 2, -7.4, 0.7, 1.9, m); edge(q, -6.4, 0.4, () => 2.4, () => -1.6, m); b(q, -3.4, -6.4, 1.2, 0.4, m); }, gorz: (q, m) => { pole(q, 5, 1.6, GOLD); b(q, -1.3, -7.4, 2.6, 2.8, m); b(q, -2.3, -8.6, 0.6, 2, BONE); b(q, 1.7, -8.6, 0.6, 2, BONE); q(-0.8, -6.6, 0.5, 0.5, INK); q(0.4, -6.6, 0.5, 0.5, INK); },
  // Germania
  framea: (q, m) => { pole(q, 7, 2); b(q, -0.35, -8.8, 0.7, 2, m); }, seax: (q, m) => { edge(q, -0.4, 4.6, (t) => (t > 0.65 ? 1.6 * (1 - t) * 2.6 + 0.2 : 1.5), (t) => (t > 0.65 ? (t - 0.65) * -1.6 : 0), m); q(-0.6, -0.4, 1.2, 2.2, INK); q(-0.35, -0.2, 0.7, 1.8, BONE); }, angon: (q, m) => { pole(q, 3, 3); b(q, -0.15, -9, 0.3, 6, m); q(-0.4, -10.2, 0.8, 1.6, m); q(-1.1, -8.8, 0.7, 0.9, m); q(0.4, -8.8, 0.7, 0.9, m); }, hacha_danesa: (q, m) => { pole(q, 9.6, 3); moon(q, 1.4, -8, 2.9, m); b(q, 0, -8.5, 1.8, 1, m); }, arco_tejo: (q) => { bow(q, 7.8, 7.4, (t) => t * t * 1.5, '#a5603a', '#e4c48c', 0.9); },
  // Mexica
  tepoztopilli: (q) => { pole(q, 8); edge(q, -7.4, 4.6, leaf(2), flat, '#a8784a', '#a8784a'); for (let i = 0; i < 4; i++) { q(-1.6, -8.6 - i, 0.6, 0.7, GLASS); q(1, -8.6 - i, 0.6, 0.7, GLASS); } }, atlatl: (q) => { b(q, -0.4, -4, 0.9, 5.6, '#a8784a'); q(0.4, -4.4, 0.7, 0.9, BONE); b(q, 1.1, -8, 0.35, 8.4, '#c9a679'); q(0.9, -9, 0.8, 1.2, GLASS); q(0.6, -1, 1.4, 1.2, '#3f9a5a'); }, cuauhololli: (q) => { pole(q, 5, 1.6, '#8a6238'); ball(q, -6.2, 1.8, '#8a6238'); }, tecpatl: (q) => { edge(q, -0.4, 3.4, leaf(1.9), flat, '#c9c2b2', '#ffffff'); b(q, -0.5, -0.3, 1, 1.8, '#2f8f7a'); q(-0.5, 0.4, 1, 0.4, '#c8433a'); }, tlahuitolli: (q) => { bow(q, 4.8, 4.8, (t) => t * t * 2.4, '#9a6a3c', '#c8433a', 0.65); },
  // Andina
  huaraca: (q) => { for (let i = 0; i < 9; i++) { q(-0.3 + i * 0.1, -i * 0.8, 0.5, 0.9, i % 2 ? '#c8433a' : '#efe6d2'); q(1.6 - i * 0.05, -i * 0.8, 0.5, 0.9, i % 2 ? '#2f262b' : '#e0b954'); } ball(q, -7.6, 1.1, '#d8552e'); }, macana: (q) => { edge(q, -0.4, 8, (t) => 0.9 + t * 1.1, flat, '#3b2a22', '#6b5040'); b(q, -0.4, -0.3, 0.8, 2.4, '#c8433a'); }, chuqui: (q) => { pole(q, 8.6, 3); edge(q, -8.6, 2.6, (t) => 1.7 * (1 - t) + 0.2, flat, BRONZE); for (let i = 0; i < 4; i++) q(-1 + (i % 2) * 1.2, -8 + i * 0.9, 0.9, 0.8, ['#c8433a', '#e0b954', '#3f7f9a', '#efe6d2'][i]); }, tumi: (q) => { b(q, -0.3, -3, 0.6, 4, GOLD); for (let i = 0; i < 4; i++) q(-1.9 + i * 0.2, -3.6 - i * 0.45, 3.8 - i * 0.4, 0.55, i ? BRONZE : INK); q(-0.7, 0.9, 1.4, 1.4, '#3f9a8a'); }, liwi: (q) => { for (const [x, y] of [[-2.2, -5], [0.2, -7], [2.4, -4.6]]) { for (let i = 0; i <= 8; i++) q((x * i) / 8, (y * i) / 8, 0.35, 0.7, '#c9a679'); b(q, x - 0.7, y - 0.9, 1.5, 1.5, STONE); } },
  // Japón
  yumi: (q) => { bow(q, 9, 4.6, (t) => Math.sin(t * 2) * 1.6, '#5a2430', '#efe6d2', 0.75); q(-0.2, -0.8, 1.2, 1.6, '#efe6d2'); }, naginata: (q, m) => { pole(q, 7.4, 4, '#7a2430'); edge(q, -7.4, 4.4, (t) => 1.1 - t * 0.6, (t) => t * t * 2.2, m); q(-0.8, -7.8, 1.6, 0.6, GOLD); }, yari: (q, m) => { pole(q, 8, 3, '#2f262b'); edge(q, -8, 3.4, (t) => 0.8 * (1 - t) + 0.25, flat, m); b(q, -0.5, -8.2, 1, 0.8, GOLD); q(-0.4, -6.6, 0.8, 0.4, '#c8433a'); }, tanto: (q, m) => { edge(q, -0.6, 3, (t) => (t > 0.8 ? 0.4 : 0.9), (t) => t * 0.3, m); q(-0.8, -0.8, 1.6, 0.6, '#2f262b'); q(-0.4, -0.3, 0.8, 2, '#7a2430'); q(-0.4, 0.4, 0.8, 0.35, '#efe6d2'); }, kanabo: (q, m) => { edge(q, 0.6, 8.6, (t) => 0.8 + t * 1.7, flat, '#4a372a', '#6d4f34'); for (let i = 0; i < 4; i++) for (const x of [-0.8, 0.4]) q(x * (0.7 + i * 0.16), -3.4 - i * 1.2, 0.5, 0.5, m); b(q, -0.6, 1.2, 1.2, 0.7, m); },
  // Otomana
  kilij: (q, m) => { edge(q, -0.8, 7, (t) => (t < 0.62 ? 0.9 : 1.7 - (t > 0.9 ? 1 : 0)), (t) => t * t * 2.6, m); hilt(q, 2.4, GOLD, '#2f262b'); b(q, -1, 1.2, 1.2, 0.8, BONE); }, mizrak: (q, m) => { pole(q, 8.8, 3); edge(q, -8.8, 2.6, leaf(1.2), flat, m); plume(q, -8.8, '#2f262b'); q(-1.1, -7.6, 2.2, 1.6, '#6b4a30'); }, bozdogan: (q, m) => { pole(q, 5, 1.8, '#8d95a0'); b(q, -0.4, -8, 0.8, 3.4, m); for (const x of [-1.9, 1]) { b(q, x, -7.4, 0.9, 2.2, m); } }, teber: (q, m) => { pole(q, 7.4, 2.4); moon(q, 0.8, -5.8, 2.5, m); q(1.4, -6.6, 0.7, 0.7, INK); q(1.4, -5, 0.7, 0.7, INK); b(q, -0.25, -9, 0.5, 1.8, GOLD); }, arco_turco: (q) => { bow(q, 3.8, 3.8, (t) => (t < 0.7 ? t * 2.6 : 1.8 - (t - 0.7) * 5), '#8f2f3a', '#e0b954', 0.8); }, kama_otomana: (q, m) => { edge(q, -0.5, 4, (t) => 1.1 * (1 - t) + 0.3, (t) => Math.sin(t * 2.4) * 1.3, m); q(-0.6, -0.5, 1.2, 2, INK); q(-0.4, -0.3, 0.8, 1.6, BONE); q(-0.8, 1.2, 1.6, 0.6, BONE); },
};

/** Viste una figura: pinta la coraza sobre su propia silueta, así sirve para cualquier especie y cuadro, y le pone el casco de su cultura. */
export function armoured(src: HTMLCanvasElement, L: Look, cls: number, kc: string, helm: boolean): HTMLCanvasElement {
  const UP = 7, SIDE = 3, [c, x] = canvas(src.width + SIDE * 2, src.height + UP); x.drawImage(src, SIDE, UP);
  const W = c.width, H = c.height, d = x.getImageData(0, 0, W, H).data, on = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && d[(j * W + i) * 4 + 3] > 120, dark = (i: number, j: number) => { const p = (j * W + i) * 4; return d[p] + d[p + 1] + d[p + 2] < 150; };
  let top = H, foot = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (on(i, j)) { top = Math.min(top, j); foot = Math.max(foot, j); } if (top >= H) return src;
  const h = foot - top, neck = top + Math.round(h * 0.47), belt = top + Math.round(h * 0.75), knee = L.skirt ? top + Math.round(h * 0.86) : belt + (cls > 1 ? 1 : 0), r = (q: string, a: number, e: number, w = 1, k = 1) => { x.fillStyle = q; x.fillRect(Math.round(a), Math.round(e), w, k); };
  const lit = tone(L.c, 0.34), sh = tone(L.c, -0.32);
  for (let j = neck; j <= knee; j++) {
    let a = W, z = -1; for (let i = 0; i < W; i++) if (on(i, j)) { a = Math.min(a, i); z = Math.max(z, i); } if (z < a) continue;
    // Lo liviano deja los brazos a la vista; lo pesado los cubre.
    const pad = cls > 2 && j < neck + 4 ? 0 : cls > 1 ? 2 : 3, m = (a + z) >> 1, v = j - neck;
    for (let i = a + pad; i <= z - pad; i++) {
      if (!on(i, j) || (dark(i, j) && (!on(i - 1, j) || !on(i + 1, j)))) continue; const u = i - m; let q = L.c;
      switch (L.cut) {
        case 'lino': q = v === 1 || j === belt ? L.d : L.c; break;
        case 'cuero': q = (u === 0 && v % 2 === 0) || j === belt ? L.d : v % 4 === 3 ? sh : L.c; break;
        case 'escama': q = (i + (v % 2 ? 1 : 0)) % 2 ? L.c : v % 2 ? sh : lit; if (j === belt) q = L.d; break;
        case 'lamina': q = v % 3 === 2 ? L.d : v % 3 ? L.c : lit; break;
        case 'placa': q = Math.hypot(u, v - 3) < 2.4 ? (Math.hypot(u + 1, v - 2) < 1 ? '#ffffff' : lit) : v % 3 === 2 ? L.d : L.c; break;
        case 'malla': q = (i + j) % 2 ? L.c : sh; if (j === belt) q = L.d; break;
        case 'musculo': q = u === 0 && v > 0 ? sh : v === 3 && Math.abs(u) > 0 ? sh : v < 3 && Math.abs(u) === 1 ? lit : L.c; if (j >= belt) q = i % 2 ? L.d : GOLD; break;
        case 'acolchado': q = i % 3 === 0 ? sh : v % 3 === 2 ? L.d : L.c; break;
        case 'piel': q = (i * 7 + j * 11) % 5 === 0 ? L.d : (i * 5 + j * 3) % 7 === 0 ? lit : L.c; break;
        case 'bandas': q = v % 2 ? sh : lit; if (Math.abs(u) === 2 && v < 5) q = L.d; break;
      }
      r(q, i, j);
    }
    if (cls > 2 && v < 2) { r(v ? L.c : lit, a, j, 2); r(v ? sh : L.c, z - 1, j, 2); }
    if (j === belt && L.cut !== 'musculo') { r(kc, m - 1, j, 3); }
  }
  if (helm && L.hat && L.h) {
    let a = W, z = -1; for (let j = top; j < neck - 2; j++) for (let i = 0; i < W; i++) if (on(i, j)) { a = Math.min(a, i); z = Math.max(z, i); }
    const w = z - a + 1, m = (a + z) >> 1, hc = L.h, hl = tone(hc, 0.4), hs = tone(hc, -0.35), ink = tone(hc, -0.7), y = top + 1, cap = (k = 5) => { r(ink, a, y - 1, w, k + 2); r(hc, a + 1, y, w - 2, k); r(hl, a + 2, y, 3, 1); r(hs, z - 2, y + 1, 2, k - 1); };
    switch (L.hat) {
      case 'cono': cap(4); for (let i = 0; i < 4; i++) { r(ink, m - 4 + i, y - 2 - i, 9 - i * 2, 1); r(i ? hc : hl, m - 3 + i, y - 2 - i, Math.max(1, 7 - i * 2), 1); } r(L.d, a + 1, y + 4, w - 2, 1); break;
      case 'cresta': cap(5); r(hc, a + 1, y + 5, 2, 4); r(hc, z - 2, y + 5, 2, 3); r(tone(kc, -0.5), a, y - 5, w - 1, 4); r(kc, a + 1, y - 4, w - 3, 3); r(tone(kc, 0.35), a + 2, y - 4, w - 6, 1); r(kc, a - 1, y - 2, 2, 5); break;
      case 'yelmo': cap(5); r(hc, a, y + 5, 2, 5); r(hs, a - 1, y + 5, w + 2, 1); r(kc, m - 1, y - 4, 3, 3); r(GOLD, a + 1, y + 4, w - 2, 1); break;
      case 'cuernos': cap(5); r(hs, m + 1, y + 5, 1, 4); for (const s of [-1, 1]) { const e = s < 0 ? a - 1 : z; r(BONE, e, y, 2, 2); r(BONE, e + s, y - 2, 2, 2); r('#fff8e4', e + s, y - 4, 1, 2); } break;
      case 'turbante': r(ink, a - 1, y - 3, w + 2, 7); r(hc, a, y - 2, w, 5); r(hl, a + 1, y - 2, w - 4, 1); for (let i = 0; i < w; i += 3) r(hs, a + i, y - 1 + (i % 2), 2, 1); r(GOLD, m, y - 4, 2, 3); break;
      case 'banda': r(ink, a, y + 2, w, 4); r(hc, a, y + 3, w, 2); r(L.c, a - 2, y + 4, 2, 5); r(hl, m, y + 3, 2, 1); break;
      case 'gorro': cap(3); r(ink, m - 3, y - 4, 7, 3); r(hc, m - 2, y - 3, 5, 3); r(hl, m - 1, y - 3, 2, 1); r(L.d, a + 1, y + 3, w - 2, 1); break;
      case 'penacho': cap(3); for (let i = 0; i < 6; i++) { const q = [L.d, '#3f9a5a', '#e0b954', kc, '#3f7f9a', '#c8433a'][i], n = 4 + (i === 2 || i === 3 ? 2 : i === 0 || i === 5 ? -1 : 0); r(tone(q, -0.4), a + 1 + i * 2, y - 1 - n, 2, n); r(q, a + 1 + i * 2, y - 1 - n, 1, n); } r(GOLD, a + 1, y + 2, w - 2, 1); break;
      case 'animal': cap(4); r(hc, a, y - 3, 3, 3); r(hc, z - 2, y - 3, 3, 3); r(L.d, a + 1, y - 2, 1, 1); r(L.d, z - 1, y - 2, 1, 1); r(hc, z - 1, y + 1, 4, 3); r('#fff8e4', z, y + 4, 1, 1); r('#fff8e4', z + 2, y + 4, 1, 1); r('#201a16', z - 2, y + 1, 1, 1); r(hc, a - 1, y + 4, 3, 8); break;
      case 'kabuto': cap(5); r(ink, a - 2, y + 3, w + 4, 3); r(hc, a - 1, y + 4, w + 2, 1); r(L.d, a - 2, y + 6, 3, 3); for (const [i, j] of [[-3, -5], [-3, -4], [-2, -3], [-1, -2], [3, -5], [3, -4], [2, -3], [1, -2]]) r(GOLD, m + 1 + i, y + j, 1, 1); r(GOLD, m, y - 1, 3, 1); break;
    }
  }
  return c;
}
/** La armadura sola, sobre un maniquí, para las fichas. */
export function dummy(L: Look, cls: number): HTMLCanvasElement { const [c, x] = canvas(20, 30), r = (q: string, a: number, b2: number, w: number, h: number) => { x.fillStyle = q; x.fillRect(a, b2, w, h); }; r('#7d6a52', 6, 2, 8, 9); r('#93805f', 7, 3, 3, 7); r('#7d6a52', 4, 12, 12, 11); r('#6a5945', 6, 23, 3, 6); r('#6a5945', 11, 23, 3, 6); return armoured(c, L, cls, '#8b929b', true); }

const MATTER: Record<string, string> = { madera: '#a8784a', piedra: '#a8a49a', hueso: '#e9dfc4', coral: '#e08a7a', obsidiana: '#3b3f56', cristal: '#a8d8e8', quitina: '#8a5a30' };
/** Un arma de raza: la silueta sale de su familia, de sus números y de lo que su nombre dice que es. */
export function forged(a: ArmDef): (q: Q, m: string) => void {
  const race = a.race ?? '', own = a.mat && a.fam !== 'arco' ? MATTER[RACE_MAT[race]] : '', tint = RACE_TINT[race] ?? GOLD, is = (r: RegExp) => r.test(a.name), heavy = a.wt > 3.4 ? 1.3 : 1, seed = [...race].reduce((n, c) => n + c.charCodeAt(0), 0), curve = 1 + (seed % 3) * 0.8;
  return (q, metal) => {
    const m = own || metal, haft = (up: number, down = 2.4) => { pole(q, up, down); b(q, -0.45, -up * 0.45, 0.9, 1, tint); };
    if (is(/Tridente|Bidente|Horquilla|Horca/)) { haft(8, 3); const n = is(/Bidente/) ? [-1.4, 0.9] : [-2, -0.25, 1.5]; b(q, -2.2, -8.8, 4.4, 0.7, m); for (const x of n) { b(q, x, -11.6, 0.55, 2.9, m); q(x - 0.2, -12, 0.95, 0.7, m); } return; }
    if (is(/Guadaña|Hoz/)) { if (a.reach > 1.6) haft(9, 3); else hilt(q, 1.6, tint); const y = a.reach > 1.6 ? -9 : -1; edge(q, y, a.reach > 1.6 ? 3 : 6, (t) => 1.7 * (1 - t) + 0.4, (t) => t * (5 - t * 2), m); return; }
    if (is(/Látigo|Cola de púas/)) { hilt(q, 1.2, tint); for (let i = 0; i < 14; i++) b(q, Math.sin(i / 2.4) * 1.8 + i * 0.12, -i * 0.75 - 1, 0.7, 0.8, i % 3 ? own || '#6a4a34' : m); return; }
    if (is(/adena|Mangual|Mayal|Farol|Lucero|Boleador|Lazo|lazo/)) { haft(4.6, 1.8); for (let i = 0; i < 5; i++) q(0.4 + i * 0.55, -5 - Math.sin(i / 1.6) * 1.4, 0.5, 0.6, '#8a8f98'); const n = is(/tres|Boleador/) ? 3 : 1; for (let i = 0; i < n; i++) { b(q, 2.6 + i * 1.5, -5 + (i & 1) * 1.6, 1.7, 1.9, is(/Farol/) ? '#a8f0ff' : m); q(3 + i * 1.5, -5.6 + (i & 1) * 1.6, 0.5, 0.6, m); } return; }
    if (is(/Garras?|Espolón|cestus/)) { b(q, -1.2, -1, 2.4, 1.6, tint); for (const x of [-1.1, -0.1, 0.9]) edge(q, -1.2, 3.6, (t) => 0.6 * (1 - t) + 0.15, (t) => x + t * t * 1.2, m); return; }
    if (is(/Abanico/)) { for (let i = -4; i <= 4; i++) b(q, i * 0.75 - 0.2, -5 + Math.abs(i) * 0.4, 0.5, 4.4 - Math.abs(i) * 0.5, i & 1 ? tint : m); return; }
    if (is(/Chakram/)) { for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.28; b(q, Math.cos(t) * 2.4, -3 + Math.sin(t) * 2.4, 0.7, 0.7, i % 4 ? m : tint); } return; }
    if (is(/Roca|Piedra|Bloque|Montaña|Teja/) && a.fam === 'honda') { ball(q, -2.8, is(/Montaña/) ? 3.4 : 2.6, is(/hielo/) ? '#c8e8f4' : STONE); return; }
    switch (a.fam) {
      case 'espada': edge(q, -0.8, (a.two ? 9.4 : 6.6) * (a.wt > 3 ? 1.1 : 1), a.pierce > 0.2 ? point(0.8) : (t) => (heavy > 1 ? 1.9 : 1.25) * (t > 0.85 ? (1 - t) * 6 + 0.2 : 1), is(/Cimitarra|Sable|Alfanje|Shotel|lunar/) ? (t) => t * t * (1.6 + curve) : (t) => (is(/dentad|dientes|Sierra/) ? (Math.floor(t * 9) % 2) * 0.7 : 0), m); hilt(q, a.two ? 3 : 2, tint, WOOD, tint); break;
      case 'hacha': haft(a.two ? 8 : 6.4); moon(q, 0.5, a.two ? -7 : -5.2, 2 * heavy + (seed % 2) * 0.4, m); if (a.pierce > 0.2) b(q, -2.6, -5.8, 2.4, 0.7, m); if (is(/Doble/)) b(q, -2.6, -8.2, 2.2, 3, m); break;
      case 'maza': if (is(/Bastón|Bordón|Vara|Tirso|Cetro/)) { haft(8.4, 2.6); ball(q, -9.2, 1.2, tint); q(-0.4, -9.6, 0.6, 0.6, '#ffffff'); } else { haft(a.two ? 6.4 : 4.6); b(q, -1.5 * heavy, a.two ? -10 : -7.4, 3 * heavy, a.two ? 4.6 : 3.2, m); for (const x of [-2.1, 1.5]) q(x * heavy, a.two ? -8.6 : -6.4, 0.7, 0.7, tint); } break;
      case 'martillo': haft(6.4, 2); b(q, -2.6 * heavy, -8.8, 5.2 * heavy, 2.8, m); q(-0.5, -8.4, 1, 2, tint); break;
      case 'lanza': case 'jabalina': haft(a.fam === 'lanza' ? 8 : 5.4, a.fam === 'lanza' ? 2.6 : 3.6); edge(q, a.fam === 'lanza' ? -8 : -5.4, a.pierce > 0.2 ? 3.6 : 2.6, leaf(a.pierce > 0.2 ? 1 : 1.7), flat, m); if (is(/Arpón|raya|narval/)) { q(-1.3, -6.6, 0.8, 0.6, m); q(0.6, -6, 0.8, 0.6, m); } if (is(/pluma|Pluma/)) plume(q, 1.6, tint); break;
      case 'asta': haft(9.4, 3); edge(q, -9.4, 3.4, leaf(1), flat, m); if (a.cav < 0.7 || a.split > 0.1) moon(q, 0.6, -8.6, 1.7 * heavy, m); else b(q, -1.8, -9.6, 3.6, 0.7, m); plume(q, -7.6, tint); break;
      case 'daga': edge(q, -0.6, 3.2, a.pierce > 0.2 ? point(0.55) : leaf(1.2), (t) => (seed & 1 ? t * t * 0.8 : 0), m); hilt(q, 1.5, tint, WOOD); break;
      case 'arco': bow(q, a.reach > 9 ? 7 : 5, a.reach > 9 ? 6 : 5, (t) => (seed & 1 ? Math.sin(t * 2.4) * 2 : t * t * 2.4), tint, BONE, 0.8); q(-0.3, -0.9, 1, 1.8, WOOD); break;
      case 'ballesta': stock(q, 6.4, 6.6 * heavy, m); q(-1, -1.5, 1.2, 0.5, tint); break;
      case 'honda': b(q, -0.3, -4.6, 0.5, 5, '#c9a679'); b(q, 1, -4.4, 0.4, 4.4, '#c9a679'); ball(q, -5.4, 1.2 * heavy, STONE); break;
    }
  };
}
