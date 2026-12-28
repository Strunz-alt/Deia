import type { Sim } from '../sim/sim';
import type { Army, Machine, Settlement } from '../sim/state';
import { ENGINES, HARMS, canMake, def, the, trainOf, type Harm } from '../siege/engines';
import { berths, fieldLock, watch } from '../siege/machines';
import { breachText, fullHp, hpAt, isGate, partName, turretLock, turrets, yardRoom } from '../siege/walls';
import { engineSprite } from '../render/art/engines';
import { kcol } from '../render/palette';
import { bar, esc, link, row, sec } from './html';
import { pic } from './icons';
import { hero, kingLink, settLink, who } from './inspector';
import { hostLink } from './legion';

/** Todo lo del asedio que se ve en las fichas: máquinas, puertas y brechas. */
export const machineLink = (m: Machine): string => link('maquina', m.id, def(m).name);
const col = (sim: Sim, m: Machine) => kcol(sim.king(m.k)?.color ?? 7);
export const machinePic = (sim: Sim, m: Machine, cls = 'face') => pic(() => engineSprite(m.e, 0, col(sim, m), m.work > 0), cls);
const act = (op: string, id: number, text: string, extra = '') => `<button data-act="tropa" data-id="${id}" data-op="${op}"${extra}>${esc(text)}</button>`;
/** Qué está haciendo una máquina, en una frase. */
export function busyOf(sim: Sim, m: Machine): string {
  const a = sim.st.armies.find((q) => q.id === m.army), t = sim.sett(m.set || (a?.target ?? 0)); if (m.set) return m.work > 0 ? 'La están montando sobre la muralla.' : `Defiende ${settLink(sim, m.set)}.`; if (!a) return 'Quedó abandonada en el campo.';
  if (m.work > 0) return `La están armando en el campamento: faltan ${Math.ceil(m.work)} jornadas.`; if (a.state !== 'asedio' || !t) return 'Viaja con la hueste.'; if (m.dock >= 0) return `Tiene el puente tendido sobre el muro de ${settLink(sim, t.id)}.`;
  return m.aim >= 0 && t.ring.t.includes(m.aim) ? `Va contra ${partName(sim, t, m.aim)} de ${settLink(sim, t.id)}.` : `Espera ante ${settLink(sim, t.id)}.`;
}
const worst = (h: Record<Harm, number>): string => { const l = (Object.entries(h) as [Harm, number][]).sort((a, b) => b[1] - a[1]); return `${HARMS[l[0][0]]}; aguanta ${HARMS[l[3][0]]}`; };
export function machineSheet(sim: Sim, id: number): string {
  const m = sim.st.machines.find((q) => q.id === id); if (!m) return '<p>Esa máquina ya no existe.</p>'; const d = def(m), a = sim.st.armies.find((q) => q.id === m.army), t = sim.sett(a?.target ?? 0), n = m.crew.filter((q) => { const p = sim.person(q); return p && !p.dead; });
  return `${hero(machinePic(sim, m, 'face xl'), m.set ? 'Artillería de la plaza' : 'Máquina de asedio', d.name, busyOf(sim, m))}${bar('Solidez', m.hp, d.hp, m.hp < d.hp * 0.4)}${m.work > 0 ? bar('Armado', d.work - m.work, d.work) : ''}
  <p>${esc(d.desc)}</p><dl>${row('Es de', kingLink(sim.king(m.k)))}${a ? row('Va con', hostLink(sim, a)) : ''}${m.set ? '' : row('La sirven', `${n.length} de ${d.crew}${n.length * 2 < d.crew ? ': no alcanza para moverla' : ''}`)}${d.gate ? row('Contra una puerta', `${d.gate} por golpe`) + row('Contra el muro', `${d.wall} por golpe`) : ''}${row('La rompe mejor', worst(d.soft))}${d.far > 1 ? row('Alcance', `${d.far} casillas`) : ''}${row(m.set ? 'Aciertos' : 'Golpes dados', String(m.hits))}${t && m.aim >= 0 && t.ring.t.includes(m.aim) ? row('A lo que apunta le queda', `${Math.round(((t.holes.find((h) => h.i === m.aim)?.hp ?? fullHp(t, m.aim)) / fullHp(t, m.aim)) * 100)}%`) : ''}</dl>
  ${n.length ? sec('Dotación', `<p>${n.map((q) => who(sim, q)).join(', ')}</p>`) : ''}`;
}
/** Tren de sitio de una hueste y órdenes para la artillería. `free`: se la puede mandar. */
export function trainBox(sim: Sim, a: Army, free: boolean): string {
  const l = trainOf(sim, a), k = sim.king(a.kingdom), can = [1, 2, 3, 4].filter((e) => canMake(k, e)); if (!l.length && !(free && a.state === 'asedio')) return '';
  const t0 = sim.sett(a.target), mark = a.state === 'asedio' && t0 && a.mark >= 0 && t0.ring.t.includes(a.mark) ? a.mark : -1, build = free && a.state === 'asedio' ? can.map((e) => { const no = fieldLock(sim, a, e); return no ? `<button disabled title="${esc(no)}">Armar ${esc(ENGINES[e].name.toLowerCase())}</button>` : act('maquina', a.id, `Armar ${ENGINES[e].name.toLowerCase()}`, ` data-n="${e}"`); }).join('') : '', why = can.length ? fieldLock(sim, a, can[0]) : 'el reino todavía no domina la construcción';
  return sec(`Máquinas de guerra (${l.length} de ${berths(a.men.length)})`, `${l.length ? `<div class="deck">${l.map((m) => `<div class="card who">${machinePic(sim, m, 'face sm')}<div>${machineLink(m)}<span>${m.crew.length} de ${def(m).crew} la sirven</span></div><small>${busyOf(sim, m)}</small>${bar('Solidez', m.hp, def(m).hp, m.hp < def(m).hp * 0.4)}</div>`).join('')}</div>` : ''}${mark >= 0 ? bar(`Tramo elegido: ${partName(sim, t0!, mark)}`, hpAt(t0!, mark), fullHp(t0!, mark), hpAt(t0!, mark) < fullHp(t0!, mark) * 0.4) : ''}${build || a.state === 'asedio' ? `<div class="acts">${build}${free && a.state === 'asedio' ? act('blanco', a.id, 'Tirar a la puerta', ` data-v="puerta" aria-pressed="${a.focus === 'puerta'}"`) + act('blanco', a.id, 'Tirar al muro', ` data-v="muralla" aria-pressed="${a.focus === 'muralla'}"`) : ''}</div>` : ''}${free && a.state === 'asedio' && why ? `<p class="mute">Para armar otra acá: ${esc(why)}.</p>` : ''}`);
}
/** Máquinas guardadas en los talleres para la próxima campaña. */
export const yardRow = (sim: Sim, s: Settlement): string => row('Máquinas de sitio listas', s.yard.some((n) => n > 0) ? s.yard.map((n, e) => (n ? `${n} ${ENGINES[e].name.toLowerCase()}${n > 1 ? 's' : ''}` : '')).filter(Boolean).join(', ') : yardRoom(sim, s) ? 'ninguna' : 'hace falta un cuartel o un taller');
/** Puertas, brechas, balistas y máquinas a la vista, para la ficha de la ciudad. */
export function gatesBox(sim: Sim, s: Settlement): string {
  if (!s.wallsMax || !s.ring.t.length) return ''; const hurt = s.holes.filter((h) => h.hp > 0).sort((a, b) => a.hp / fullHp(s, a.i) - b.hp / fullHp(s, b.i)).slice(0, 4), gone = breachText(sim, s), T = turrets(sim, s), no = turretLock(sim, s), foes = watch(sim, s);
  return `${gone.length ? `<p class="warn">Hay por dónde entrar: ${gone.map(esc).join(', ')}.</p>` : ''}${foes.length ? `<p class="warn">Frente a la muralla: ${foes.map((m) => machineLink(m)).join(', ')}. Los defensores les tiran primero.</p>` : ''}${s.sally ? `<p>Hay ${s.sally.men.length} defensores afuera, en una salida para quemar ${(() => { const m = sim.st.machines.find((q) => q.id === s.sally!.m); return m ? the(m) : 'una máquina'; })()}.</p>` : ''}
  ${hurt.map((h) => bar(partName(sim, s, h.i).replace(/^./, (c) => c.toUpperCase()), h.hp, fullHp(s, h.i), h.hp < fullHp(s, h.i) * 0.4)).join('')}<dl>${row('Tramos', `${s.ring.t.length}: ${s.ring.t.length - s.holes.length} sanos, ${s.holes.filter((h) => h.hp > 0).length} dañados y ${s.holes.filter((h) => h.hp <= 0).length} abiertos`)}${row('Puertas', `${s.ring.g.length}, abiertas para la gente del reino y cerradas al enemigo${s.holes.some((h) => h.hp <= 0 && isGate(s, h.i)) ? '. Alguna está rota' : ''}`)}${row('Balistas', T.length ? T.map((m) => machineLink(m)).join(', ') : 'ninguna')}</dl><div class="acts">${no ? `<button disabled title="${esc(no)}">Montar una balista</button>` : act('balista', s.id, 'Montar una balista')}</div>${no ? `<p class="mute">Para montar una balista: ${esc(no)}.</p>` : ''}`;
}
