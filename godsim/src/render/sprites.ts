import type { Job } from '../sim/state';
import type { BuildingType } from '../sim/state';

/** Todo el arte es propio y se dibuja por código: mapas de texto y rectángulos sobre lienzos diminutos. */
type Pal = Record<string, string>;
const cache = new Map<string, HTMLCanvasElement>();
function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; }
function paint(rows: string[], pal: Pal): HTMLCanvasElement {
  const [c, x] = canvas(Math.max(...rows.map((r) => r.length)), rows.length);
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const k = pal[r[i]]; if (k) { x.fillStyle = k; x.fillRect(i, j, 1, 1); } } });
  return c;
}
const memo = (k: string, f: () => HTMLCanvasElement) => { let c = cache.get(k); if (!c) cache.set(k, (c = f())); return c; };

export const JOBCOL: Record<Job, string> = { ninguno: '#b9ad97', agricultor: '#c9973a', pastor: '#a9b98a', cazador: '#5d7a3a', pescador: '#3f8f9c', leñador: '#7d5a2f', minero: '#6e7683', herrero: '#4c4a55', carpintero: '#b98448', 'albañil': '#d17b45', artesano: '#b3568a', comerciante: '#8d4fa8', 'médico': '#e9f1ee', cocinero: '#f2dcb8', gobernante: '#8f2f52', guardia: '#56648a', soldado: '#a33a3a', sacerdote: '#f0ead8', investigador: '#3f6fb0', juez: '#3a3440', funcionario: '#7c8f3e' };
const SKIN = [['#f0c8a0', '#d29b6c', '#8d5a3b', '#e3b088'], ['#f7dfc6', '#e9cfae', '#d9b896', '#f0d4bb'], ['#e2b08c', '#d59a75', '#c68a68', '#e8bd9d'], ['#7fa650', '#6a9446', '#8db25c', '#5e8540']];
const HAIR = [['#4a2f1b', '#7a4a22', '#2b2320', '#b98a3c'], ['#e8d9a0', '#c9b27a', '#8c5a34', '#dfe5ea'], ['#a5532a', '#5e4636', '#8a8580', '#c77f3a'], ['#241f1f', '#3a2c26', '#241f1f', '#4c1f1f']];

const BODY: Record<number, [string[], string[]]> = {
  0: [['.hhh.', '.hsh.', '.sss.', 'ccccc', 'sccts', '.ccc.', '.p.p.'], ['.hhh.', '.hsh.', '.sss.', 'ccccc', 'sccts', '.ccc.', '..pp.']],
  1: [['.hhh.', 'shshs', '.sss.', '.ccc.', 'scccs', '.ctc.', '.ccc.', '.p.p.'], ['.hhh.', 'shshs', '.sss.', '.ccc.', 'scccs', '.ctc.', '.ccc.', '..pp.']],
  2: [['.hhh.', 'hsssh', 'hhhhh', 'chhhc', 'sctcs', 'pp.pp'], ['.hhh.', 'hsssh', 'hhhhh', 'chhhc', 'sctcs', '.ppp.']],
  3: [['.hhh..', 'ssess.', 'swsws.', 'cccccc', 'scctcs', '.cccc.', '.p..p.'], ['.hhh..', 'ssess.', 'swsws.', 'cccccc', 'scctcs', '.cccc.', '..pp..']],
};
const KID = [['.h.', 'sss', 'ccc', 'p.p'], ['.h.', 'sss', 'ccc', '.p.']];

/** Persona: ropa según oficio, franja (`t`) con el color de su reino. */
export function personSprite(sp: number, job: Job, sex: number, look: number, frame: number, kid: boolean, kcolor: string, soldier: boolean): HTMLCanvasElement {
  return memo(`p${sp}|${job}|${sex}|${look & 3}|${frame}|${kid ? 1 : 0}|${kcolor}|${soldier ? 1 : 0}`, () => {
    const pal: Pal = { h: HAIR[sp][look & 3], s: SKIN[sp][look & 3], e: '#301c1c', w: '#fff6dc', c: soldier ? kcolor : kid ? '#cdbf9f' : JOBCOL[job], t: soldier ? '#e6e9ee' : kcolor, p: '#3d3230' };
    if (kid) return paint(KID[frame], pal);
    const rows = [...BODY[sp][frame]];
    if (sex === 0 && sp !== 2) rows[1] = rows[1].replace(/^[.s]/, 'h').replace(/[.s](\.?)$/, 'h$1');
    if (soldier && sp !== 2) rows[0] = rows[0].replace(/h/g, 'w');
    return paint(rows, { ...pal, w: soldier && sp !== 3 ? '#aab2be' : pal.w });
  });
}

