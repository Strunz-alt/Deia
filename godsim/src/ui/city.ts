import { badge } from './law';
import { THOUGHT } from '../law/schools';
import { cityRoom, cityUsed, lawSchool } from '../law/tiers';
import { yearOf } from '../core/calendar';
import { CITY_LAWS, FUEROS, SELF_LAW, SELF_RULE, TUTELAGE, autonomyParts, cityFunds, gradeOf, mayorBy, type CityLaw } from '../law/city';
import { FACTION_NAMES, LAW } from '../law/catalog';
import { factionOf } from '../law/factions';
import { has, hasIn } from '../law/legal';
import type { Sim } from '../sim/sim';
import type { Settlement } from '../sim/state';
import { bar, esc, row, sec } from './html';
import { who } from './inspector';

const n1 = (v: number) => (v > 0 && v < 0.05 ? 'casi nada' : (Math.round(v * 10) / 10).toLocaleString('es-AR')), mute = (t: string) => `<p class="mute">${t}</p>`;
const minus = (v = 0) => (v ? '−' + n1(v) : '0');
const fold = (key: string, title: string, note: string, body: string) => `<details class="fold" data-key="${key}"><summary>${title}<span>${note}</span></summary>${body}</details>`;
const CONCEPT: Record<string, string> = { coparticipacion: 'Parte de los impuestos del reino', despensa: 'Despensa común', tasa_vecinal: 'Tasa vecinal', tasa_mercado: 'Tasa de puestos', alcaldia: 'Sueldo de la alcaldía', oficiales: 'Tesorero y alguacil', robado: 'Faltante sin explicar' };
const concept = (id: string) => CONCEPT[id] ?? CITY_LAWS.find((l) => l.id === id)?.name ?? id;
const rate = (d: CityLaw, p: number) => (!d.p ? '' : d.p[5] === '%' ? `${Math.round(p * 100)} %` : `${n1(p)} ${d.p[5]}`);
const CHOOSER = { vecinos: 'lo votan los vecinos', concejo: 'lo elige el concejo', corona: 'lo nombra la corona' };

