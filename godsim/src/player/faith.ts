import { mkTask } from '../ai/people';
import { goTo } from '../ai/move';
import { W, at } from '../economy/jobs';
import { nearestBuilding } from '../economy/buildings';
import { convert, fullName, relate } from '../entities/life';
import { SPECIES } from '../entities/species';
import { foundReligion } from '../politics/beliefs';
import type { Sim } from '../sim/sim';
import { P, S, type Person } from '../sim/state';
import { folk } from './harm';
import { dist, no, say } from './me';
import { TO } from './meetings';
import { begin } from './still';
import { goMeet } from './touch';
import type { Action } from './types';

const priest = (_s: Sim, p: Person) => p.job === 'sacerdote' && !p.army;
const pious = (_s: Sim, p: Person) => (p.religion ? '' : 'Todavía no tenés una fe que predicar: rezá y fundá un credo.');
const fervor = (sim: Sim, n: number): string => { const f = sim.st.player?.fervor ?? 0; return f < n ? `Hace falta fervor ${n}: tenés ${Math.round(f)}. Se junta rezando.` : ''; };
export const FAITH: Action[] = [
  { id: 'orar', name: 'Rezar', icon: 'dones', desc: 'Ocho días de oración. Los fieles cercanos se suman y crece tu fervor, que da fuerza a tus sermones y milagros.', show: priest, run: (sim, p) => { begin(sim, p, 'orar', 8); return 'Empezás a rezar.'; } },
  { id: 'predicar', name: 'Predicar', icon: 'predicar', desc: 'Doce días hablándole a la gente: se acercan a escucharte y, si convencés, abrazan tu fe. Funciona mejor donde hay gente.', cd: 14, show: priest, lock: pious, run: (sim, p) => { begin(sim, p, 'predicar', 12); return 'Levantás la voz y la gente se da vuelta.'; } },
  { id: 'oficiar', name: 'Oficiar en el templo', icon: 'religion', desc: 'Llevás el culto del pueblo: consolás, convertís y curás de a poco.', loop: true, show: priest, lock: (sim, p) => (sim.sett(p.set) ? '' : 'Hace falta vivir en un pueblo.'), run: (sim, p) => { const s = sim.sett(p.set)!, t = nearestBuilding(sim, s, 'templo', p.x, p.y); return at(sim, p, t ? sim.idx(t.x, t.y) : sim.idx(s.x, s.y), W.PRIEST, 14) ? 'Al templo.' : no('No se puede llegar.'); } },
  { id: 'bendecir', name: 'Bendecir', icon: 'bendicion', desc: 'Tocá a alguien: vas hasta ahí, lo consolás y le das fuerzas. Con fervor hace más.', cd: 4, aim: 'persona', color: '#ffe26b', ask: 'Tocá a quien vas a bendecir.', show: priest, lock: pious, run: (sim, p, a) => { const q = sim.person(a.id); return q ? goMeet(sim, p, q, TO.BLESS) || `Vas a bendecir a ${fullName(q)}.` : no('Ahí no hay nadie.'); } },
  { id: 'milagro', name: 'Pedir un milagro', icon: 'vida', desc: 'Gastás 50 de fervor: los heridos y enfermos a tu alrededor se curan y los incrédulos dudan.', cd: 60, show: priest, lock: (sim, p) => pious(sim, p) || fervor(sim, 50), run: (sim, p) => { const v = sim.st.player!; v.fervor -= 50; let cured = 0, n = 0; for (const q of folk(sim, p.x, p.y, 6)) { const d = SPECIES[q.sp]; if (q.sick) { q.immune.push(q.sick); q.sick = 0; q.sickT = 0; cured++; } else if (q.hp < d.hp * 0.7) cured++; q.hp = Math.min(d.hp, q.hp + 45); q.happy = Math.min(100, q.happy + 12); if (q !== p) relate(q, p.id, 12); if (q.religion !== p.religion && sim.rng.chance(0.4)) { convert(sim, q, p.religion); n++; } } p.fame += 6; sim.fx.push({ k: 'milagro', x: p.x, y: p.y, r: 4 }); if (cured > 2) sim.log('milagro', `${fullName(p)} reza y sanan ${cured} personas a su alrededor.`, 2, { who: [p.id], set: p.set }); return `La luz baja sobre todos: sanan ${cured}${n ? ` y ${n} abrazan tu fe` : ''}.`; } },
  { id: 'credo', name: 'Fundar un credo', icon: 'credos', desc: 'Tu palabra se vuelve una fe nueva. Si ya tenías una, nace como su rama.', cd: 2400, show: priest, lock: (sim, p) => (!sim.sett(p.set) ? 'Hace falta un pueblo que escuche.' : p.fame < 20 && p.skills[S.LEAD] + p.skills[S.LORE] < 70 ? `Todavía no te siguen: hace falta fama 20 (tenés ${Math.round(p.fame)}) o más mando y erudición.` : fervor(sim, 30)), run: (sim, p) => { const s = sim.sett(p.set)!, old = sim.religion(p.religion); sim.st.player!.fervor -= 30; const r = foundReligion(sim, p, s, old); convert(sim, p, r.id); let n = 0; for (const q of folk(sim, p.x, p.y, 6)) if (q !== p && (q.rel.find((o) => o.id === p.id)?.v ?? 0) > 10 && sim.rng.chance(0.7)) { convert(sim, q, r.id); n++; } p.fame += 15; return `Nace ${r.name}. ${n ? `${n === 1 ? 'Te sigue una persona' : `Te siguen ${n} personas`}; al resto hay que convencerlo` : 'Todavía no te sigue nadie: hay que salir a predicar'}.`; } },
  { id: 'rezar', name: 'Rezar', icon: 'dones', desc: 'Vas al templo y rezás en calma. Levanta el ánimo.', show: (_s, p) => p.job !== 'sacerdote' && !p.army && !!p.religion, run: (sim, p) => { const s = sim.sett(p.set), t = s && nearestBuilding(sim, s, 'templo', p.x, p.y), x = t?.x ?? p.x, y = t?.y ?? p.y; if (dist(p, x, y) > 60 || !goTo(sim, p, x, y)) return no('No hay camino al templo.'); p.task = mkTask('rezar', x, y, 5); if (p.pers[P.PIE] > 80) say(sim, 'Rezás de corazón.'); return t ? 'Al templo.' : 'Te arrodillás donde estás.'; } },
];
