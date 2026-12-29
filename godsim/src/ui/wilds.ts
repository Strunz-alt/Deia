import { yearOf, TPY } from '../core/calendar';
import { MYTHS } from '../myth/bestiary';
import { MOODS, RDEF, REGION_STATE } from '../regions/data';
import { dealt, homeOf, lordOf, perilOf } from '../regions/life';
import type { Sim } from '../sim/sim';
import type { Creature, Region } from '../sim/state';
import { BIOMES } from '../world/biomes';
import { bar, esc, link, row, sec, tile, tiles } from './html';
import { hero, kingLink } from './inspector';
import { ico, myth } from './icons';
import type { Row } from './glance';

/** Regiones únicas y criaturas legendarias: fichas, listas y lo que dice el cursor. Sólo lee. */
const annals = (l: { t: number; s: string }[], n = 20): string => (l.length ? `<ol class="bio">${l.slice(-n).reverse().map((e) => `<li><time>${yearOf(e.t)}</time>${esc(e.s)}</li>`).join('')}</ol>` : mute('Todavía no pasó nada.'));
const mute = (s: string) => `<p class="mute">${s}</p>`;
const num = (v: number) => v.toLocaleString('es-AR', { maximumFractionDigits: 1 });
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const regionLink = (g: Region): string => link('region', g.id, g.name);
export const stateOf = (g: Region): string => REGION_STATE[g.state];
/** Qué lazo tiene la criatura con un reino, en palabras. */
const bond = (c: Creature, k: number): string => { const t = c.saga!.ties[k], v = Math.round(t?.v ?? 0), how = v > 40 ? 'lo aprecia' : v > 10 ? 'lo mira bien' : v < -40 ? 'lo odia' : v < -10 ? 'desconfía' : 'le es indiferente'; return t?.deal ? `${{ pacto: 'pacto de protección', comercio: 'comercia', tributo: 'recibe tributo' }[t.deal]} desde el año ${yearOf(t.since)}` : how; };

/** Renglones para el cuadro que sigue al cursor. */
export const regionRows = (sim: Sim, g: Region): Row[] => { const c = lordOf(sim, g), d = RDEF[g.kind], p = perilOf(sim, g); return [['Región única', g.name], ['Qué es', low(d.name)], ['Leyenda', g.legend], ['Criatura', c ? `${c.name}, ${MYTHS[c.sp].name.toLowerCase()}` : 'ninguna'], ['Peligro', `${num(p)} de 10`, p > 6], ['Recurso propio', `${d.res.n.toLowerCase()}, ${Math.floor(g.stock)} para juntar`], ['Estado de la región', `${stateOf(g)}, conserva ${Math.round(g.vit)} %`, g.state === 'perdida' || g.state === 'herida']]; };