/** Pestaña Gobierno de una ciudad: autonomía, instituciones, ordenanzas, fuero y cuentas. */
export function cityTab(sim: Sim, s: Settlement): string {
  const c = s.city, k = sim.king(s.kingdom); if (!k) return ''; const parts = autonomyParts(sim, s), ids = [...new Set([...Object.keys(c.inc), ...Object.keys(c.inc0)])], outs = [...new Set([...Object.keys(c.out), ...Object.keys(c.out0)])];
  const ord = (d: CityLaw) => {
    const o = c.ord.find((q) => q.id === d.id), b = (on: number, t: string, p?: number) => `<button data-act="ord" data-id="${d.id}" data-n="${on}"${p === undefined ? '' : ` data-p="${p}"`}>${t}</button>`;
    return fold('o-' + d.id, d.name + badge(d.id), o ? (d.p ? rate(d, o.p) : o.ok ? 'rige' : 'sin fondos') : '', `<p>${d.desc}</p><dl>${o ? row('Desde', `año ${yearOf(o.t)}`) + row('Aprobó', o.how === 'divina' ? 'una voluntad que nadie discute' : `el concejo${o.yes || o.no ? `, ${o.yes} a ${o.no}` : ''}`) + (o.by ? row('Propuso', who(sim, o.by)) : '') : ''}${d.cost ? row('Cuesta', `${n1(d.cost * s.pop)} de grano por mes`) : ''}</dl>${o && !o.ok ? '<p class="warn">Este mes las arcas no alcanzaron: no tuvo efecto.</p>' : ''}${o && d.p ? `<div class="acts"><span class="step">${b(1, '−', Math.max(d.p[2], +(o.p - d.p[4]).toFixed(3)))}<output>${rate(d, o.p)}</output>${b(1, '+', Math.min(d.p[3], +(o.p + d.p[4]).toFixed(3)))}</span></div>` : ''}<div class="acts">${o ? b(0, 'Derogar') : b(1, 'Imponer')}</div>`);
  };
  const civil = (id: string) => { const f = c.fuero[id], on = hasIn(sim, s, id), b = (n: string, t: string) => `<button data-act="fuero" data-id="${id}" data-n="${n}">${t}</button>`; return fold('u-' + id, esc(LAW[id].name) + badge(id), f ? (f.on ? 'fuero propio' : 'excluida') : on ? 'rige' : 'no rige', `<p>${esc(LAW[id].desc)}</p><dl>${f ? row('Decidió', `${f.how === 'divina' ? 'una voluntad que nadie discute' : `el concejo, ${f.yes} a ${f.no}`}, año ${yearOf(f.t)}`) : ''}${row('En el reino', has(k, id) ? 'rige' : 'no rige')}</dl><div class="acts">${on ? b('0', 'Excluir en la ciudad') : b('1', 'Adoptar en la ciudad')}${f ? b('', 'Volver a la ley del reino') : ''}</div>`); };
  const live = CITY_LAWS.filter((d) => c.ord.some((o) => o.id === d.id)), rest = CITY_LAWS.filter((d) => !live.includes(d)), own = FUEROS.filter((id) => c.fuero[id]), other = FUEROS.filter((id) => !c.fuero[id]);
  return `${sec(`Autonomía ${gradeOf(c.auto)}`, bar('Autonomía', c.auto) + bar('Apoyo vecinal', c.support, 100, c.support < 30) + `<p>${c.auto >= SELF_RULE ? 'Los vecinos votan al alcalde y la ciudad se da su propio derecho civil.' : c.auto >= SELF_LAW ? 'El concejo se da su propio derecho civil. Al alcalde lo votan los vecinos desde 55.' : c.auto >= TUTELAGE ? 'Dicta ordenanzas y maneja sus arcas. Desde 45 puede apartarse del derecho civil del reino.' : 'Dicta ordenanzas y maneja sus arcas, pero la corona le nombra al alcalde.'}</p>`
    + fold('autonomia', 'De dónde sale', c.charter >= 0 ? 'la fijaste vos' : '', (c.charter >= 0 ? '<p>Fijaste la autonomía a mano. Sin eso, sería la suma de:</p>' : '') + `<dl>${parts.map(([t, n]) => row(t, `${n > 0 ? '+' : ''}${n}`)).join('')}</dl>`))}
  ${c.held > sim.tick ? `<p class="warn">Intervenida hasta el año ${yearOf(c.held)} tras la conquista: no hay concejo.</p>` : ''}
  ${sec('Instituciones', fold('c-alcalde', 'Alcaldía', s.mayor ? '' : 'vacante', `<p>Conduce la ciudad, juzga si faltan jueces y ${CHOOSER[mayorBy(sim, s)]}.</p><dl>${row('Ocupa', who(sim, s.mayor, 'nadie'))}</dl>`)
    + fold('c-concejo', 'Concejo', `${c.council.length} ${c.council.length === 1 ? 'banca' : 'bancas'}`, `<p>Lo votan los vecinos cada tres años. Dicta ordenanzas, vota el fuero y elige a los oficiales.</p><dl>${c.voted ? row('Última elección', `año ${yearOf(c.voted)}`) : ''}${c.term > sim.tick ? row('Próxima', `año ${yearOf(c.term)}`) : ''}${c.council.map((id) => { const p = sim.person(id); return p ? row(FACTION_NAMES[factionOf(sim, k, p)], who(sim, id)) : ''; }).join('')}</dl>`)
    + fold('c-tesoro', 'Tesorería', `${n1(cityFunds(c))} en arcas`, `<p>Cobra las tasas y paga las ordenanzas. Si es deshonesta, se queda con parte.</p><dl>${row('A cargo', who(sim, c.clerk, 'nadie'))}${row('Arcas', `${n1(c.chest)} de grano y ${n1(c.coin)} de oro`)}</dl>`)
    + fold('c-alguacil', 'Alguacilazgo', '', `<p>Manda la ronda: su destreza en combate disuade el delito.</p><dl>${row('A cargo', who(sim, c.chief, 'nadie'))}</dl>`)
    + fold('c-juez', 'Judicatura', s.judges.length ? String(s.judges.length) : 'juzga el alcalde', `<p>${s.judges.length ? 'Juzgan delitos y pleitos de la ciudad.' : 'No hay jueces propios. El Juzgado de paz permite tener uno aunque el reino no los nombre.'}</p>${s.judges.length ? `<dl>${row('Integran', s.judges.map((j) => who(sim, j)).join(', '))}</dl>` : ''}`))}
  ${sec('Escuelas', (() => { const n = lawSchool(sim, s), r = cityRoom(sim, s), u = cityUsed(s), th = THOUGHT[s.thought], cnt = (j: string) => sim.mem(s.id).filter((p) => !p.dead && p.job === j).length;
    return `<dl>${[1, 2, 3].map((t) => row(`Normas ${['', 'simples', 'medias', 'complejas'][t]}`, `${u[t]} de ${r[t]}`)).join('')}</dl>` + mute(n ? `La escuela de derecho tiene ${cnt('jurista')} juristas: cuantos más, más normas propias puede sostener la ciudad.` : 'Sin escuela de derecho, la ciudad sólo sostiene normas simples y una media. Se construye cuando el reino conoce la escritura.')
      + (th ? `<dl>${row('Academia', `Escuela ${th.name.toLowerCase()}, ${cnt('filósofo')} filósofos. ${th.desc}`)}</dl>` : mute('No hay academia de filosofía con maestros.')); })())}
  ${sec('Ordenanzas vigentes', live.map(ord).join('') || mute('El concejo no dictó ninguna todavía.'))}
  ${sec('Otras ordenanzas', rest.map(ord).join(''))}
  ${sec('Fuero civil', (own.map(civil).join('') || mute('Por ahora rige en todo el derecho civil del reino.')) + `<details class="fold" data-key="fuero-mas"><summary>Apartarse en otra ley<span>${other.length}</span></summary>${other.map(civil).join('')}</details>`)}
  ${sec('Cuentas de la ciudad', ids.length || outs.length ? `<table class="jobs"><thead><tr><th>En grano</th><th>Este año</th><th>Anterior</th></tr></thead><tbody>${ids.map((i) => `<tr><td>${concept(i)}</td><td>${n1(c.inc[i] ?? 0)}</td><td>${n1(c.inc0[i] ?? 0)}</td></tr>`).join('')}${outs.map((i) => `<tr><td>${i === 'despensa' ? 'Devuelto a la despensa' : concept(i)}</td><td>${minus(c.out[i])}</td><td>${minus(c.out0[i])}</td></tr>`).join('')}</tbody></table>` : mute('Sin movimientos todavía.'))}
  ${sec('Libro de actas', c.hist.length ? `<ol class="bio">${[...c.hist].reverse().slice(0, 40).map((h) => `<li><time>${yearOf(h.t)}</time>${esc(h.s)}</li>`).join('')}</ol>` : mute('Todavía no hubo sesiones.'))}`;
}
