import { yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import { CRAFT, CRAFTS, KNOWS, MASTER, isTech, jobsOf, nameOf } from '../lore/arts';
import { hurdle } from '../lore/finds';
import { lore } from '../lore/learn';
import { FADE, carriers, missing, recoverable } from '../lore/realm';
import { PAGES, tomes } from '../lore/tomes';
import type { Work } from '../juris/types';
import { shelf } from '../juris/works';
import { techCost } from '../politics/kingdom';
import { TECHS, available, type TechBranch } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { bar, esc, link, row, sec, tile, tiles } from './html';
import { kingLink, settLink, who } from './inspector';

const mute = (t: string) => `<p class="mute">${t}</p>`, low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1), cap = (t: string) => t.replace(/^(<b[^>]*>)?(.)/, (_, a, c) => (a ?? '') + c.toUpperCase()), many = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
const fold = (key: string, title: string, note: string, body: string) => `<details class="fold" data-key="${key}"><summary>${title}<span>${note}</span></summary><div>${body}</div></details>`;
const act = (op: string, d: Record<string, string | number>, text: string, on?: boolean) => `<button data-act="saber" data-id="${op}"${Object.entries(d).map(([k, v]) => ` data-${k}="${v}"`).join('')}${on === undefined ? '' : ` aria-pressed="${on}"`}>${text}</button>`;
export type LoreTab = 'tecnicas' | 'mejoras' | 'libros' | 'historia';
const TABS: [LoreTab, string][] = [['tecnicas', 'Técnicas'], ['mejoras', 'Mejoras'], ['libros', 'Libros'], ['historia', 'Lo que pasó']];

/** Cuántas personas sostienen una técnica, y si está por perderse. */
const hold = (sim: Sim, k: Kingdom, id: string): string => { const n = carriers(sim, k, id), left = Math.max(0, Math.ceil((FADE - (sim.tick - (k.wis.keep[id] ?? sim.tick))) / 10)); return n ? (n < 3 ? `<b class="warn">la ${n === 1 ? 'ejerce una sola persona' : 'ejercen dos personas'}</b>` : `la ejercen ${n} personas`) : k.wis.keep[id] === undefined ? 'recién llegada' : `<b class="warn">nadie la ejerce: se olvida en ${many(left, 'mes', 'meses')}</b>`; };

