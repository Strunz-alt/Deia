import { yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import { ANIMALS, SPECIES } from '../entities/species';
import { EVENT_NAMES, chapters, type Filter } from '../history/chronicle';
import { techCost } from '../politics/kingdom';
import { TECHS, available, type TechBranch } from '../politics/tech';
import { rcol } from '../render/palette';
import type { Sim } from '../sim/sim';
import { bar, esc, lineChart, link, row, sec, sw } from './html';
import { doing, kingLink } from './inspector';

export type PanelId = 'reinos' | 'personas' | 'cronica' | 'tecnica' | 'datos' | 'credos';
export const PANELS: [PanelId, string][] = [['cronica', 'Crónica'], ['reinos', 'Reinos'], ['personas', 'Personas'], ['tecnica', 'Técnica'], ['credos', 'Credos'], ['datos', 'Datos']];
export interface PanelState { filter: Filter; people: { text: string; sort: 'fama' | 'edad' | 'poder' | 'muertos' }; tech: number; limit: number }
export const newPanelState = (): PanelState => ({ filter: { minImp: 3, type: '', text: '', kingdom: 0 }, people: { text: '', sort: 'fama' }, tech: 0, limit: 160 });
const opt = (v: string | number, t: string, cur: string | number) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`;

/** Controles fijos de cada panel (no se redibujan, para no perder el foco al escribir). */
export function controls(sim: Sim, id: PanelId, s: PanelState): string {
  const kings = (cur: number, all: string) => `${all ? opt(0, all, cur) : ''}${sim.livingKings().sort((a, b) => b.pop - a.pop).map((k) => opt(k.id, k.name, cur)).join('')}`;
  if (id === 'cronica') return `<input id="f-text" type="search" placeholder="Buscar en la historia" value="${esc(s.filter.text)}" aria-label="Buscar"><select id="f-imp" aria-label="Importancia">${opt(4, 'Sólo grandes hechos', s.filter.minImp)}${opt(3, 'Hechos importantes', s.filter.minImp)}${opt(1, 'Todo', s.filter.minImp)}</select><select id="f-type" aria-label="Tipo">${opt('', 'Todos los temas', s.filter.type)}${Object.entries(EVENT_NAMES).map(([k, v]) => opt(k, v, s.filter.type)).join('')}</select><select id="f-king" aria-label="Reino">${kings(s.filter.kingdom, 'Todos los reinos')}</select>`;
  if (id === 'personas') return `<input id="p-text" type="search" placeholder="Nombre, oficio o asentamiento" value="${esc(s.people.text)}" aria-label="Buscar personas"><select id="p-sort" aria-label="Orden">${opt('fama', 'Más célebres', s.people.sort)}${opt('edad', 'Más longevas', s.people.sort)}${opt('poder', 'Más ricas', s.people.sort)}${opt('muertos', 'Difuntas ilustres', s.people.sort)}</select>`;
  if (id === 'tecnica') return `<select id="t-king" aria-label="Reino">${kings(s.tech, '')}</select>`;
  return '';
}

export function panel(sim: Sim, id: PanelId, s: PanelState): string {
  const st = sim.st;
  switch (id) {
    case 'cronica': {
      const ch = chapters(sim, s.filter); if (!ch.length) return st.events.length ? '<p class="mute">Ningún hecho coincide con esos filtros.</p>' : '<p class="mute">La historia todavía no empezó. Colocá un pueblo en el mapa y dejá correr el tiempo.</p>';
      let left = s.limit, html = '';
      for (const c of ch) { if (left <= 0) break; html += `<article class="book"><h2>${c.title}</h2>${c.intro ? `<p class="intro">${esc(c.intro)}</p>` : ''}`; let dec = -1; for (const e of [...c.events].reverse()) { if (left-- <= 0) break; const y = yearOf(e.t), d = Math.floor((y - 1) / 10); if (d !== dec) { dec = d; html += `<h3>Años ${d * 10 + 1} a ${d * 10 + 10}</h3>`; } html += `<p class="ev i${e.imp}"><time>${y}</time>${e.x >= 0 ? `<button class="lk" data-ev="${e.id}">${esc(e.s)}</button>` : esc(e.s)}</p>`; } html += '</article>'; }
      return html + (left <= 0 ? '<button class="wide" data-act="more">Leer más atrás</button>' : '');
    }
    case 'reinos': {
      const L = sim.livingKings().sort((a, b) => b.pop - a.pop), D = st.kingdoms.filter((k) => k.dead).sort((a, b) => b.peak - a.peak).slice(0, 30), W = st.wars.filter((w) => !w.end), max = Math.max(1, ...L.map((k) => k.pop)); if (!st.kingdoms.length) return '<p class="mute">Todavía no hay reinos.</p>';
      return sec('Guerras en curso', W.map((w) => `<div class="kv"><dt>desde ${yearOf(w.start)}</dt><dd><b>${esc(w.name)}</b><br>${w.a.map((i) => kingLink(sim.king(i))).join(', ')} contra ${w.d.map((i) => kingLink(sim.king(i))).join(', ')}.<br>${w.lossA + w.lossD} ${w.lossA + w.lossD === 1 ? 'caído' : 'caídos'}.</dd></div>`).join('')) + sec(`Reinos vivos (${L.length})`, L.map((k) => `<div class="card"><div>${kingLink(k)}<span>${k.pop}</span></div><i class="mini"><b style="width:${(k.pop / max) * 100}%"></b></i><small>${sim.person(k.ruler) ? `${esc(sim.person(k.ruler)!.title)} ${link('persona', k.ruler, fullName(sim.person(k.ruler)!))}` : 'Sin gobernante'} · ${sim.livingSetts(k.id).length} asent. · ${Object.keys(k.techs).length} saberes</small></div>`).join('')) + sec('Reinos desaparecidos', D.map((k) => `<div class="kv"><dt>${yearOf(k.founded)}–${yearOf(k.dead)}</dt><dd>${kingLink(k)} <span class="mute">máx. ${k.peak}</span></dd></div>`).join(''));
    }
    case 'personas': {
      const q = s.people.text.trim().toLowerCase(), dead = s.people.sort === 'muertos', src = dead ? st.graves : st.people;
      const L = src.filter((p) => !q || fullName(p).toLowerCase().includes(q) || p.job.includes(q) || p.title.toLowerCase().includes(q) || (sim.setts.get(p.set)?.name.toLowerCase().includes(q) ?? false)), key = s.people.sort; L.sort((a, b) => (key === 'edad' ? a.born - b.born : key === 'poder' ? b.gold - a.gold : b.fame - a.fame) || a.id - b.id);
      return `<p class="mute">${L.length} ${L.length === 1 ? 'persona' : 'personas'}</p>` + L.slice(0, 80).map((p) => `<div class="card"><div>${link('persona', p.id, fullName(p))}<span>${Math.floor(sim.age(p))} años</span></div><small>${esc(p.title || (sim.adult(p) || p.dead ? p.job : 'niñez'))} · ${SPECIES[p.sp].name}${sim.setts.get(p.set) ? ' · ' + esc(sim.setts.get(p.set)!.name) : ''}${p.dead ? ` · murió en ${yearOf(p.dead)}` : ` · ${esc(doing(sim, p))}`}</small></div>`).join('');
    }
    case 'tecnica': {
      const k = sim.king(s.tech) && !sim.king(s.tech)!.dead ? sim.king(s.tech)! : sim.livingKings().sort((a, b) => b.pop - a.pop)[0]; if (!k) return '<p class="mute">Sin reinos no hay investigación.</p>'; s.tech = k.id;
      const can = new Set(available(k).map((t) => t.id)), br: TechBranch[] = ['Sustento', 'Oficios', 'Saber', 'Guerra'], sages = sim.livingSetts(k.id).reduce((a, x) => a + sim.mem(x.id).filter((p) => p.job === 'investigador').length, 0);
      return `<p>${kingLink(k)} cuenta con ${sages} ${sages === 1 ? 'investigador' : 'investigadores'} y conoce ${Object.keys(k.techs).length} de ${TECHS.length} técnicas.</p>` + br.map((b) => sec(b, TECHS.filter((t) => t.branch === b).sort((x, y) => x.tier - y.tier).map((t) => { const has = k.techs[t.id] !== undefined, now = k.research === t.id, cost = techCost(sim, k, t.id); return `<div class="tech ${has ? 'has' : now ? 'now' : can.has(t.id) ? 'can' : 'no'}"><div><b>${t.name}</b><span>${has ? `desde ${yearOf(k.techs[t.id])}` : now ? `${Math.min(99, Math.round((k.know / cost) * 100))} %` : can.has(t.id) ? 'a su alcance' : `requiere ${t.req.filter((r) => k.techs[r] === undefined).map((r) => TECHS.find((x) => x.id === r)!.name).join(' y ')}`}</span></div><small>${t.effect}</small>${now ? `<i class="mini"><b style="width:${Math.min(100, (k.know / cost) * 100)}%"></b></i>` : ''}</div>`; }).join(''))).join('');
    }
    case 'credos': {
      const f = new Map<number, number>(); for (const p of st.people) f.set(p.religion, (f.get(p.religion) ?? 0) + 1); const L = st.religions.filter((r) => f.get(r.id)).sort((a, b) => f.get(b.id)! - f.get(a.id)!), cu = new Map<number, number>(); for (const p of st.people) cu.set(p.culture, (cu.get(p.culture) ?? 0) + 1);
      return sec('Religiones', L.map((r) => `<div class="card"><div>${sw(rcol(r.color))}${link('religion', r.id, r.name)}<span>${f.get(r.id)}</span></div><small>${r.gods.map((g) => esc(g.name)).join(', ')} · virtud: ${esc(r.virtue)}</small></div>`).join('') || '<p class="mute">Nadie ha predicado todavía.</p>') + (f.get(0) ? `<p class="mute">${f.get(0)} personas no siguen ningún credo.</p>` : '') + sec('Culturas', st.cultures.filter((c) => cu.get(c.id)).sort((a, b) => cu.get(b.id)! - cu.get(a.id)!).map((c) => `<div class="card"><div><b>${esc(c.name)}</b><span>${cu.get(c.id)}</span></div><small>${esc(c.myth)} Acostumbran ${c.customs.map(esc).join(' y ')}. Tradición ${c.values.map(esc).join(' y ')}.</small></div>`).join('')) + sec('Credos olvidados', st.religions.filter((r) => r.dead).slice(-20).map((r) => row(`${yearOf(r.born)}–${yearOf(r.dead)}`, link('religion', r.id, r.name))).join(''));
    }
    case 'datos': {
      const c = st.counters, causes = Object.entries(c.byCause).sort((a, b) => b[1] - a[1]), mx = causes[0]?.[1] ?? 1, top = st.people.length || 1, wmax = Math.max(1, ...st.wildlife);
      return sec('Población del mundo', lineChart(st.stats.map((r) => [r[0], r[1]]), 'Habitantes')) + sec('Pueblos', SPECIES.map((d, k) => bar(d.plural, sim.spCount[k], top)).join('')) + sec('Balance', `<dl>${row('Nacimientos', String(c.births))}${row('Muertes', String(c.deaths))}${row('Rutas comerciales', String(st.routes.length))}${row('Clima global', `${st.climate > 0 ? '+' : ''}${st.climate.toFixed(1)} °C`)}${row('Sequías activas', String(st.droughts.length))}${row('Semilla', String(st.opts.seed))}</dl>`) + sec('De qué muere la gente', causes.map(([n, v]) => bar(n, v, mx)).join('')) + sec('Fauna', ANIMALS.map((a, k) => (st.extinct[k] ? `<div class="kv"><dt>${a.plural}</dt><dd class="warn">extintos en ${yearOf(st.extinct[k])}</dd></div>` : st.wildlife[k] ? bar(a.plural, st.wildlife[k], wmax, st.wildlife[k] < 12) : '')).join(''));
    }
  }
}
