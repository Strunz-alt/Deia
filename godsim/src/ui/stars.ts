import { yearOf } from '../core/calendar';
import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';
import { CRAFTS, best, measure, shines, type Craft } from '../society/renown';
import { esc, row, sec } from './html';
import { kingLink } from './inspector';

const ALL = Object.keys(CRAFTS) as Craft[], dec = (n: number) => n.toFixed(1).replace('.', ',');
/** Los más destacados de cada oficio, con el mínimo que hace falta para figurar y de dónde sale. */
export function starsPanel(sim: Sim): string {
  return ALL.map((c) => {
    const d = CRAFTS[c], m = measure(sim, c), l = best(sim, c), max = l[0]?.w ?? 1;
    return sec(d.name, `<p class="mute">${m.n ? `${d.one} promedio suma ${dec(m.avg)} ${d.did}, contando a los ${m.n} que hubo. Para figurar acá hacen falta al menos ${m.min}, y que salga bien ${c === 'legislador' ? 'la mitad' : 'más de la mitad'} de lo que intenta.` : `Todavía nadie tiene ${d.tries}. El mínimo empieza en ${m.min} ${d.did} y sube con el promedio.`}</p>`
      + (l.length ? `<ol class="stars">${l.slice(0, 15).map((r, i) => { const p = sim.anyone(r.id), dead = !p || !!p.dead; return `<li class="fav-row${dead ? ' gone' : ''}"><b class="nth">${i + 1}</b><div><b>${p ? `<button class="lk" data-go="persona:${r.id}:logros">${esc(r.name)}</button>` : esc(r.name)}${dead ? ' †' : ''}</b><small>${r.k ? `${kingLink(sim.king(r.k))}. ` : ''}${r.last ? `Lo último: ${esc(r.last)}, año ${yearOf(r.t)}.` : ''}</small><i class="mark" style="--w:${Math.round((r.w / max) * 100)}%"></i></div><span class="score"><b>${r.w}</b><small>de ${r.n}</small></span></li>`; }).join('')}</ol>` : m.n ? `<p class="mute">Por ahora nadie llega. Quien más se acerca tiene ${Math.max(...Object.values(sim.st.stars[c]).map((r) => r.w))}.</p>` : ''));
  }).join('');
}
/** En la ficha de una persona: qué hizo en cada oficio y si se destaca. */
export function starRows(sim: Sim, p: Person): string {
  return ALL.map((c) => { const r = sim.st.stars[c][p.id]; if (!r) return ''; const on = shines(c, r, measure(sim, c).min); return row(c === 'general' ? 'Al mando' : c === 'abogado' ? 'Como abogado' : 'Como legislador', `${r.w} ${CRAFTS[c].did} de ${r.n}${on ? `, <b>${CRAFTS[c].honour.replace(' de su tiempo', '')}</b>` : ''}`); }).join('');
}
