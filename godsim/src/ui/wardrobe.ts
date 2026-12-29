import { A, ARMORS, ARMS, SUITS, armsOf, suitsOf } from '../entities/gear';
import { armText, suitText } from '../entities/kit';
import { armSprite, commonSuit, suitSprite } from '../render/art/arms';
import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';
import { esc, sec } from './html';
import { pic } from './icons';

/** Vestidor del modo edición: armas y armaduras se eligen por su dibujo. Cada ficha manda la misma orden que cualquier otro control. */
interface Piece { v: number; name: string; img: string; tip: string }
const tile = (f: string, q: Piece, on: boolean) => `<button class="piece" data-act="ed" data-id="${f}" data-n="${q.v}" aria-pressed="${on}" title="${esc(q.tip ? `${q.name}. ${q.tip}` : q.name)}">${q.img}<span>${esc(q.name)}</span></button>`;
const grid = (f: string, l: Piece[], now: number) => `<div class="pieces">${l.map((q) => tile(f, q, q.v === now)).join('')}</div>`;
const none = (name: string): Piece => ({ v: 0, name, img: `<i class="nopiece">✕</i>`, tip: '' });
const arm = (i: number): Piece => ({ v: i, name: ARMS[i].name, img: pic(() => armSprite(ARMS[i].id), 'pix'), tip: `${ARMS[i].desc} ${armText(ARMS[i])}` });
/** Sin los bordes vacíos del maniquí, para que la armadura llene la ficha. */
const cropped = new Map<number, HTMLCanvasElement>();
function snug(i: number): HTMLCanvasElement {
  const old = cropped.get(i); if (old) return old; const c = i < 0 ? commonSuit(-i) : suitSprite(i), d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const o = document.createElement('canvas'); o.width = Math.max(1, x1 - x0 + 1); o.height = Math.max(1, y1 - y0 + 1); o.getContext('2d')!.drawImage(c, -x0, -y0); cropped.set(i, o); return o;
}
const suit = (i: number): Piece => { const d = i < 0 ? ARMORS[-i] : SUITS[i]; return { v: i, name: d.name, img: pic(() => snug(i), 'pix'), tip: `${d.desc} ${suitText(d)}` }; };
/** Lo suyo primero, después lo común y al final lo de otros pueblos. */
function shelf(f: string, title: string, now: Piece, first: Piece[], own: Piece[], common: Piece[], rest: [string, Piece[]][]): string {
  const more = rest.filter(([, l]) => l.length).map(([n, l]) => `<h5>${esc(n)}</h5>${grid(f, l, now.v)}`).join('');
  return `<details class="fold" data-key="w-${f}"><summary><b class="worn">${now.img}</b>${esc(title)}<span>${esc(now.name)}</span></summary>${grid(f, [...first, ...common], now.v)}${own.length ? `<h5>De su pueblo</h5>${grid(f, own, now.v)}` : ''}${more}</details>`;
}
const FAM: [string, (i: number) => boolean][] = [['Espadas, dagas y sables', (i) => ARMS[i].kind === 'corte'], ['Lanzas y otras de punta', (i) => ARMS[i].kind === 'punta'], ['Mazas y otras de golpe', (i) => ARMS[i].kind === 'golpe'], ['De tiro', (i) => ARMS[i].kind === 'tiro']];
export function wardrobe(sim: Sim, p: Person): string {
  const c = sim.culture(p.culture)?.cosmos ?? '', mine = new Set(armsOf(c)), dress = new Set(suitsOf(c)), all = ARMS.map((_, i) => i), foreign = all.filter((i) => (ARMS[i].cult || ARMS[i].race) && !mine.has(i)), common = all.filter((i) => !ARMS[i].cult && !ARMS[i].race), own = all.filter((i) => mine.has(i) && !common.includes(i));
  const arms = (f: string, skip: boolean): [Piece[], Piece[], [string, Piece[]][]] => { const ok = (i: number) => !skip || i > 0; return [own.filter(ok).map(arm), common.filter(ok).map(arm), FAM.map(([n, t]) => [`${n} de otros pueblos`, foreign.filter(t).map(arm)])]; };
  const main = arms('arm', false), side = arms('alt', true), suits = SUITS.map((_, i) => i).slice(1), worn = p.armor ? (p.suit && SUITS[p.suit]?.cls === p.armor ? p.suit : -p.armor) : 0, armed = p.weapon > 0 || p.arm === A.baston;
  return sec('Armas y armaduras', shelf('arm', 'Arma', armed ? arm(p.arm) : { ...none('Desarmado'), v: -1 }, [{ ...none('Desarmado'), v: -1 }], ...main) + shelf('alt', 'Segunda arma', p.alt ? arm(p.alt.arm) : none('Ninguna'), [none('Ninguna')], ...side)
    + shelf('suit', 'Armadura', worn ? suit(worn) : none('Ninguna'), [none('Ninguna')], suits.filter((i) => dress.has(i)).map(suit), [-1, -2, -3].map(suit), [1, 2, 3].map((k) => [`${['', 'Ligeras', 'Intermedias', 'Pesadas'][k]} de otros pueblos`, suits.filter((i) => SUITS[i].cls === k && !dress.has(i)).map(suit)]))
    + `<p class="mute">Dejá el cursor sobre una pieza para ver qué hace.${ARMS[p.arm].two && armed ? ' El arma que lleva ocupa las dos manos: no puede usar escudo.' : ''}</p>`);
}
