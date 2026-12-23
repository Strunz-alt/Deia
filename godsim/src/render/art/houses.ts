import { hash2 } from '../../core/rng';
import type { BuildingType } from '../../sim/state';
import { blend, canvas, memo, outline, tone, type Cx } from './base';

/** Tejado y muro propios de cada especie; el tejado se tiñe con el color del reino. */
const ROOF = ['#c2553a', '#4f9460', '#6f7b90', '#7d4a2a'], WALL = ['#ecdab2', '#e2e0c4', '#b4aea6', '#ab8660'], BEAM = ['#8a5c36', '#a7a276', '#7c766f', '#5f3f27'];
const WOOD = '#b07c48', STONE = '#a9a6ab', DOOR = '#5a3a26', LIT = '#ffdf7a', GOLD = '#ffcf3f', IRON = '#4b4854', W = 20, H = 28, B = 27;
type Kind = 'liso' | 'tabla' | 'piedra' | 'ladrillo';

/** Pincel de edificios: todo se apoya en la línea de base B y se centra en la columna 10. */
class Brush {
  constructor(private x: Cx, private seed: number) {}
  r(c: string, a: number, b: number, w: number, h: number): void { this.x.fillStyle = c; this.x.fillRect(a, b, w, h); }
  wall(a: number, h: number, w: number, c: string, k: Kind = 'liso', base = B): void {
    const y = base - h; this.r(c, a, y, w, h);
    if (k === 'tabla') for (let i = 2; i < w; i += 3) this.r(tone(c, -0.2), a + i, y, 1, h);
    if (k === 'piedra') for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = hash2(i, j, this.seed); if (q < 0.13) this.r(tone(c, -0.18), a + i, y + j, 1, 1); else if (q > 0.88) this.r(tone(c, 0.3), a + i, y + j, 1, 1); }
    if (k === 'ladrillo') for (let j = 1; j < h; j += 2) for (let i = (j >> 1) % 2 ? 1 : 3; i < w; i += 4) this.r(tone(c, -0.22), a + i, y + j, 1, 1);
    this.r(tone(c, 0.3), a, y, 1, h); this.r(tone(c, -0.2), a + w - 1, y, 1, h); this.r(tone(c, -0.26), a, base - 1, w, 1); this.r(tone(c, -0.34), a, y, w, 1);
  }
  /** Tejado a dos aguas visto de frente: filas que se abren, tejas alternadas y alero en sombra. */
  roof(y: number, w: number, h: number, c: string, top = 4, cx = 10): void {
    for (let k = 0; k < h; k++) { const g = Math.round((top + (w - top) * (k / Math.max(1, h - 1))) / 2) * 2, a = cx - g / 2; this.r(k === 0 ? tone(c, 0.35) : k === h - 1 ? tone(c, -0.32) : c, a, y + k, g, 1); if (k && k < h - 1) { for (let i = k % 2 ? 0 : 2; i < g; i += 4) this.r(tone(c, -0.17), a + i, y + k, 1, 1); this.r(tone(c, 0.3), a, y + k, 1, 1); this.r(tone(c, -0.2), a + g - 2, y + k, 2, 1); } }
  }
  flat(y: number, a: number, w: number, c: string, h = 3): void { this.r(c, a, y, w, h); this.r(tone(c, 0.3), a, y, w, 1); this.r(tone(c, -0.28), a, y + h - 1, w, 1); }
  door(a: number, w = 3, h = 5, c = DOOR): void { this.r(tone(c, -0.3), a, B - h, w, h); this.r(c, a, B - h + 1, w - 1, h - 1); this.r(GOLD, a + w - 2, B - Math.ceil(h / 2), 1, 1); }
  arch(a: number, w: number, h: number, c = '#33232c'): void { this.r(c, a, B - h + 1, w, h - 1); this.r(c, a + 1, B - h, w - 2, 1); }
  win(a: number, y: number, w = 2, h = 2): void { this.r('#6b4a30', a - 1, y + h, w + 2, 1); this.r(LIT, a, y, w, h); this.r('#fff6cf', a, y, 1, 1); }
  battle(a: number, y: number, w: number, c: string): void { for (let i = 0; i < w; i += 3) { this.r(c, a + i, y - 2, 2, 2); this.r(tone(c, 0.3), a + i, y - 2, 2, 1); } }
  col(a: number, y: number, h: number, c = '#f3ecdc'): void { this.r(c, a, y, 2, h); this.r(tone(c, -0.2), a + 1, y, 1, h); this.r(c, a - 0, y - 1, 2, 1); }
}