function techs(sim: Sim, k: Kingdom): string {
  const can = new Set(available(k).map((t) => t.id)), br: TechBranch[] = ['Sustento', 'Oficios', 'Saber', 'Guerra'], S = sim.livingSetts(k.id), job = (j: string) => S.reduce((a, x) => a + sim.mem(x.id).filter((p) => !p.dead && p.job === j).length, 0), weak = Object.keys(k.techs).filter((id) => k.wis.keep[id] !== undefined && carriers(sim, k, id) < 3).length;
  return tiles(tile('tecnica', 'Técnicas', `${Object.keys(k.techs).length} de ${TECHS.length}`), tile('desastres', 'En peligro', weak, weak > 0), tile('persona', 'Investigan', job('investigador')), tile('libro', 'Enseñan o copian', job('maestro') + job('escriba'))) + mute('Una técnica vive en la gente que la ejerce. Si muere la última persona que la sabía y nadie la aprendió, el reino la olvida.')
    + br.map((b) => sec(b, TECHS.filter((t) => t.branch === b).sort((x, y) => x.tier - y.tier).map((t) => {
      const has = k.techs[t.id] !== undefined, now = k.research === t.id, cost = techCost(sim, k, t.id), gone = k.wis.gone[t.id], lack = missing(sim, k, t), hid = k.wis.secret.includes(t.id), books = tomes(sim).filter((w) => w.art === t.id && !w.lost && w.at.some((i) => sim.sett(i)?.kingdom === k.id)).length;
      const side = has ? `desde ${yearOf(k.techs[t.id])}` : now ? `${Math.min(99, Math.round((k.know / cost) * 100))} %` : can.has(t.id) ? (lack ? `falta ${lack}` : 'a su alcance') : `requiere ${t.req.filter((r) => k.techs[r] === undefined).map(nameOf).join(' y ')}`;
      const more = has ? `<br><small>${cap(hold(sim, k, t.id))}${books ? `; ${many(books, 'libro la explica', 'libros la explican')}` : ''}${k.wis.how[t.id] ? `. ${esc(k.wis.how[t.id].charAt(0).toUpperCase() + k.wis.how[t.id].slice(1))}` : ''}.</small>` : gone ? `<br><small><b class="warn">Olvidada en el año ${yearOf(gone.t)}: ${esc(gone.why)}.</b>${recoverable(sim, k, t.id) ? ' Quedó en un libro que alguien puede leer.' : ''}</small>` : '';
      return `<div class="tech ${has ? 'has' : now ? 'now' : can.has(t.id) && !lack ? 'can' : 'no'}"><div><b>${t.name}</b><span>${side}</span></div><small>${t.effect}</small>${more}${now ? `<i class="mini"><b style="width:${Math.min(100, (k.know / cost) * 100)}%"></b></i>` : ''}<div class="acts">${has ? act('secreto', { r: k.id, i: t.id, n: hid ? 0 : 1 }, hid ? 'Es secreta: abrirla' : 'Guardar en secreto', hid) : can.has(t.id) && !lack && !now ? act('rumbo', { r: k.id, i: t.id, n: 1 }, 'Estudiar esto') : ''}</div></div>`;
    }).join(''))).join('');
}
function crafts(sim: Sim, k: Kingdom): string {
  const S = sim.livingSetts(k.id), here = CRAFTS.filter((d) => S.some((s) => s.edu.n[d.id])), F = [...sim.st.finds].sort((a, b) => b.y - a.y);
  const card = (id: string) => { const d = CRAFT[id], f = sim.st.finds.find((q) => q.m === id), l = S.filter((s) => s.edu.n[id]), hid = k.wis.secret.includes(id); return fold('mj-' + id, esc(d.name), l.length ? many(l.reduce((n, s) => n + s.edu.n[id], 0), 'persona', 'personas') : f?.end ? 'perdida' : 'de otros', `<p>${esc(d.does)}</p><dl>${f ? row('La ideó', `${f.by ? who(sim, f.by, esc(f.name)) : esc(f.name)}, en ${settLink(sim, f.set)}, año ${yearOf(f.y)}, ${esc(f.why)}`) : ''}${row('Sale de', [d.f, ...d.req].map((r) => nameOf(r).toLowerCase()).join(', ') + (d.after ? ` y «${low(CRAFT[d.after].name)}»` : ''))}${row('Rinde', Object.entries(d.gain).map(([j, g]) => `${j} hasta +${Math.round(g! * 100)} %`).join(', ') || esc(d.eco))}${row('En la economía', esc(d.eco))}${d.mil ? row('En la guerra', esc(d.mil)) : ''}${d.soc ? row('En la vida', esc(d.soc)) : ''}${f ? row('Llegó a', f.at.map((a) => `${settLink(sim, a.s)} <span class="mute">(${yearOf(a.t)}, ${esc(a.via)})</span>`).join('; ')) : ''}${f?.end ? row('Se perdió', `en el año ${yearOf(f.end)}`) : ''}</dl>${l.length ? `<div class="acts">${act('secreto', { r: k.id, i: id, n: hid ? 0 : 1 }, hid ? 'Es secreta: abrirla' : 'Guardar en secreto', hid)}</div>` : ''}`); };
  return mute('Las mejoras las idea alguien que domina su oficio, con materiales para probar y casi siempre un apuro. Rinden sólo en manos de quien las aprendió.') + sec(`Se practican acá (${here.length})`, here.map((d) => card(d.id)).join('') || mute('Nadie ideó ni aprendió ninguna todavía.')) + sec('En el resto del mundo', F.filter((f) => !here.some((d) => d.id === f.m)).map((f) => card(f.m)).join('') || mute('Ninguna que este reino no conozca.'));
}
function books(sim: Sim, k: Kingdom): string {
  const l = tomes(sim), here = l.filter((w) => w.at.some((i) => sim.sett(i)?.kingdom === k.id)), out = l.filter((w) => !here.includes(w)), S = sim.livingSetts(k.id), sh = S.filter((s) => shelf(sim, s)).length;
  const card = (w: Work) => fold('tm-' + w.id, `«${esc(w.t)}»`, w.lost ? 'perdido' : many(w.at.length, 'copia', 'copias'), `<p>${esc(w.says)}</p><dl>${row('Enseña', nameOf(w.art!))}${row('Lo escribió', `${who(sim, w.by, esc(w.name))}, en ${settLink(sim, w.set)}, año ${yearOf(w.y)}`)}${w.lost ? row('Se perdió', `en el año ${yearOf(w.lost)}${w.hid ? '. Dicen que quedó una copia bajo unas ruinas' : ''}`) : row('Está en', w.at.map((i) => settLink(sim, i)).join(', '))}${w.found ? row('Reapareció', `en el año ${yearOf(w.found)}`) : ''}</dl><div class="acts">${w.ban.includes(k.id) ? act('permitir', { r: k.id, n: w.id }, 'Volver a permitirlo') : w.lost ? '' : act('quemar', { r: k.id, n: w.id }, 'Prohibirlo y quemarlo')}</div>`);
  return tiles(tile('libro', 'Libros de oficio', here.length), tile('ciudades', 'Ciudades con estantes', `${sh} de ${S.length}`), tile('desastres', 'Perdidos en el mundo', l.filter((w) => w.lost).length)) + mute('Los escriben y copian los escribas, en pergamino o en arcilla. Quien lee puede aprender de ellos aunque no quede maestro. Si arde la biblioteca, se van con ella.') + sec('A mano', here.map(card).join('') || mute('Ninguno. Hace falta escritura, un lugar donde guardarlos y alguien con el oficio de escriba.')) + (out.length ? sec('En otras partes, o perdidos', out.map(card).join('')) : '');
}
export function lorePanel(sim: Sim, k: Kingdom, tab: LoreTab): string {
  const h = k.wis.hist, body = tab === 'mejoras' ? crafts(sim, k) : tab === 'libros' ? books(sim, k) : tab === 'historia' ? sec('Lo que se aprendió y lo que se olvidó', h.length ? `<ol class="bio">${h.slice(-60).reverse().map((e) => `<li><time>${yearOf(e.t)}</time>${esc(e.s)}</li>`).join('')}</ol>` : mute('Todavía no pasó nada.')) : techs(sim, k);
  return `<p>${kingLink(k)}</p><div class="sub" role="group" aria-label="Qué ver">${TABS.map(([id, n]) => `<button data-act="saber-tab" data-id="${id}" aria-pressed="${id === tab}">${n}</button>`).join('')}</div>${body}`;
}

