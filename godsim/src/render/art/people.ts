import type { Job } from '../../sim/state';
import { inked, memo, tone, type Pal } from './base';

export const JOBCOL: Record<Job, string> = { ninguno: '#c4b697', agricultor: '#d9a23c', pastor: '#a9c07a', cazador: '#5f8a3a', pescador: '#3f9aac', leñador: '#a8482f', minero: '#7d8796', herrero: '#575463', carpintero: '#c98f4a', 'albañil': '#e08447', artesano: '#c45a98', comerciante: '#9a52bd', 'médico': '#eef5f2', cocinero: '#f5e2c4', gobernante: '#a3305e', guardia: '#5f72a6', soldado: '#b83c3c', sacerdote: '#f5efdc', investigador: '#4478c4', juez: '#443d50', funcionario: '#8aa040', jurista: '#6b2f4a', 'filósofo': '#dfe4ea', hechicero: '#5b3fa8', aventurero: '#a8743a' };
const SKIN = [['#f6cfa4', '#dda574', '#96603f', '#ecb98f'], ['#fbe6cd', '#efd6b4', '#dfbf9b', '#f7dcc2'], ['#ecb994', '#dfa27b', '#cf936f', '#f0c6a4'], ['#86b552', '#6fa048', '#98c25c', '#5f8d42']];
const HAIR = [['#5a371f', '#8d5628', '#2f2623', '#d6a244'], ['#f0dd94', '#d6bb78', '#a3683a', '#e6edf2'], ['#c25f2e', '#6d5140', '#a09a92', '#dc8d42'], ['#2b2424', '#463229', '#2b2424', '#642626']];

/** Cabeza y tronco por especie, mirando a la derecha. h pelo, s piel, e ojo, c ropa, C ropa en sombra, t color del reino, b barba, w colmillo. */
const TORSO: Record<number, string[]> = {
  0: ['.hhhhh.', 'hhhhhhh', 'hhsssss', 'hsseses', '.sssss.', '.ccccc.', 'sctttcs', '.CCCCC.'],
  1: ['.hhhhh.', 'hhhhhhh', 'shhssss', 'ssseses', 'hhssss.', '.ctttc.', 'scccccs', '.ctttc.', '.CCCCC.'],
  2: ['.hhhhhh.', 'hhhhhhhh', 'hsssesse', 'hbbsssbb', '.bbbbbb.', 'scbbbbcs', '.CttttC.'],
  3: ['..hhhh..', '.sssssss', 'sSssesse', 'ssssssss', '.Sswssw.', 'cccccccc', 'ssttttss', 'S.CCCC.S'],
};
const LEGS: Record<number, string[]> = { 0: ['.pp.pp.', 'pp...pp', '..ppp..'], 1: ['.pp.pp.', 'pp...pp', '..ppp..'], 2: ['.pp..pp.', 'pp....pp', '..pppp..'], 3: ['.pp..pp.', 'pp....pp', '..pppp..'] };
const KID = ['.hhh.', 'hhhhh', 'hsese', '.sss.', 'sctcs'], KLEG = ['.p.p.', 'p...p', '..p..'];

