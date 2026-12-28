import { cut, realm, slug } from './atlas';
import type { Job } from '../../sim/state';
import { SUITS } from '../../entities/arsenal';
import { armoured } from './arsenal';
import { BODY, behind, head, helmet, horns, limbs, marks, measure, suited, type Pose } from './bodies';
import { childAge } from '../../entities/races';
import type { Look as Armor } from '../../entities/arsenal';
import { FINE, canvas, fine, memo, muted, outline, tone, trim, type Cx } from './base';

/** Color de la ropa de cada oficio: telas teñidas con lo que hay, sin colores puros. */
export const JOBCOL: Record<Job, string> = { ninguno: '#a3947a', agricultor: '#a9854a', pastor: '#8b946a', cazador: '#56693f', pescador: '#4f7c86', leñador: '#8a4a38', minero: '#6e7078', herrero: '#54505a', carpintero: '#a67c4c', 'albañil': '#b3774f', artesano: '#94597a', comerciante: '#74508a', 'médico': '#d6d8d0', cocinero: '#cfc2a6', gobernante: '#7d2f48', guardia: '#58678a', soldado: '#8f3f3a', sacerdote: '#d8d0b8', investigador: '#4a688f', maestro: '#7a6a4e', escriba: '#5c6b72', juez: '#35313c', funcionario: '#6d7446', jurista: '#5d3040', 'filósofo': '#cfcfca', hechicero: '#4c3d78', aventurero: '#7d5c3c' };
const SKIN = [['#e2b78d', '#c18b62', '#80523a', '#d3a17a'], ['#ecd7bf', '#d8bf9f', '#c4a583', '#e4cbb0'], ['#d6a27e', '#c48c69', '#b27d5e', '#d9ad8c'], ['#7c9a58', '#668450', '#8aa566', '#5a7548']];
const HAIR = [['#4a3223', '#77502e', '#2b2524', '#b08a4c'], ['#d3c48c', '#b39f70', '#80543a', '#c9ced2'], ['#9a5230', '#5b4639', '#8b857d', '#b17742'], ['#28242a', '#3d3029', '#28242a', '#512a2a']];
/** Cabeza ancho y alto, torso ancho y alto, piernas. */
const BUILD = [[8, 8, 8, 9, 6], [7, 8, 7, 10, 7], [9, 8, 11, 8, 4], [9, 8, 12, 9, 6]];
type Cut = 'tunica' | 'toga' | 'delantal';
interface Look { cut: Cut; /** Tocado y su color. */ hat?: string; hc?: string; /** Lo que lleva a la espalda o al cinto, para reconocer el oficio aunque esté quieto. */ gear?: string; cape?: string }
const LOOK: Record<Job, Look> = {
  ninguno: { cut: 'tunica' }, agricultor: { cut: 'tunica', hat: 'paja', hc: '#c9ab66', gear: 'azada' }, pastor: { cut: 'tunica', hat: 'ala', hc: '#7d6247', gear: 'cayado', cape: '#c4b999' }, cazador: { cut: 'tunica', hat: 'capucha', hc: '#44552f', gear: 'arco' },
  pescador: { cut: 'tunica', hat: 'ala', hc: '#5d6f6c', gear: 'cana' }, leñador: { cut: 'tunica', hat: 'gorro', hc: '#5d3a2c', gear: 'hacha' }, minero: { cut: 'tunica', hat: 'casco', hc: '#8d7a4c', gear: 'pico' }, herrero: { cut: 'delantal', gear: 'martillo' },
  carpintero: { cut: 'delantal', hat: 'gorro', hc: '#6b7d86', gear: 'martillo' }, 'albañil': { cut: 'delantal', hat: 'panuelo', hc: '#cbbd9f', gear: 'martillo' }, artesano: { cut: 'delantal', hat: 'panuelo', hc: '#a87a92' }, comerciante: { cut: 'tunica', hat: 'boina', hc: '#5b3f70', gear: 'mochila', cape: '#5b3f70' },
  'médico': { cut: 'toga', hat: 'cofia', hc: '#dfe0d8', gear: 'cruz' }, cocinero: { cut: 'delantal', hat: 'cofia', hc: '#e2dccb' }, gobernante: { cut: 'toga', gear: 'cadena', cape: 'reino' }, guardia: { cut: 'tunica', hat: 'capacete', hc: '#8d95a0', gear: 'peto' }, soldado: { cut: 'tunica', hat: 'yelmo', hc: '#98a0aa', gear: 'peto' },
  sacerdote: { cut: 'toga', hat: 'mitra', hc: '#e4dcc4', gear: 'estola' }, investigador: { cut: 'toga', hat: 'boina', hc: '#34506f', gear: 'libro' }, maestro: { cut: 'toga', hat: 'birrete', hc: '#4a3a2a', gear: 'libro' }, escriba: { cut: 'tunica', hat: 'boina', hc: '#3c474c', gear: 'rollo' }, juez: { cut: 'toga', hat: 'peluca', hc: '#dcd8cc', gear: 'cuello' }, funcionario: { cut: 'tunica', hat: 'boina', hc: '#4c5230', gear: 'rollo' },
  jurista: { cut: 'toga', hat: 'birrete', hc: '#38202a', gear: 'libro' }, 'filósofo': { cut: 'toga', hat: 'laurel', hc: '#6b8450', gear: 'manto' }, hechicero: { cut: 'toga', hat: 'capuchon', hc: '#3d3064', gear: 'cadena', cape: '#3a2e5e' }, aventurero: { cut: 'tunica', hat: 'ala', hc: '#4e3a28', gear: 'espada', cape: '#5d3230' },
};
/** Centro y suelo del lienzo: los cuerpos de `bodies.ts` necesitan más lugar para alas, colas y gigantes. */
const frameOf = (sp: number): [number, number] => (BODY[sp] ? [46, 78] : [17, 38]);
const WOOD = '#6d4f34', STEEL = '#a9b0b8', GOLD = '#c9a24a';