const A: Record<number, [string[], string[], Pal]> = {
  0: [['.b..', '.bb.', 'bbbw', 'b..b'], ['b...', '.bb.', 'bbbw', '.bb.'], { b: '#a88a6a', w: '#f4efe6' }],
  1: [['.....t.t', '.....ttt', '......be', 'wbbbbbb.', '.bbbbb..', '.b...b..', '.d...d..'], ['.....t.t', '.....ttt', '......be', 'wbbbbbb.', '.bbbbb..', '..b.b...', '..d.d...'], { b: '#a5683a', t: '#5e4128', e: '#2a1a12', w: '#efe3d0', d: '#5e3a22' }],
  2: [['.www.d', 'wwwwwd', 'wwwww.', '.d..d.'], ['.www.d', 'wwwwwd', 'wwwww.', '..dd..'], { w: '#f1ece0', d: '#3a3330' }],
  3: [['......h.h', '.bbbbbbbb', 'bbbbbbbbe', 'bbbbbbb..', '.b.b.b.b.'], ['......h.h', '.bbbbbbbb', 'bbbbbbbbe', 'bbbbbbb..', '..bb.bb..'], { b: '#5b3b2a', h: '#e9dfc8', e: '#d9c5a4' }],
  4: [['......mb.', '......mbb', 'mbbbbbb..', 'm.bbbbb..', '..b...b..', '..d...d..'], ['......mb.', '......mbb', 'mbbbbbb..', 'm.bbbbb..', '...b.b...', '...d.d...'], { b: '#8a5530', m: '#2d1d14', d: '#2d1d14' }],
  5: [['.mmmm..', 'bbbbbbe', 'bbbbbw.', '.b..b..'], ['.mmmm..', 'bbbbbbe', 'bbbbbw.', '..bb...'], { b: '#5a463b', m: '#2f2521', e: '#c98d7a', w: '#fff' }],
  6: [['.....g.', 'g...ggg', '.ggggg.', '.ggwg..', '.g..g..'], ['.....g.', 'g...ggg', '.ggggg.', '.ggwg..', '..gg...'], { g: '#7c8490', w: '#d5d9de' }],
  7: [['..bbb.b.', '.bbbbbbb', 'bbbbbbbe', 'bbbbbb..', '.bb.bb..'], ['..bbb.b.', '.bbbbbbb', 'bbbbbbbe', 'bbbbbb..', '..bbb...'], { b: '#57392a', e: '#c49a74' }],
  8: [['......o.', 'o..ooooo', '.oodood.', '.ooooo..', '.o...o..'], ['......o.', 'o..ooooo', '.oodood.', '.ooooo..', '..o.o...'], { o: '#e0a03a', d: '#5a3a16' }],
  10: [['...r.', 'w..wo', 'wwww.', '.ww..', '.o.o.'], ['...r.', 'w..wo', 'wwww.', '.ww..', '..o..'], { w: '#f3e6cf', r: '#d8433b', o: '#e39a3a' }],
  9: [['...c...cc', '..ccc..c.', '.ccccccc.', '.cccccc..', '.c....c..', '.c....c..'], ['...c...cc', '..ccc..c.', '.ccccccc.', '.cccccc..', '..c..c...', '..c..c...'], { c: '#cfa468' }],
};
export const animalSprite = (sp: number, frame: number) => memo(`a${sp}|${frame}`, () => paint(A[sp][frame ? 1 : 0], A[sp][2]));