/** Enseñanza y saberes de una ciudad. */
export function townLore(sim: Sim, s: Settlement): string {
  const k = sim.king(s.kingdom)!, m = sim.mem(s.id).filter((p) => !p.dead), adults = m.filter((p) => sim.adult(p)), n = (j: string) => adults.filter((p) => p.job === j), e = s.edu, ids = Object.keys(e.n).sort((a, b) => e.n[a] - e.n[b] || (a < b ? -1 : 1)), top = (id: string) => m.filter((p) => lore(p, id) >= KNOWS).sort((a, b) => lore(b, id) - lore(a, id) || a.id - b.id)[0], have = new Set(tomes(sim).filter((w) => w.at.includes(s.id)).map((w) => w.art));
  const line = (id: string) => { const p = top(id); return `<div class="kv"><dt>${esc(nameOf(id))}</dt><dd>${e.n[id] < 2 ? '<b class="warn">1 persona</b>' : `${e.n[id]} personas`}${p ? `. ${lore(p, id) >= MASTER ? 'Enseña' : 'Quien más sabe es'} ${who(sim, p.id)}` : ''}${have.has(id) ? '. Hay libro' : ''} ${act('foco', { s: s.id, i: id }, e.focus === id ? 'Se enseña primero' : 'Enseñar primero', e.focus === id)}</dd></div>`; };
  const next = CRAFTS.filter((d) => !e.n[d.id] && k.techs[d.f] !== undefined).map((d) => { const no = hurdle(sim, s, k, d); return `<div class="kv"><dt>${esc(d.name)}</dt><dd>${no ? esc(no) : `podría idearse. ${act('inspirar', { s: s.id, i: d.id }, 'Inspirar')}`}</dd></div>`; }).join('');
  return tiles(tile('libro', 'Adultos que leen', `${Math.round(e.lit)} %`), tile('tecnica', 'Saberes en uso', ids.length), tile('persona', 'Maestros', n('maestro').length), tile('cronica', 'Escribas', n('escriba').length))
    + sec('Quién enseña y qué se guarda', `<dl>${row('Escuela', sim.ofType(s, 'escuela').some((b) => b.lvl) ? `${n('maestro').length ? many(e.kids, 'lección a chicos este año', 'lecciones a chicos este año') : 'hay edificio, pero nadie enseña'}` : 'no hay')}${row('Universidad', sim.ofType(s, 'universidad').some((b) => b.lvl) ? 'quien lee aprende su oficio más rápido' : 'no hay')}${row('Libros', have.size ? many(have.size, 'saber por escrito', 'saberes por escrito') : shelf(sim, s) ? 'los estantes están vacíos' : 'no hay dónde guardarlos')}${n('escriba').length ? row('En el escritorio', e.pages >= PAGES ? (s.stock[R.LEATHER] < 1 && s.stock[R.CLAY] < 2 ? 'faltan pergamino o arcilla para el próximo libro' : 'todo lo que se sabe acá ya está escrito') : `${Math.round((e.pages / PAGES) * 100)} % del próximo libro`) : ''}</dl>`)
    + sec('Lo que se sabe hacer', ids.filter(isTech).map(line).join('') || mute('Todavía nada especial.')) + sec('Mejoras del oficio', ids.filter((i) => !isTech(i)).map(line).join('') || mute('Ninguna todavía.')) + (next ? sec('Lo que podría venir', next) : '');
}
/** Lo que alguien sabe hacer, con quién aprendió y a quién le enseñó. */
export function personLore(sim: Sim, p: Person): string {
  const l = Object.entries(p.know ?? {}).filter(([, v]) => v >= 8).sort((a, b) => b[1] - a[1]), kids = sim.st.people.filter((q) => q.guide === p.id && !q.dead), did = sim.st.finds.filter((f) => f.by === p.id), wrote = tomes(sim).filter((w) => w.by === p.id); if (!l.length && !p.guide && !did.length) return '';
  const lvl = (v: number) => (v >= MASTER ? 'Puede enseñarlo' : v >= KNOWS ? 'Lo ejerce' : 'Tiene nociones'), g = p.guide ? sim.anyone(p.guide) : undefined;
  return sec('Saberes', l.map(([id, v]) => `${bar(nameOf(id), v)}<p class="does">${lvl(v)}.${jobsOf(id).includes(p.job) && CRAFT[id]?.gain[p.job] ? ` Le rinde un ${(CRAFT[id].gain[p.job]! * v).toFixed(1).replace('.', ',')} % más.` : ''}</p>`).join('') + `<dl>${g ? row('Aprende con', `${who(sim, g.id)}${g.dead ? ' (ya no vive)' : ''}`) : ''}${kids.length ? row('Le enseña a', kids.slice(0, 8).map((q) => link('persona', q.id, esc(fullName(q)))).join(', ') + (kids.length > 8 ? ` y ${kids.length - 8} más` : '')) : ''}${did.length ? row('Ideó', did.map((f) => `${CRAFT[f.m].name.toLowerCase()} (${yearOf(f.y)})`).join(', ')) : ''}${wrote.length ? row('Escribió', wrote.map((w) => `«${esc(w.t)}»`).join(', ')) : ''}</dl>`);
}