function figure(x: Cx, sp: number, job: Job, sex: number, look: number, frame: number, kid: boolean, kc: string, soldier: boolean, suit?: Armor, cls = 0, helm = false): void {
  const [X, F] = frameOf(sp), B = BODY[sp];
  const r = (c: string, a: number, b: number, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), w, h); };
  /** Bulto con luz a la izquierda, sombra a la derecha y abajo. */
  const blk = (c: string, a: number, b: number, w: number, h: number) => { r(c, a, b, w, h); r(tone(c, 0.16), a, b, 1, h); r(tone(c, -0.2), a + w - 2, b, 2, h); r(tone(c, -0.32), a, b + h - 1, w, 1); };
  const [hw, hh, tw, th, lh] = B ? measure(sp, kid) : kid ? [7, 7, 6, 6, 3] : BUILD[sp], L = soldier ? LOOK.soldado : kid ? LOOK.ninguno : LOOK[job], kcol = muted(kc, 0.3), skin = (B?.skin ?? SKIN[sp])[look & 3], hair = B ? B.hair?.[look & 3] ?? skin : HAIR[sp][look & 3], cloth = soldier ? tone(kcol, -0.18) : kid ? '#ab9b7c' : JOBCOL[job];
  const tl = X - (tw >> 1), ty = F - lh - th, hl = X - (hw >> 1) + (sp === 3 ? 1 : 0), hy = ty - hh + 1, toga = L.cut === 'toga', cape = L.cape === 'reino' ? kcol : L.cape, boot = soldier ? '#3b332f' : '#4a372a', leg = soldier ? '#4e4a4c' : '#5f5140';
  const pose: Pose = { X, F, tl, ty, tw, th, lh, hl, hy, hw, hh, frame, kid, skin, hair, kc: kcol }; if (B) behind(r, blk, B, pose);
  // Lo que cuelga a la espalda va primero.
  if (cape) { blk(cape, tl - 2, ty + 1, tw - 1, th + lh - 3); r(tone(cape, -0.35), tl + 1, ty + 4, 1, th + lh - 7); }
  const pole = (c: string, top: number) => { r(c, tl - 2, top, 1, F - top - 5); r(tone(c, -0.3), tl - 1, top + 1, 1, F - top - 7); };
  if (L.gear === 'azada') { pole(WOOD, hy - 1); r(STEEL, tl - 4, hy - 2, 5, 2); } else if (L.gear === 'cayado') { pole(WOOD, hy - 3); r(WOOD, tl - 1, hy - 4, 3, 1); r(WOOD, tl + 2, hy - 3, 1, 2); } else if (L.gear === 'cana') { for (let i = 0; i < 16; i++) r(WOOD, tl + 1 - (i >> 1), ty + 7 - i * 1.4, 1, 2); }
  else if (L.gear === 'hacha') { pole(WOOD, hy + 3); r(STEEL, tl - 5, hy + 2, 4, 4); r(tone(STEEL, -0.35), tl - 5, hy + 5, 4, 1); } else if (L.gear === 'pico') { pole(WOOD, hy + 3); r(STEEL, tl - 5, hy + 3, 8, 1); r(STEEL, tl - 6, hy + 4, 2, 1); r(STEEL, tl + 2, hy + 4, 2, 1); }
  else if (L.gear === 'arco') { for (let i = 0; i < 15; i++) r('#5b3f28', tl - 2 - Math.round(Math.sin((i / 14) * 3.14) * 2), hy + 4 + i); r('#6b4a30', tl - 1, ty - 1, 2, 6); r('#d8d2c0', tl - 1, ty - 3, 1, 2); r('#b3483c', tl, ty - 2, 1, 1); } else if (L.gear === 'mochila') { blk('#7d6040', tl - 4, ty + 1, 5, 7); r('#a88a5c', tl - 4, ty, 5, 2); }
  else if (L.gear === 'espada') { for (let i = 0; i < 8; i++) r(i < 2 ? '#5b3f28' : STEEL, tl - 3 + (i >> 1), ty - 3 + i, 1, 1); r(GOLD, tl - 3, ty - 1, 3, 1); }
  // Piernas: tres cuadros de paso.
  const ly = F - lh, step = frame === 1 ? 2 : frame === 2 ? -1 : 0, lw = tw > 9 ? 4 : 3;
  // Cola de pez, bruma o cuatro patas reemplazan a la falda de la toga; las demás patas asoman por debajo.
  const odd = !!B && B.legs !== 'normal' && (!toga || B.legs === 'pez' || B.legs === 'flota' || B.legs === 'caballo' || B.legs === 'cuatro') && limbs(r, blk, B, pose, toga ? cloth : leg, toga);
  if (!toga && !odd) { const a = X - lw - (frame === 1 ? 1 : 0) + (frame === 2 ? 1 : 0), b = X + (frame === 1 ? 1 : frame === 2 ? -1 : 0); r(tone(leg, -0.28), a, ly, lw, lh - 2 - (frame === 1 ? 1 : 0)); r(tone(boot, -0.2), a - (frame === 1 ? 1 : 0), F - 2 - (frame === 1 ? 1 : 0), lw + 1, 2); r(leg, b, ly, lw, lh - 2); r(boot, b, F - 2, lw + 1, 2); }
  // Torso, faldón y toga.
  blk(B?.bare ? skin : cloth, tl, ty, tw, th);
  if (toga && !odd) { const w = tw + 2; blk(cloth, tl - 1, ty + th - 2, w, lh + 1); for (const d of [2, 5, w - 3]) r(tone(cloth, -0.22), tl - 1 + d + (d === 5 ? step >> 1 : 0), ty + th, 1, lh - 1); r(boot, X - 3 - (frame === 1 ? 1 : 0), F - 1, 3, 1); r(boot, X + 1 + (frame === 1 ? 1 : 0), F - 1, 3, 1); }
  else if (!(B && (B.legs === 'pez' || B.legs === 'flota'))) { r(cloth, tl, ty + th, tw, 2); r(tone(cloth, -0.3), tl, ty + th + 1, tw, 1); r(tone(cloth, -0.4), X, ty + th, 1, 2); }
  if (L.cut === 'delantal') { const ap = job === 'herrero' ? '#5f4432' : '#cdbf9f'; r(ap, X - 1, ty + 2, (tw >> 1) + 1, th - 1); r(tone(ap, -0.22), X - 1, ty + th, (tw >> 1) + 1, 1); r(ap, X, ty, 1, 2); }
  // La faja lleva el color del reino.
  if (L.gear !== 'peto') { r(kcol, tl, ty + th - 3, tw, 2); r(tone(kcol, -0.3), tl, ty + th - 2, tw, 1); if (!toga) r(GOLD, X + 1, ty + th - 3, 2, 2); }
  switch (L.gear) {
    case 'peto': blk(STEEL, tl, ty, tw, 5); r(tone(STEEL, 0.4), tl + 1, ty + 1, 2, 2); r(kcol, tl + 1, ty + 5, tw - 2, th - 3); r(tone(kcol, -0.28), X + 1, ty + 5, 1, th - 3); r('#4a372a', tl, ty + th - 3, tw, 1); r(tone(STEEL, -0.12), tl - 1, ty, 3, 3); r(tone(STEEL, 0.3), tl - 1, ty, 2, 1); break;
    case 'cruz': r('#a03a34', X, ty + 2, 3, 1); r('#a03a34', X + 1, ty + 1, 1, 3); blk('#7d6040', tl - 1, ty + 5, 3, 4); break;
    case 'cadena': r(GOLD, X - 1, ty + 1, 1, 2); r(GOLD, X, ty + 3, 2, 1); r(GOLD, X + 2, ty + 1, 1, 2); if (job === 'gobernante') { r('#e4dccb', tl, ty, tw, 1); r('#6b645a', tl + 2, ty, 1, 1); r('#6b645a', tl + 5, ty, 1, 1); } break;
    case 'estola': r(GOLD, X - 1, ty, 1, th + 3); r(GOLD, X + 2, ty, 1, th + 3); r(kcol, X, ty + 3, 2, 1); break; case 'cuello': r('#e6e2d6', X, ty, 3, 3); r('#bdb8aa', X + 1, ty + 2, 1, 2); break;
    case 'manto': for (let i = 0; i < tw; i++) r(tone('#8d6a50', i & 1 ? 0 : -0.12), tl + i, ty + Math.round(i * 0.7), 1, 4); break; default:
  }
  if (B) marks(r, B, pose); if (B && suit) suited(r, suit, cls, pose);
  // Brazos: el de atrás y el de adelante se cruzan al caminar.
  const aw = tw > 16 ? 5 : tw > 12 ? 4 : tw > 9 ? 3 : 2, ah = th - 2, swing = frame === 1 ? 1 : frame === 2 ? -1 : 0, sl = B && suit && cls > 1 ? tone(suit.c, -0.14) : B?.bare ? tone(skin, -0.1) : L.gear === 'peto' ? tone(STEEL, -0.2) : tone(cloth, -0.14);
  r(tone(sl, -0.2), tl - aw + 1 - swing, ty + 1, aw, ah - 2); r(tone(skin, -0.12), tl - aw + 1 - swing, ty + ah - 1, aw, 2); r(sl, tl + tw - 1 + swing, ty + 1, aw, ah - 2); r(tone(sl, 0.14), tl + tw - 1 + swing, ty + 1, 1, ah - 3); r(skin, tl + tw - 1 + swing, ty + ah - 1, aw, 2);
  const hx = tl + tw + swing, hv = ty + ah - 2;
  if (L.gear === 'libro') { blk(job === 'jurista' ? '#8c6a3a' : '#7c3b34', hx - 1, hv - 2, 5, 5); r('#e6dfca', hx + 3, hv - 1, 1, 3); } else if (L.gear === 'rollo') { r('#e2d8bc', hx, hv - 2, 3, 5); r('#b8ab88', hx, hv - 2, 3, 1); r('#a03a34', hx + 1, hv + 1, 1, 1); } else if (L.gear === 'martillo') { r(WOOD, tl + 1, ty + th - 1, 1, 4); r(STEEL, tl, ty + th - 1, 3, 2); }
  if (B) { head(r, blk, B, pose, sex, !!L.hat || helm); if (helm && suit) helmet(r, blk, suit, pose); else if (L.hat) hat(r, blk, L.hat, L.hc!, hl, hy, hw, Math.min(hh, 9), kcol); horns(r, B, pose); return; }
  // Cabeza: cara de perfil tres cuartos, sin rasgos de historieta.
  blk(skin, hl, hy, hw, hh); r(tone(skin, -0.12), hl + 2, hy + hh - 1, hw - 3, 1); const ey = hy + (kid ? 4 : 4), eye = sp === 3 ? '#3a1f14' : '#2a2328';
  r(eye, hl + hw - 2, ey, 1, 2); r(eye, hl + hw - 5, ey, 1, 2); r(tone(skin, 0.4), hl + hw - 1, ey, 1, 1); r(tone(hair, -0.1), hl + hw - 5, ey - 1, 1, 1); r(tone(skin, -0.18), hl + hw - 1, ey + 2, 1, 1);
  if (sp === 1) { r(skin, hl - 1, ey - 1, 2, 2); r(tone(skin, -0.15), hl - 2, ey - 2, 1, 2); } else r(tone(skin, -0.22), hl + 2, ey, 1, 2);
  if (sp === 3) { r('#e8e0c8', hl + hw - 5, hy + hh - 3, 1, 2); r('#e8e0c8', hl + hw - 2, hy + hh - 3, 1, 2); r(tone(skin, -0.25), hl + hw - 5, ey - 1, 5, 1); }
  // Pelo, melena y barba.
  r(hair, hl, hy - 1, hw - 1, 3); r(tone(hair, 0.18), hl + 1, hy - 1, hw - 4, 1); r(hair, hl - 1, hy, 2, 5); r(tone(hair, -0.2), hl, hy + 2, 2, 3); if (!sex && !kid) { r(hair, hl - 1, hy + 4, 2, 7); r(tone(hair, -0.22), hl - 1, hy + 9, 2, 2); }
  if (sp === 2 && sex && !kid) { const w = hw - 2; blk(hair, hl + 2, hy + 6, w, 7); r(tone(hair, 0.15), hl + 3, hy + 7, 1, 5); r(GOLD, hl + 4, hy + 11, 2, 1); } else if (sp === 0 && sex && !kid && (look & 1)) { r(hair, hl + 2, hy + hh - 2, hw - 2, 2); r(hair, hl + 1, hy + hh - 3, 2, 2); }
  if (L.hat) hat(r, blk, L.hat, L.hc!, hl, hy, hw, hh, kcol);
}
type R = (c: string, a: number, b: number, w?: number, h?: number) => void;
function hat(r: R, blk: (c: string, a: number, b: number, w: number, h: number) => void, k: string, c: string, x: number, y: number, w: number, h: number, kcol: string): void {
  const d = tone(c, -0.3), l = tone(c, 0.25);
  switch (k) {
    case 'paja': case 'ala': r(c, x, y - 3, w - 1, 3); r(l, x + 1, y - 3, 3, 1); r(kcol, x, y - 1, w - 1, 1); r(c, x - 3, y, w + 5, 1); r(d, x - 3, y + 1, w + 5, 1); if (k === 'paja') for (let i = 0; i < 5; i++) r(d, x - 2 + i * 3, y, 1, 1); break;
    case 'capucha': blk(c, x - 1, y - 2, w, 4); r(c, x - 2, y, 3, h); r(d, x - 1, y + 5, 3, h - 4); r(l, x, y - 2, 3, 1); break;
    case 'capuchon': r(c, x + 1, y - 5, 3, 2); r(c, x, y - 4, 5, 2); blk(c, x - 1, y - 3, w + 1, 5); r(c, x - 2, y, 4, h + 1); r(d, x, y + 3, 2, h - 2); r(l, x + 1, y - 3, 3, 1); r(GOLD, x + 1, y + 1, w - 2, 1); break;
    case 'gorro': r(c, x, y - 2, w - 1, 3); r(l, x + 1, y - 2, 3, 1); r(d, x - 1, y, w + 1, 1); break; case 'panuelo': r(c, x - 1, y - 1, w, 3); r(d, x - 1, y + 1, w, 1); r(c, x - 3, y + 1, 2, 3); break;
    case 'casco': case 'capacete': r(c, x, y - 2, w - 1, 3); r(l, x + 1, y - 2, 3, 1); r(d, x - 2, y + 1, w + 3, 1); if (k === 'casco') { r('#e8c86a', x + w - 3, y - 2, 2, 2); } break;
    case 'yelmo': blk(c, x - 1, y - 2, w + 1, 5); r(l, x + 1, y - 2, 3, 1); r(c, x - 1, y + 2, 3, h - 3); r(d, x + 1, y + 3, 1, h - 4); r(tone(c, -0.45), x + w - 3, y + 2, 1, 4); r(kcol, x, y - 5, 4, 3); r(tone(kcol, -0.3), x - 2, y - 4, 2, 4); break;
    case 'boina': r(c, x - 2, y - 2, w + 1, 3); r(l, x - 1, y - 2, 4, 1); r(d, x - 1, y, w, 1); r(kcol, x + w - 3, y - 3, 1, 2); break; case 'cofia': r(c, x - 1, y - 3, w, 4); r(tone(c, -0.14), x - 1, y, w, 1); r(tone(c, -0.12), x + 3, y - 3, 1, 3); break;
    case 'mitra': for (let i = 0; i < 5; i++) r(c, x + 3 - (i >> 1) - (i > 3 ? 1 : 0), y - 6 + i, 2 + i, 1); r(c, x, y - 1, w - 1, 2); r(GOLD, x, y + 1, w - 1, 1); r(GOLD, x + 3, y - 4, 1, 3); break;
    case 'peluca': r(c, x - 1, y - 2, w + 1, 3); r(c, x - 2, y, 4, h + 2); for (let i = 0; i < 5; i++) r(d, x - 2 + (i & 1), y + 1 + i * 2, 2, 1); r(d, x + 2, y, w - 3, 1); break;
    case 'birrete': r(c, x, y - 2, w - 1, 3); r(d, x - 2, y - 3, w + 3, 1); r(c, x - 1, y - 4, w + 1, 1); r(GOLD, x + w, y - 2, 1, 4); break; case 'laurel': r(c, x - 1, y + 1, w, 1); r(l, x, y, 1, 1); r(l, x + 2, y, 1, 1); r(l, x + 4, y, 1, 1); r(d, x - 2, y + 2, 2, 1); break; default:
  }
}
/** Persona: ropa y herramienta de su oficio, faja del color de su reino. Cuadros: 0 quieto, 1 paso abierto, 2 paso cerrado. */
const FOLK = ['humano', 'elfo', 'enano', 'orco'];
/** Piel y pelo de la hoja: [luz, medio, sombra] de cada especie. */
const SHEET = [[['#f0c39a', '#dba078', '#b0744f'], ['#9a6b42', '#754a30', '#4f3026']], [['#f7dabb', '#e6b996', '#bb8a68'], ['#f0dfa6', '#d6b86a', '#a18042']], [['#f2bf98', '#d9966f', '#a96649'], ['#c9803f', '#a4582b', '#713820']], [['#a9b870', '#84974f', '#5d6e3b'], ['#5b5158', '#403840', '#2c2630']]];
/** Cada aspecto cambia los tres tonos de piel y de pelo; el primero deja los de la hoja. */
const guise = (sp: number, look: number): [string, string][] => (look & 3 ? [SKIN, HAIR].flatMap((T, k) => { const c = T[sp][look & 3]; return SHEET[sp][k].map((o, i): [string, string] => [o, tone(c, [0.2, -0.05, -0.34][i])]); }) : []);
/** Cuerpo y ropa de la hoja, uno sobre otro. */
function dressed(sp: number, job: Job, sex: number, look: number, frame: number, kid: boolean, kc: string, soldier: boolean): HTMLCanvasElement | null {
  if (BODY[sp]) return null; const g = guise(sp, look), body = cut(`cuerpo_${FOLK[sp]}_${kid ? 'ninez' : sex ? 'hombre' : 'mujer'}`, frame, g); if (!body) return null;
  const [c, x] = canvas(body.width, body.height); x.drawImage(body, 0, 0); const own = soldier ? 'soldado' : slug(job), wear = kid ? null : cut(`ropa_${own}_${FOLK[sp]}`, frame, [...g, ...realm(kc)]); if (wear) x.drawImage(wear, 0, 0); return fine(trim(c));
}
/** Recorta dejando el eje del cuerpo en el medio, aunque la cola o las alas pesen de un lado. */
function centred(c: HTMLCanvasElement, mid: number): HTMLCanvasElement {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let m = 1, top = c.height, end = 0; for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 20) { m = Math.max(m, Math.abs(i - mid) + 1); top = Math.min(top, j); end = j; }
  const [o, x] = canvas(m * 2, end - top + 1); x.drawImage(c, m - mid, -top); return o;
}
export function personSprite(sp: number, job: Job, sex: number, look: number, frame: number, kid: boolean, kcolor: string, soldier: boolean, suit = 0, helm = false): HTMLCanvasElement {
  return memo(`p${sp}|${job}|${sex}|${look & 3}|${frame}|${kid ? 1 : 0}|${kcolor}|${soldier ? 1 : 0}|${suit}|${helm ? 1 : 0}`, () => {
    // Con armadura propia de su cultura, la coraza y el casco se pintan sobre el cuerpo desnudo de uniforme.
    const S = SUITS[suit], put = (c: HTMLCanvasElement) => (suit && S ? armoured(c, S.look, S.cls, muted(kcolor, 0.3), helm || S.cls > 1) : c);
    const own = dressed(sp, suit ? 'ninguno' : job, sex, look, frame, kid, kcolor, soldier && !suit); if (own) return suit ? fine(put(own)) : own;
    const [X, F] = frameOf(sp), [c, x] = canvas(X * 2, F), B = BODY[sp]; if (B) { figure(x, sp, suit ? 'ninguno' : job, sex, look, frame, kid, kcolor, soldier && !suit, suit && S ? S.look : undefined, S?.cls ?? 0, !!suit && (helm || (S?.cls ?? 0) > 1)); return fine(centred(outline(c, 0.7), X + 1), FINE); }
    figure(x, sp, suit ? 'ninguno' : job, sex, look, frame, kid, kcolor, soldier && !suit); return fine(trim(put(outline(c, 0.7))), FINE * 0.88);
  });
}
/** ¿Se dibuja con cuerpo de niñez? */
export const small = (sp: number, age: number): boolean => age < childAge(sp);