/** Dónde ondea la bandera de cada edificio público, en píxeles de arte desde la base y el centro. */
export const FLAG: Partial<Record<BuildingType, [number, number]>> = { cuartel: [5, -22], palacio: [-1, -27], torre: [-1, -25], ayuntamiento: [-1, -26], campamento: [-1, -17], muralla: [-1, -22], tesoreria: [5, -21], puerto: [-8, -17], tribunal: [-1, -23], esc_derecho: [-1, -26] };

function build(b: Brush, type: BuildingType, lvl: number, sp: number, color: string): void {
  const rf = blend(ROOF[sp], color, 0.74), wl = WALL[sp], bm = BEAM[sp], k: Kind = sp === 2 ? 'piedra' : sp === 3 ? 'tabla' : 'liso';
  switch (type) {
    case 'casa':
      if (lvl <= 1) { b.wall(3, 8, 14, wl, k); b.r(bm, 3, B - 8, 1, 8); b.r(bm, 16, B - 8, 1, 8); b.roof(B - 15, 18, 8, rf); b.door(8, 4, 5); b.win(13, B - 6, 2, 2); }
      else if (lvl === 2) { b.r(tone(STONE, -0.1), 14, B - 19, 2, 6); b.wall(2, 9, 16, wl, k); for (const a of [2, 7, 12, 17]) b.r(bm, a, B - 9, 1, 9); b.roof(B - 18, 20, 10, rf, 6); b.r(tone(rf, -0.45), 8, B - 14, 4, 3); b.r(LIT, 9, B - 13, 2, 2); b.door(3, 4, 6); b.win(9, B - 6, 2, 3); b.win(14, B - 6, 2, 3); }
      else { b.r(tone(STONE, -0.1), 14, B - 24, 2, 5); b.wall(2, 16, 16, wl, k); b.r(bm, 2, B - 9, 16, 1); for (const a of [2, 17]) b.r(bm, a, B - 16, 1, 16); b.roof(B - 24, 20, 9, rf, 6); b.win(4, B - 13, 3, 2); b.win(13, B - 13, 3, 2); b.r(tone(color, 0.1), 9, B - 14, 2, 4); b.door(8, 4, 6); b.win(4, B - 5, 2, 2); b.win(14, B - 5, 2, 2); } break;
    case 'almacen': b.wall(1, 9, 18, WOOD, 'tabla'); b.roof(B - 17, 20, 9, rf, 8); b.r(DOOR, 6, B - 7, 8, 7); for (let i = 0; i < 7; i++) { b.r(WOOD, 6 + i, B - 7 + i, 1, 1); b.r(WOOD, 13 - i, B - 7 + i, 1, 1); } b.r(GOLD, 9, B - 12, 2, 2); break;
    case 'pozo': b.wall(4, 5, 12, STONE, 'piedra'); b.r('#3f86b8', 5, B - 5, 10, 1); b.r('#7cc6e6', 6, B - 5, 3, 1); b.r('#7a5434', 4, B - 13, 1, 8); b.r('#7a5434', 15, B - 13, 1, 8); b.r('#7a5434', 5, B - 9, 10, 1); b.r('#e9e2d0', 10, B - 8, 1, 2); b.r(WOOD, 9, B - 6, 3, 1); b.roof(B - 17, 16, 5, rf); break;
    case 'herreria': b.r(tone(STONE, -0.3), 13, B - 21, 4, 9); b.r('#ff8c32', 14, B - 21, 2, 1); b.wall(1, 9, 18, tone(STONE, -0.2), 'piedra'); b.roof(B - 15, 20, 7, blend(IRON, color, 0.3), 12); b.arch(3, 7, 7); b.r('#ff7a2e', 4, B - 4, 5, 3); b.r('#ffd45a', 5, B - 3, 3, 2); b.r(IRON, 12, B - 4, 5, 2); b.r(IRON, 13, B - 2, 3, 2); break;
    case 'templo': b.r('#d9ceb6', 0, B - 2, 20, 2); b.wall(2, 12, 16, '#f7f0de', 'liso', B - 2); for (const a of [2, 6, 12, 16]) b.col(a, B - 13, 11); b.r('#4a3530', 8, B - 10, 4, 8); b.r(LIT, 9, B - 9, 2, 3); b.flat(B - 16, 1, 18, color, 3); b.roof(B - 21, 16, 5, '#f7f0de', 2); b.r(GOLD, 9, B - 26, 2, 5); b.r('#fff6c8', 9, B - 26, 1, 3); b.r(GOLD, 8, B - 24, 4, 1); break;
    case 'mercado': b.r('#7a5434', 1, B - 14, 1, 14); b.r('#7a5434', 18, B - 14, 1, 14); b.wall(2, 5, 16, WOOD, 'tabla'); for (let i = 0; i < 10; i++) { const c = i % 2 ? '#fff6e4' : color; b.r(c, i * 2, B - 15, 2, 5); b.r(tone(c, -0.2), i * 2, B - 11, 2, 1); b.r(tone(c, 0.3), i * 2, B - 15, 2, 1); } ['#e4472e', '#8cc63f', '#ffc83a', '#c45ad0'].forEach((c, i) => { b.r(c, 3 + i * 4, B - 7, 3, 2); b.r(tone(c, 0.4), 3 + i * 4, B - 7, 1, 1); }); break;
    case 'esc_derecho': b.r('#d9ceb6', 0, B - 2, 20, 2); b.wall(1, 12, 18, '#efe3cf', 'ladrillo', B - 2); for (const a of [2, 6, 12, 16]) b.col(a, B - 13, 11); b.arch(8, 4, 8, DOOR); b.flat(B - 15, 0, 20, '#8c3a4e', 2); b.roof(B - 21, 18, 6, blend('#8c3a4e', color, 0.35), 4); b.r(GOLD, 9, B - 20, 2, 5); b.r(GOLD, 6, B - 19, 8, 1); b.r(GOLD, 5, B - 18, 3, 1); b.r(GOLD, 12, B - 18, 3, 1); break;
    case 'academia': b.r('#e2dccb', 0, B - 2, 20, 2); b.r('#cfc6b0', 1, B - 4, 18, 2); b.wall(3, 9, 14, '#f4efe2', 'liso', B - 4); for (const a of [2, 7, 11, 16]) b.col(a, B - 14, 10, '#fffaf0'); b.flat(B - 16, 1, 18, '#fffaf0', 2); b.r('#4b9ad0', 5, B - 21, 10, 5); b.r('#7cc0ea', 6, B - 22, 8, 1); b.r('#a9dcf6', 7, B - 21, 2, 3); b.r(GOLD, 9, B - 25, 2, 3); b.r('#7cb84e', 0, B - 6, 2, 4); b.r('#7cb84e', 18, B - 6, 2, 4); break;
    case 'torre_arcana': b.wall(5, 20, 10, tone(STONE, -0.12), 'piedra'); b.roof(B - 27, 14, 8, '#5a38b8', 2); b.r('#7fe8ff', 9, B - 15, 2, 4); b.r('#d9fbff', 9, B - 15, 1, 2); b.r('#7fe8ff', 7, B - 9, 1, 2); b.r('#7fe8ff', 12, B - 9, 1, 2); b.arch(8, 4, 6, '#2c1f3d'); b.r('#b06bff', 1, B - 5, 3, 4); b.r('#e6c8ff', 2, B - 7, 1, 3); b.r('#b06bff', 16, B - 3, 3, 3); b.r('#e6c8ff', 17, B - 5, 1, 3); break;
    case 'biblioteca': b.wall(1, 13, 18, wl, k); b.roof(B - 20, 20, 7, blend('#3f6fb0', color, 0.4), 10); for (const a of [3, 14]) { b.win(a, B - 11, 3, 5); b.r('#a9793f', a + 1, B - 11, 1, 5); } b.arch(8, 4, 8, DOOR); b.r('#fff6e4', 7, B - 18, 6, 3); b.r('#4478c4', 10, B - 18, 1, 3); break;
    case 'cuartel': b.wall(1, 13, 18, STONE, 'piedra'); b.battle(1, B - 13, 18, STONE); b.arch(6, 8, 8, '#3a2a2a'); b.r(WOOD, 7, B - 6, 6, 6); b.r(tone(WOOD, -0.3), 9, B - 6, 2, 6); b.r(color, 2, B - 10, 3, 5); b.r(color, 15, B - 10, 3, 5); b.r('#f0f3f7', 3, B - 9, 1, 3); b.r('#f0f3f7', 16, B - 9, 1, 3); break;
    case 'puerto': b.r(tone(WOOD, -0.1), 0, B - 4, 20, 3); b.r(tone(WOOD, 0.2), 0, B - 4, 20, 1); for (const a of [1, 7, 13, 18]) b.r('#6b4a30', a, B - 3, 1, 3); b.wall(2, 7, 9, wl, k, B - 4); b.roof(B - 16, 12, 6, rf, 4, 7); b.r(DOOR, 5, B - 8, 3, 4); b.r('#6b4a30', 15, B - 16, 1, 12); b.r('#6b4a30', 12, B - 16, 5, 1); b.r('#e9e2d0', 12, B - 15, 1, 5); b.r(WOOD, 11, B - 10, 3, 3); break;
    case 'corral': case 'deposito': {
      const c = '#9c6e40'; if (type === 'corral') { for (const a of [0, 6, 12, 18]) { b.r(c, a, B - 8, 2, 8); b.r(tone(c, 0.35), a, B - 8, 2, 1); } b.r(tone(c, 0.15), 0, B - 6, 20, 1); b.r(tone(c, 0.15), 0, B - 3, 20, 1); b.r('#f0cf62', 8, B - 4, 4, 3); b.r('#fbe79a', 8, B - 4, 2, 1); }
      else { for (const a of [0, 18]) b.r(c, a, B - 14, 2, 14); b.r('#8d7655', 0, B - 2, 20, 2); b.roof(B - 18, 20, 5, blend(WOOD, color, 0.35), 16); } break; }
    case 'muralla': b.wall(2, 18, 16, STONE, 'piedra'); b.battle(2, B - 18, 16, STONE); b.arch(6, 8, 10); for (const a of [7, 9, 11]) b.r('#7c7a84', a, B - 9, 1, 9); b.r(color, 8, B - 16, 4, 4); break;
    case 'granero': b.wall(2, 10, 16, '#c9583f', 'tabla'); b.roof(B - 20, 20, 11, rf, 6); b.r('#ffd95e', 8, B - 15, 4, 3); b.r('#fbf4e4', 5, B - 7, 10, 7); b.r('#a8452f', 6, B - 6, 8, 6); for (let i = 0; i < 6; i++) { b.r('#fbf4e4', 7 + i, B - 6 + i, 1, 1); b.r('#fbf4e4', 12 - i, B - 6 + i, 1, 1); } break;
    case 'armeria': b.wall(1, 11, 18, tone(STONE, -0.08), 'piedra'); b.roof(B - 17, 20, 7, blend(IRON, color, 0.4), 12); b.door(8, 4, 7); b.r('#eef2f7', 4, B - 9, 1, 6); b.r(GOLD, 3, B - 4, 3, 1); b.r(color, 14, B - 9, 3, 4); b.r(color, 15, B - 5, 1, 1); b.r(GOLD, 15, B - 8, 1, 2); break;
    case 'establo': b.wall(0, 9, 20, tone(WOOD, -0.1), 'tabla'); b.roof(B - 16, 20, 8, rf, 14); for (const a of [2, 12]) { b.r('#33232c', a, B - 7, 6, 7); b.r(WOOD, a, B - 4, 6, 1); b.r('#f0cf62', a + 1, B - 2, 4, 2); } break;
    case 'granja': b.wall(1, 8, 12, wl, k); b.roof(B - 14, 14, 7, rf, 4, 7); b.door(3, 3, 5); b.win(8, B - 6, 2, 2); b.r('#e8c04a', 13, B - 5, 6, 5); b.r('#f7dc7e', 14, B - 7, 4, 3); b.r('#c7982e', 13, B - 1, 6, 1); b.r('#c7982e', 15, B - 4, 2, 1); break;
    case 'aserradero': for (const a of [1, 17]) b.r('#7a5434', a, B - 12, 2, 12); b.roof(B - 17, 20, 6, blend(WOOD, color, 0.4), 12); b.r('#8a5a30', 3, B - 4, 14, 3); b.r('#e3b877', 16, B - 4, 1, 3); b.r(tone('#8a5a30', 0.2), 3, B - 4, 13, 1); b.r('#dfe5ec', 8, B - 9, 5, 5); b.r('#dfe5ec', 7, B - 8, 7, 3); b.r('#7f8794', 10, B - 7, 1, 1); b.r('#f0d6a0', 4, B - 1, 7, 1); break;
    case 'horno': b.r('#a05a3f', 7, B - 17, 6, 8); b.r('#5a3228', 8, B - 17, 4, 1); b.wall(3, 10, 14, '#c4704e', 'ladrillo'); b.r('#c4704e', 5, B - 11, 10, 1); b.arch(6, 8, 7, '#3a1c1c'); b.r('#ff7a2e', 7, B - 4, 6, 4); b.r('#ffd45a', 8, B - 3, 4, 3); b.r('#c4704e', 0, B - 3, 3, 3); b.r('#a05a3f', 0, B - 2, 3, 1); break;
    case 'taller': b.wall(1, 10, 18, wl, k); b.flat(B - 14, 0, 20, blend('#c45a98', color, 0.45), 4); b.win(3, B - 8, 5, 3); b.r('#c45a98', 4, B - 7, 1, 2); b.r('#4fa8b8', 6, B - 7, 1, 2); b.door(12, 4, 7); b.r('#fbf4e4', 9, B - 17, 4, 3); b.r('#c45a98', 10, B - 16, 2, 1); break;
    case 'molino': for (let j = 0; j < 14; j++) { const g = 10 + (j >> 2) * 1, a = 10 - (g >> 1); b.r('#f3ead6', a, B - 14 + j, g, 1); b.r(tone('#f3ead6', -0.2), a + g - 2, B - 14 + j, 2, 1); } b.roof(B - 20, 14, 7, rf, 2); b.door(8, 4, 6); b.win(9, B - 11, 2, 2); break;
    case 'taberna': b.wall(1, 11, 18, tone(WOOD, 0.15), 'tabla'); b.r('#7a5434', 1, B - 6, 18, 1); b.roof(B - 18, 20, 8, rf, 10); b.door(8, 4, 6); b.win(3, B - 9, 3, 2); b.win(14, B - 9, 3, 2); b.r('#7a5434', 15, B - 5, 4, 1); b.r(GOLD, 16, B - 4, 3, 3); b.r('#fff6e4', 16, B - 5, 3, 1); break;
    case 'hospital': b.wall(1, 13, 18, '#f4f7f4'); b.flat(B - 16, 0, 20, blend('#7fb8ae', color, 0.35), 4); b.r('#e0473c', 9, B - 12, 2, 6); b.r('#e0473c', 7, B - 10, 6, 2); b.door(8, 4, 5, '#5d8a86'); b.win(3, B - 9, 2, 3); b.win(15, B - 9, 2, 3); break;
    case 'ayuntamiento': b.wall(0, 12, 20, wl, k); b.roof(B - 17, 20, 6, rf, 14); b.wall(6, 8, 8, wl, k, B - 14); b.roof(B - 25, 10, 4, rf, 2); b.r('#fff6e4', 8, B - 20, 4, 4); b.r('#33232c', 9, B - 20, 1, 3); b.r('#33232c', 10, B - 18, 1, 1); b.arch(8, 4, 7, DOOR); b.win(2, B - 9, 2, 4); b.win(5, B - 9, 1, 4); b.win(14, B - 9, 1, 4); b.win(16, B - 9, 2, 4); break;
    case 'torre': b.wall(5, 18, 10, STONE, 'piedra'); b.r(tone(STONE, -0.3), 4, B - 18, 12, 1); b.wall(4, 4, 12, STONE, 'piedra', B - 18); b.battle(4, B - 22, 12, STONE); b.r('#33232c', 9, B - 14, 2, 4); b.door(8, 4, 6); break;
    case 'campamento': for (let j = 0; j < 12; j++) { const g = 2 + Math.round(j * 1.35), c = '#f0e2bd'; b.r(c, 10 - g / 2, B - 12 + j, g, 1); b.r(tone(c, -0.2), 10, B - 12 + j, g / 2, 1); if (j > 3) b.r(color, 10 - g / 2, B - 12 + j, 2, 1); } for (let j = 0; j < 8; j++) b.r('#33232c', 10 - (j >> 2), B - 8 + j, 1 + (j >> 2) * 2, 1); break;
    case 'tribunal': b.r('#cfc7b8', 0, B - 2, 20, 2); b.r('#e2dbcc', 1, B - 3, 18, 1); b.wall(2, 11, 16, '#e6dfd0', 'liso', B - 3); for (const a of [2, 6, 12, 16]) b.col(a, B - 13, 10); b.arch(8, 4, 10, DOOR); b.roof(B - 21, 20, 7, blend('#efe9dc', color, 0.18), 2); b.r(GOLD, 7, B - 17, 6, 1); b.r(GOLD, 10, B - 18, 1, 3); b.r(GOLD, 7, B - 16, 1, 1); b.r(GOLD, 12, B - 16, 1, 1); break;
    case 'carcel': b.wall(1, 15, 18, '#7b7d87', 'piedra'); b.battle(1, B - 15, 18, '#7b7d87'); for (const a of [3, 13]) { b.r('#1f1c26', a, B - 11, 4, 5); b.r('#b4b7c0', a + 1, B - 11, 1, 5); b.r('#b4b7c0', a + 3, B - 11, 1, 5); } b.door(8, 4, 7, IRON); break;
    case 'tesoreria': b.wall(1, 12, 18, '#d8c391', 'ladrillo'); b.flat(B - 16, 0, 20, rf, 4); b.r(GOLD, 8, B - 19, 4, 4); b.r('#fff2b0', 8, B - 19, 2, 2); b.r(IRON, 6, B - 8, 8, 8); b.r('#6d6a78', 7, B - 7, 6, 7); b.r(GOLD, 9, B - 5, 2, 2); b.r(color, 2, B - 9, 2, 5); b.r(color, 16, B - 9, 2, 5); break;
    case 'palacio': b.wall(0, 18, 5, '#f3e6c8', 'piedra'); b.wall(15, 18, 5, '#f3e6c8', 'piedra'); b.roof(B - 25, 6, 7, color, 2, 3); b.roof(B - 25, 6, 7, color, 2, 17); b.wall(4, 14, 12, '#fbf0d6'); b.roof(B - 21, 14, 7, color, 2); b.r(GOLD, 4, B - 14, 12, 1); b.arch(7, 6, 8, DOOR); b.r(GOLD, 9, B - 7, 2, 7); for (const a of [2, 16]) b.win(a, B - 14, 1, 3); for (const a of [5, 9, 13]) b.win(a, B - 12, 2, 2); break;
  }
}

