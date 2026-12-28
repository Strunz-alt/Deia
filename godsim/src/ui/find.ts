import { fullName } from '../entities/life';
import { LAYERS, type Layer } from '../render/overlay';
import type { Sim } from '../sim/sim';
import { CATEGORIES, catById, homeOf } from './catalog';
import { esc } from './html';
import { crest, ico, iconUrl, portrait, townPic } from './icons';
import { PANELS, panelIcon, type PanelId } from './panels';
import { toolById, type Tool } from './tools';

/** Un solo buscador para poderes, ventanas, capas, ciudades, reinos y personas. */
export interface Found { tools: Tool[]; panels: PanelId[]; layers: Layer[]; kings: number[]; towns: number[]; people: number[] }
export const fold = (t: string): string => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Qué tan bien coincide: empieza así, empieza una palabra así, lo contiene. Cero si no. */
export function fit(text: string, q: string): number { const t = fold(text); return t.startsWith(q) ? 3 : t.includes(` ${q}`) ? 2 : t.includes(q) ? 1 : 0; }
function best<T>(l: T[], q: string, name: (v: T) => string, max: number, also: (v: T) => number = () => 0): T[] { const out: [T, number, number][] = []; l.forEach((v, i) => { const f = fit(name(v), q) || also(v); if (f) out.push([v, f, i]); }); return out.sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, max).map(([v]) => v); }

export function search(sim: Sim, text: string, cat = ''): Found {
  const q = fold(text.trim()), out: Found = { tools: [], panels: [], layers: [], kings: [], towns: [], people: [] }, pool = CATEGORIES.filter((c) => !cat || c.id === cat).flatMap((c) => c.subs.flatMap((s) => s.tools)).map(toolById).filter((t): t is Tool => !!t);
  if (!q) { if (cat) out.tools = pool; return out; }
  // Un poder también aparece por su categoría o por lo que hace, pero después de los que llevan ese nombre.
  out.tools = best(pool, q, (t) => t.name, 24, (t) => { const h = homeOf(t.id); return h && (fit(h[0].name, q) || fit(h[1].name, q)) ? 0.6 : q.length > 2 && fold(t.desc).includes(q) ? 0.3 : 0; }); if (cat) return out;
  out.panels = best(PANELS, q, (p) => p[1], 5, (p) => (fold(p[2]).includes(q) ? 0.5 : 0)).map((p) => p[0]); out.layers = best(LAYERS, q, (l) => l.name, 4, (l) => (fold(l.desc).includes(q) ? 0.5 : 0)).map((l) => l.id);
  out.kings = best(sim.livingKings().sort((a, b) => b.pop - a.pop), q, (k) => k.name, 6).map((k) => k.id); out.towns = best(sim.livingSetts().sort((a, b) => b.pop - a.pop), q, (s) => s.name, 6).map((s) => s.id);
  if (q.length > 1) out.people = best(sim.st.people.filter((p) => !p.dead).sort((a, b) => b.fame - a.fame), q, (p) => fullName(p), 8, (p) => (p.nick ? fit(p.nick, q) : 0)).map((p) => p.id);
  return out;
}
export const empty = (f: Found): boolean => !Object.values(f).some((l: unknown[]) => l.length);

/** `slot` dibuja un casillero igual al de la barra. */
export function findHtml(sim: Sim, f: Found, text: string, slot: (t: Tool) => string): string {
  const part = (t: string, b: string) => (b ? `<section><h3>${t}</h3>${b}</section>` : ''), hit = (attr: string, img: string, name: string, sub: string) => `<button class="rule" ${attr}>${img}<span><b>${esc(name)}</b><small>${esc(sub)}</small></span></button>`, go = (kind: string, id: number, img: string, name: string, sub: string) => hit(`data-go="${kind}:${id}" data-found="1"`, img, name, sub);
  if (empty(f)) return `<p class="mute">${text.trim() ? `Nada se llama «${esc(text.trim())}». Probá con parte del nombre.` : 'Escribí el nombre de un poder, una ventana, una capa, una ciudad, un reino o una persona. También sirve una categoría o lo que hace el poder.'}</p>`;
  return part('Poderes', f.tools.length ? `<div class="set">${f.tools.map(slot).join('')}</div>` : '')
    + part('Lugares y personas', f.kings.length + f.towns.length + f.people.length ? `<div class="deck">${f.kings.map((id) => { const k = sim.king(id)!; return go('reino', id, crest(k), k.name, `reino, ${k.pop} habitantes`); }).join('')}${f.towns.map((id) => { const s = sim.sett(id)!; return go('asentamiento', id, townPic(sim, s, 'face'), s.name, `ciudad de ${sim.king(s.kingdom)?.name ?? 'nadie'}, ${s.pop} habitantes`); }).join('')}${f.people.map((id) => { const p = sim.person(id)!; return go('persona', id, portrait(sim, p, 'face'), fullName(p), `${p.title || p.job}${sim.sett(p.set) ? `, ${sim.sett(p.set)!.name}` : ''}`); }).join('')}</div>` : '')
    + part('Ventanas y capas', f.panels.length + f.layers.length ? `<div class="deck">${f.panels.map((id) => { const p = PANELS.find((q) => q[0] === id)!; return hit(`data-panel="${id}" data-found="1"`, ico(panelIcon(id), 'big'), p[1], p[2]); }).join('')}${f.layers.map((id) => { const l = LAYERS.find((q) => q.id === id)!; return hit(`data-layer="${id}" data-found="1"`, `<img class="ico big" src="${iconUrl(layerIcon(id))}" alt="">`, `Capa ${l.name}`, l.desc); }).join('')}</div>` : '');
}
export const layerIcon = (id: Layer): string => ({ ninguna: 'natural', economia: 'oro', militar: 'espada' } as Partial<Record<Layer, string>>)[id] ?? id;
export const catChips = (cat: string): string => `<div class="pick"><button data-findcat="" aria-pressed="${!cat}">Todo</button>${CATEGORIES.map((c) => `<button data-findcat="${c.id}" aria-pressed="${c.id === cat}">${catById(c.id)!.name}</button>`).join('')}</div>`;