const ROOF = [['#b5523b', '#96402e'], ['#4f8f5b', '#3d7549'], ['#6c7686', '#555e6c'], ['#7a4b2a', '#5f381d']];
const WALL = [['#e5d3ad', '#c9b48a'], ['#d9d6bd', '#b8b596'], ['#a8a29a', '#89837c'], ['#9b7a55', '#7c5f40']];

/** Edificio de 10x13 (ancla abajo-centro). Tejado y muros cambian con la especie; el tamaño, con el nivel. */
export function buildingSprite(type: BuildingType, lvl: number, sp: number, color: string, stage: number): HTMLCanvasElement {
  return memo(`b${type}|${lvl}|${sp}|${color}|${stage}`, () => {
    const [c, x] = canvas(12, 15), r = (f: string, a: number, b: number, w: number, h: number) => { x.fillStyle = f; x.fillRect(a, b, w, h); };
    const [rf, rd] = ROOF[sp], [wl, wd] = WALL[sp], win = '#ffd977', door = '#4a3222';
    if (stage < 1 && lvl === 0) { // Obra: cimientos y andamio según avance.
      r('#8d7a5c', 1, 13, 10, 2); r('#b08a55', 1, 13 - Math.round(stage * 7), 1, 2 + Math.round(stage * 7)); r('#b08a55', 10, 13 - Math.round(stage * 7), 1, 2 + Math.round(stage * 7)); r('#c9a36a', 1, 13 - Math.round(stage * 7), 10, 1); if (stage > 0.4) r(wl, 3, 10, 6, 4); return c;
    }
    const gable = (y: number, w: number, h: number) => { for (let k = 0; k < h; k++) { const g = Math.max(2, w - (h - 1 - k) * 2); r(k === h - 1 ? rd : rf, 6 - g / 2, y + k, g, 1); } };
    switch (type) {
      case 'casa':
        if (lvl <= 1) { r(wl, 2, 10, 8, 4); r(wd, 2, 13, 8, 1); gable(6, 10, 4); r(door, 5, 11, 2, 3); r(win, 8, 11, 1, 1); }
        else if (lvl === 2) { r(wl, 1, 9, 10, 5); r(wd, 1, 13, 10, 1); gable(4, 12, 5); r(door, 3, 11, 2, 3); r(win, 7, 10, 2, 2); r(wd, 9, 3, 1, 3); }
        else { r(wl, 1, 6, 10, 8); r(wd, 1, 9, 10, 1); r(wd, 1, 13, 10, 1); gable(1, 12, 5); r(door, 5, 11, 2, 3); r(win, 2, 7, 2, 2); r(win, 8, 7, 2, 2); r(win, 2, 11, 1, 1); r(win, 9, 11, 1, 1); }
        break;
      case 'almacen': r('#a87c4a', 0, 8, 12, 6); r('#8a6338', 0, 10, 12, 1); r('#8a6338', 0, 13, 12, 1); gable(4, 12, 4); r(door, 4, 10, 4, 4); r('#a87c4a', 5, 10, 1, 4); break;
      case 'pozo': r('#9aa0a8', 2, 11, 8, 3); r('#4aa3c4', 3, 11, 6, 1); r('#7a5a35', 2, 6, 1, 5); r('#7a5a35', 9, 6, 1, 5); r(rf, 1, 5, 10, 2); break;
      case 'herreria': r('#6b6570', 1, 8, 10, 6); r('#57525c', 1, 13, 10, 1); r('#3f3b45', 0, 6, 12, 2); r('#57525c', 8, 1, 3, 5); r('#ff8c32', 3, 10, 3, 3); r('#ffd05a', 4, 11, 1, 2); break;
      case 'templo': r('#efe7d2', 1, 6, 10, 8); r('#cdbf9d', 1, 13, 10, 1); for (const k of [2, 5, 8]) r('#cfc3a5', k, 7, 1, 6); r(color, 0, 5, 12, 1); r('#efe7d2', 3, 3, 6, 2); r('#f4c542', 5, 0, 2, 3); r(door, 5, 10, 2, 4); break;
      case 'mercado': r('#c9a36a', 1, 10, 10, 4); for (let k = 0; k < 6; k++) r(k % 2 ? '#f6efdf' : color, k * 2, 6, 2, 3); r('#e4572e', 2, 11, 2, 1); r('#9bc53d', 5, 11, 2, 1); r('#f2c14e', 8, 11, 2, 1); r('#8a6338', 0, 9, 1, 5); r('#8a6338', 11, 9, 1, 5); break;
      case 'biblioteca': r(wl, 0, 6, 12, 8); r(wd, 0, 13, 12, 1); r('#3f6fb0', 0, 4, 12, 2); r('#5f8fd0', 2, 3, 8, 1); r(win, 2, 8, 2, 3); r(win, 8, 8, 2, 3); r(door, 5, 10, 2, 4); break;
      case 'cuartel': r('#8d8f96', 0, 6, 12, 8); r('#6f7178', 0, 13, 12, 1); for (const k of [0, 3, 6, 9]) r('#8d8f96', k, 4, 2, 2); r(door, 4, 10, 4, 4); r(color, 9, 0, 3, 3); r('#5e4128', 8, 0, 1, 6); break;
      case 'puerto': r('#8a6338', 0, 11, 12, 2); r('#6e4d2a', 1, 13, 1, 2); r('#6e4d2a', 10, 13, 1, 2); r('#a87c4a', 1, 7, 5, 4); r(rf, 0, 5, 7, 2); r('#5e4128', 9, 3, 1, 8); r('#f6efdf', 10, 4, 2, 4); break;
      case 'corral': r('#9c7a4c', 0, 9, 12, 1); r('#9c7a4c', 0, 12, 12, 1); for (const k of [0, 4, 7, 11]) r('#7a5a35', k, 8, 1, 6); r('#e6cf7c', 5, 10, 2, 2); break;
      case 'muralla': r('#a49e95', 1, 3, 10, 11); r('#857f77', 1, 12, 10, 2); for (const k of [1, 5, 9]) r('#a49e95', k, 1, 2, 2); r('#4a3b30', 4, 9, 4, 5); r(color, 5, 4, 2, 3); break;
      case 'granero': r('#c98a4b', 1, 7, 10, 7); r('#a86f38', 1, 13, 10, 1); r('#a86f38', 3, 7, 1, 7); r('#a86f38', 8, 7, 1, 7); gable(2, 12, 5); r('#f0cf6a', 5, 5, 2, 2); r(door, 4, 10, 4, 4); r('#f0cf6a', 5, 12, 2, 2); break;
      case 'deposito': r('#9b8560', 0, 12, 12, 2); r('#7a5a35', 0, 5, 1, 9); r('#7a5a35', 11, 5, 1, 9); r('#a87c4a', 0, 4, 12, 2); r('#8a6338', 0, 6, 12, 1); break;
      case 'armeria': r('#7f828c', 1, 6, 10, 8); r('#62656e', 1, 13, 10, 1); r('#4d5059', 0, 4, 12, 2); r(door, 5, 10, 2, 4); r('#dfe5ec', 2, 7, 1, 5); r('#dfe5ec', 1, 8, 3, 1); r(color, 8, 8, 2, 3); break;
      case 'establo': r('#94683c', 0, 7, 12, 7); r('#744e2b', 0, 13, 12, 1); gable(3, 12, 4); r('#3a2b20', 1, 9, 4, 5); r('#3a2b20', 7, 9, 4, 5); r('#744e2b', 1, 11, 4, 1); r('#744e2b', 7, 11, 4, 1); r('#e6cf7c', 2, 13, 2, 1); break;
      case 'granja': r(wl, 0, 9, 7, 5); r(wd, 0, 13, 7, 1); r(rf, 0, 6, 7, 2); r(rd, 0, 8, 7, 1); r(door, 2, 11, 2, 3); r('#d9b64e', 8, 10, 4, 4); r('#ecd27a', 9, 9, 2, 1); r('#b8923a', 8, 13, 4, 1); break;
      case 'aserradero': r('#a87c4a', 0, 5, 12, 2); r('#7a5a35', 0, 7, 1, 7); r('#7a5a35', 11, 7, 1, 7); r('#8f5f34', 2, 11, 9, 2); r('#d2a56a', 10, 11, 1, 2); r('#cfd6df', 5, 8, 3, 3); r('#8b93a0', 6, 9, 1, 1); r('#d2a56a', 1, 13, 5, 1); break;
      case 'horno': r('#b0694a', 2, 7, 8, 7); r('#8d5038', 1, 11, 10, 3); r('#8d5038', 4, 3, 4, 4); r('#3a2420', 4, 10, 4, 4); r('#ff8c32', 4, 12, 4, 2); r('#ffd05a', 5, 12, 2, 1); break;
      case 'taller': r(wl, 0, 7, 12, 7); r(wd, 0, 13, 12, 1); r('#b3568a', 0, 5, 12, 2); r(win, 2, 9, 3, 2); r(door, 8, 10, 2, 4); r('#f4efe2', 5, 11, 2, 2); break;
      case 'molino': r('#e8dfcc', 3, 6, 6, 8); r('#c7bba2', 3, 13, 6, 1); r(rf, 3, 4, 6, 2); r(door, 5, 11, 2, 3); break;
      case 'taberna': r('#b78a55', 0, 7, 12, 7); r('#8a6338', 0, 13, 12, 1); r('#8a6338', 0, 10, 12, 1); gable(3, 12, 4); r(door, 5, 10, 2, 4); r(win, 2, 8, 2, 2); r(win, 8, 8, 2, 2); r('#f2c14e', 10, 11, 2, 2); break;
      case 'hospital': r('#eef1ee', 0, 5, 12, 9); r('#cdd4cf', 0, 13, 12, 1); r('#8fa9a4', 0, 3, 12, 2); r('#d8433b', 5, 6, 2, 4); r('#d8433b', 4, 7, 4, 2); r(door, 5, 11, 2, 3); r(win, 1, 7, 2, 2); r(win, 9, 7, 2, 2); break;
      case 'ayuntamiento': r('#dfcfab', 0, 6, 12, 8); r('#bda97f', 0, 13, 12, 1); r(rf, 0, 4, 12, 2); r('#dfcfab', 4, 1, 4, 4); r(color, 4, 0, 4, 1); r('#4a3222', 5, 2, 2, 2); r(door, 5, 10, 2, 4); r(win, 2, 8, 1, 3); r(win, 9, 8, 1, 3); break;
      case 'torre': r('#a49e95', 3, 3, 6, 11); r('#857f77', 3, 13, 6, 1); r('#a49e95', 2, 1, 2, 3); r('#a49e95', 5, 1, 2, 3); r('#a49e95', 8, 1, 2, 3); r('#4a3b30', 5, 6, 2, 2); r(door, 5, 11, 2, 3); r(color, 5, 0, 2, 1); break;
      case 'campamento': r('#e2d3ae', 3, 8, 6, 1); r('#e2d3ae', 2, 9, 8, 2); r('#c9b78c', 1, 11, 10, 3); r('#4a3222', 5, 11, 2, 3); r(color, 5, 4, 3, 2); r('#5e4128', 5, 4, 1, 5); break;
      case 'tribunal': r('#d9d2c3', 0, 6, 12, 8); r('#a79f8f', 0, 13, 12, 1); r('#efe9dc', 0, 4, 12, 2); r('#efe9dc', 2, 2, 8, 2); r('#efe9dc', 5, 1, 2, 1); for (const k of [1, 4, 7, 10]) r('#efe9dc', k, 6, 1, 7); r(door, 5, 9, 2, 5); r(color, 5, 3, 2, 1); break;
      case 'carcel': r('#6d6f76', 0, 4, 12, 10); r('#54565d', 0, 13, 12, 1); for (const k of [0, 3, 6, 9]) r('#6d6f76', k, 2, 2, 2); r('#23252b', 2, 7, 3, 3); r('#23252b', 7, 7, 3, 3); for (const k of [3, 8]) r('#9b9da4', k, 7, 1, 3); r(door, 5, 11, 2, 3); break;
      case 'tesoreria': r('#c9b487', 0, 5, 12, 9); r('#a18d63', 0, 13, 12, 1); r(rf, 0, 3, 12, 2); r('#f4c542', 5, 6, 2, 2); r('#5e4128', 4, 9, 4, 5); r('#f4c542', 5, 11, 1, 1); r(color, 1, 7, 2, 2); r(color, 9, 7, 2, 2); break;
      case 'palacio': r('#e9dcc0', 0, 5, 12, 9); r('#c7b48c', 0, 13, 12, 1); r('#e9dcc0', 0, 2, 3, 3); r('#e9dcc0', 9, 2, 3, 3); r(color, 0, 1, 3, 1); r(color, 9, 1, 3, 1); r('#f4c542', 4, 3, 4, 2); r('#f4c542', 5, 1, 2, 2); r(win, 2, 7, 1, 2); r(win, 9, 7, 1, 2); r(door, 5, 9, 2, 5); break;
    }
    if (stage < 1) { r('#c9a36a', 0, 7, 1, 7); r('#c9a36a', 11, 7, 1, 7); r('#c9a36a', 0, 9, 12, 1); }
    return c;
  });
}
export const bannerSprite = (color: string) => memo('n' + color, () => paint(['.k....', '.ktttt', '.ktttt', '.kttt.', '.k....', '.k....', '.k....', 'ggggg.', '.ggg..'], { k: '#4a3222', t: color, g: '#8d877e' }));
export const boatSprite = (color: string) => memo('v' + color, () => paint(['....k....', '...tkww..', '..ttkwww.', '....k....', 'bbbbbbbbb', '.ddddddd.'], { k: '#4a3222', t: color, w: '#f6efdf', b: '#8a6338', d: '#6e4d2a' }));

