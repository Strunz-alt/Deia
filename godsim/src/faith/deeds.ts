import type { Command } from '../sim/commands';
import type { Sim } from '../sim/sim';
import type { HistEvent, Person } from '../sim/state';
import type { Act } from './types';

/** Lo que se ve de cada intervención. `clear`: qué tan imposible de explicar parece; `see`: desde cuán lejos se nota. */
interface Look { name: string; mood: number; clear: number; see?: number; /** Cómo lo registra la crónica si nadie más lo hizo. */ say?: (at: string) => string }
const L: Record<string, Look> = {
  rayo: { name: 'Rayo', mood: -1, clear: 0.35 }, fuego: { name: 'Incendio', mood: -1, clear: 0.25 }, tornado: { name: 'Tornado', mood: -1, clear: 0.35, see: 12 }, terremoto: { name: 'Terremoto', mood: -1, clear: 0.4, see: 14 }, tsunami: { name: 'Tsunami', mood: -1, clear: 0.5, see: 14 }, inundacion: { name: 'Inundación', mood: -1, clear: 0.3 },
  sequia: { name: 'Sequía', mood: -1, clear: 0.15 }, meteorito: { name: 'Meteorito', mood: -1, clear: 0.8, see: 18 }, volcan: { name: 'Erupción', mood: -1, clear: 0.5, see: 18 }, plaga: { name: 'Plaga', mood: -1, clear: 0.15 }, radiacion: { name: 'Radiación', mood: -1, clear: 0.6 }, corrupcion: { name: 'Corrupción', mood: -1, clear: 0.6 },
  maldicion: { name: 'Maldición', mood: -1, clear: 0.4, say: (a) => `Una sombra cae sobre alguien${a}, y desde ese día nada le sale bien.` }, locura: { name: 'Locura', mood: -1, clear: 0.25, say: (a) => `Alguien pierde la razón de un día para el otro${a}.` }, acido: { name: 'Lluvia ácida', mood: -1, clear: 0.6, say: (a) => `Cae una lluvia que quema${a}.` }, lava: { name: 'Lava', mood: -1, clear: 0.6 },
  fuerza: { name: 'Empujón', mood: -1, clear: 0.7, say: (a) => `Una fuerza sin cuerpo tira a la gente al suelo${a}.` }, bomba: { name: 'Bomba', mood: -1, clear: 0.7, see: 14 }, atomica: { name: 'Bomba atómica', mood: -1, clear: 0.95, see: 30 }, vacio: { name: 'Vacío', mood: -1, clear: 0.95 },
  cordura: { name: 'Cordura', mood: 1, clear: 0.6, say: (a) => `Quienes habían perdido la razón la recobran el mismo día${a}.` }, lluvia: { name: 'Lluvia', mood: 1, clear: 0.35, say: (a) => `Llueve de golpe${a}, sin nubes que lo anunciaran.` }, bendicion: { name: 'Bendición', mood: 1, clear: 0.75, say: (a) => `Una luz se queda un rato sobre la gente${a}.` },
  curacion: { name: 'Curación', mood: 1, clear: 0.85, say: (a) => `Heridos y enfermos se levantan sanos${a}.` }, purificar: { name: 'Purificación', mood: 1, clear: 0.6, say: (a) => `La tierra enferma amanece limpia${a}.` }, inmortalidad: { name: 'Inmortalidad', mood: 1, clear: 0.8 }, resurreccion: { name: 'Resurrección', mood: 1, clear: 1 },
  subir: { name: 'Tierra levantada', mood: 0, clear: 0.6, say: (a) => `El suelo se levanta solo${a}.` }, bajar: { name: 'Tierra hundida', mood: 0, clear: 0.6, say: (a) => `El suelo se hunde solo${a}.` }, bioma: { name: 'Tierra cambiada', mood: 0, clear: 0.75, say: (a) => `La tierra cambia de un día para otro${a}.` }, bosque: { name: 'Bosque repentino', mood: 1, clear: 0.6, say: (a) => `Crece un bosque en una noche${a}.` }, fertil: { name: 'Tierra fértil', mood: 1, clear: 0.5, say: (a) => `La tierra cansada vuelve a dar${a}.` },
  talar: { name: 'Bosque borrado', mood: -1, clear: 0.6, say: (a) => `Un bosque desaparece en una noche${a}.` }, calor: { name: 'Calor', mood: 0, clear: 0.2, say: (a) => `El aire se vuelve más caliente${a}.` }, frio: { name: 'Frío', mood: 0, clear: 0.2, say: (a) => `El aire se vuelve más frío${a}.` }, mena: { name: 'Veta nueva', mood: 1, clear: 0.4, say: (a) => `Aparece una veta donde no había nada${a}.` }, borrar: { name: 'Lugar borrado', mood: -1, clear: 0.85, say: (a) => `Lo que había en un lugar deja de estar${a}.` },
  gente: { name: 'Gente nueva', mood: 0, clear: 0.7 }, criatura: { name: 'Criatura', mood: 0, clear: 0.4 }, abatir: { name: 'Rayo sobre una criatura', mood: 1, clear: 0.7 }, arcano: { name: 'Don arcano', mood: 1, clear: 0.6 }, region: { name: 'Región única', mood: 0, clear: 0.7 }, alzar: { name: 'Obra de una noche', mood: 1, clear: 0.9, say: (a) => `Amanece una obra que nadie levantó${a}.` }, copiar: { name: 'Doble', mood: 0, clear: 0.9 },
  llenar: { name: 'Depósitos llenos', mood: 1, clear: 0.7, say: (a) => `Los depósitos amanecen llenos${a}.` }, vaciar: { name: 'Depósitos vacíos', mood: -1, clear: 0.6, say: (a) => `Los depósitos amanecen vacíos${a}.` }, joven: { name: 'Juventud', mood: 1, clear: 0.9 }, viejo: { name: 'Vejez', mood: -1, clear: 0.8 }, armar: { name: 'Armas aparecidas', mood: 1, clear: 0.6 }, entrenar: { name: 'Destreza repentina', mood: 1, clear: 0.4 }, reclutar: { name: 'Llamado a las armas', mood: 0, clear: 0.25 },
};
export const LOOKS = L;
const SEE = 8, CAP = 160, EYES = 500;
/** Poderes que caen sobre una sola persona. */
const ONE = new Set(['maldicion', 'locura', 'inmortalidad', 'resurreccion']);

