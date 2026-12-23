import { yearOf } from '../core/calendar';
import { BRANCHES, LAW } from '../law/catalog';
import { CITY_LAW } from '../law/city';
import { active, under } from '../law/legal';
import { PRINCIPLES } from '../law/principles';
import { CLASH, RANK_NAMES, RANK_NOTES, clash, entrenched, ordName, rankOf, sourceOf, written, type Rank } from '../law/ranks';
import type { Sim } from '../sim/sim';
import type { Kingdom, Settlement } from '../sim/state';
import { esc, sec } from './html';
import { settLink } from './inspector';

const mute = (t: string) => `<p class="mute">${t}</p>`;
const step = (r: Rank, key: string, n: string, body: string) => `<details class="fold step${r}" data-key="rk-${key}-${r}"><summary><b>${RANK_NAMES[r]}</b><span>${n}</span></summary><p>${RANK_NOTES[r]}</p>${body}</details>`;
const count = (n: number) => `${n} ${n === 1 ? 'norma' : 'normas'}`;
const group = (l: string[], f: (id: string) => string): string => Object.entries(BRANCHES).map(([b, n]) => { const q = l.filter((id) => LAW[id].branch === b); return q.length ? `<h4 class="rung">${n}<span>${q.length}</span></h4><ul class="norms">${q.map((id) => `<li>${f(id)}</li>`).join('')}</ul>` : ''; }).join('');
const struck = (sim: Sim, k: Kingdom, s?: Settlement): string => { const l = k.legal.struck.filter((q) => !s || q.set === s.id).slice(-12).reverse(); return sec('Normas que cayeron por chocar con una superior', l.length ? `<ol class="bio">${l.map((q) => `<li><time>${yearOf(q.t)}</time>${s ? '' : `${settLink(sim, q.set)}: `}«${esc(ordName(q.id))}», ${q.rank === 2 ? 'ordenanza' : 'ley de la ciudad'}, ${q.by === q.id ? 'por excluir una ley del reino' : `por «${esc(ordName(q.by))}»`}</li>`).join('')}</ol>` : mute('Ninguna todavía.')); };
const HOW = `<p>De arriba hacia abajo manda la norma de más rango. Si una de abajo la contradice, no rige o termina anulada.</p>`;

/** Pestaña Jerarquía de un reino. */
export function realmRanks(sim: Sim, k: Kingdom): string {
  const laws = active(k).map((l) => l.id), top = laws.filter((id) => rankOf(k, id) === 5), low = laws.filter((id) => rankOf(k, id) === 4), setts = sim.livingSetts(k.id), prin = PRINCIPLES.filter((p) => k.legal.prin.some((q) => (typeof q === 'string' ? q : (q as { id: string }).id) === p.id));
  const btn = (id: string) => (LAW[id].branch === 'constitucional' ? '<small>por su materia</small>' : `<button class="mini" data-act="rank" data-id="${id}" data-n="${entrenched(k, id) ? 0 : 1}">${entrenched(k, id) ? 'Sacar de la constitución' : 'Llevar a la constitución'}</button>`), per = (f: (s: Settlement) => string[]) => { const l = setts.map((s) => [s, f(s)] as const).filter(([, q]) => q.length); return l.length ? `<dl>${l.map(([s, q]) => `<div class="kv"><dt>${settLink(sim, s.id)}</dt><dd>${q.map((t) => esc(t)).join(', ')}</dd></div>`).join('')}</dl>` : mute('Ninguna ciudad tiene.'); }, sum = (f: (s: Settlement) => number) => setts.reduce((a, s) => a + f(s), 0);
  return `${HOW}${mute(written(k) ? 'Hay constitución escrita: reformarla pide tres de cada cinco votos.' : 'No hay constitución escrita: las leyes fundamentales se cambian con mayoría simple. Aparece al limitar el poder por ley o al llevar una ley común a la constitución.')}<div class="pyramid">
  ${step(5, 'k', count(top.length + prin.length), group(top, (id) => `${esc(LAW[id].name)} ${btn(id)}`) + (prin.length ? `<h4 class="rung">Principios<span>${prin.length}</span></h4><ul class="norms">${prin.map((p) => `<li>${esc(p.name)}</li>`).join('')}</ul>` : ''))}
  ${step(4, 'k', count(low.length), group(low, (id) => `${esc(LAW[id].name)} ${btn(id)}`) || mute('Ninguna.'))}
  ${step(3, 'k', count(sum((s) => Object.keys(s.city.fuero).length + (s.statute?.length ?? 0))), per((s) => [...Object.keys(s.city.fuero).map((id) => (s.city.fuero[id].on ? LAW[id].name : `sin ${LAW[id].name}`)), ...(s.statute ?? []).map((id) => LAW[id]?.name ?? '').filter(Boolean)]))}
  ${step(2, 'k', count(sum((s) => s.city.ord.length)), per((s) => s.city.ord.map((o) => ordName(o.id))))}
  ${step(1, 'k', count(sum((s) => s.city.rooted.length)), per((s) => s.city.rooted.map(ordName)))}</div>${struck(sim, k)}`;
}
/** Pestaña Jerarquía de una ciudad: qué rige acá y de qué escalón viene. */
export function cityRanks(sim: Sim, s: Settlement): string {
  const k = sim.king(s.kingdom); if (!k) return ''; const here = under(sim, s)!.legal.laws.filter((l) => !l.off).map((l) => l.id), by = (r: Rank) => here.filter((id) => sourceOf(sim, s, id) === r), out = Object.keys(s.city.fuero).filter((id) => !s.city.fuero[id].on), list = (l: string[]) => group(l, (id) => esc(LAW[id].name)) || mute('Ninguna.'), dead = Object.keys(s.city.fuero).filter((id) => s.city.fuero[id].on !== here.includes(id)), bars = Object.keys(CLASH).map((id) => [id, clash(sim, s, id)]).filter(([, b]) => b);
  const local = s.city.rooted.filter((id) => LAW[id]), mute1 = local.filter((id) => sourceOf(sim, s, id) !== 1);
  return `${HOW}<div class="pyramid">
  ${step(5, 'c', count(by(5).length), list(by(5)))}
  ${step(4, 'c', count(by(4).length), list(by(4)) + (out.length ? `<p>La ciudad excluye: ${out.map((id) => esc(LAW[id].name)).join(', ')}.</p>` : ''))}
  ${step(3, 'c', count(by(3).length), list(by(3)) + (dead.length ? `<p class="warn">No rigen porque la constitución dice otra cosa: ${dead.map((id) => esc(LAW[id].name)).join(', ')}.</p>` : ''))}
  ${step(2, 'c', count(s.city.ord.length), s.city.ord.length ? `<ul class="norms">${s.city.ord.map((o) => `<li>${esc(CITY_LAW[o.id].name)}</li>`).join('')}</ul>` : mute('El concejo no dictó ninguna.'))}
  ${step(1, 'c', count(by(1).length), list(by(1)) + (mute1.length ? mute(`También son costumbre, pero ya las cubre una norma escrita: ${mute1.map((id) => esc(LAW[id].name)).join(', ')}.`) : ''))}</div>
  ${bars.length ? sec('Ordenanzas que hoy no se pueden dictar', `<dl>${bars.map(([id, b]) => `<div class="kv"><dt>${esc(ordName(id))}</dt><dd>choca con «${esc(LAW[b].name)}»</dd></div>`).join('')}</dl>`) : ''}${struck(sim, k, s)}`;
}
