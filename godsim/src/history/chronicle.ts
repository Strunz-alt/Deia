import { TPY, roman, yearOf } from '../core/calendar';
import type { Sim } from '../sim/sim';
import type { EventType, HistEvent } from '../sim/state';

export const EVENT_NAMES: Record<EventType, string> = { fundacion: 'Fundaciones', reino: 'Reinos', coronacion: 'Coronaciones', guerra: 'Guerras', batalla: 'Batallas', tratado: 'Tratados', asesinato: 'Asesinatos', rebelion: 'Rebeliones', tecnologia: 'Descubrimientos', epidemia: 'Epidemias', catastrofe: 'Catástrofes', migracion: 'Migraciones', caida: 'Caídas', extincion: 'Extinciones', religion: 'Religión', cultura: 'Culturas', muerte: 'Muertes y nacimientos', economia: 'Obras y comercio', milagro: 'Milagros', ley: 'Leyes y gobierno', justicia: 'Justicia', magia: 'Magia', criatura: 'Criaturas y aventuras' };
export interface Chapter { century: number; title: string; intro: string; events: HistEvent[] }
export interface Filter { minImp: number; type: EventType | ''; text: string; kingdom: number }

/** Arma el libro de historia: un capítulo por siglo, con una introducción calculada sobre los datos reales. */
export function chapters(sim: Sim, f: Filter): Chapter[] {
  const st = sim.st, by = new Map<number, HistEvent[]>(), q = f.text.trim().toLowerCase();
  for (const e of st.events) { if (e.imp < f.minImp || (f.type && e.type !== f.type) || (f.kingdom && !e.k.includes(f.kingdom)) || (q && !e.s.toLowerCase().includes(q))) continue; const c = Math.floor((yearOf(e.t) - 1) / 100) + 1; let l = by.get(c); if (!l) by.set(c, (l = [])); l.push(e); }
  return [...by.entries()].sort((a, b) => b[0] - a[0]).map(([c, events]) => ({ century: c, title: `Siglo ${roman(c)}`, intro: intro(sim, c), events }));
}
function intro(sim: Sim, c: number): string {
  const st = sim.st, from = (c - 1) * 100 * TPY, to = c * 100 * TPY, inC = (t: number) => t >= from && t < to, rows = st.stats.filter((r) => r[0] > (c - 1) * 100 && r[0] <= c * 100), out: string[] = [];
  if (rows.length > 1) { const a = rows[0][1], b = rows[rows.length - 1][1], r = b / Math.max(1, a); out.push(`El mundo pasó de ${a} a ${b} habitantes${r > 2 ? ': fue un siglo de expansión' : r < 0.8 ? ': fue un siglo de ruina' : ''}.`); }
  const n = (t: EventType) => st.events.filter((e) => e.type === t && inC(e.t)).length, wars = st.wars.filter((w) => inC(w.start)), worst = [...wars].sort((a, b) => b.lossA + b.lossD - a.lossA - a.lossD)[0], fund = n('fundacion');
  if (fund) out.push(fund === 1 ? 'Se fundó un asentamiento.' : `Se fundaron ${fund} asentamientos.`);
  if (wars.length) out.push(wars.length === 1 ? `Hubo una sola guerra: la ${worst.name}.` : `Estallaron ${wars.length} guerras; la más mortífera fue la ${worst.name}, con ${worst.lossA + worst.lossD} caídos.`); else if (rows.length > 20) out.push('No hubo guerras.');
  const top = st.kingdoms.filter((k) => k.founded < to && (!k.dead || k.dead > from)).map((k) => ({ k, p: Math.max(0, ...k.stats.filter((s) => s[0] > (c - 1) * 100 && s[0] <= c * 100).map((s) => s[1])) })).sort((a, b) => b.p - a.p)[0]; if (top?.p) out.push(`La potencia mayor fue ${top.k.name}, con ${top.p} almas.`);
  const pl = st.diseases.filter((d) => inC(d.start)).sort((a, b) => b.deaths - a.deaths)[0]; if (pl && pl.deaths > 5) out.push(`La ${pl.name} mató a ${pl.deaths} personas.`);
  return out.join(' ');
}
