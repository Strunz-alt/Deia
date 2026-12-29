import { yearOf } from '../core/calendar';
import { VIEWS, believes, hasMe, kingdomMood, moodOf, type Mood } from '../faith/awe';
import { actById, actOf } from '../faith/deeds';
import { right, saying } from '../faith/read';
import type { Act } from '../faith/types';
import { eyeOf } from '../news/index';
import type { Sim } from '../sim/sim';
import type { Kingdom, Person, Religion, Settlement } from '../sim/state';
import { rcol } from '../render/palette';
import { bar, esc, link, row, sec, sw, tile, tiles } from './html';
import { kingLink, relg, settLink } from './inspector';

const mute = (t: string) => `<p class="mute">${t}</p>`;
export const moodWord = (m: { l: number; m: number }): string => (Math.max(m.l, m.m) < 12 ? 'sin amor ni temor marcados' : m.l - m.m > 12 ? 'más amor que temor' : m.m - m.l > 12 ? 'más temor que amor' : 'amor y temor parejos');
/** Qué pasó de verdad y qué cree la gente. Con los ojos de un reino sólo se ve lo segundo. */
export function beliefsOf(sim: Sim, ev: number): string { const a = actOf(sim, ev); return a ? sec('Lo que creen que pasó', actBody(sim, a)) : ''; }
function actBody(sim: Sim, a: Act): string {
  const all = !eyeOf(sim), k = eyeOf(sim), l = all ? a.reads : a.reads.filter((r) => sim.setts.get(r.s)?.kingdom === k), real = !all ? '' : a.mine ? `<p><b>Fue obra tuya:</b> ${esc(a.name.toLowerCase())}. ${a.n ? `Alcanzó a ${a.n} ${a.n === 1 ? 'persona' : 'personas'}` : 'No alcanzó a nadie'}${a.dead ? `, ${a.dead} ${a.dead === 1 ? 'murió' : 'murieron'}` : ''} y ${a.saw === 1 ? 'la vio una' : `la vieron ${a.saw}`}.</p>` : '<p><b>Pasó solo:</b> no tuviste nada que ver.</p>';
  if (!a.done) return `${real}${mute('Todavía lo están hablando. En unos días cada ciudad va a tener su versión.')}`; if (!l.length) return `${real}${mute(a.saw ? 'Quienes lo vieron no viven en ninguna ciudad, o ya se fueron.' : 'Nadie lo vio.')}`;
  return `${real}<ul class="plain">${l.map((r) => `<li>${sim.sett(r.s) ? settLink(sim, r.s) : esc(r.sn)}: ${esc(saying(r))}.${all ? ` <small class="${right(a, r) ? 'yes' : 'mute'}">${right(a, r) ? 'Acertaron.' : 'Se equivocan.'}</small>` : ''}</li>`).join('')}</ul>`;
}
const acts = (sim: Sim, l: Act[]) => l.map((a) => `<details class="fold" data-key="act-${a.id}"><summary><b>${esc(a.name)}</b><span>año ${yearOf(a.t)}${a.reads.length ? `, ${a.reads.filter((r) => right(a, r)).reduce((n, r) => n + r.n, 0)} de ${a.reads.reduce((n, r) => n + r.n, 0)} aciertan` : a.done ? ', sin testigos' : ', recién pasó'}</span></summary>${actBody(sim, a)}<div class="acts">${a.ev && sim.st.events.some((e) => e.id === a.ev) ? `<button data-ev="${a.ev}">Ver el hecho</button>` : ''}<button data-act="nw" data-id="at:${a.x},${a.y}">Ver en el mapa</button></div></details>`).join('');