/** Sombreros de oficio: la última fila cae sobre la segunda de la cabeza. H tela, K sombra, L detalle, T color del reino. */
const HAT: Partial<Record<Job, [string[], string, string]>> = {
  agricultor: [['..HHH..', '.HKKKH.', 'HHHHHHHH'], '#f0cf62', '#d8433b'], pastor: [['..HHH..', '.HKKKH.', 'HHHHHHHH'], '#a87a4c', '#fff'],
  cazador: [['.....L.', '.HHHHL.', 'HHHHHHH'], '#4f7d34', '#e4572e'], pescador: [['.HHHHH.', 'HKKKKKHH'], '#2f7f95', '#fff'], leñador: [['..HHH..', '.HHHHH.', 'KKKKKKK'], '#cf4a33', '#fff'],
  minero: [['.HHHHH.', 'HHHHHHL'], '#e8b53a', '#fff7c0'], herrero: [['.......', 'HHHHHHH'], '#3f3c49', '#fff'], carpintero: [['.HHHHH.', 'HHHHHHHH'], '#7fa8c9', '#fff'], 'albañil': [['.HHHHH.', 'HKHKHKH'], '#f2e6cf', '#fff'],
  artesano: [['.HHHHH.', 'KHHHHHH'], '#e27bb5', '#fff'], comerciante: [['..HHH..', '.HHHHH.', 'HKHLHKH'], '#b56ad8', '#ffd447'], 'médico': [['.HHHHH.', 'HHHLLHH'], '#ffffff', '#e0473c'],
  cocinero: [['.HHHHH.', 'HHHHHHH', '.HHHHH.', '.KKKKK.'], '#ffffff', '#fff'], sacerdote: [['...L...', '..HHH..', '.HHLHH.', 'HHLLLHH'], '#fffaf0', '#f4c542'], investigador: [['...H...', '..HHH..', '.HHLHH.', 'HHHHHHHH'], '#3a62b8', '#ffe26b'],
  jurista: [['HHHHHHHH', '..HHH..', '.HHHHHL', '......L'], '#3b2130', '#ffcf3f'], 'filósofo': [['.LLLLL.', 'LHKHKHL'], '#8cc66a', '#5fa044'], hechicero: [['....H..', '...HH..', '..HHLH.', '.HLHHH.', 'HHHHHHHH'], '#5a38b8', '#ffe26b'], aventurero: [['.....L.', '.HHHHLL', 'HHHHHHHH'], '#7a4f2c', '#e4472e'],
  juez: [['.HHHHH.', 'HKHKHKH', 'HH.....', 'HH.....'], '#f4f1ea', '#fff'], funcionario: [['.HHHHH.', 'HHHHHHH'], '#5d6b2c', '#fff'], guardia: [['.HHHHH.', 'HTTTTTH'], '#aeb8c6', '#fff'],
};
const HELM: [string[], string, string] = [['..TT...', '.HTHHH.', 'HHHHHHH', 'HH.....'], '#c2cad6', '#fff'], PLAIN: Job[] = ['ninguno', 'gobernante', 'soldado'];

/** Persona: ropa y sombrero de su oficio, faja del color de su reino. Cuadros: 0 quieto, 1 paso abierto, 2 paso cerrado. */
export function personSprite(sp: number, job: Job, sex: number, look: number, frame: number, kid: boolean, kcolor: string, soldier: boolean): HTMLCanvasElement {
  return memo(`p${sp}|${job}|${sex}|${look & 3}|${frame}|${kid ? 1 : 0}|${kcolor}|${soldier ? 1 : 0}`, () => {
    const c = soldier ? kcolor : kid ? '#d8c9a4' : JOBCOL[job], s = SKIN[sp][look & 3], h = HAIR[sp][look & 3];
    const pal: Pal = { h, s, S: tone(s, -0.22), e: '#2a1720', w: '#fff6dc', c, C: tone(c, -0.25), t: soldier ? '#eef1f5' : kcolor, p: soldier ? '#4a4452' : '#54433f', b: sp === 2 ? h : s };
    if (kid) return inked([...KID, KLEG[frame]], pal);
    const rows = TORSO[sp].map((r) => r), n = rows.length;
    if (sex === 0) { if (sp === 2) { rows[3] = 'hhssssss'; rows[4] = 'hhssssh.'; rows[5] = 'schhhccs'; } else { rows[4] = 'h' + rows[4].slice(1); rows[5] = 'h' + rows[5].slice(1); if (sp < 2) rows[n - 1] = 'CCCCCCC'; } }
    if (frame && sp < 2) { const a = sp ? 6 : 6; rows[a] = frame === 1 ? rows[a].slice(0, -1) + '.' : '.' + rows[a].slice(1); rows[a + 1] = frame === 1 ? rows[a + 1].slice(0, -1) + 's' : 's' + rows[a + 1].slice(1); }
    const hat = soldier ? HELM : PLAIN.includes(job) ? null : HAT[job];
    if (hat) {
      const [hr, H, L] = hat; Object.assign(pal, { H, K: tone(H, -0.22), L, T: kcolor }); const tail = hr.filter((r) => r.startsWith('HH.....')).length, up = hr.length - tail - 2, pad = sp > 1 ? '.' : '';
      for (let k = 0; k < up; k++) rows.unshift('........');
      hr.forEach((r, j) => { const q = [...rows[j].padEnd(8, '.')]; [...(j >= hr.length - tail ? r : pad + r)].forEach((ch, i) => { if (ch !== '.') q[i] = ch; }); if (pad && r[0] === 'H' && j === hr.length - tail - 1) q[0] = 'H'; rows[j] = q.join(''); });
    }
    return inked([...rows, LEGS[sp][frame]], pal);
  });
}
