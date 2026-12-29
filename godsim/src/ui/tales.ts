import { yearOf } from '../core/calendar';
import { GENRES, unread } from '../tales/index';
import { seen, type Recap } from '../tales/recap';
import type { Cast, Chapter, Tale } from '../tales/types';
import type { Sim } from '../sim/sim';
import { ico } from './icons';
import { esc, link, sec } from './html';
import { faithPanel } from './faith';

/** Lo que recuerda la ventana entre redibujos. `fresh`: capítulos leídos de cada historia cuando se abrió, para marcar los nuevos. */
export interface TalesUi { tab: 'historias' | 'fe'; fresh: Record<number, number> }
export const newTalesUi = (): TalesUi => ({ tab: 'historias', fresh: {} });
export const talesTabs = (u: TalesUi): string => `<nav class="ptabs" aria-label="Historias y plegarias">${([['historias', 'Historias', 'cronica'], ['fe', 'Tu fe', 'credos']] as const).map(([id, n, i]) => `<button data-act="nw" data-id="tales:${id}" aria-pressed="${u.tab === id}" title="${n}">${ico(i)}<span>${n}</span></button>`).join('')}</nav>`;

const here = (sim: Sim, c: Cast): boolean => (c.k === 'persona' ? !!sim.anyone(c.id) : c.k === 'reino' ? !!sim.king(c.id) : c.k === 'asentamiento' ? !!sim.setts.get(c.id) : c.k === 'criatura' ? sim.st.creatures.some((q) => q.id === c.id && q.hp > 0) : c.k === 'religion' ? sim.st.religions.some((r) => r.id === c.id) : sim.st.houses.some((h) => h.id === c.id));
const name = (sim: Sim, c: Cast): string => (here(sim, c) ? link(c.k, c.id, c.n) : `<b>${esc(c.n)}</b>`);
const SURE = { rumor: 'Se cuenta', version: 'Así lo entienden' };
const chap = (c: Chapter, fresh: boolean): string => `<li class="p${c.p}${fresh ? ' fresh' : ''}"><time>Año ${yearOf(c.t)}</time><p>${c.sure ? `<small>${SURE[c.sure]}</small> ` : ''}${c.mine ? '<small>Obra tuya</small> ' : ''}${esc(c.s)}${c.x >= 0 ? ` <button class="lk" data-act="nw" data-id="at:${c.x},${c.y}">Ver lugar</button>` : ''}</p></li>`;
function tale(sim: Sim, t: Tale, u: TalesUi): string {
  const l = seen(sim, t), old = u.fresh[t.id] ?? t.read, at = t.ch.length - 4, li = (q: Chapter[]) => q.map((c) => chap(c, t.ch.indexOf(c) >= old)).join(''), head = t.end || l.length <= 6 ? [] : l.filter((c) => t.ch.indexOf(c) < at), tail = head.length ? l.slice(head.length) : l;
  return `<p class="mute">${esc(t.stake)}</p>${head.length ? `<details class="fold" data-key="tale-old-${t.id}"><summary><span>Cómo empezó, ${head.length} capítulos</span></summary><ol class="tale">${li(head)}</ol></details>` : ''}<ol class="tale">${li(tail)}</ol>${t.ask ? `<p class="ask">${esc(t.ask)}</p>` : ''}<p class="cast">${t.cast.map((c) => `<span>${name(sim, c)}, ${esc(c.r)}</span>`).join('')}</p>`;
}
function talesTab(sim: Sim, u: TalesUi): string {
  const T = sim.st.tales, open = [...T.open].sort((a, b) => +b.pin - +a.pin || b.last - a.last), done = [...T.done].reverse();
  return `${open.length ? '' : `<p class="mute">${sim.st.people.length ? 'Todavía no hay una historia para contar. Aparecen cuando alguien busca venganza, reclama un trono, funda un credo o queda en medio de una guerra.' : 'El mundo está vacío. Poné un pueblo en el mapa y dejá correr el tiempo.'}</p>`}
    ${open.map((t) => `<article class="card story" id="tale-${t.id}"><header>${ico(GENRES[t.k].icon)}<div><small>${GENRES[t.k].name}, desde el año ${yearOf(t.from)}</small><h3>${esc(t.title)}</h3></div></header>${tale(sim, t, u)}<div class="acts"><button data-act="nw" data-id="tale:fijar:${t.id}" aria-pressed="${t.pin}">${t.pin ? 'Fijada' : 'Fijar'}</button><button data-act="nw" data-id="tale:descartar:${t.id}">Descartar</button></div></article>`).join('')}
    <div class="acts"><button data-act="nw" data-id="tale:otra:0">Contame otra</button></div>
    ${sec(`Terminadas (${done.length})`, done.map((t) => `<details class="fold" data-key="tale-${t.id}"><summary><b>${esc(t.title)}</b><span>${GENRES[t.k].name}, años ${yearOf(t.from)} a ${yearOf(t.end)}${unread(t) && !(t.id in u.fresh) ? ', sin leer' : ''}</span></summary>${tale(sim, t, u)}</details>`).join(''))}`;
}
export const talesPanel = (sim: Sim, u: TalesUi): string => (u.tab === 'fe' ? faithPanel(sim) : talesTab(sim, u));

/** «Hasta ahora» y «Mientras tanto». */
export function recapHtml(sim: Sim, r: Recap): string {
  return `<header><b>${r.title}</b><span>${esc(r.when)}</span><button class="x" data-act="nw" data-id="recap:" aria-label="Cerrar el resumen">×</button></header><ul>${r.points.map((p) => `<li><b>${p.tale ? `<button class="lk" data-act="nw" data-id="recap:${p.tale}">${esc(p.b)}</button>` : `<button class="lk" data-ev="${p.ev}">${esc(p.b)}</button>`}</b><span>${esc(p.s)}</span>${p.x >= 0 ? `<button class="lk" data-act="nw" data-id="at:${p.x},${p.y}">Ver lugar</button>` : ''}</li>`).join('')}</ul>${r.who.length ? `<p class="cast">${r.who.map((c) => `<span>${name(sim, c)}, ${esc(c.r)}</span>`).join('')}</p>` : ''}${r.ask ? `<p class="ask">Falta saber: ${esc(r.ask)}</p>` : ''}`;
}
/** Novedades sin leer: capítulos nuevos de las historias que se siguen y finales recientes. */
export const news = (sim: Sim): number => sim.st.tales.open.reduce((n, t) => n + unread(t), 0) + sim.st.tales.done.slice(-6).filter((t) => unread(t) > 0).length;
