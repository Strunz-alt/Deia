import { inked, memo, type Pal } from './base';

/** Dos cuadros por criatura: [alas o paso en alto, abajo, paleta, escala]. Todas miran a la derecha. */
const A: Record<string, [string[], string[], Pal, number]> = {
  dragon: [[
    '......ww..............', '.....wwww.........h.h.', '....wwwwww........rrr.', '...wwvwwvww......rrerr', '..wwvwwwvwww.....rrrrn', '..wvwwwvwwww....rrrtt.', '..w..wwvwwww...rrr....', 't......wwwwrrrrrrr....', 'tr.....rrrrrrrrrr.....', '.rr..rrrrrrrryyr......', '..rrrrrrrrryyyr.......', '...RRRRRRRyyyR........', '.....rr.R..rr.R.......', '.....kk.k..kk.k.......'], [
    '..................h.h.', '..................rrr.', '.................rrerr', '.................rrrrn', '................rrrtt.', '...............rrr....', 't......rrrrrrrrrrr....', 'tr...rrwwwwwrrrrr.....', '.rr.rrwwvwwwwryyr.....', '..rrrwwvwwvwwyyyr.....', '...RRwvwwwvwwyyR......', '....wwvwwwvww.........', '....ww..ww.ww.R.......', '....w...w...w.k.......'],
    { r: '#d8392f', R: '#9c2430', w: '#8f2438', v: '#c4485a', y: '#f5c15a', h: '#f4e6c8', t: '#6d1d2a', e: '#ffe94a', n: '#5a1420', k: '#f0e2c4' }, 1.35],
  gigante: [[
    '....hhhhh...', '...hhhhhhh..', '...hsssess..', '...ssssssn..', '...bbbbbb...', '..cccbbccc..', '.sccccccccs.', 'ss.cccccc.ss', 'ss.cfffcc.ss', 's..ccccccc.s', '...dddddd..m', '...dd..ddd.m', '...ss...ss.m', '..kkk..kkk.m'], [
    '....hhhhh...', '...hhhhhhh..', '...hsssess..', '...ssssssn..', '...bbbbbb..m', '..cccbbccc.m', '.sccccccccsm', '.s.cccccc.sm', '.s.cfffcc.s.', '.s.ccccccc..', '...dddddd...', '...dddddd...', '....ssss....', '...kkkkkk...'],
    { h: '#8c5a30', s: '#e2a981', n: '#c98a63', b: '#a86c3a', c: '#7a8a5a', f: '#f0d27a', d: '#5d4a3a', k: '#4a3626', e: '#1c1014', m: '#6a4a2c' }, 1.75],
  hidra: [[
    '.gg....gg...gg..', 'geg...geg..geg..', 'ggn...ggn..ggn..', '.gg...gg...gg...', '.ggg..gg..ggg...', '..gg.ggg.ggg....', '...ggggggggg....', '.gggggggggggg...', 'ggglgglggggGG...', 'gGlllllllGGG....', 'g.GG.GG..GG.....', '..kk.kk..kk.....'], [
    '......gg........', '.gg..geg....gg..', 'geg..ggn...geg..', 'ggn..gg....ggn..', '.ggg.gg...ggg...', '..gg.ggg.ggg....', '...ggggggggg....', '.gggggggggggg...', 'ggglgglggggGG...', 'gGlllllllGGG....', '.g.GG..GG.GG....', '...kk..kk.kk....'],
    { g: '#3fa36a', G: '#2a7450', l: '#c6e27a', e: '#ffdb3a', n: '#e2483a', k: '#1f5a3e' }, 1.35],
  trol: [[
    '...ggg...', '..ggegg..', '..gggwg..', '.ggggggg.', 'gggllggg.', 'gg.lll.gg', 'gg.bbb.gg', '...bbb..m', '..gg.gg.m', '..kk.kk.m'], [
    '...ggg...', '..ggegg..', '..gggwg.m', '.gggggggm', 'gggllgggm', 'gg.lll.g.', '.g.bbb...', '...bbb...', '...ggg...', '..kkkk...'],
    { g: '#6f9a7c', G: '#4d7560', l: '#9cc0a0', b: '#7a4e33', e: '#ff5a3a', w: '#fff6dc', k: '#4d7560', m: '#7a5434' }, 1.35],
  trasgo: [[
    '........', 'g.ggg.g.', '.ggegg..', '..gggn..', '..rrr..m', '.grrrg.m', '..rrr...', '..g.g...'], [
    '........', '........', 'g.ggg.g.', '.ggegg.m', '..gggn.m', '..rrrgm.', '.grrr...', '..ggg...'],
    { g: '#8cbf3f', r: '#8a4a38', e: '#ffe03a', n: '#5f8c28', m: '#d9e0e8' }, 0.95],
  esqueleto: [[
    '..www...', '.wwwww..', '.wewew..', '..www..m', '...w...m', '.wwwww.m', '.w.w.wwm', '.w.www..', '...w....', '..w.w...', '..w.w...'], [
    '........', '..www...', '.wwwww.m', '.wewew.m', '..www..m', '.wwwwwwm', '.w.w....', '.w.www..', '...w....', '...ww...', '..w.w...'],
    { w: '#f1ecdb', e: '#2b1c2c', m: '#aab4c2' }, 1],
  espectro: [[
    '...cccc...', '..cccccc..', '..cwwwcc..', '..cewecc..', '.cccwcccc.', 'cc.ccccc.c', '..cccccc..', '..cccccc..', '...cc.cc..', '...c...c..'], [
    '..........', '...cccc...', '..cccccc..', '..cwwwcc..', '..cewecc..', 'cccccccccc', '..cccccc..', '..cccccc..', '..cc.cc...', '...c..c...'],
    { c: '#7fb4c9', w: '#dff6ff', e: '#4c1f6b' }, 1.15],
  unicornio: [[
    '............h.', '..........ph..', '.........pppw.', '........ppwwew', 'p......ppwwwwn', 'ppwwwwwwpww...', 'p.wwwwwwwww...', '..wwwwwwwww...', '..WWWWWWWW....', '..w.w...w.w...', '..w..w.w...w..', '..g..g.g...g..'], [
    '............h.', '..........ph..', '.........pppw.', '........ppwwew', 'p......ppwwwwn', 'ppwwwwwwpww...', 'p.wwwwwwwww...', '..wwwwwwwww...', '..WWWWWWWW....', '...ww...ww....', '...ww...ww....', '...gg...gg....'],
    { w: '#fdfaff', W: '#d9d3ea', p: '#f29ad0', h: '#ffd84a', e: '#3a2050', n: '#f3c6d8', g: '#c9a24a' }, 1],
  hada: [[
    'aa....aa', 'aaa.yaaa', '.aayyya.', '..asesa.', '...ppp..', '..sppps.', '...ppp..', '...s.s..'], [
    '........', '...yy...', '..yyyy..', '.asesa..', 'aappppaa', 'aapppsaa', '...ppp..', '...s.s..'],
    { a: '#bff4ff', y: '#ffd94a', s: '#ffd9bd', e: '#2a1a20', p: '#ef6fb4' }, 0.72],
  fenix: [[
    'oo..........oo', 'ooo........ooo', '.ooo.....yooo.', '.oryo..ooyyo..', '..orryooyeyn..', '...rrrrooyy...', '....rrrrro....', '...orrrro.....', '..oy.rr.......', '.oy..k.k......', 'oy............'], [
    '.........y....', '........yyy...', '.......oyyo...', '.......oyeyn..', '...oorrooyy...', '..orrrrrro....', '.orryrrrro....', 'orry.rryro....', 'oy.oy.kykoo...', '..oy......oo..', '.oy...........'],
    { o: '#ff9a2e', r: '#e4432c', y: '#ffe25a', e: '#401010', n: '#f3b23a', k: '#8a5a20' }, 1.2],
  guardian: [[
    '...vVvvVv...', '..vvvvvvvv..', '.vVvvvvvVvv.', '.vvvvVvvvvv.', '..vvmmmmvv..', '...mmemem...', '...mmmmmm...', 'mm.mMmmMm.mm', '.mmmmMmmmmm.', '...mMmmmm...', '...mmmMmm...', '...mm..mm...', '..mmm..mmm..'], [
    '...vVvvVv...', '..vvvvvvvv..', '.vVvvvvvVvv.', '.vvvvVvvvvv.', '..vvmmmmvv..', '...mmemem...', '...mmmmmm...', '...mMmmMm...', '.mmmmMmmmmm.', 'mm.mMmmmm.mm', '...mmmMmm...', '....mmmm....', '...mmmmmm...'],
    { v: '#5fae45', V: '#3f8a3a', m: '#8a5f3c', M: '#6b462c', e: '#b8ff6a' }, 1.7],
  grifo: [[
    '....ww........', '...wwww....ww.', '..wwwwww..wwww', '..wWwwWww.wwew', '...WwwWwwwwwnn', 't....bbbwwwww.', 'tt..bbbbbwww..', '.tbbbbbbbbw...', '...bbbbbbb....', '...b.b..n.n...', '...b.b..n.n...'], [
    '...........ww.', '..........wwww', '..........wwew', '.........wwwnn', 't....bbbwwwww.', 'tt..bwwwwwww..', '.tbbwwWwwWw...', '...wwWwwWww...', '...wW.wW.n....', '...bb...nn....', '...bb...nn....'],
    { w: '#f3eee2', W: '#b9a98c', b: '#c98f45', t: '#8a5a2a', e: '#2a1608', n: '#f0a838' }, 1.15],
  golem: [[
    '...ssss...', '..ssssss..', '..scsscs..', '.ssssssss.', 'sssSssSsss', 'ss.sccs.ss', 'ss.ssss.ss', 'SS.sSSs.SS', '...ss.ss..', '..SS..SS..'], [
    '...ssss...', '..ssssss..', '..scsscs..', '.ssssssss.', 'sssSssSsss', 'ss.sccs.ss', 'SS.ssss.SS', '...sSSs...', '...ssss...', '...SSSS...'],
    { s: '#a7a3b0', S: '#7a7686', c: '#7fe8ff' }, 1.4],
};
export const mythSprite = (id: string, frame: number) => memo(`m${id}|${frame}`, () => inked(A[id][frame ? 1 : 0], A[id][2], 0.72, 0.38));
export const mythScale = (id: string): number => A[id][3];