/** Edificio de 22×30 píxeles de arte (contorno incluido), con la base abajo al centro. `stage` < 1 es una obra: la pared sube entre andamios. */
export function buildingSprite(type: BuildingType, lvl: number, sp: number, color: string, stage: number): HTMLCanvasElement {
  return memo(`b${type}|${lvl}|${sp}|${color}|${stage}`, () => {
    const [c, x] = canvas(W, H), first = stage < 1 && lvl === 0, b = new Brush(x, type.length * 7 + sp); build(b, type, Math.max(1, lvl), sp, color); x.clearRect(0, B, W, 1);
    if (stage < 1) {
      let top = 0; const d = x.getImageData(0, 0, W, H).data; while (top < H && ![...Array(W).keys()].some((i) => d[(top * W + i) * 4 + 3])) top++;
      const cut = first ? Math.round(B - (B - top) * stage) : top, s = Math.max(top - 1, cut - 4); if (first) { x.clearRect(0, 0, W, cut); b.r('#8a7050', 1, B - 2, 18, 2); b.r('#a98a62', 1, B - 2, 18, 1); }
      const p = '#c98f4a'; for (const a of [0, 18]) { b.r(p, a, s, 2, B - s); b.r(tone(p, -0.25), a + 1, s, 1, B - s); } for (let y = B - 6; y > s; y -= 6) { b.r(tone(p, 0.2), 0, y, 20, 1); b.r(tone(p, -0.3), 0, y + 1, 20, 1); } b.r(p, 0, s, 20, 1);
    }
    // Se recortan las filas vacías de arriba: pintar transparencia también cuesta.
    const o = outline(c, 0.68), px = o.getContext('2d')!.getImageData(0, 0, o.width, o.height).data; let y0 = 0; while (y0 < o.height - 1 && !px.subarray(y0 * o.width * 4, (y0 + 1) * o.width * 4).some((v) => v)) y0++;
    const [t, tx] = canvas(o.width, o.height - y0); tx.drawImage(o, 0, -y0); return t;
  });
}
/** Tramo de muralla de un tile de ancho, sin borde a los lados para que empalme con el siguiente. */
export const wallSprite = (gate: boolean, broken: boolean) => memo(`w${gate ? 1 : 0}${broken ? 1 : 0}`, () => {
  const [c, x] = canvas(12, 16), b = new Brush(x, 3), ink = '#3c3444'; if (gate) { for (const a of [0, 9]) { b.wall(a, 14, 3, STONE, 'piedra', 15); b.r(ink, a, 0, 3, 1); } b.r('#7a5434', 3, 2, 6, 2); b.r(ink, 0, 15, 3, 1); b.r(ink, 9, 15, 3, 1); return c; }
  const h = broken ? 5 : 10; b.wall(0, h, 12, STONE, 'piedra', 15); b.r(tone(STONE, 0.35), 0, 15 - h, 12, 1); if (!broken) for (const a of [0, 6]) { b.r(STONE, a, 2, 4, 3); b.r(tone(STONE, 0.4), a, 2, 4, 1); b.r(ink, a, 1, 4, 1); b.r(ink, a + 4, 4, 2, 1); } else for (let i = 0; i < 12; i++) if (hash2(i, 5) > 0.5) b.r(tone(STONE, -0.1), i, 9, 1, 1); b.r(ink, 0, 15, 12, 1); return c;
});
