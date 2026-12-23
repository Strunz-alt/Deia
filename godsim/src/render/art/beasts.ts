import { inked, memo, type Pal } from './base';

/** [cuerpo, patas en tres cuadros, paleta]. Mayúsculas y letras oscuras son la sombra del vientre. */
const A: Record<number, [string[], string[], Pal]> = {
  0: [['...b.b.', '...b.b.', '...bbb.', '.bbbbeb', 'wbbbbbb', '.BBBBB.'], ['.bb..b.', 'bb...bb', '..bbb..'], { b: '#c09a72', B: '#a07c58', w: '#fff8ee', e: '#2a1a20' }],
  1: [['.......t.t.t', '.......ttttt', '........tt..', '.......bbbb.', 'w......bbebb', '.bbbbbbbbbbn', 'bbsbbsbbb...', 'bbbbbbbbb...', '.BBwwwBB....'], ['.B.B..B.B...', 'B..B...B.B..', '..BB..BB....'], { b: '#c07a42', B: '#935a30', t: '#7a5836', s: '#e6b98a', w: '#fff0da', e: '#2a1a12', n: '#4a2b1c' }],
  2: [['...www...', '.wwwwwwdd', 'wwwwwwddd', 'wwwwwwded', 'wwwwwwwd.', '.WWWWWW..'], ['..d..d...', '.d....d..', '...dd....'], { w: '#fbf7ec', W: '#d8d2c4', d: '#4a4048', e: '#f4efe6' }],
  3: [['.......mmm...', '...bbbmmmmm.h', '.bbbbmmmmmmhh', 'bbbbbmmmmmmm.', 'bbbbbmmmmmem.', 'bbbbbbmmmmmmm', '.BBBBBmmmmm..', '.BBBBBBmmm...'], ['.B..B..B..B..', 'B...B...B..B.', '..BB....BB...'], { b: '#8a5a3a', B: '#6a4229', m: '#4f3222', h: '#f0e6cf', e: '#f4d9b0' }],
  4: [['.........mb..', '........mbbb.', '........mbebb', 'm......mmbbbn', 'mbbbbbbbmbb..', 'mbbbbbbbbbb..', 'mbbbbbbbbb...', '.BBBBBBBB....'], ['.b.b...b.b...', 'b..b....b..b.', '..bb..bb.....'], { b: '#a9683a', B: '#80492a', m: '#3a251b', e: '#20130f', n: '#5e3a22' }],
  5: [['..mmmmm...', '.mbbbbbbb.', 'mbbbbbbebb', 'bbbbbbbbbn', '.BBBBBBw..'], ['.b.b.b.b..', 'b..b..b.b.', '..bb.bb...'], { b: '#77594a', B: '#574036', m: '#3a2c27', n: '#e09a88', w: '#fff', e: '#1c1014' }],
  6: [['.......g.g.', 'g......ggg.', 'gg....ggegg', '.gggggggggn', '..ggggggww.', '..GGwwGG...'], ['..g.g.g.g..', '.g..g..g.g.', '...gg.gg...'], { g: '#8f98a6', G: '#6c7482', w: '#eef1f4', e: '#ffd447', n: '#22222a' }],
  7: [['.........b.b.', '...bbbb.bbbb.', '.bbbbbbbbbebb', 'bbbbbbbbbbbbn', 'bbbbbbbbbbss.', 'bbbbbbbbbb...', '.BBBBBBBB....'], ['.bb.bb.bb....', 'bb..bb...bb..', '..bbb.bbb....'], { b: '#7d5238', B: '#5e3b28', s: '#b58a66', e: '#1a0f0c', n: '#1a0f0c' }],
  8: [['........o.o.', 'o.......oooo', 'o......ooeoo', '.ooodooooooo', '.odoodoooww.', '..oooodoo...', '..OOwwOO....'], ['..o.o.o.o...', '.o..o..o.o..', '...oo.oo....'], { o: '#f0ac40', O: '#c98528', d: '#7a4a1c', w: '#fff2d8', e: '#21140c' }],
  9: [['...........cc.', '....cc....cecc', '...cccc...cccn', '..cccccc..cc..', '.cccccccccc...', 'ccccccccccc...', 'cCCCCCCCCc....'], ['.c.c...c.c....', 'c..c....c.c...', '..cc...cc.....', ], { c: '#dcb478', C: '#b58c54', e: '#20130f', n: '#8a6238' }],
  10: [['....r.', '....rr', 'w..wwe', 'ww.wwo', 'wwwwr.', '.WWW..'], ['..oo..', '.o..o.', '..o...'], { w: '#fff6e4', W: '#dccfb6', r: '#e0463a', o: '#f0a53a', e: '#2a1a20' }],
};
export const animalSprite = (sp: number, frame: number) => memo(`a${sp}|${frame}`, () => inked([...A[sp][0], A[sp][1][frame], ...(sp === 4 || sp === 9 || sp === 1 ? [A[sp][1][frame]] : [])], A[sp][2]));
