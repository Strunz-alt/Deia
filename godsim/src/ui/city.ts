import { badge } from './law';
import { THOUGHT } from '../law/schools';
import { cityRoom, cityUsed, lawSchool } from '../law/tiers';
import { yearOf } from '../core/calendar';
import { CITY_LAWS, SELF_LAW, SELF_RULE, TUTELAGE, autonomyParts, cityFunds, gradeOf, mayorBy, type CityLaw } from '../law/city';
import { BRANCHES, LAW } from '../law/catalog';
import { DELEGABLE, localLaws, mayRule } from '../law/seats';
import { cityJuris } from './juris';
import { has, hasIn, rateIn, shown } from '../law/legal';
import type { Sim } from '../sim/sim';
import type { Settlement } from '../sim/state';
import { bar, esc, row, sec } from './html';
import { who } from './inspector';

const n1 = (v: number) => (v > 0 && v < 0.05 ? 'casi nada' : (Math.round(v * 10) / 10).toLocaleString('es-AR')), mute = (t: string) => `<p class="mute">${t}</p>`;
const minus = (v = 0) => (v ? '−' + n1(v) : '0');
const fold = (key: string, title: string, note: string, body: string) => `<details class="fold" data-key="${key}"><summary>${title}<span>${note}</span></summary>${body}</details>`;
const CONCEPT: Record<string, string> = { coparticipacion: 'Parte de los impuestos del reino', despensa: 'Despensa común', tasa_vecinal: 'Tasa vecinal', tasa_mercado: 'Tasa de puestos', alcaldia: 'Sueldo de la alcaldía', oficiales: 'Tesorero y alguacil', aduana: 'Aduana', robado: 'Faltante sin explicar' };
const concept = (id: string) => CONCEPT[id] ?? CITY_LAWS.find((l) => l.id === id)?.name ?? id;
const rate = (d: CityLaw, p: number) => (!d.p ? '' : d.p[5] === '%' ? `${Math.round(p * 100)} %` : `${n1(p)} ${d.p[5]}`);
const CHOOSER = { vecinos: 'lo votan los vecinos', concejo: 'lo elige el concejo', corona: 'lo nombra la corona' };

