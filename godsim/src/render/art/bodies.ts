import type { Look as Armor } from '../../entities/arsenal';
import { SPECIES } from '../../entities/races';
import { tone } from './base';

/**
 * Los cuerpos de las razas. Cada una tiene sus proporciones, su cabeza, sus patas y lo que le cuelga: nada de esto es un humano pintado.
 * El oficio, la ropa y las herramientas las pone `people.ts`, que llama a estas piezas donde corresponde.
 */
export type Head = 'cara' | 'hocico' | 'gato' | 'toro' | 'cabra' | 'pico' | 'reptil' | 'dragon' | 'calavera' | 'ojo' | 'bloque' | 'insecto' | 'rana' | 'pez' | 'tortuga' | 'vacio' | 'rata' | 'oso';
type Ears = 'punta' | 'largas' | 'enormes' | 'zorro' | 'caidas' | 'aletas';
type Horns = 'toro' | 'carnero' | 'atras' | 'cortos' | 'asta' | 'antenas' | 'ramas';
type Tail = 'gruesa' | 'peluda' | 'fina' | 'felina' | 'demonio' | 'vaca';
type Wings = 'pluma' | 'cuero' | 'insecto' | 'piedra' | 'luz';
type Legs = 'normal' | 'cabra' | 'pata' | 'ave' | 'caballo' | 'pez' | 'flota' | 'cuatro' | 'columna';
export interface Body {
  /** Cabeza ancho y alto, torso ancho y alto, piernas: a escala humana, antes de aplicar la talla. */ dim: [number, number, number, number, number];
  skin: string[]; hair: string[] | null; head: Head; legs: Legs; ears?: Ears; horns?: Horns; tail?: Tail; wings?: Wings; mark?: 'escamas' | 'manchas' | 'rayas' | 'grietas' | 'hojas' | 'runas' | 'huesos'; beard?: 1 | 2; tusk?: 1 | 2; shell?: 1; crest?: string; glow?: string; belly?: string; eye?: string; bare?: 1; halo?: 1;
}
const S = (t: string): string[] => t.split(' ').map((c) => '#' + c);
/** En el orden de `SPECIES`, desde la quinta raza. */
const RAW: Record<string, Body> = {
  alto_elfo: { dim: [7, 8, 7, 11, 8], skin: S('f4e6d4 ead8c0 dcc6b0 f0dccc'), hair: S('f0e6c0 dfe4ea c8b070 e8dccc'), head: 'cara', legs: 'normal', ears: 'largas', crest: '#d8b65a', eye: '#3f6fb8' },
  drow: { dim: [7, 8, 7, 10, 7], skin: S('5c5470 4a4460 6a5f7c 403a54'), hair: S('eceaf0 d4d0dc c8c0d8 f4f0f4'), head: 'cara', legs: 'normal', ears: 'largas', eye: '#d84a6a' },
  elfo_silvano: { dim: [7, 8, 7, 9, 8], skin: S('c89a6c b08458 d4ac80 9a7048'), hair: S('7a4a28 5c6b34 a8602c 3f3424'), head: 'cara', legs: 'normal', ears: 'largas', mark: 'hojas', eye: '#4f7a34' },
  elfo_marino: { dim: [7, 8, 8, 9, 7], skin: S('a8c8c8 8fb4bc bcd4cc 7fa4b0'), hair: S('2f6f7a e0d8b0 3f8a80 28505f'), head: 'cara', legs: 'normal', ears: 'aletas', eye: '#1f5f7a' },
  goblin: { dim: [10, 9, 7, 7, 5], skin: S('8fae4c 7a9a40 a4b85c 6a8a44'), hair: S('2c2a24 5a3a28 2c2a24 6f3f2f'), head: 'cara', legs: 'normal', ears: 'enormes', tusk: 1, eye: '#e8c83a' },
  mediano: { dim: [10, 9, 9, 8, 4], skin: S('eebf96 d9a57c b98058 e4b28c'), hair: S('8a5a30 5b3a24 c08a48 3f2c22'), head: 'cara', legs: 'pata', eye: '#4a3a24' },
  gnomo: { dim: [11, 9, 8, 7, 4], skin: S('f0c8a4 e0b490 c89a78 ecc0a8'), hair: S('e8e4dc c84a6a 6fa8c8 e0b050'), head: 'cara', legs: 'normal', beard: 1, crest: '#c84a5a', eye: '#3a6fa8' },
  kobold: { dim: [9, 8, 7, 7, 5], skin: S('b85f3a a04a34 8a6a3c c87a48'), hair: null, head: 'reptil', legs: 'pata', horns: 'cortos', tail: 'fina', belly: '#e0b880', eye: '#f0d040' },
  ogro: { dim: [9, 9, 15, 12, 5], skin: S('b89a78 a4876a 9a9068 c4a488'), hair: S('3a2c24 2c2420 5a4030 3a2c24'), head: 'cara', legs: 'columna', tusk: 2, belly: '#cdb090', eye: '#3a2418' },
  minotauro: { dim: [9, 9, 13, 11, 6], skin: S('7a4c30 5c3a28 94643c 3f2c24'), hair: S('4a2c1c 2c1e18 5c3a24 1f1814'), head: 'toro', legs: 'cabra', horns: 'toro', tail: 'vaca', eye: '#c83a28' },
  centauro: { dim: [8, 8, 9, 9, 7], skin: S('d8a47c b8845c 8a5c40 e0b48c'), hair: S('3a2418 7a4a28 1f1814 b08a50'), head: 'cara', legs: 'caballo', eye: '#3a2418' },
  lagarto: { dim: [8, 8, 10, 10, 6], skin: S('5f8a4a 4a7a5a 7f9444 3f6a4c'), hair: null, head: 'reptil', legs: 'pata', tail: 'gruesa', mark: 'escamas', crest: '#c8503a', belly: '#c8c890', eye: '#f0c030' },
  arpia: { dim: [7, 8, 7, 9, 7], skin: S('e4c4a4 c89c78 a87c5c e8ccb0'), hair: S('5a4438 7a2f3a 3a4a5c a07a50'), head: 'cara', legs: 'ave', wings: 'pluma', eye: '#d89020' },
  gnoll: { dim: [9, 8, 11, 10, 7], skin: S('b08c5c 9a7848 c09c6c 84683f'), hair: S('4a3828 3a2a20 5c4430 2c2018'), head: 'hocico', legs: 'pata', ears: 'zorro', tail: 'peluda', mark: 'manchas', crest: '#4a3828', eye: '#2a1c14' },
  satiro: { dim: [8, 8, 8, 9, 7], skin: S('d8a078 b47c54 e4b48c 94603f'), hair: S('6a4028 8a5a30 3a2820 a0683a'), head: 'cara', legs: 'cabra', horns: 'carnero', ears: 'caidas', beard: 1, tail: 'vaca', eye: '#5a7a2c' },
  ciclope: { dim: [10, 10, 14, 12, 6], skin: S('c09878 a88468 98906c b8a088'), hair: S('4a3428 2c2420 6a4a34 3a2c24'), head: 'ojo', legs: 'columna', eye: '#4f86c0' },
  gigante: { dim: [9, 9, 12, 12, 9], skin: S('b8c4cc a0b0bc c8ccc8 8fa4b4'), hair: S('e8ecec c8a878 a0b8c8 7a4a30'), head: 'cara', legs: 'columna', beard: 2, eye: '#2f6fa8' },
  draconido: { dim: [9, 9, 12, 11, 7], skin: S('a83c30 3f7a68 b8903c 4a5a94'), hair: null, head: 'dragon', legs: 'pata', horns: 'atras', tail: 'gruesa', wings: 'cuero', mark: 'escamas', belly: '#e0c088', eye: '#f8d040' },
  gargola: { dim: [9, 8, 12, 10, 6], skin: S('8c8c8c 787a80 9a948a 6a6e78'), hair: null, head: 'cara', legs: 'pata', horns: 'atras', wings: 'piedra', tail: 'demonio', mark: 'grietas', tusk: 1, ears: 'punta', eye: '#f0a030' },
  golem: { dim: [8, 7, 15, 11, 7], skin: S('a0968a 8a9098 b08a64 7a8478'), hair: null, head: 'bloque', legs: 'columna', mark: 'runas', glow: '#5fe0d0', bare: 1 },
  titan: { dim: [8, 9, 13, 12, 9], skin: S('d8b078 c0946a a87a58 e0c090'), hair: S('f0e0a0 e8e4dc c8783a 3a2c28'), head: 'cara', legs: 'columna', beard: 2, crest: '#e8c850', mark: 'runas', glow: '#ffe89a', eye: '#f8f0b0' },
  vampiro: { dim: [7, 8, 8, 10, 7], skin: S('e4dce0 d4ccd4 ece4e0 c4bcc8'), hair: S('1f1a22 e8e4e8 4a1c24 2c242c'), head: 'cara', legs: 'normal', ears: 'punta', tusk: 1, crest: '', eye: '#c8202c' },
  esqueleto: { dim: [8, 8, 7, 9, 7], skin: S('e8e0c8 d8ccb0 c8c0a8 dcd4c0'), hair: null, head: 'calavera', legs: 'normal', mark: 'huesos', eye: '#7fd8e8' },
  espectro: { dim: [8, 9, 8, 10, 7], skin: S('b8c8dc a0b4d0 c0c8d8 98b8c8'), hair: S('dce8f4 c8d8ec e8ecf4 b8d0e0'), head: 'vacio', legs: 'flota', glow: '#c8f0ff', eye: '#ffffff' },
  liche: { dim: [8, 9, 8, 11, 7], skin: S('c8c8a0 b4b890 d4ccb0 a8b098'), hair: S('d8d8c8 b8b8a8 d8d8c8 8f9080'), head: 'calavera', legs: 'flota', mark: 'huesos', crest: '#d8b850', glow: '#6ff0a0', eye: '#6ff0a0' },
  driade: { dim: [8, 8, 7, 10, 7], skin: S('a8885c 8fa468 b89470 7a9a5c'), hair: S('4f8a3c d87a98 c8a03a 6fa850'), head: 'cara', legs: 'normal', horns: 'ramas', mark: 'hojas', eye: '#2f5a28' },
  hada: { dim: [10, 9, 6, 7, 5], skin: S('f8dcd0 dcecd8 e0d4f0 f0d0b0'), hair: S('e87aa8 70b8e0 f0d060 a87ae0'), head: 'cara', legs: 'normal', wings: 'insecto', horns: 'antenas', ears: 'punta', eye: '#6a3a8a' },
  tiefling: { dim: [8, 8, 8, 9, 7], skin: S('b84a4a 8a4a78 c86a50 6a5a98'), hair: S('1f1820 4a1c2c e8e0dc 2c2438'), head: 'cara', legs: 'normal', horns: 'carnero', tail: 'demonio', eye: '#f8d850' },
  aasimar: { dim: [8, 8, 8, 10, 7], skin: S('f4d8b4 d8b088 f8e4cc b88c68'), hair: S('f4e4a0 f0ece0 d8a850 e8d8c0'), head: 'cara', legs: 'normal', wings: 'luz', halo: 1, eye: '#e0b030' },
  licantropo: { dim: [9, 8, 12, 10, 7], skin: S('6a6a70 5a4a40 8a8a8c 3f3c40'), hair: S('4a4a52 3f3028 6c6c70 28262a'), head: 'hocico', legs: 'pata', ears: 'zorro', tail: 'peluda', crest: '#4a4a52', eye: '#f0c030' },
  felino: { dim: [9, 8, 8, 9, 7], skin: S('d89c50 3a3438 e0c090 b8783c'), hair: S('b87430 28242a c8a068 94582c'), head: 'gato', legs: 'pata', ears: 'zorro', tail: 'felina', mark: 'rayas', belly: '#f0dcb8', eye: '#5fc840' },
  rata: { dim: [9, 8, 8, 8, 5], skin: S('8a7c70 5c544e a8988a 6e5c4c'), hair: S('5c5048 3f3a36 7c6e62 4a3e34'), head: 'rata', legs: 'pata', ears: 'enormes', tail: 'fina', eye: '#d02c2c' },
  aviaro: { dim: [8, 9, 8, 9, 6], skin: S('4f7fb8 b84a34 d8b048 e0e0dc'), hair: S('2f5588 7a2c24 a07828 a8a8a8'), head: 'pico', legs: 'ave', wings: 'pluma', crest: '#e8a030', eye: '#1f1814' },
  tortuga: { dim: [8, 8, 11, 10, 4], skin: S('7f9a54 6a8a68 98a45c 5f7c50'), hair: null, head: 'tortuga', legs: 'columna', shell: 1, belly: '#d8cc90', eye: '#2a2418' },
  insectoide: { dim: [10, 8, 7, 9, 7], skin: S('8a5a30 5f3a24 a8803c 4a4a30'), hair: null, head: 'insecto', legs: 'cuatro', horns: 'antenas', wings: 'insecto', mark: 'rayas', eye: '#c82c2c' },
  ursino: { dim: [11, 10, 14, 11, 5], skin: S('7a5236 4a3428 a07a50 e4e0d4'), hair: S('5c3c28 38281e 805e3c c8c4b8'), head: 'oso', legs: 'columna', belly: '#c8a478', eye: '#1f1814' },
  zorro: { dim: [9, 8, 7, 9, 7], skin: S('d8743a c8602c e8e0d8 8a5a40'), hair: S('f4ece0 f0e4d0 c8c0b8 f0e4d0'), head: 'hocico', legs: 'pata', ears: 'zorro', tail: 'peluda', belly: '#f4ece0', eye: '#2a1c14' },
  sirenido: { dim: [8, 8, 7, 9, 8], skin: S('f0c8b4 b8d0c8 e0b0a0 98b8c0'), hair: S('d84a5a 2f9a90 e8b84a 6a4aa8'), head: 'cara', legs: 'pez', ears: 'aletas', mark: 'escamas', crest: '#6fd0c8', eye: '#2f8a9a' },
  triton: { dim: [8, 8, 11, 10, 7], skin: S('4f94a4 3f7a94 6fb0a8 5a84a8'), hair: S('1f4a58 e0e8e0 2f6a58 c87a4a'), head: 'cara', legs: 'pata', ears: 'aletas', beard: 1, tail: 'gruesa', mark: 'escamas', crest: '#e0b850', eye: '#f0e8a0' },
  sahuagin: { dim: [10, 9, 11, 10, 6], skin: S('4a6a5c 5a6a74 3f5a4c 6a6a50'), hair: null, head: 'pez', legs: 'pata', tail: 'gruesa', ears: 'aletas', crest: '#c8342c', belly: '#b8c4a8', tusk: 2, eye: '#101010' },
  anfibio: { dim: [11, 8, 9, 8, 5], skin: S('6fa844 d8843a 4f94a0 a8b04c'), hair: null, head: 'rana', legs: 'pata', mark: 'manchas', belly: '#ece4a8', eye: '#1f1814' },
};
export const BODY: (Body | undefined)[] = SPECIES.map((s) => RAW[s.key]);
/** Medidas ya con la talla puesta; la niñez es más cabezona. */
export function measure(sp: number, kid: boolean): [number, number, number, number, number] {
  const b = BODY[sp]!, z = SPECIES[sp].size, k = kid ? 0.66 : 1, big = (n: number, e = 1) => Math.max(2, Math.round(n * Math.pow(z, e) * k)); return [Math.max(6, Math.round(b.dim[0] * Math.pow(z, 0.55) * (kid ? 0.85 : 1))), Math.max(6, Math.round(b.dim[1] * Math.pow(z, 0.55) * (kid ? 0.85 : 1))), big(b.dim[2]), big(b.dim[3]), big(b.dim[4], 1.15)];
}
export type R = (c: string, a: number, b: number, w?: number, h?: number) => void;
export type Blk = (c: string, a: number, b: number, w: number, h: number) => void;
export interface Pose { X: number; F: number; tl: number; ty: number; tw: number; th: number; lh: number; hl: number; hy: number; hw: number; hh: number; frame: number; kid: boolean; skin: string; hair: string; kc: string }