/** Qué acto es una orden, y dónde. Editar una ficha o imponer una ley no tiene testigos: no es un acto. */
function aim(sim: Sim, c: Command): { k: string; x: number; y: number; r: number; id?: number } | null {
  switch (c.k) {
    case 'poder': return { k: c.p, x: c.x, y: c.y, r: c.r, id: c.id }; case 'terreno': return { k: c.op, x: c.x, y: c.y, r: c.r };
    case 'gente': return { k: 'gente', x: c.x, y: c.y, r: 3 }; case 'criatura': return { k: 'criatura', x: c.x, y: c.y, r: 2 }; case 'region': return { k: 'region', x: c.x, y: c.y, r: 5 };
    case 'bestia': { const b = c.op === 'abatir' && sim.st.creatures.find((q) => q.id === c.id); return b ? { k: 'abatir', x: b.x, y: b.y, r: 1 } : null; } case 'arcano': case 'copiar': { const p = sim.person(c.id); return p ? { k: c.k, x: p.x, y: p.y, r: 0, id: p.id } : null; }
    case 'gentes': return { k: c.op, x: c.x, y: c.y, r: c.r }; case 'alzar': return c.done ? { k: 'alzar', x: c.x, y: c.y, r: 1 } : null; case 'surtir': { const s = (c.op === 'llenar' || c.op === 'vaciar') && sim.sett(c.s); return s ? { k: c.op, x: s.x, y: s.y, r: s.radius } : null; }
    default: return null;
  }
}
export interface Draft { k: string; x: number; y: number; r: number; one: boolean; touched: Person[]; eyes: Person[]; dead: number; from: number }
/** Antes de obrar: quiénes están ahí y quiénes pueden verlo. Lo que se hace antes del primer día no lo recuerda nadie. */
export function before(sim: Sim, c: Command): Draft | null {
  if (!sim.tick) return null; const a = aim(sim, c), look = a && L[a.k]; if (!a || !look) return null; const far = a.r + (look.see ?? SEE), eyes: Person[] = [], in_: [Person, number][] = [];
  sim.pgrid.near(a.x, a.y, far, (p, d) => { if (p.dead) return; if (eyes.length < EYES) eyes.push(p); if (d <= Math.max(1, a.r)) in_.push([p, d]); });
  const one = ONE.has(a.k) || a.id !== undefined; let touched = in_.map(([p]) => p); if (one) { const p = (a.id ? sim.person(a.id) : undefined) ?? in_.sort((u, v) => u[1] - v[1] || u[0].id - v[0].id)[0]?.[0]; touched = p && a.k !== 'resurreccion' ? [p] : []; }
  return { k: a.k, x: a.x, y: a.y, r: a.r, one, touched, eyes, dead: sim.st.counters.deaths, from: sim.st.events.length };
}
const WORTH = new Set(['catastrofe', 'milagro', 'epidemia', 'criatura', 'magia']);
/** Después de obrar: queda el acto, con su hecho en la crónica si alguien lo vio. */
export function after(sim: Sim, d: Draft): void {
  const g = sim.st.god, look = L[d.k], dead = sim.st.counters.deaths - d.dead, brush = !!look.say && look.clear < 1 && d.k in BRUSH; if (brush && !d.eyes.length) return;
  let ev: HistEvent | undefined = sim.st.events.slice(d.from).filter((e) => WORTH.has(e.type)).sort((a, b) => b.imp - a.imp)[0]; const last = g.acts.at(-1);
  const same = last && last.mine && !last.done && last.k === d.k && sim.tick - last.t < 10 && Math.hypot(last.x - d.x, last.y - d.y) < 20 ? last : undefined, near = sim.livingSetts().map((s) => [s, Math.hypot(s.x - d.x, s.y - d.y) - s.radius] as const).filter(([, q]) => q < 10).sort((a, b) => a[1] - b[1] || a[0].id - b[0].id)[0]?.[0];
  if (!ev && !same?.ev && look.say && d.eyes.length > 1 && (brush || !d.one || d.touched.length)) ev = sim.log('milagro', look.say(near ? ` en ${near.name}` : ', lejos de cualquier ciudad'), brush ? 1 : 2, { x: d.x, y: d.y, set: near?.id, who: d.touched.length && d.touched.length < 4 ? d.touched.map((p) => p.id) : undefined });
  if (same) { const eyes = new Set(same.eyes); for (const p of d.eyes) if (eyes.size < EYES) eyes.add(p.id); same.eyes = [...eyes]; same.saw = same.eyes.length; same.n = Math.max(same.n, d.touched.length); same.dead += dead; for (const p of d.touched) if (same.hit.length < 8 && !same.hit.includes(p.id)) same.hit.push(p.id); same.ev ||= ev?.id ?? 0; return; }
  const hit = [...d.touched].sort((a, b) => +!!b.dead - +!!a.dead || b.fame - a.fame || a.id - b.id).slice(0, 8).map((p) => p.id); if (d.k === 'resurreccion' && ev?.who[0]) hit.push(ev.who[0]);
  keep(sim, { id: sim.id(), t: sim.tick, k: d.k, name: look.name, mine: true, mood: look.mood, clear: look.clear, x: d.x, y: d.y, r: d.r, ev: ev?.id ?? 0, hit, n: Math.max(d.touched.length, hit.length), dead, saw: d.eyes.length, eyes: d.eyes.map((p) => p.id), done: false, reads: [] });
}
const BRUSH: Record<string, true> = { subir: true, bajar: true, bioma: true, bosque: true, fertil: true, talar: true, calor: true, frio: true, mena: true, borrar: true };
/** Guarda un acto. Al faltar lugar se olvida primero lo natural y lo que nadie vio. */
export function keep(sim: Sim, a: Act): void {
  const l = sim.st.god.acts; l.push(a); if (l.length <= CAP) return; let i = l.findIndex((q) => q.done && (!q.mine || !q.saw)); if (i < 0) i = 0; l.splice(i, 1);
}
/** El acto detrás de un hecho de la crónica. */
export const actOf = (sim: Sim, ev: number): Act | undefined => sim.st.god.acts.find((a) => a.ev === ev);
export const actById = (sim: Sim, id: number): Act | undefined => sim.st.god.acts.find((a) => a.id === id);