export function regionSheet(sim: Sim, id: number): string {
  const g = sim.st.regions.find((q) => q.id === id); if (!g) return '<p>Esa región ya no existe.</p>'; const d = RDEF[g.kind], c = lordOf(sim, g), kin = [...new Set(d.kin)].map((q) => MYTHS.findIndex((m) => m.id === q)).filter((q) => q >= 0), k = sim.king(g.claim), know = g.known.map((q) => sim.king(q)).filter((q) => q && !q.dead), harm = Object.entries(g.harm).filter(([, n]) => n > 5).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return `${hero(c ? myth(MYTHS[c.sp].id, 'face xl') : ico('mundo', 'face xl'), `${d.name}, región única`, g.name, `${c ? `La habita ${link('criatura', c.id, c.name)}.` : g.state === 'huerfana' ? 'Quedó sin su criatura.' : 'No tiene dueña.'}`)}
  ${tiles(tile('desastres', 'Peligro de 10', num(perilOf(sim, g)), perilOf(sim, g) > 6), tile('oro', 'Para juntar', Math.floor(g.stock)), tile('aventura', 'Expediciones', g.visits), tile('guerras', 'Murieron acá', g.dead, g.dead > 0))}
  ${bar('Naturaleza', Math.min(100, g.vit), 100, g.vit < 45)}<p><i>${esc(g.legend)}</i></p>
  <dl>${row('Estado', stateOf(g))}${row('Bioma', BIOMES[d.main].name)}${row('Tamaño', `${g.t.length} casillas`)}${row('Terreno', esc(d.geo))}${row('Plantas', esc(d.flora))}${kin.length ? row('Viven con ella', kin.map((q) => esc(MYTHS[q].plural.toLowerCase())).join(', ')) : ''}${row('Recurso propio', `${esc(d.res.n.toLowerCase())}, no sale de ningún otro lado`)}${row('Ya se llevaron', String(g.taken))}${row('Para entrar', esc(d.ask))}${row('Efecto alrededor', esc(d.sway))}${row('La reclama', k && !k.dead ? kingLink(k) : 'nadie')}</dl>
  ${sec('Quién la conoce', know.length ? `<p>${know.map((q) => kingLink(q)).join(', ')}</p>` : mute('Ningún reino la encontró todavía.'))}${harm.length ? sec('Quién la daña', `<dl>${harm.map(([q, n]) => row(sim.king(+q) ? kingLink(sim.king(+q)) : 'Un reino que ya no existe', n > 80 ? 'mucho' : n > 35 ? 'bastante' : 'poco')).join('')}</dl>`) : ''}${sec('Historia', annals(g.log))}`;
}
/** La vida de una legendaria, dentro de la ficha de criatura. */
export function sagaBox(sim: Sim, c: Creature): string {
  const s = c.saga; if (!s) return ''; const g = homeOf(sim, c), ties = Object.keys(s.ties).map(Number).filter((k) => sim.king(k) && !sim.king(k)!.dead && (dealt(c, k) || Math.abs(s.ties[k].v) > 4)).sort((a, b) => Number(dealt(c, b)) - Number(dealt(c, a)) || Math.abs(s.ties[b].v) - Math.abs(s.ties[a].v)).slice(0, 8);
  return sec('Criatura legendaria', `<p>${esc(s.past)}</p><dl>${g ? row('Su tierra', regionLink(g)) : ''}${row('Edad', `unos ${Math.floor(s.age + (sim.tick - c.born) / TPY)} años`)}${row('Carácter', `${esc(s.mood)}. ${esc(MOODS[s.mood].say)}`)}${row('Ahora está', s.awake ? 'despierta' : 'dormida: deja en paz a quien no se le acerque')}${row('Fama', s.rep > 60 ? 'la conoce todo el mundo' : s.rep > 25 ? 'se habla mucho de ella' : 'pocos saben que existe')}</dl>`)
    + sec('Trato con los reinos', ties.length ? `<dl>${ties.map((k) => row(kingLink(sim.king(k)), bond(c, k))).join('')}</dl>` : mute('No trató con nadie todavía.')) + sec('Lo que hizo', annals(s.log));
}
export const regionList = (sim: Sim): string => sec('Regiones únicas', sim.st.regions.map((g) => { const c = lordOf(sim, g); return `<div class="card myth">${c ? myth(MYTHS[c.sp].id) : ico('mundo', 'big')}<div>${regionLink(g)} <span class="mute">${esc(RDEF[g.kind].name.toLowerCase())}, ${stateOf(g)}, peligro ${num(perilOf(sim, g))}</span><p>${c ? `${link('criatura', c.id, c.name)}, ${c.saga?.awake ? 'despierta' : 'dormida'}. ` : 'Sin criatura. '}${g.known.length ? `La ${g.known.length === 1 ? 'conoce un reino' : `conocen ${g.known.length} reinos`}.` : 'Nadie la encontró.'}</p></div></div>`; }).join('') || mute('Este mundo no tiene. Se agregan desde Creación, en Regiones únicas.'));
