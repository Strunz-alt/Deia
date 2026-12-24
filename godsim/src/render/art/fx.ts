import { cut, realm } from './atlas';
import { hash2 } from '../../core/rng';
import { canvas, fine, inked, memo, outline, refine, tone } from './base';

/** Bandera al viento: cuatro cuadros de tela. `big` es el estandarte del pueblo, con mástil y base. */
export const bannerSprite = (color: string, frame: number, big = true) => memo(`n${color}|${frame}|${big ? 1 : 0}`, () => {
  const w = big ? 9 : 6, h = big ? 6 : 3, H = big ? 17 : 6, [c, x] = canvas(w + 3, H + 2); x.fillStyle = '#6b4a30'; x.fillRect(1, 1, 1, H); x.fillStyle = '#ffd447'; x.fillRect(1, 0, 1, 1);
  for (let i = 0; i < w; i++) { const s = Math.sin(i * 1.1 - frame * Math.PI / 2), dy = Math.round(s * 0.8 * Math.min(1, i / 2)) + 1, cut = big && i > w - 3 ? 1 : 0; for (let j = cut; j < h - cut; j++) { x.fillStyle = tone(color, s > 0.45 ? 0.28 : s < -0.45 ? -0.22 : 0); x.fillRect(2 + i, 1 + dy + j, 1, 1); } }
  if (big) { x.fillStyle = tone(color, 0.75); x.fillRect(5, 3, 2, 3); x.fillStyle = '#a39c92'; x.fillRect(0, H, 4, 2); }
  return fine(outline(refine(c), 0.6));
});
export const boatSprite = (color: string, frame = 0) => cut('barco_mercante', frame, realm(color)) ?? memo(`v${color}|${frame}`, () => inked([['......k.......', '......kww.....', '....t.kwwww...', '...tt.kwwwww..', '..ttt.kwtttww.', '.tttt.kwwwww..', '......kwww....'], ['......k.......', '......kwww....', '....t.kwwwww..', '...tt.kwwwwww.', '..ttt.kwttttww', '.tttt.kwwwwww.', '......kwww....']][frame & 1].concat(['bb....k.....bb', 'bbbbbbbbbbbbbb', '.dbdbdbdbdbdb.', '..dddddddddd..']), { k: '#6b4a30', t: color, w: '#fdf6e4', b: '#b5834a', d: '#85592f' }));

/** Barca de pesca: casco chico, vela corta. */
export const skiffSprite = (color: string, frame = 0) => cut('barco_barca', frame, realm(color)) ?? memo(`vb${color}|${frame}`, () => inked([[['...k....', '...kww..', '...kwww.', '...kwtw.', '...kww..'], ['...k....', '...kww..', '...kwwww', '...kwttw', '...kww..']][frame & 1], ['b..k...b', 'bbbbbbbb', '.dbdbdb.']].flat(), { k: '#6b4a30', t: color, w: '#fdf6e4', b: '#c08a50', d: '#8c5d33' }));
/** Galera de guerra: espolón a proa, dos hileras de remos y vela del color del reino. */
export const galleySprite = (color: string, frame = 0) => cut('barco_galera', frame, realm(color)) ?? memo(`vg${color}|${frame}`, () => inked([['.......k..........', '...tttttttt.......', '...tTttttTt.......', '...tttwwttt.....t.', '...tTttttTt.....t.', '....tttttt......k.', 'bb.....k.......bb.', 'bBBBBBBBBBBBBBBBbm', '.ddsddsddsddsddbmm', '..dddddddddddddd..', frame & 1 ? '..o..o..o..o..o...' : '.o..o..o..o..o....'], []].flat(), { k: '#5b3d28', t: color, T: tone(color, -0.22), w: '#fdf6e4', b: '#a8703c', B: '#d9a45c', d: '#6e4526', s: '#f0d9a0', m: '#c9d0d8', o: '#e6d3a8' }));

const FLAME = [['....r...', '...rr...', '..rro.r.', '..roorr.', '.rrooor.', 'rroyyoor', 'rooyyyor', 'royyyyor', '.oywwyo.'], ['...r....', '...rr.r.', '.r.rorr.', '.rroorr.', 'rrooyor.', 'rooyyoor', 'royyyyor', 'roywwyor', '.oywwyo.'], ['.....r..', '..r.rr..', '..rrror.', '.rrooor.', '.rooyorr', 'rroyyoor', 'rooyyyor', 'royywyor', '.oywwyo.'], ['..r.....', '..rr..r.', '..rorrr.', '.rrooor.', 'rrooyoor', 'rooyyyor', 'royyyyor', 'royywwyo', '.oyywyo.']];
export const flameSprite = (f: number) => cut('efecto_llama', f & 3) ?? memo('f' + (f & 3), () => paintFlame(f & 3));
const paintFlame = (f: number) => inked(FLAME[f], { r: '#e2422a', o: '#ff8a2e', y: '#ffd24a', w: '#fff6c8' }, 0.35, 0);

/** Bocanada redonda y pixelada (humo, polvo, nubes, fuego). */
export const puff = (r: number, col: string) => memo(`u${r}|${col}`, () => { const n = r * 2 + 1, [c, x] = canvas(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i - r, b = j - r, d = Math.sqrt(a * a + b * b); if (d > r + 0.35) continue; const l = -a * 0.5 - b * 0.85; x.fillStyle = tone(col, l > r * 0.35 ? 0.35 : l < -r * 0.45 ? -0.18 : 0); x.fillRect(i, j, 1, 1); } return c; });
/** Nube de tormenta: racimo de bocanadas achatado por abajo. */
/** Nube teñida. La de la hoja mide el doble, así que se guarda con su propia escala. */
export const cloudSprite = (v: number, col: string) => memo(`c${v}|${col}`, () => { const own = cut('efecto_nube', v); if (own) { const [c, x] = canvas(own.width, own.height); x.drawImage(own, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(own, 0, 0); return fine(c, 0.5); } const W = 44, H = 22, [c, x] = canvas(W, H); for (let k = 0; k < 9; k++) { const r = 5 + Math.floor(hash2(k, v, 71) * 4), a = 7 + (k / 8) * (W - 16) + (hash2(k, v, 72) - 0.5) * 4, b = 13 - Math.sin(k / 8 * 3.14) * 5 + (hash2(k, v, 73) - 0.5) * 3; x.drawImage(puff(r, col), Math.round(a - r), Math.round(b - r)); } x.clearRect(0, 19, W, 3); return c; });
/** Sombra ovalada que queda en el suelo cuando alguien salta. */
export const shadowSprite = () => memo('sh', () => { const [c, x] = canvas(8, 3); x.fillStyle = 'rgba(20,12,30,.3)'; x.fillRect(1, 0, 6, 3); x.fillRect(0, 1, 8, 1); return c; });
export const slashSprite = () => memo('sl', () => { const [c, x] = canvas(9, 11); x.fillStyle = '#ffffff'; for (const [a, b, w] of [[2, 0, 3], [4, 1, 3], [5, 2, 3], [6, 3, 3], [6, 4, 3], [6, 5, 3], [6, 6, 3], [5, 7, 3], [4, 8, 3], [2, 9, 3]]) x.fillRect(a, b, w, 1); return c; });
