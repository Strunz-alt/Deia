import { yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import { LAW } from '../law/catalog';
import { BREAK, CALMS, CAUSES, FOES, blame, guards, keeper, limit, phase, restraint, unrestParts, type Cause, type Foe } from '../politics/revolt';
import { inTown, toll } from '../politics/order';
import { quitText, tired } from '../politics/secession';
import type { Sim } from '../sim/sim';
import type { Settlement } from '../sim/state';
import { bar, esc, row, sec } from './html';
import { ico } from './icons';
import { who } from './inspector';
import { folk, live } from './orgchart';

/** Quién la enfrentaría hoy, y quién viene en camino. */
function defence(sim: Sim, s: Settlement): string { const k = sim.king(s.kingdom)!, n = guards(sim, s, k).length, far = sim.mem(s.id).filter((p) => !p.dead && p.oath?.k === 'plaza' && !inTown(s, p)).length; return `${n ? `${n} ${n === 1 ? 'defensor' : 'defensores'}` : 'nadie'}${far ? `, y ${far} en camino` : ''}`; }
const mute = (t: string) => `<p class="mute">${t}</p>`;
/** Qué cambia si gana el pueblo, según a quién enfrenta. */
const STAKES: Record<Foe, string> = {
  corona: 'En la capital cae quien gobierna, que muere o marcha al exilio, y puede cambiar el régimen. En otra ciudad, se separa del reino o arranca una carta de derechos y pone a su propia gente al mando.', alcaldia: 'La alcaldía muere o es echada, se vota un concejo nuevo, se reparten las arcas y quien encabeza la revuelta queda al frente.', tesoreria: 'Quien lleva las arcas muere o es echado, cae el impuesto más pesado, se perdonan las deudas con el fisco y se reparte el grano.',
  patrones: 'Se saquean los bienes de la persona señalada, suben los jornales y se borra lo fiado.', nobleza: 'Las familias nobles pierden el rango, se reparten sus parcelas y más de la mitad de sus bienes.', clero: 'Echan o matan a quien dirige el templo, se reparte su grano y cae la ley que perseguía a la gente.',
};
/** Lo que pide la gente, por secciones: malestar y revuelta en curso con cómo aplacarla, encender una y las que ya hubo. */
export function revoltTab(sim: Sim, s: Settlement): Record<'malestar' | 'encender' | 'revueltas', string> | null {
  const k = sim.king(s.kingdom); if (!k) return null; const r = s.riot, parts = unrestParts(sim, s, k), hold = Math.round(restraint(s)), off = sim.st.off.includes('rebeliones'), at = limit(sim, s), c = r && CAUSES[r.cause as Cause];
  const now = r && c ? sec(phase(r), `<p class="warn">${esc(c.name)}: ${c.why}.</p>${bar('Ardor', r.heat, 100, r.heat > 65)}<dl>${row('Contra', `${FOES[r.foe as Foe]}${r.who ? `: ${who(sim, r.who)}` : ''}`)}${row('Encabeza', who(sim, r.lead, 'nadie'))}${row('En la calle', `${r.in.length} ${r.in.length === 1 ? 'persona' : 'personas'}`)}${row('Debe responder', who(sim, keeper(sim, s, k, r)?.id ?? 0, 'nadie'))}${r.dead ? row('Muertes', String(r.dead)) : ''}${row('La enfrentan hoy', defence(sim, s))}${r.curfew > sim.tick ? row('Toque de queda', 'rige') : ''}</dl><p>Con el ardor en cero se disuelve. En cien, la gente asalta el poder.</p><p><b>Si gana:</b> ${STAKES[r.foe as Foe]}</p>${folk(sim, live(sim, [r.lead, ...r.in]), (p) => (p.id === r.lead ? 'Encabeza la revuelta' : 'En la calle'), 9)}`)
    + sec('Cómo aplacarla', `${CALMS.map((q) => { const no = q.lock(sim, s, k, r); return `<div class="card calm"><div><b>${ico(q.icon)} ${q.name}</b><button data-act="calm" data-id="${q.id}"${no ? ' disabled' : ''}>Hacerlo</button></div><p>${q.desc}</p>${no ? mute(no) : q.fit[r.cause as Cause] ? mute('Responde a lo que la gente reclama.') : ''}</div>`; }).join('')}${mute('Si no hacés nada, decide quien gobierna según su carácter.')}`)
    + (r.tried.length ? sec('Lo que ya se probó', `<ol class="bio">${[...r.tried].reverse().map((t) => `<li><time>${yearOf(t.t)}</time>${esc(t.s)}: ardor ${t.d > 0 ? '+' : ''}${t.d}</li>`).join('')}</ol>`) : '') : '';
  return { malestar: `${now}${sec('Malestar del pueblo', bar('Malestar', s.unrest, 100, s.unrest >= at) + (off ? mute('Las rebeliones están apagadas en las reglas del mundo.') : mute(s.unrest >= at ? 'Pasó el límite: puede estallar cualquier mes.' : `Desde ${at} puede estallar una revuelta.${at > BREAK + 1 ? ' El recuerdo de la anterior todavía frena a la gente.' : ''}`)) + (parts.length ? `<dl>${parts.map(([id, v]) => row(CAUSES[id].name, `+${Math.max(1, Math.round(v))}, y culpan a ${FOES[blame(sim, s, k, id).foe]}`)).join('')}${hold ? row(hold > 0 ? 'Lo contiene la lealtad' : 'Lo agrava la deslealtad', `${hold > 0 ? '−' : '+'}${Math.abs(hold)}`) : ''}</dl>${mute('El motivo principal pesa entero; el segundo, algo más de la mitad; el resto, menos.')}` : mute('La gente no tiene quejas serias.')))}
  ${sec('Qué se pide y qué se odia', `<dl>${(parts.length ? parts.slice(0, 3).map(([id]) => id) : (['hambre'] as Cause[])).map((id) => row(CAUSES[id].name, `quieren ${CAUSES[id].ask.filter((l) => LAW[l]).slice(0, 3).map((l) => `«${esc(LAW[l].name)}»`).join(', ')}`)).join('')}</dl>`)}
  ${s.quit ? sec('Lo que recuerda de su separación', `<p>${esc(quitText(sim, s))}</p>${s.quit.foe === s.kingdom && k.capital !== s.id && tired(sim, s, k) ? mute(`Hoy no se alzaría: ${esc(tired(sim, s, k))}.`) : ''}`) : ''}`,
  encender: r ? '' : sec('Encender una revuelta', `<p>Elegís el motivo y la gente busca a quien culpar.</p><div class="acts wrap">${(Object.keys(CAUSES) as Cause[]).map((id) => `<button data-act="riot" data-id="${id}">${CAUSES[id].name}</button>`).join('')}</div>`),
  revueltas: sec('Revueltas pasadas', s.riots.length ? `<ol class="bio">${[...s.riots].reverse().map((q) => `<li><time>${yearOf(q.t)}</time>${esc(CAUSES[q.cause as Cause]?.name ?? q.cause)}, contra ${FOES[q.foe as Foe]}. ${esc(q.res)}.${q.met ? ` Hubo ${toll(q.dead, q.hurt ?? 0)}.` : q.win ? ' Nadie la enfrentó.' : q.dead ? ` ${toll(q.dead, 0)}.` : ''}${q.left ? ` ${esc(q.left)}` : ''}</li>`).join('')}</ol>` : mute('Ninguna todavía.')) };
}
export const riotLine = (sim: Sim, s: Settlement): string => (s.riot ? `<p class="warn">${phase(s.riot)} en la ciudad, con ${esc(fullName(sim.person(s.riot.lead) ?? sim.person(s.riot.in[0])!))} al frente. <button data-act="part" data-id="malestar">Ver la revuelta</button></p>` : '');