/** Gobierno de una ciudad, por secciones: autonomía y autoridades, escuelas, ordenanzas, costumbres, leyes propias, cuentas y actas. */
export type CityParts = Record<'autoridades' | 'escuelas' | 'ordenanzas' | 'costumbres' | 'propias' | 'arcas' | 'actas', string>;
export function cityTab(sim: Sim, s: Settlement): CityParts | null {
  const c = s.city, k = sim.king(s.kingdom); if (!k) return null; const parts = autonomyParts(sim, s), ids = [...new Set([...Object.keys(c.inc), ...Object.keys(c.inc0)])], outs = [...new Set([...Object.keys(c.out), ...Object.keys(c.out0)])];
  const ord = (d: CityLaw) => {
    const o = c.ord.find((q) => q.id === d.id), b = (on: number, t: string, p?: number) => `<button data-act="ord" data-id="${d.id}" data-n="${on}"${p === undefined ? '' : ` data-p="${p}"`}>${t}</button>`;
    return fold('o-' + d.id, d.name + badge(d.id), o ? (d.p ? rate(d, o.p) : o.ok ? 'rige' : 'sin fondos') : '', `<p>${d.desc}</p><dl>${o ? row('Desde', `año ${yearOf(o.t)}`) + row('Aprobó', o.how === 'divina' ? 'una voluntad que nadie discute' : `el concejo${o.yes || o.no ? `, ${o.yes} a ${o.no}` : ''}`) + (o.by ? row('Propuso', who(sim, o.by)) : '') : ''}${d.cost ? row('Cuesta', `${n1(d.cost * s.pop)} de grano por mes`) : ''}</dl>${o && !o.ok ? '<p class="warn">Este mes las arcas no alcanzaron: no tuvo efecto.</p>' : ''}${o && d.p ? `<div class="acts"><span class="step">${b(1, '−', Math.max(d.p[2], +(o.p - d.p[4]).toFixed(3)))}<output>${rate(d, o.p)}</output>${b(1, '+', Math.min(d.p[3], +(o.p + d.p[4]).toFixed(3)))}</span></div>` : ''}<div class="acts">${o ? b(0, 'Derogar') : b(1, 'Imponer')}</div>`);
  };
  const step = (id: string, d: number) => { const q = LAW[id].p!; return `<button data-act="fuero" data-id="${id}" data-n="1" data-p="${Math.max(q[2], Math.min(q[3], +(rateIn(sim, s, id) + d * q[4]).toFixed(3)))}">${d < 0 ? '−' : '+'}</button>`; };
  const civil = (id: string) => { const f = c.fuero[id], on = hasIn(sim, s, id), b = (n: string, t: string) => `<button data-act="fuero" data-id="${id}" data-n="${n}">${t}</button>`; return fold('u-' + id, esc(LAW[id].name) + badge(id), f ? (f.on ? 'fuero propio' : 'excluida') : on ? 'rige' : 'no rige', `<p>${esc(LAW[id].desc)}</p><dl>${f ? row('Decidió', `${f.how === 'divina' ? 'una voluntad que nadie discute' : `el concejo, ${f.yes} a ${f.no}`}, año ${yearOf(f.t)}`) : ''}${row('En el reino', has(k, id) ? 'rige' : 'no rige')}${on && !f && c.rooted.includes(id) && !has(k, id) ? row('Por qué rige', 'es costumbre de la ciudad') : ''}</dl>${on && LAW[id].p ? `<div class="acts"><span class="step">${step(id, -1)}<output>${shown(LAW[id], rateIn(sim, s, id))}</output>${step(id, 1)}</span></div>` : ''}<div class="acts">${on ? b('0', 'Excluir en la ciudad') : b('1', 'Adoptar en la ciudad')}${f ? b('', 'Volver a la ley del reino') : ''}</div>`); };
  const live = CITY_LAWS.filter((d) => c.ord.some((o) => o.id === d.id)), rest = CITY_LAWS.filter((d) => !live.includes(d)), own = localLaws().filter((id) => c.fuero[id]), other = localLaws().filter((id) => !c.fuero[id] && mayRule(k, id, c.auto)), kinds = DELEGABLE.filter((b) => other.some((id) => LAW[id].branch === b));
  return { autoridades: `${sec(`Autonomía ${gradeOf(c.auto)}`, bar('Autonomía', c.auto) + bar('Apoyo vecinal', c.support, 100, c.support < 30) + `<p>${c.auto >= SELF_RULE ? 'Los vecinos votan al alcalde y la ciudad se aparta del reino en las ramas compartidas.' : c.auto >= SELF_LAW ? 'El concejo puede apartarse del reino en las ramas compartidas. Al alcalde lo votan los vecinos desde 55.' : c.auto >= TUTELAGE ? 'Dicta ordenanzas y maneja sus arcas. Desde 45 puede apartarse del reino en las ramas compartidas.' : 'Dicta ordenanzas y maneja sus arcas, pero la corona le nombra al alcalde.'}</p>`
    + fold('autonomia', 'De dónde sale', c.charter >= 0 ? 'la fijaste vos' : '', (c.charter >= 0 ? '<p>Fijaste la autonomía a mano. Sin eso, sería la suma de:</p>' : '') + `<dl>${parts.map(([t, n]) => row(t, `${n > 0 ? '+' : ''}${n}`)).join('')}</dl>`))}
  ${c.held > sim.tick ? `<p class="warn">Intervenida hasta el año ${yearOf(c.held)} tras la conquista: no hay concejo.</p>` : ''}
  ${sec('Quién gobierna', `<dl>${row('Alcaldía', `${who(sim, s.mayor, 'vacante')}, ${CHOOSER[mayorBy(sim, s)]}`)}${row('Concejo', `${c.council.length} ${c.council.length === 1 ? 'banca' : 'bancas'}`)}${row('Arcas', `${n1(cityFunds(c))} en medidas de grano`)}</dl><div class="acts"><button data-act="part" data-id="organigrama">Ver todas las instituciones</button></div>`)}`,
  escuelas: sec('Escuelas', (() => { const n = lawSchool(sim, s), r = cityRoom(sim, s), u = cityUsed(s), th = THOUGHT[s.thought], cnt = (j: string) => sim.mem(s.id).filter((p) => !p.dead && p.job === j).length;
    return `<dl>${[1, 2, 3].map((t) => row(`Normas ${['', 'simples', 'medias', 'complejas'][t]}`, `${u[t]} de ${r[t]}`)).join('')}</dl>` + mute(n ? `La escuela de derecho tiene ${cnt('jurista')} juristas: cuantos más, más normas propias puede sostener la ciudad.` : 'Sin escuela de derecho, la ciudad sólo sostiene normas simples y una media. Se construye cuando el reino conoce la escritura.')
      + (th ? `<dl>${row('Academia', `Escuela ${th.name.toLowerCase()}, ${cnt('filósofo')} filósofos. ${th.desc}`)}</dl>` : mute('No hay academia de filosofía con maestros.')); })()),
  ordenanzas: `${sec('Ordenanzas vigentes', live.map(ord).join('') || mute('El concejo no dictó ninguna todavía.'))}
  ${sec('Otras ordenanzas', rest.map(ord).join(''))}`,
  costumbres: cityJuris(sim, s, k),
  propias: sec('Leyes propias', (own.map(civil).join('') || mute('La ciudad no se apartó en nada: rige la ley del reino.')) + (kinds.length ? kinds.map((b) => { const l = other.filter((id) => LAW[id].branch === b); return `<details class="fold" data-key="fuero-${b}"><summary>${BRANCHES[b]}: dictar o excluir<span>${l.length}</span></summary>${l.map(civil).join('')}</details>`; }).join('') : mute('Hoy no puede dictar leyes en ninguna rama.'))),
  arcas: sec('Cuentas de la ciudad', ids.length || outs.length ? `<table class="jobs"><thead><tr><th>En grano</th><th>Este año</th><th>Anterior</th></tr></thead><tbody>${ids.map((i) => `<tr><td>${concept(i)}</td><td>${n1(c.inc[i] ?? 0)}</td><td>${n1(c.inc0[i] ?? 0)}</td></tr>`).join('')}${outs.map((i) => `<tr><td>${i === 'despensa' ? 'Devuelto a la despensa' : concept(i)}</td><td>${minus(c.out[i])}</td><td>${minus(c.out0[i])}</td></tr>`).join('')}</tbody></table>` : mute('Sin movimientos todavía.')),
  actas: sec('Libro de actas', c.hist.length ? `<ol class="bio">${[...c.hist].reverse().slice(0, 40).map((h) => `<li><time>${yearOf(h.t)}</time>${esc(h.s)}</li>`).join('')}</ol>` : mute('Todavía no hubo sesiones.')) };
}
