import { cut } from './atlas';
import type { Lair } from '../../sim/state';
import { inked, memo } from './base';

/** Guaridas del mapa. Cada clase tiene su silueta; las que quedaron solas se ven apagadas. */
type Art = [string[], Record<string, string>];
const ROCK = { s: '#9b8a86', S: '#7a6a70', l: '#c2b0a4', k: '#1f1626', b: '#efe4c8' };
const A: Record<Lair['kind'], Art> = {
  cueva: [['.....lls......', '...lllsssS....', '..llsssssSS...', '.llsskkkkssS..', '.lsskkkkkksSS.', 'llsskkkkkkssSS', 'lssskkkkkkssSS', 'sbs.kkkkkk.sbS'], ROCK],
  nido: [['...w.....w....', '..ww.oo..ww...', '.tttoooootttt.', 'tTttttttttTtTt', '.TtTtTtTtTtTT.', '..tTTtTTtTTt..', '....tT..Tt....'], { t: '#b98a52', T: '#7f5a34', o: '#f6ead0', w: '#d9b071' }],
  cripta: [['......y.......', '.....yyy......', '......y.......', '...llllllll...', '..lssssssssS..', '.lssskkkkssSS.', '.lssskkkkssSS.', '.lssskkkkssSS.', 'lllllllllllSSS'], { ...ROCK, y: '#d9e2c4' }],
  ruina: [['.ll........l..', '.ls...ll...ls.', '.ls...ls...ls.', '.lsllllslllls.', '.lsskkssskkss.', '.lsskkssskksS.', 'lllsllSlllsSSS'], { ...ROCK, l: '#d8c9a6', s: '#b3a283', S: '#8a7a66' }],
  torre: [['...v..v..v....', '...vvvvvvv....', '....ssSSs.....', '....sggSs.....', '....sggSs.....', '....ssSSs.....', '....lsSSs.....', '....lskkS.....', '...llskkSS....', '..lllskkSSS...'], { s: '#6d6080', S: '#4d4262', l: '#8a7ba0', v: '#3b3150', g: '#7dffb4', k: '#1a1226' }],
  laberinto: [['llllllllllllll', 'lSSSSSSlSSSSSl', 'lSlllllSlllSlS', 'lSlSSSSSSSlSlS', 'lSlSlllllSlSlS', 'lSSSlSkkSSlSSS', 'llllllkkllllSS', '......kk......'], { l: '#d9b98a', S: '#a27c58', k: '#24180f' }],
  fosa: [['...aaaaaaaa...', '.aabbbbbbbbaa.', 'aabbccccccbbaa', 'abbccddddccbba', 'aabbccccccbbaa', '.aabbbbbbbbaa.', '...aaaaaaaa...'], { a: '#9fdcee', b: '#3f86b8', c: '#234f86', d: '#101f44' }],
  campamento: [['..r.......r...', '..rr..k...rr..', '..k..www..k...', '..k.wwkww.k...', '..kwwwkwwwk...', '...wwkkkww....', '.o.wwkkkww.o..', 'kokttttttt.ok.'], { r: '#d2432f', w: '#c9a678', k: '#4a3222', t: '#8a5f3c', o: '#ff9a2e' }],
};
export const lairSprite = (kind: Lair['kind'], live: boolean) => cut('guarida_' + kind, live ? 0 : 1) ?? memo(`lair${kind}${live}`, () => { const [r, p] = A[kind]; return inked(r, live ? p : Object.fromEntries(Object.entries(p).map(([k, v]) => [k, dim(v)]))); });
/** Tono apagado de un lugar vacío. */
const dim = (c: string): string => { const n = parseInt(c.slice(1), 16), g = [n >> 16, (n >> 8) & 255, n & 255], m = (g[0] + g[1] + g[2]) / 3; return '#' + g.map((v) => Math.round(v * 0.45 + m * 0.45 + 14).toString(16).padStart(2, '0')).join(''); };