/** Lo que va detrás del cuerpo: alas, cola, caparazón. */
export function behind(r: R, blk: Blk, b: Body, p: Pose): void {
  const { tl, ty, tw, th, frame, skin, F } = p, flap = frame === 1 ? -3 : frame === 2 ? 2 : 0, n = Math.round(th * 1.25), back = tl;
  switch (b.wings) {
    case 'pluma': { const c = p.hair, w = Math.round(n * 0.95); for (let i = 0; i < w; i++) { const y = ty + 1 - Math.round(Math.sin((i / w) * 2.2) * 5) + Math.round((flap * i) / w), len = Math.round(5 + Math.sin((i / w) * 3) * 6); r(i % 3 === 2 ? tone(c, -0.28) : c, back + 1 - i, y, 1, len); r(tone(c, 0.22), back + 1 - i, y, 1, 2); r(tone(skin, 0.1), back + 1 - i, y + len - (i % 3), 1, 2); } break; }
    case 'cuero': case 'piedra': { const c = b.wings === 'piedra' ? tone(skin, -0.12) : tone(skin, -0.2), w = Math.round(n * 0.9); for (let i = 0; i < w; i++) { const top = ty - Math.round((i / w) * 8) + Math.round((flap * i) / w), len = 11 - Math.abs(((i * 3) % w) - w / 2) * 0.35; r(c, back + 1 - i, top, 1, Math.max(3, Math.round(len + (w - i) * 0.3))); r(tone(skin, i % 5 === 0 ? 0.2 : -0.35), back + 1 - i, top, 1, i % 5 === 0 ? 8 : 1); } r('#e8dcc0', back + 1 - w, ty - 9 + flap, 1, 2); break; }
    case 'insecto': for (const [dy, len, c] of [[-3, n, '#dff4f4'], [3, Math.round(n * 0.7), '#c4e4ea']] as [number, number, string][]) for (let i = 0; i < len; i++) { const h = Math.round(1 + Math.sin((i / len) * 3.1) * 4); r(i % 4 === 3 ? '#9cc4cc' : c, back + 1 - i, ty + dy - Math.round(i * 0.35) + Math.round((flap * i) / len) - (h >> 1) + 2, 1, h); } break;
    case 'luz': for (let i = 0; i < n * 0.7; i++) { const y = ty - Math.round(i * 0.7) + Math.round((flap * i) / n), len = Math.round(9 - i * 0.35); r(i % 3 === 2 ? '#e8d8a0' : '#fbf6e4', back + 1 - i, y, 1, Math.max(3, len)); } break;
  }
  const hip = ty + th - 2, sway = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  switch (b.tail) {
    case 'gruesa': for (let i = 0; i < 10; i++) { const h = Math.max(1, 5 - (i >> 1)); r(i % 3 ? skin : tone(skin, -0.2), tl - i, hip + Math.min(p.lh - 2, Math.round(i * 0.8)) + (i > 5 ? sway : 0), 1, h); } break;
    case 'peluda': for (let i = 0; i < 11; i++) { const h = Math.round(2 + Math.sin((i / 11) * 3) * 5); r(i > 8 ? b.belly ?? tone(p.hair, 0.1) : i % 4 === 3 ? tone(skin, -0.18) : skin, tl - i, hip - Math.round(i * 0.45) + (i > 5 ? sway : 0) - (h >> 2), 1, h); } break;
    case 'fina': case 'felina': case 'vaca': case 'demonio': { const len = b.tail === 'vaca' ? 7 : 12, up = b.tail === 'felina' ? -1 : b.tail === 'demonio' ? -0.4 : 0.35; for (let i = 0; i < len; i++) r(b.tail === 'fina' ? tone(skin, 0.12) : skin, tl - i, hip + 1 + Math.round(Math.sin(i / 3) * 2 + i * up * 0.6) + (i > 6 ? sway : 0), 1, 2); const ex = tl - len, ey = hip + 1 + Math.round(Math.sin(len / 3) * 2 + len * up * 0.6) + sway; if (b.tail === 'vaca') r(p.hair, ex, ey - 1, 2, 4); if (b.tail === 'demonio') { r(skin, ex - 1, ey - 1, 3, 1); r(skin, ex - 2, ey, 3, 2); } break; }
  }
  if (b.shell) { blk('#6a5a34', tl - 5, ty - 1, tw, th + 3); for (let j = 0; j < th; j += 3) for (let i = 0; i < 5; i += 3) r('#8f7c48', tl - 4 + i, ty + j, 2, 2); r('#4a3f24', tl - 5, ty + th, tw, 2); }
  if (b.legs === 'caballo') { const c = p.hair, L = Math.round(tw * 1.5), y = ty + th - 2, s = frame === 1 ? 2 : frame === 2 ? -1 : 0; for (const [a, d] of [[tl - L + 1, s], [tl - L + 5, -s]]) { r(tone(c, -0.25), a + d, y + 6, 3, F - y - 7); r('#2c2420', a + d, F - 2, 3, 2); } blk(c, tl - L, y - 1, L + tw - 2, 8); r(tone(c, 0.2), tl - L + 2, y - 1, L - 2, 1); for (let i = 0; i < 9; i++) r(tone(c, -0.45), tl - L - 1 - (i >> 2), y + i, 2, 1); }
}
/** Piernas de cada clase. Devuelve false si van las comunes. */
export function limbs(r: R, blk: Blk, b: Body, p: Pose, cloth: string, robe: boolean): boolean {
  const { X, F, tw, lh, frame, skin } = p, y = F - lh, w = Math.max(2, Math.round(tw * 0.34)), s = frame === 1 ? 2 : frame === 2 ? -1 : 0, a = X - w - (s > 0 ? 1 : s), c = X + (s > 0 ? 1 : s), fur = b.legs === 'cabra' ? p.hair : skin, up = frame === 1 ? 1 : 0;
  switch (b.legs) {
    case 'normal': return false;
    case 'columna': for (const [q, k] of [[a, -0.26], [c, 0]] as [number, number][]) { r(robe || b.bare ? tone(skin, k) : tone(cloth, k - 0.2), q, y, w, lh - 2); r(tone(skin, k), q, F - 4, w, 4); r(tone(skin, k - 0.35), q, F - 1, w + 1, 1); } return true;
    case 'cabra': case 'pata': for (const [q, k, u] of [[a, -0.26, up], [c, 0, 0]] as [number, number, number][]) { const t = tone(fur, k); r(t, q, y, w, Math.ceil(lh * 0.5)); r(t, q - 1, y + Math.floor(lh * 0.42), Math.max(2, w - 1), Math.ceil(lh * 0.3)); r(t, q, F - 3 - u, Math.max(2, w - 1), 2); if (b.legs === 'cabra') r('#2c2420', q, F - 2 - u, w, 2); else { r(t, q, F - 2 - u, w + 2, 2); r('#e8dcc0', q + w + 1, F - 1 - u, 1, 1); } } return true;
    case 'ave': for (const [q, k, u] of [[a + 1, -0.25, up], [c, 0, 0]] as [number, number, number][]) { const t = tone('#d89a3c', k); r(tone(skin, k), q - 1, y, w + 1, Math.ceil(lh * 0.35)); r(t, q, y + 2, 1, lh - 3 - u); r(t, q - 1, F - 1 - u, 4, 1); } return true;
    case 'caballo': { const s2 = frame === 1 ? -2 : frame === 2 ? 1 : 0; for (const [q, k] of [[X - 1 - s2, -0.3], [X + 2 + s2, 0]] as [number, number][]) { r(tone(p.hair, k), q, y + 3, 3, lh - 4); r('#2c2420', q, F - 2, 3, 2); } return true; }
    case 'pez': { const t = b.crest ?? skin; for (let i = 0; i < lh; i++) { const q = Math.round(tw * (1 - (i / lh) * 0.55)); r(i % 2 ? t : tone(t, -0.18), X - (q >> 1) - Math.round((i / lh) * 4) + (i > lh / 2 ? (s >> 1) : 0), y + i, q, 1); } r(tone(t, 0.18), X - 11 + s, F - 3, 6, 2); r(tone(t, -0.15), X - 10 + s, F - 1, 8, 1); return true; }
    case 'flota': { const t = robe ? cloth : tone(cloth, -0.1); for (let i = 0; i < lh; i++) { const q = Math.max(1, Math.round((tw + 1) * (1 - (i / lh) * 0.7))); if (i > lh * 0.55 && i % 2) continue; r(i > lh * 0.6 ? tone(t, 0.25) : t, X - (q >> 1) - Math.round(i * 0.25) + (i > 3 ? s >> 1 : 0), y + i, q, 1); } return true; }
    case 'cuatro': { const t = [tone(skin, -0.25), skin]; for (const [q, k] of [[a - 3 + s, 0], [a + s, 1], [c - s, 0], [c + 3 - s, 1]]) { r(t[k], q, y, 1, 3); r(t[k], q + (q < X ? -1 : 1), y + 2, 1, lh - 2); } blk(tone(skin, -0.1), X - Math.round(tw * 1.25), y - 5, Math.round(tw * 0.9), 6); r(tone(skin, 0.3), X - Math.round(tw * 1.1), y - 5, 1, 6); r(tone(skin, 0.3), X - Math.round(tw * 0.8), y - 5, 1, 6); return true; }
  }
}
/** Marcas del cuerpo que se ven con el torso al aire o por encima de la ropa. */
export function marks(r: R, b: Body, p: Pose): void {
  const { tl, ty, tw, th, skin, X } = p; if (b.bare) { for (let j = 0; j < th; j += 4) r(tone(skin, -0.3), tl, ty + j, tw, 1); for (let j = 0; j < th; j += 4) r(tone(skin, -0.3), tl + 3 + ((j >> 2) & 1) * 4, ty + j, 1, 4); }
  if (b.mark === 'runas') { const g = b.glow!; r(g, X, ty + 2, 1, 4); r(g, X - 1, ty + 3, 3, 1); if (tw > 14) { r(g, tl + 2, ty + 6, 2, 1); r(g, tl + tw - 4, ty + 6, 2, 1); } } else if (b.mark === 'huesos') { for (let j = 1; j < 6; j += 2) r(skin, X - 2, ty + j, 5, 1); r(skin, X, ty + 1, 1, 6); } else if (b.mark === 'hojas') { r('#6fa850', tl, ty, 2, 1); r('#8fc060', tl + tw - 3, ty, 2, 2); r('#5f9440', tl + 2, ty + th, 2, 2); r('#8fc060', tl + tw - 4, ty + th + 1, 2, 1); } else if (b.mark === 'grietas') { r(tone(skin, -0.45), tl + 2, ty + 1, 1, 3); r(tone(skin, -0.45), tl + 3, ty + 4, 1, 2); }
}
/** Cabeza entera, con orejas, cuernos, cresta y barba. */
export function head(r: R, blk: Blk, b: Body, p: Pose, sex: number, hatted: boolean): void {
  const { hl, hy, hw, hh, skin, hair, kid } = p, R0 = hl + hw, ey = hy + Math.round(hh * 0.45), eye = b.eye ?? '#2a2328', dk = tone(skin, -0.22), lt = tone(skin, 0.3), eyes = (c = eye, w = 1) => { r(c, R0 - 2 - (w - 1), ey, w, 2); r(c, R0 - 5, ey, w, 2); };
  // Lo que asoma por detrás.
  if (b.halo) { r('#ffe9a0', hl, hy - 5, hw, 1); r('#ffd860', hl - 1, hy - 4, 1, 1); r('#ffd860', R0, hy - 4, 1, 1); r('#ffe9a0', hl, hy - 3, hw, 1); }
  switch (b.ears) {
    case 'largas': for (let i = 0; i < 6; i++) r(i > 3 ? dk : skin, hl - 1 - i, ey - 1 - Math.round(i * 0.6), 2, 2); break; case 'punta': r(skin, hl - 1, ey - 1, 2, 2); r(dk, hl - 2, ey - 2, 1, 2); break;
    case 'enormes': if (b.head === 'rata') { blk(tone(skin, 0.1), hl - 1, hy - 4, 5, 5); r('#d8a090', hl, hy - 3, 3, 3); blk(skin, hl + 5, hy - 3, 4, 4); } else for (let i = 0; i < 8; i++) r(i > 5 ? dk : skin, hl - i, ey - 2 - (i >> 1), 2, Math.max(1, 4 - (i >> 1))); break;
    case 'zorro': for (const q of [hl, hl + hw - 5]) { r(skin, q, hy - 2, 4, 3); r(skin, q + 1, hy - 4, 2, 2); r(b.belly ?? dk, q + 1, hy - 2, 2, 2); } break; case 'caidas': r(skin, hl - 3, ey, 4, 2); r(dk, hl - 4, ey + 1, 2, 2); break; case 'aletas': for (let i = 0; i < 4; i++) r(i % 2 ? b.crest ?? dk : skin, hl - 1 - i, ey - 3 + i, 1, 5 - i); break;
  }
  const face = () => { blk(skin, hl, hy, hw, hh); };
  switch (b.head) {
    case 'cara': face(); eyes(); r(lt, R0 - 1, ey, 1, 1); r(dk, R0 - 1, ey + 2, 1, 1); r(tone(skin, -0.35), R0 - 4, hy + hh - 2, 3, 1); break;
    case 'ojo': face(); r('#f8f4e8', R0 - 6, ey - 1, 5, 4); r(eye, R0 - 4, ey, 2, 2); r('#14100e', R0 - 3, ey, 1, 2); r(tone(hair, -0.1), R0 - 7, ey - 2, 6, 1); r(tone(skin, -0.35), R0 - 5, hy + hh - 2, 4, 1); break;
    case 'hocico': face(); blk(b.belly ?? tone(skin, 0.12), R0 - 3, ey + 1, 6, Math.max(3, hh - 5)); r('#1f1814', R0 + 1, ey + 1, 2, 2); r('#f4ecd8', R0, ey + 4, 1, 1); r(eye, R0 - 3, ey - 1, 1, 2); r(eye, R0 - 6, ey - 1, 1, 2); break;
    case 'oso': face(); r(skin, hl, hy - 2, 3, 3); r(skin, hl + hw - 4, hy - 2, 3, 3); r(b.belly!, hl + 1, hy - 1, 1, 1); blk(b.belly!, R0 - 4, ey + 1, 5, 4); r('#1f1814', R0 - 1, ey + 1, 2, 2); eyes(); break;
    case 'gato': face(); blk(b.belly!, R0 - 4, ey + 2, 5, 3); r('#c86a6a', R0 - 1, ey + 2, 1, 1); r(eye, R0 - 2, ey - 1, 2, 2); r(eye, R0 - 6, ey - 1, 2, 2); r('#14100e', R0 - 1, ey - 1, 1, 2); r('#f4f0e4', R0, ey + 3, 3, 1); if (sex && !kid) { r(tone(hair, -0.1), hl - 2, hy + 1, 3, hh); } break;
    case 'toro': face(); blk(tone(skin, 0.22), R0 - 4, ey + 2, 6, 4); r('#2a1c18', R0, ey + 3, 1, 1); r('#d8b050', R0 - 1, ey + 5, 2, 2); r(eye, R0 - 3, ey - 1, 1, 2); r(eye, R0 - 6, ey - 1, 1, 2); break;
    case 'cabra': face(); eyes(); break;
    case 'pico': face(); r(tone(skin, 0.35), R0 - 5, ey - 1, 4, 4); r(eye, R0 - 3, ey, 2, 2); r('#e0a030', R0 - 1, ey + 1, 4, 2); r('#b87820', R0 - 1, ey + 3, 3, 1); r('#e0a030', R0 + 2, ey + 2, 1, 2); break;
    case 'reptil': case 'dragon': { blk(skin, hl, hy, hw - 1, hh - 1); blk(skin, R0 - 4, ey, b.head === 'dragon' ? 7 : 6, 4); r(b.belly ?? lt, R0 - 3, ey + 3, 5, 1); r(tone(skin, -0.45), R0 + 1, ey, 1, 1); r('#f4ecd8', R0 - 1, ey + 3, 1, 1); r('#f4ecd8', R0 + 1, ey + 3, 1, 1); r(eye, R0 - 4, ey - 2, 2, 2); r('#14100e', R0 - 3, ey - 2, 1, 2); break; }
    case 'tortuga': blk(skin, hl + 2, hy + 1, hw - 1, hh - 1); r(tone(skin, -0.25), hl, hy + hh - 3, 4, 3); r('#d8cc90', R0 - 1, ey + 2, 3, 2); r(eye, R0 - 2, ey - 1, 2, 2); r('#f0e8c0', R0 - 1, ey - 1, 1, 1); for (const q of [3, 5]) r(dk, hl + q, hy + 2, 1, 1); break;
    case 'calavera': face(); r('#17131a', R0 - 3, ey - 1, 2, 3); r('#17131a', R0 - 7, ey - 1, 3, 3); r(eye, R0 - 2, ey, 1, 1); r(eye, R0 - 6, ey, 1, 1); r('#17131a', R0 - 4, ey + 2, 1, 1); for (let i = 0; i < 5; i += 2) r('#3a3230', R0 - 6 + i, hy + hh - 2, 1, 2); break;
    case 'bloque': blk(skin, hl, hy, hw + 1, hh); r(tone(skin, -0.5), R0 - 6, ey - 1, 6, 2); r(b.glow!, R0 - 5, ey - 1, 1, 2); r(b.glow!, R0 - 2, ey - 1, 1, 2); r(tone(skin, -0.3), hl + 2, hy + hh - 2, hw - 3, 1); break;
    case 'insecto': blk(skin, hl, hy, hw, hh - 1); r(tone(skin, 0.15), hl + 1, hy, hw - 3, 2); blk(eye, R0 - 4, ey - 2, 4, 4); r('#ffb0a0', R0 - 3, ey - 2, 1, 1); r(tone(skin, -0.35), R0 - 2, hy + hh - 2, 4, 1); r(tone(skin, -0.35), R0 + 1, hy + hh - 1, 1, 2); r(tone(skin, -0.35), R0 - 3, hy + hh - 1, 1, 2); break;
    case 'rana': blk(skin, hl, hy + 2, hw, hh - 2); for (const q of [hl + 1, R0 - 5]) { blk(skin, q, hy - 1, 4, 4); r('#f0d850', q + 1, hy, 2, 2); r(eye, q + 2, hy, 1, 2); } r(b.belly!, hl + 1, hy + hh - 2, hw - 1, 2); r(tone(skin, -0.4), hl + 3, hy + hh - 3, hw - 3, 1); break;
    case 'pez': blk(skin, hl, hy, hw, hh); r('#e8e4c0', R0 - 4, ey - 1, 3, 3); r(eye, R0 - 3, ey, 2, 2); r('#7a1f1c', R0 - 6, hy + hh - 3, 7, 2); for (let i = 0; i < 6; i += 2) { r('#fff8e8', R0 - 6 + i, hy + hh - 4, 1, 2); r('#fff8e8', R0 - 5 + i, hy + hh - 2, 1, 1); } for (const q of [0, 2]) r(tone(skin, -0.35), hl + 1 + q, ey + 2, 1, 3); break;
    case 'rata': face(); blk(tone(skin, 0.12), R0 - 3, ey + 1, 6, 3); r('#d88a88', R0 + 2, ey + 1, 1, 1); r('#f4ecd8', R0, ey + 4, 1, 2); r(eye, R0 - 3, ey - 1, 1, 1); r(eye, R0 - 6, ey - 1, 1, 1); break;
    case 'vacio': blk(tone(skin, -0.12), hl - 1, hy - 2, hw + 1, hh + 2); r(tone(skin, -0.3), hl - 2, hy + 2, 2, hh); r('#2f3a50', R0 - 6, hy + 1, 5, hh - 2); r(eye, R0 - 5, ey - 1, 1, 2); r(eye, R0 - 2, ey - 1, 1, 2); break;
  }
  if (b.tusk) { const c = '#f0e8d0'; r(c, R0 - 4, hy + hh - (b.tusk > 1 ? 4 : 2), 1, b.tusk > 1 ? 2 : 1); r(c, R0 - 1, hy + hh - (b.tusk > 1 ? 4 : 2), 1, b.tusk > 1 ? 2 : 1); }
  if (b.mark === 'manchas') { r(dk, hl + 1, hy + 2, 2, 1); r(dk, hl + 3, hy + 4, 1, 2); } else if (b.mark === 'rayas') { r(dk, hl + 1, hy + 1, 1, 3); r(dk, hl + 3, hy, 1, 3); } else if (b.mark === 'escamas') { r(dk, hl + 1, hy + 3, 1, 1); r(dk, hl + 3, hy + 4, 1, 1); r(dk, hl + 2, hy + 6, 1, 1); }
  // Pelo.
  if (hair !== skin && (b.head === 'cara' || b.head === 'ojo')) { r(hair, hl, hy - 1, hw - 1, 3); r(tone(hair, 0.18), hl + 1, hy - 1, hw - 4, 1); r(hair, hl - 1, hy, 2, 5); if (!sex && !kid) { r(hair, hl - 2, hy + 4, 3, 8); r(tone(hair, -0.22), hl - 2, hy + 10, 3, 2); } if (b.beard && sex && !kid) { const n = b.beard > 1 ? 8 : 4; blk(hair, hl + 2, hy + hh - 2, hw - 2, n); r(tone(hair, 0.15), hl + 3, hy + hh - 1, 1, n - 2); } }
  if (!hatted) switch (b.crest) { case undefined: case '': break; default: if (b.head === 'reptil' || b.head === 'pez' || b.head === 'pico') for (let i = 0; i < 6; i++) r(b.crest!, hl - 1 + i, hy - 1 - Math.round(Math.sin((i / 5) * 3.1) * 3), 1, 3); else if (b.head === 'hocico') for (let i = 0; i < 6; i++) r(b.crest!, hl - 1 - (i >> 2), hy + i, 2, 1); else if (b.head === 'calavera') { r(b.crest!, hl, hy - 1, hw, 1); for (const q of [0, 3, hw - 1]) r(b.crest!, hl + q, hy - 3, 1, 2); } else if (SPIKE.has(b.head)) r(b.crest!, hl, hy, hw - 1, 1); }
}
/** Cuernos y antenas: van al final, por encima de sombreros y cascos. */
export function horns(r: R, b: Body, p: Pose): void {
  const { hl, hy, hw } = p, R0 = hl + hw;
  const H = '#e8dcc0', D = '#6a5a4c';
  switch (b.horns) {
    case 'toro': for (const [q, d] of [[hl, -1], [R0 - 3, 1]]) { r(H, q, hy - 1, 2, 2); r(H, q + d * 2, hy - 2, 2, 2); r(H, q + d * 3, hy - 5, 1, 3); } break; case 'carnero': r(D, hl + 1, hy - 3, 3, 3); r(D, hl - 1, hy - 2, 2, 4); r(tone(D, 0.3), hl + 1, hy - 3, 2, 1); r(D, hl + 5, hy - 3, 2, 2); r(D, hl + 3, hy - 2, 2, 1); break; case 'atras': for (let i = 0; i < 6; i++) r(i > 3 ? tone(H, -0.2) : H, hl + 2 - i, hy - 1 - (i >> 1), 2, 2); break; case 'cortos': r(H, hl + 1, hy - 2, 1, 2); r(H, hl + 4, hy - 2, 1, 2); break;
    case 'antenas': for (const q of [hl + 3, R0 - 3]) { r('#3a2c24', q, hy - 3, 1, 3); r('#3a2c24', q + 1, hy - 5, 1, 2); r(b.wings === 'insecto' && b.head === 'cara' ? '#f0d060' : '#3a2c24', q + 1, hy - 6, 2, 1); } break; case 'ramas': for (const [q, d] of [[hl + 1, -1], [R0 - 4, 1]]) { r('#6a4c30', q, hy - 4, 1, 4); r('#6a4c30', q + d, hy - 5, 1, 2); r('#7fb850', q + d * 2, hy - 6, 2, 2); r('#9fd068', q, hy - 6, 2, 2); } break; case 'asta': break;
  }
}
const SPIKE = new Set<Head>(['cara', 'ojo']);
/** Armadura sobre el torso de cualquier cuerpo, con sus hombreras. */
export function suited(r: R, L: Armor, cls: number, p: Pose): void {
  const { tl, ty, tw, th, X, kc } = p, lit = tone(L.c, 0.32), sh = tone(L.c, -0.32), skirt = L.skirt ? 3 : 1;
  for (let j = 0; j < th + skirt; j++) for (let i = 0; i < tw; i++) { const u = i - (tw >> 1); let q = L.c; switch (L.cut) { case 'lino': q = j === 1 ? L.d : L.c; break; case 'cuero': q = (!u && j % 2 === 0) ? L.d : j % 4 === 3 ? sh : L.c; break; case 'escama': q = (i + (j >> 1)) % 2 ? L.c : j % 2 ? sh : lit; break; case 'lamina': q = j % 3 === 2 ? L.d : j % 3 ? L.c : lit; break; case 'placa': q = Math.hypot(u, j - 3) < 2.6 ? lit : j % 4 === 3 ? L.d : L.c; break; case 'malla': q = (i + j) % 2 ? L.c : sh; break; case 'musculo': q = (!u && j > 1) || j === 4 ? sh : j < 3 && Math.abs(u) === 2 ? lit : L.c; break; case 'acolchado': q = i % 3 === 0 ? sh : j % 4 === 3 ? L.d : L.c; break; case 'piel': q = (i * 7 + j * 11) % 5 === 0 ? L.d : L.c; break; case 'bandas': q = j % 2 ? sh : lit; } if (i > tw - 3) q = tone(q, -0.2); r(q, tl + i, ty + j); }
  r(L.d, tl, ty + th - 2, tw, 1); r(kc, X - 1, ty + th - 2, 3, 2); if (cls > 1) { r(L.d, tl - 1, ty, 3, 2); r(L.d, tl + tw - 2, ty, 3, 2); } if (cls > 2) { r(lit, tl - 2, ty - 1, 4, 2); r(sh, tl - 2, ty + 1, 4, 2); r(L.c, tl + tw - 2, ty - 1, 4, 2); r(sh, tl + tw - 2, ty + 1, 4, 2); }
}
/** Casco que respeta lo que cada cabeza tiene arriba: deja libres cuernos, orejas y hocico. */
export function helmet(r: R, blk: Blk, L: Armor, p: Pose): void { const { hl, hy, hw, hh, kc } = p, c = L.h ?? L.c, n = Math.max(3, Math.round(hh * 0.4)); blk(c, hl - 1, hy - 1, hw, n); r(tone(c, 0.3), hl, hy - 1, 3, 1); r(tone(c, -0.35), hl - 1, hy + n - 1, hw, 1); r(c, hl - 1, hy + n - 1, 2, hh - n); r(kc, hl + 1, hy + n - 1, 3, 1); if (L.hat === 'cresta' || L.hat === 'penacho') for (let i = 0; i < 6; i++) r(i % 2 ? tone(kc, 0.2) : kc, hl - 2 + i, hy - 3 - (i > 1 && i < 5 ? 1 : 0), 1, 3); }
