import { cut, ready } from './atlas';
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
/** Segundo cuadro a partir del primero: el cuerpo baja un píxel y las patas quedan. */
const bob = (r: string[], legs = 2): string[] => ['.'.repeat(r[0].length), ...r.slice(0, r.length - legs - 1), ...r.slice(r.length - legs)];
const one = (r: string[], pal: Pal, sc: number, legs = 2): [string[], string[], Pal, number] => [r, bob(r, legs), pal, sc];
Object.assign(A, {
  ogro: one(['...hhh....', '..ssssss..', '..sessess.', '..sswsws..', '.ssssssss.', 'sssSssSsss', 'ss.bbbb.ss', 'ss.bbbb.mm', '...bbbb.mm', '...ss.ss.m', '..kkk.kkk.'], { h: '#3c2a20', s: '#d9a066', S: '#b87f4a', b: '#7a4e33', e: '#2a1010', w: '#fff6dc', k: '#5b3d28', m: '#8a5f3c' }, 1.4),
  orco: one(['..kkk...', '.gggggg.', '.gegegg.', '.gwggwg.', 'aagggaa.m', 'gaarraagm', 'g.rrrr.gm', '..rrrr..m', '..gg.gg..', '..kk.kk..'].map((l) => l.padEnd(9, '.')), { g: '#5f9a4a', k: '#2c2a26', e: '#ffdf3a', w: '#fff6dc', a: '#8b93a0', r: '#7a3b2c', m: '#d3dae2' }, 1.05),
  arana: one(['.k..........k.', 'k.k..dddd..k.k', 'k..kdddddd.k.k', '...dddrrddd...', 'kkkdddrrdddkk.', 'k..ddddddeee.k', '.k.kdddddewek.', 'k..k.k..k.k..k', 'k..k.k..k.k..k'], { k: '#3a2c3c', d: '#5b4560', r: '#ff5470', e: '#7a5c80', w: '#ffe03a' }, 1.05),
  basilisco: one(['.........yyy...', '........ggggy..', '........gegggn.', '..y.y.y.gggnn..', 'g.gygygygggg...', 'gggggggggll....', '.ggggggglll....', '..gg.gg.gg.gg..', '..kk.kk.kk.kk..'], { g: '#8fa05a', y: '#f2c94c', e: '#ff3a5a', n: '#5f6e38', l: '#d8dca0', k: '#5f6e38' }, 1.35),
  minotauro: one(['w.......w.', 'ww.bbb.ww.', '.wbbbbbw..', '..bebeb...', '..bbnnb..m', '.ssbbbss.m', 'sssssssssm', 'ss.sss..sm', 'ss.rrr...m', '...rrr....', '..bb.bb...', '..kk.kk...'], { w: '#fff0d0', b: '#8a5230', s: '#c98a5a', e: '#ff4a3a', n: '#f0c0a0', r: '#a8323a', k: '#3a2418', m: '#cfd6de' }, 1.35),
  vampiro: one(['...kkk....', '..kkkkk...', '..kpppk...', '..perep...', '..ppwpp...', '.cckkkcc..', 'ccckrkccc.', 'crckrkcrc.', 'crckkkcrc.', '.cckkkcc..', '..ck.kc...', '...k.k....'], { k: '#2a2030', p: '#f0e6ee', e: '#ff2f4a', r: '#d02040', w: '#ffffff', c: '#5a1a3a' }, 1.15),
  licantropo: one(['.f...f....', '.ffffff...', '.fefeffn..', '.ffffww...', 'fffffff...', 'ffGffGfff.', 'ff.fff..ff', 'w..rrr...w', '...rrf....', '..ff.ff...', '..ww.ww...'], { f: '#8a8494', G: '#6a6474', e: '#ffd23a', n: '#2a2028', w: '#fff6dc', r: '#4a5f8a' }, 1.2),
  liche: one(['..y.y.y..m', '..yyyyy.mcm', '..wwwww..m.', '..wcwcw..m.', '...www...m.', '.vvvvvvvwm.', 'vvvyvyvv.m.', 'v.vvvvv..m.', '..vvvvv..m.', '..vVvVv....', '.vVvVvVv...'].map((l) => l.padEnd(11, '.')), { y: '#ffd447', w: '#efe8d2', c: '#5dffc8', v: '#5a3a8a', V: '#3f2766', m: '#8a6a3a' }, 1.35),
  demonio: one(['h..........h', 'hh..rrrr..hh', '.hhrrrrrrhh.', '...ryrryr...', 'w..rrwwrr..w', 'ww.rrrrrr.ww', 'wwrrRrrRrrww', 'wrr.rrrr.rrw', '.rr.rRRr.rr.', '.oo.rrrr.oo.', '...rr..rr...', '...kk..kk...'], { h: '#f0e2c4', r: '#d43a2c', R: '#9c2430', y: '#ffe94a', w: '#5a1a30', o: '#ff9a2e', k: '#2a1420' }, 1.6),
  arpia: one(['...hhh....', '..hssh....', 'w.sess..w.', 'ww.sss.www', 'wwwsssswww', '.wwwsswww.', '..wwppww..', '....pp....', '...y..y...'], { h: '#7a3a5a', s: '#ffd9bd', e: '#2a1a20', w: '#b58ad0', p: '#8a62a8', y: '#f3b23a' }, 1),
  kraken: one(['......rrrrr.......', '....rrrrrrrrr.....', '...rrrrrrrrrrr....', '...rrRrrrrrRrr....', '...rrrrrrrrrrr....', 't..rwerrrrwerr..t.', 'tt.rwerrrrwerr.tt.', '.tt.rrrrrrrrr.tt..', '..tttrrrrrrrttt...', 't..ttttrttttt..t..', '.tt.t.tt.tt.t.tt..', '..ttt.t...t.ttt...'], { r: '#c8455f', R: '#e8788a', t: '#a8344e', w: '#fff6dc', e: '#20101c' }, 1.9, 1),
  serpiente: one(['...........gg...', '..........gegg..', '...........ggnn.', '....gg.....gg...', '...gllg...ggl...', '..gl..lg..gl....', 'g.gl..lg.ggl....', '.gg....ggg......', 'aaaaaaaaaaaaaaaa'], { g: '#2fa39a', l: '#c6f0c0', e: '#ffdb3a', n: '#e2483a', a: '#8fd8f0' }, 1.25, 1),
  sirena: one(['..hhh.....', '.hhssh....', '.hseshh...', '.hhsshh...', '..spps....', '..ssss..t.', '...ttt.ttt', '....tttt..', '.....tt...', 'aaaaaaaaaa'], { h: '#e0503a', s: '#ffd9bd', e: '#2a1a20', p: '#ffd447', t: '#35b5a0', a: '#8fd8f0' }, 0.95, 1),
  titan: one(['....hhhhhh....', '...hssssssh...', '...sessesss...', '...ssnnssss...', '...bbbbbbb....', '..ggbbbbbgg...', '.sggssssssggs.', 'sssgssssssgsss', 'sss.ssssss.sss', 'ss..gsssgs..ss', 'ss..cccccc..ss', 'SS..cccccc..SS', '....ss..ss....', '....ss..ss....', '...gSS..SSg...', '...SSS..SSS...'], { h: '#6d8a4a', s: '#a99c8a', S: '#84786a', n: '#8d806f', b: '#7c9455', g: '#5f7a42', c: '#6b533c', e: '#ffd98a' }, 2.6),
  leviatan: one(['.........bbbbbb.......', '.......bbbbbbbbbb.....', '...f..bbBbbBbbBbbb....', '..ff.bbbbbbbbbbbebbb..', '.fff.bbbbbbbbbbbbbbbb.', '..ffbbbbbbbbbbwwwwwww.', '...bbbbbbbbwww.w.w.w..', '...bbbbbwwwww.........', '..bb..ffbbbb..........', 'bbb..ff...............', 'aaaaaaaaaaaaaaaaaaaaaa'], { b: '#2f5f80', B: '#1f435e', f: '#437da0', w: '#dce9ee', e: '#ffe45a', a: '#8fd8f0' }, 2.2, 1),
  igneo: one(['..o....o....', '..oy..yo.o..', '...yyyyo.o..', '..oywwyyoo..', '..ybwwbyy...', '.rryyyyrr...', 'krrkyykrrk..', 'krrryyrrrkk.', 'kk.krrrk.kk.', 'oo.krrkk.oo.', 'y..rrkrr..y.', '...rr.rr....', '..krr.rrk...'], { o: '#ff9a2e', y: '#ffd94a', w: '#fff6c8', b: '#401010', r: '#d8452a', k: '#3b2a30' }, 1.8),
  esfinge: one(['.......nnnn...', '......nyynyn..', '......nsssnn..', '..w...nsesn...', '.www..nsssn...', '.wwww..sss....', '..wwwwbyyyb...', '..bwwwbbbbb...', '.bbbbbbbbbb...', 't.bbbbbbbbb...', 't.bb.bb..bb...', '.tbb.bb..bbb..', '..kk.kkk.kkk..'], { n: '#2f5a8a', y: '#f2c94c', s: '#d9a066', e: '#1c1014', w: '#e9dcc0', b: '#d6b06a', t: '#a97f3f', k: '#b58f4c' }, 1.5),
  gusano: one(['....ddd.......', '...dwwwd......', '..dwrrrwd.....', '..dwrrrwd.....', '..ddwwwdd.....', '...bbbbb......', '...dBbbb......', '....bbbbb.....', '....Bdbbbb....', '.....bbbbbb.bb', '..aaaaaBbbbbbb', 'aaaaaaaaaaaaaa'], { d: '#a97648', b: '#c9935a', B: '#8c5d36', w: '#f3e6cb', r: '#7a2a2a', a: '#e6c88a' }, 1.5, 1),
  manticora: one(['v.............', '.vv...ww......', '..v..wwww.mm..', '..r.wwwwwmmmm.', '..rr.www.mssm.', '...rrrrrrmses.', '...rrrrrrmssm.', '...rrrrrrrmm..', '...rr.r..rr...', '...r..r..r.r..', '...k..k..k.k..'], { v: '#8f5fb0', w: '#6b2f3a', r: '#b8562e', m: '#6e2f1c', s: '#efbf94', e: '#1c1014', k: '#4a2a1c' }, 1.2),
  yeti: one(['...wwww...', '..wwwwww..', '..wbbbbw..', '..wbebew..', '.wwbbbbww.', 'wwwwwwwwww', 'wwWwwwwWww', 'ww.wwww.ww', 'ww.wWWw.ww', 'bb.wwww.bb', '..www.ww..', '..www.www.', '..bb..bbb.'], { w: '#eef3f8', W: '#c5d2df', b: '#7f9bb5', e: '#1b2733' }, 1.35),
  lagarto: one(['...ggg...', '..gegggg.', '..gggnnn.', '...gg...m', '.aggggg.m', 'g.gllg.gm', 'g.gllg..m', '..rrrr..m', 't.gg.gg.m', 'ttgg.gg..', '..kk.kk..'], { g: '#4f8f5a', l: '#bcd28a', e: '#ffd23a', n: '#3a6e44', a: '#8a6b42', r: '#7a5a34', t: '#4f8f5a', k: '#35573a', m: '#a98a5a' }, 1.05),
  driade: one(['..lfll..', '.llllll.', '.lssslf.', '..sesl..', '..sss...', '.llsll..', 's.lll.s.', '..lLl...', '.lLlLl..', '.lLlLll.', '..m.m...'], { l: '#5fae6a', L: '#3f8a52', f: '#f29ad0', s: '#d7b98a', e: '#2a3a20', m: '#8a5f3c' }, 0.95),
  salamandra: one(['......y....', '.....yoy.oo', 'o.y.y.oorre', 'oo.ororrrrr', '.oorrrrrryy', '..rryyyrr..', '..k.k..k.k.'], { y: '#ffe25a', o: '#ff9a2e', r: '#d8432a', e: '#fff6c8', k: '#5a1c18' }, 1),
  centauro: one(['.........hh..', '........hsss.', '........hses.', 'm........ss..', '.m.....rrrr..', '.m.t..srrrrs.', 'mmtbbbbrrr.s.', '.tbbbbbbbb...', '.tbbbbbbb....', '..b.b..b.b...', '..b.b..b.b...', '..k.k..k.k...'], { h: '#5a3420', s: '#f0b98c', e: '#2a1a20', r: '#3f8a6a', b: '#b0713c', t: '#5a3420', k: '#3a2418', m: '#d9b36a' }, 1.15),
});
export const mythSprite = (id: string, frame: number) => cut('mito_' + id, frame ? 1 : 0) ?? memo(`m${id}|${frame}`, () => inked(A[id][frame ? 1 : 0], A[id][2], 0.72, 0.38));
export const mythScale = (id: string): number => (ready() ? 1 : A[id][3]); // La hoja ya trae a cada una en su tamaño.