/** Árboles 8x14: [especie de bioma][variante]. Se estampan en el lienzo del terreno. */
export const TREES: Record<string, { rows: string[]; pal: Pal }> = {
  oak: { rows: ['..lgg...', '.lgggg..', 'lggggdg.', 'ggggggd.', 'gggdggd.', '.gggdd..', '...kk...', '...kk...'], pal: { l: '#7fb554', g: '#4f8a3c', d: '#3b6e31', k: '#5e4128' } },
  oakA: { rows: ['..lgg...', '.lgggg..', 'lggggdg.', 'ggggggd.', 'gggdggd.', '.gggdd..', '...kk...', '...kk...'], pal: { l: '#e8b04a', g: '#cf7a30', d: '#a9562a', k: '#5e4128' } },
  oakW: { rows: ['..k...k.', 'k..k.k..', '.k.kk...', '..kkk.k.', '...kkk..', '...kk...', '...kk...', '...kk...'], pal: { k: '#6b5240' } },
  pine: { rows: ['...d....', '...gd...', '..lgg...', '..lggd..', '..ggg...', '.lgggd..', '.lggggd.', 'lggggdd.', '...kk...'], pal: { l: '#5f9a70', g: '#37704f', d: '#28563d', k: '#4f3825' } },
  pineW: { rows: ['...w....', '...ww...', '..wgg...', '..wwgd..', '..ggg...', '.wwggd..', '.wggggd.', 'wwgggdd.', '...kk...'], pal: { w: '#eef4f6', g: '#4b7d66', d: '#335c48', k: '#4f3825' } },
  palm: { rows: ['.gg.gg..', 'glgglgg.', 'g.gkg.g.', '..gk.g..', '...k....', '...kk...', '....k...', '....k...'], pal: { g: '#3f9a4b', l: '#6fc265', k: '#8a6338' } },
  jung: { rows: ['..lggg..', '.lgggdg.', 'lggdgggd', 'gggggdgd', 'gdggggdd', '.dggddd.', '..gkkd..', '...kk...', '...kk...', '..kkkk..'], pal: { l: '#5fbf5a', g: '#2d7d3c', d: '#1f5f30', k: '#5e4128' } },
  acacia: { rows: ['.lgggg..', 'lgggggd.', '.ggggd..', '...k.k..', '...kk...', '...k....', '...k....'], pal: { l: '#a9b84e', g: '#7f9440', d: '#647634', k: '#6b4c2d' } },
  dead: { rows: ['..k.k...', '..kkk.k.', '...kkk..', '...kk...', '...k....', '...k....'], pal: { k: '#6d6248' } },
};
