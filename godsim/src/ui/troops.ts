import { FOOD_PER_HEAD, WAGE, census, demand } from '../economy/labor';
import { LEVEL, musterOf } from '../military/muster';
import { reserveOfTown } from '../military/reserve';
import { TURNS, turnOf, type Turn } from '../military/watch';
import type { Sim } from '../sim/sim';
import type { Job, Settlement } from '../sim/state';
import { esc, row } from './html';

/** Cuánta tropa tiene una ciudad, cuánta puede mantener y qué la frena, con las tres maneras de cambiarlo y lo que cuesta cada una. */
const many = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`, dec = (v: number) => v.toFixed(1).replace('.', ',');
const LIM = { '': 'nada: tiene los que quiere', comida: 'falta comida: la despensa no da para más', plata: 'falta plata: no hay con qué pagarles', gente: 'falta gente' };
export interface Outlook { n: number; lim: keyof typeof LIM; food: number; gold: number; share: number; parts: [string, number][] }
export function outlook(sim: Sim, s: Settlement, level = s.troop): Outlook | null {
  const k = sim.king(s.kingdom); if (!k) return null; const c = census(sim, s), A = Math.max(1, c.active + c.military + c.idle), j = demand(sim, s, A); let busy = 0; for (const q in j) if (q !== 'soldado') busy += Math.min(j[q as Job]!, s.quota[q as Job] ?? A);
  const m = musterOf(sim, s, k, A, busy, level); return { n: m.n, lim: m.lim || (m.n < 3 && A < 25 ? 'gente' : ''), food: m.n * FOOD_PER_HEAD, gold: m.n * (WAGE.soldado ?? 0), share: m.n / A, parts: m.parts };
}
export function upkeepBox(sim: Sim, s: Settlement): string {
  const o = outlook(sim, s); if (!o) return ''; const men = sim.mem(s.id).filter((p) => !p.dead && p.job === 'soldado'), res = reserveOfTown(sim, s), home = men.filter((p) => !p.army), turns = new Map<Turn, number>(); for (const p of home) { const t = turnOf(sim, p); turns.set(t, (turns.get(t) ?? 0) + 1); } const fix = s.quota.soldado;
  return `<dl>${row('Soldados', String(men.length))}${row('Reservistas', res.length ? `${many(res.length, 'vecino anotado', 'vecinos anotados')}, ${res.filter((p) => p.weapon).length} con arma propia` : 'nadie anotado')}${row('Puede sostener', many(o.n, 'soldado', 'soldados'))}${row('Qué la limita', LIM[o.lim])}${home.length ? row('Hoy', [...turns].map(([t, n]) => `${n} en ${TURNS[t]}`).join(', ')) : ''}</dl>
  <table class="jobs"><thead><tr><th>Cuánta tropa</th><th>Soldados</th><th>Comen por año</th><th>Cobran por año</th><th></th></tr></thead><tbody>${[-1, 0, 1].map((l) => { const q = outlook(sim, s, l)!, on = s.troop === l && fix === undefined; return `<tr><td>${esc(LEVEL[l][0])}</td><td>${q.n}</td><td>${Math.round(q.food)} de comida</td><td>${dec(q.gold)} de oro</td><td><button data-act="tropa" data-op="cuanta" data-id="${s.id}" data-n="${l}" aria-pressed="${on}"${on ? ' disabled' : ''}>${on ? 'Vigente' : 'Elegir'}</button></td></tr>`; }).join('')}</tbody></table>
  ${fix !== undefined ? `<p class="mute">Hay un cupo de ${fix} fijado a mano en Gente y trabajo, y ése manda. Elegir una de estas opciones lo quita.</p>` : ''}<details class="fold" data-key="mus-${s.id}"><summary>De dónde sale ese número<span>${Math.round(o.share * 100)} %</span></summary><dl>${o.parts.map(([t, v]) => row(t, `${v > 0 ? '+' : ''}${dec(v * 100)}`)).join('')}</dl></details>`;
}
