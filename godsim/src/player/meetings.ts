import { affinity, fullName, g, marry, relate } from '../entities/life';
import { SPECIES } from '../entities/species';
import { wedLock } from '../divine/realm';
import { dowry } from '../law/family';
import type { Sim } from '../sim/sim';
import { P, S, type Person, type Task } from '../sim/state';
import { dist, no } from './me';
import { goMeet } from './touch';

/** Para qué se acerca el personaje a alguien. */
export const TO = { TALK: 0, COURT: 1, BLESS: 2, ARREST: 3 } as const;
export const bondOf = (a: Person, b: number): number => a.rel.find((r) => r.id === b)?.v ?? 0;
export const talk = (sim: Sim, p: Person, q: Person): string => goMeet(sim, p, q, TO.TALK) || `Vas a hablar con ${fullName(q)}.`;
const mood = (v: number): string => (v >= 70 ? 'te adora' : v >= 35 ? 'te aprecia' : v >= 8 ? 'le caés bien' : v > -8 ? 'le das igual' : v > -40 ? 'no te soporta' : 'te odia');

/** Llegó hasta la persona: ocurre aquello para lo que fue. */
export function arrived(sim: Sim, p: Person, t: Task): string {
  const q = sim.person(t.id); if (!q || q.dead) return ''; if (dist(p, q.x, q.y) > 9) return no(`${q.name} se fue antes de que llegaras.`);
  if (t.a === TO.COURT) return court(sim, p, q);
  if (t.a === TO.BLESS) { const d = SPECIES[q.sp], f = sim.st.player?.fervor ?? 0; q.happy = Math.min(100, q.happy + 8 + f * 0.1); q.hp = Math.min(d.hp, q.hp + 6 + f * 0.14); relate(q, p.id, 8 + Math.round(f / 12)); sim.fx.push({ k: 'cura', x: q.x, y: q.y }); return `Bendijiste a ${fullName(q)}: ${mood(bondOf(q, p.id))}.`; }
  if (t.a === TO.ARREST) {
    const c = sim.docket(q.set).find((o) => (o.suspect === q.id || (o.author === q.id && o.ev >= 12)) && (o.stage === 'juicio' || o.stage === 'denunciado' || o.stage === 'oculto')); if (!c) { relate(q, p.id, -20); return no(`No hay ninguna causa contra ${fullName(q)}. Se ofende, y con razón.`); }
    if (q.skills[S.COMBAT] + q.pers[P.COU] * 0.5 > p.skills[S.COMBAT] + 45 && sim.rng.chance(0.35)) return no(`${q.name} forcejea y se te escapa.`);
    if (c.stage !== 'juicio') { c.suspect = q.id; c.ev = Math.max(c.ev, 40); c.stage = 'juicio'; c.at = sim.tick; } else c.ev = Math.min(100, c.ev + 8); c.guard = p.id; q.held = sim.tick + 30; q.path = null; q.task = null; p.fame += 1; return `Detuviste a ${fullName(q)}. Espera el juicio encerrado.`;
  }
  const v = bondOf(q, p.id); return `Charlaste con ${fullName(q)}: ${mood(v)} (${v > 0 ? '+' : ''}${Math.round(v)}).`;
}
/** El cortejo suma trato; cuando ya hay cariño, se pide la mano. */
function court(sim: Sim, p: Person, q: Person): string {
  const why = wedLock(sim, p, q); if (why) return no(why); const gap = Math.abs(sim.age(p) - sim.age(q)) / SPECIES[p.sp].life; relate(q, p.id, Math.round(6 + p.pers[P.SOC] * 0.08 + affinity(p, q) * 10)); relate(p, q.id, 8); const v = bondOf(q, p.id);
  if (v < 40) return `${fullName(q)} ${v > 15 ? 'sonríe cuando te ve' : 'todavía te estudia con distancia'} (${Math.round(v)} de 40 para pedir su mano).`;
  if (!sim.rng.chance(Math.min(0.95, 0.35 + v / 130 - gap * 1.5))) { relate(q, p.id, -6); return no(`${fullName(q)} te pide tiempo.`); }
  if (q.set !== p.set) { const s = sim.sett(p.set); if (s) { q.set = s.id; q.home = 0; q.path = null; q.task = { k: 'migrar', x: s.x, y: s.y, ph: 0, t: 0, id: s.id, a: 0, b: 0 }; } } marry(sim, p, q); const s = sim.sett(p.set); if (s) dowry(sim, s, p, q); sim.fx.push({ k: 'milagro', x: p.x, y: p.y, r: 1 }); return `¡Te casaste con ${fullName(q)}! ${g(q, 'Emocionado', 'Emocionada')}, se muda con vos.`;
}