/** Tu nombre, tu fe sumada persona por persona, los credos que te siguen y lo que se cree de tus actos. */
export function faithPanel(sim: Sim): string {
  const g = sim.st.god, m = moodOf(sim.st.people), creeds = sim.st.religions.filter((r) => !r.dead && hasMe(r)), seen = sim.st.people.filter(believes), by = [0, 1, 2].map((s) => seen.filter((p) => p.awe!.s === s).length), mine = g.acts.filter((a) => a.mine).slice(-12).reverse(), other = g.acts.filter((a) => !a.mine && a.reads.some((r) => r.who === 'dios')).slice(-6).reverse();
  return `<form class="godname" data-form="god"><label>Tu nombre divino<span class="inline"><input id="god-name" maxlength="24" value="${esc(g.name)}"><button>Cambiar</button></span></label></form>
    ${tiles(tile('poblacion', 'Creen en vos', m.n), tile('credos', 'Fe reunida', Math.round(m.f)), tile('reinos', 'Credos tuyos', creeds.length))}
    ${m.n ? `${bar('Amor', m.l)}${bar('Temor', m.m)}${mute(`De quienes creen, ${by[0]} lo vieron con sus ojos, a ${by[1]} se lo contaron y a ${by[2]} se lo enseñó su credo.`)}` : mute('Nadie cree en vos todavía. La gente cree por lo que ve: usá un poder cerca de una ciudad y esperá unos días a que lo hablen.')}
    ${sec('Por reino', sim.livingKings().map((k) => [k, kingdomMood(sim, k)] as const).filter(([, q]) => q.n).sort((a, b) => b[1].n - a[1].n).map(([k, q]) => `<div class="kv"><dt>${kingLink(k)}</dt><dd>${q.n} de ${q.all}, ${moodWord(q)}</dd></div>`).join(''))}
    ${sec('Los que rezan tu nombre', creeds.map((r) => `<div class="card"><div>${sw(rcol(r.color))}${link('religion', r.id, r.name)}<span>${sim.st.people.filter((p) => p.religion === r.id).length}</span></div><small>Te entienden como ${VIEWS[r.view ?? 'oculto'].name}. Sus fieles ${esc(r.rite)}.</small></div>`).join(''))}
    ${sec('Tus últimos actos', mine.length ? acts(sim, mine) : mute('Todavía no hiciste nada que alguien pudiera ver.'))}${sec('Lo que te atribuyen sin que hicieras nada', acts(sim, other))}`;
}
/** En la ficha de una persona. */
export function aweRows(sim: Sim, p: Person): string {
  const w = p.awe, g = sim.st.god.name; if (!w) return ''; const a = w.a ? actById(sim, w.a) : undefined, by = w.s === 2 ? 'se lo enseñó su credo' : w.s === 1 ? 'se lo contaron' : a ? `vio ${a.mine ? 'algo' : 'pasar algo'} en el año ${yearOf(a.t)}: ${a.name.toLowerCase()}` : 'por lo que vio hace mucho';
  return sec(`Lo que siente por ${g}`, `${bar('Fe', w.f)}${bar('Amor', w.l)}${bar('Temor', w.m)}<dl>${row('De dónde le viene', esc(by))}</dl>${believes(p) ? '' : mute('Escuchó hablar, pero no termina de creer.')}`);
}
const line = (m: Mood) => (m.n ? `${m.n} de ${m.all}, ${moodWord(m)}` : 'nadie cree en vos');
export const kingRow = (sim: Sim, k: Kingdom): string => row('Fe en vos', line(kingdomMood(sim, k)));
export const townRow = (sim: Sim, s: Settlement): string => row('Fe en vos', line(moodOf(sim.mem(s.id))));
/** En la ficha de un credo que tiene a quien juega como dios. */
export function creedRows(sim: Sim, r: Religion): string {
  if (!hasMe(r)) return ''; const v = VIEWS[r.view ?? 'oculto'], m = moodOf(sim.st.people.filter((p) => p.religion === r.id)), kin = sim.st.religions.filter((q) => q !== r && !q.dead && hasMe(q));
  return sec('Creen en vos', `<dl>${row('Te entienden como', esc(v.name))}${row('Qué enseñan', v.say)}${row('Fieles que creen', line(m))}</dl>${kin.length ? `<p>También te tienen como dios, a su modo: ${kin.map((q) => `${relg(sim, q.id)} (${VIEWS[q.view ?? 'oculto'].name})`).join(', ')}.${kin.some((q) => q.view !== r.view) ? ' Se toleran menos que dos credos ajenos: cada uno cree que el otro te entendió mal.' : ''}</p>` : ''}`);
}
