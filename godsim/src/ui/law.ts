import { SQUEEZE, lasting, reserveOf, tighten } from '../law/reserves';
import { budget, sheet } from './econ';
import { HIST_PANES, thoughtTab, type HistPane } from './legalhist';
import { advisers } from './guilds';
import { COSMO } from '../culture/cosmos';
import { knowsLaw, needRipe } from '../culture/culture';
import { TIER_NAMES, TIER_NOTES, realmRoom, realmUsed, tierOf } from '../law/tiers';
import { chain, serviceRows } from './army';
import { bearing } from './forces';
import { TPY, yearOf } from '../core/calendar';
import { CATALOG, BRANCHES, FACTION_NAMES, INST_NAMES, LAW, type LawDef } from '../law/catalog';
import { CRIMES, typified } from '../law/crime';
import { CELLS, courtStats, inmates } from '../law/justice';
import { active, fits, civName, enforcement, shown } from '../law/legal';
import { housesOf, landOf, regimeOf } from '../law/property';
import { OPS, politics } from '../law/reform';
import { PERSONAL, payrollOf, total, treasuryOf } from '../law/taxes';
import { ruleOf } from '../law/constitution';
import type { Branch, Case, FactionKind, LawRec } from '../law/types';
import { GOVS } from '../politics/kingdom';
import { TECH_BY_ID } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, RES, type Government, type Kingdom, type Person, type Settlement } from '../sim/state';
import { bar, esc, row, sec } from './html';
import { ico, good } from './icons';
import { codesTab, doctrineTab, economyTab } from './juris';
import { settLink, who } from './inspector';
import { realmChart, type OrgArea } from './orgchart';
import { societyTab } from './society';
import { realmRanks } from './ranks';

export type KingTab = 'resumen' | 'instituciones' | 'jerarquia' | 'gobierno' | 'leyes' | 'doctrina' | 'codigos' | 'economia' | 'justicia' | 'ejercito' | 'tributos' | 'historia' | 'pensamiento' | 'sociedad';
/** Lo que se está mirando del reino. Es de la interfaz: no se guarda con la partida. */
export interface LawUi { tab: KingTab; /** Apartado de la historia jurídica. */ jh: HistPane; /** Área del organigrama, para reinos y ciudades. */ area: OrgArea; branch: Branch | 'todas'; tier: 'todas' | '1' | '2' | '3'; list: 'vigentes' | 'propuestas' | 'derogadas' | 'posibles'; order: 'fecha' | 'autoridad' | 'favorece'; mode: 'impulsar' | 'imponer'; cases: 'abiertos' | 'condenas' | 'impunes' | 'civiles'; hist: 'todo' | 'ley' | 'gobierno' | 'juicio' | 'crisis' | 'revuelta' }
export const newLawUi = (): LawUi => ({ tab: 'resumen', jh: 'orden', area: 'todo', branch: 'todas', tier: 'todas', list: 'vigentes', order: 'fecha', mode: 'impulsar', cases: 'abiertos', hist: 'todo' });
const TABS: [KingTab, string][] = [['resumen', 'Resumen'], ['instituciones', 'Instituciones'], ['gobierno', 'Gobierno'], ['jerarquia', 'Jerarquía'], ['sociedad', 'Sociedad'], ['leyes', 'Leyes'], ['codigos', 'Códigos'], ['doctrina', 'Doctrina'], ['pensamiento', 'Historia jurídica'], ['justicia', 'Justicia'], ['ejercito', 'Ejército'], ['tributos', 'Tributos'], ['economia', 'Economía'], ['historia', 'Historia']];
const pick = <T extends string>(ui: LawUi, key: keyof LawUi, l: [T, string][], label: string) => `<div class="sub" role="group" aria-label="${label}">${l.map(([v, n]) => `<button data-act="lui" data-id="${key}:${v}" aria-pressed="${ui[key] === v}">${n}</button>`).join('')}</div>`;
const TAB_ICON: Record<KingTab, string> = { instituciones: 'instituciones', jerarquia: 'escudo', resumen: 'reinos', sociedad: 'familia', gobierno: 'normas', leyes: 'carta', codigos: 'libro', doctrina: 'cultura', pensamiento: 'libro', economia: 'comercio', justicia: 'conflictos', ejercito: 'general', tributos: 'oro', historia: 'cronica' };
export const kingTabs = (ui: LawUi) => `<div class="sub six five" role="group" aria-label="Secciones del reino">${TABS.map(([v, n]) => `<button data-act="lui" data-id="tab:${v}" aria-pressed="${ui.tab === v}">${ico(TAB_ICON[v])}${n}</button>`).join('')}</div>`;
const num = (v: number) => (v > 0 && v < 0.5 ? 'menos de 1' : Math.round(v).toLocaleString('es-AR'));
const fold = (key: string, title: string, note: string, body: string) => `<details class="fold" data-key="${key}"><summary>${title}<span>${note}</span></summary>${body}</details>`;
const more = (n: number, max: number) => (n > max ? `<p class="mute">Y ${n - max} más.</p>` : '');
const mute = (s: string) => `<p class="mute">${s}</p>`;
const table = (head: string[], rows: string[][]) => (rows.length ? `<table class="jobs"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '');

export function kingdomTab(sim: Sim, k: Kingdom, ui: LawUi): string {
  if (ui.tab === 'sociedad') return societyTab(sim, k); if (ui.tab === 'instituciones') return realmChart(sim, k, ui.area); if (ui.tab === 'jerarquia') return realmRanks(sim, k);
  if (ui.tab === 'pensamiento') return thoughtTab(sim, k, ui.jh, pick(ui, 'jh', HIST_PANES, 'Qué parte de la historia jurídica'));
  if (ui.tab === 'doctrina') return doctrineTab(sim, k); if (ui.tab === 'codigos') return codesTab(sim, k); if (ui.tab === 'economia') return economyTab(sim, k, ui);
  if (ui.tab === 'gobierno') return government(sim, k) + advisers(sim, k); if (ui.tab === 'leyes') return laws(sim, k, ui); if (ui.tab === 'justicia') return justice(sim, k, ui); if (ui.tab === 'tributos') return taxes(sim, k); if (ui.tab === 'ejercito') return chain(sim, k); return history(k, ui);
}

// ---------------------------------------------------------------- gobierno
const RULE = { hered: 'por herencia', elect: 'por elección', imperial: 'por designación en vida' };
function government(sim: Sim, k: Kingdom): string {
  const lg = k.legal, heir = lg.heir ? sim.person(lg.heir) : undefined, prov = sim.livingSetts(k.id).filter((s) => s.status !== 'propia'), govs = Object.keys(GOVS) as Government[];
  return `<dl>${row('Régimen', GOVS[k.gov].label)}${row('Gobierna', who(sim, k.ruler, 'nadie'))}${row('El mando pasa', RULE[ruleOf(k)])}${heir ? row('Sucesión', who(sim, heir.id) + (lg.heirFix ? ', por designación' : '')) : ''}${lg.term ? row('Mandato', `vence en el año ${yearOf(lg.term)}`) : row('Mandato', 'de por vida')}${lg.emergency > sim.tick ? row('Emergencia', `<span class="warn">gobierna por decreto hasta el año ${yearOf(lg.emergency)}</span>`) : ''}</dl>
  ${sec('Estado', bar('Legitimidad', k.legit, 100, k.legit < 35) + bar('Estabilidad', lg.stab, 100, lg.stab < 35) + bar('Confianza judicial', lg.trust, 100, lg.trust < 30) + bar('Corrupción', lg.corr, 100, lg.corr > 25) + bar('Cumplimiento', enforcement(k) * 100, 100, enforcement(k) < 0.5) + bar('Desigualdad', lg.gini * 100, 100, lg.gini > 0.6)
    + `<p class="mute">La administración puede con ${num(lg.cap)} puntos de leyes y las vigentes pesan ${num(lg.load)}. ${lg.load > lg.cap ? 'No da abasto: parte de las leyes no se cumple.' : 'Da abasto.'}</p>`)}
  ${sec('Bandos', [...lg.fac].filter((f) => f.n).sort((a, b) => b.infl - a.infl).map((f) => fold('f-' + f.k, FACTION_NAMES[f.k], `${f.n} · apoyo ${Math.round(f.support)}`, bar('Apoyo', f.support, 100, f.support < 30) + bar('Influencia', f.infl * 100) + (f.plot > 1 ? bar('Conjura', f.plot, 100, f.plot > 50) : '') + `<dl>${row('Referente', who(sim, f.leader, 'nadie'))}${row('Patrimonio', `${num(f.wealth)} de grano`)}${LAW[f.want] ? row('Reclama', esc(LAW[f.want].name)) : ''}${LAW[f.hate] ? row('Rechaza', esc(LAW[f.hate].name)) : ''}</dl>`)).join(''))}
  ${prov.length ? sec('Provincias', prov.map((s) => `<div class="kv"><dt>${settLink(sim, s.id)}</dt><dd>${s.status}, lealtad ${Math.round(s.loyalty)}. Gobierna ${who(sim, s.mayor, 'nadie')}.${s.statute ? ' Conserva su derecho civil.' : ''}</dd></div>`).join('')) : ''}
  ${sec('Cambiar el régimen', `<p>Es un acto tuyo, no de ellos: instala las leyes fundamentales de la forma elegida y saca las que no tolera.</p><div class="acts">${govs.map((g) => `<button data-act="regime" data-id="${g}"${g === k.gov ? ' disabled' : ''}>${GOVS[g].label}</button>`).join('')}</div>`)}`;
}

// ------------------------------------------------------------------- leyes
const names = (l: FactionKind[]) => l.map((f) => FACTION_NAMES[f].toLowerCase()).join(', ');
const sides = (d: LawDef, s: 1 | -1) => (Object.keys(d.like) as FactionKind[]).filter((f) => d.like[f]! * s > 0).sort((a, b) => Math.abs(d.like[b]!) - Math.abs(d.like[a]!));
const lacks = (sim: Sim, k: Kingdom, d: LawDef): string[] => [d.tech && !(d.tech in k.techs) ? `el saber ${TECH_BY_ID[d.tech]?.name.toLowerCase() ?? d.tech}` : '', d.pop && k.pop < d.pop ? `${d.pop} habitantes` : '', d.towns && sim.livingSetts(k.id).length < d.towns ? `${d.towns} pueblos` : '', d.cult && !knowsLaw(sim, k, d.id) ? `una ciudad de cultura ${COSMO[d.cult].adj} con madurez ${needRipe(d.id)}, o una escuela de derecho y un vecino amigo que ya la tenga` : '', ...(d.with ?? []).filter((w) => !active(k).some((l) => l.id === w)).map((w) => `la ley «${LAW[w].name}»`)].filter(Boolean);
function effects(k: Kingdom, d: LawDef): string {
  const y = k.legal, paid = (y.fy.paid[d.id] ?? 0) + (y.last.paid[d.id] ?? 0), pol = politics(k, d.id), a = sides(d, 1), b = sides(d, -1);
  return (a.length ? row('Favorece a', names(a)) : '') + (b.length ? row('Perjudica a', names(b)) : '') + row('Peso político', pol > 4 ? 'suma apoyo al gobierno' : pol < -4 ? 'le resta apoyo al gobierno' : 'parejo entre los bandos') + (paid > 0.05 ? row('Rindió', `${num(paid)} de grano desde el año pasado`) : '');
}
function lawBody(sim: Sim, k: Kingdom, d: LawDef, l: LawRec | undefined, acts: string): string {
  const need = [d.tech ? TECH_BY_ID[d.tech]?.name.toLowerCase() : '', d.pop ? `${d.pop} habitantes` : '', d.towns ? `${d.towns} pueblos` : '', ...(d.with ?? []).map((w) => `«${LAW[w].name}»`)].filter(Boolean);
  return `<p>${esc(d.desc)}</p><dl>${row('Dificultad', `${TIER_NAMES[tierOf(d.id)]}. ${TIER_NOTES[tierOf(d.id)]}`)}${row('Rama', `${BRANCHES[d.branch]}: ${d.group.toLowerCase()}`)}${row('Alcanza a', esc(d.who))}${l ? row('Aprobó', `${esc(l.auth)}, año ${yearOf(l.t)}`) + (l.by ? row('Impulsó', who(sim, l.by)) : '') + (l.ex.length ? row('Exceptúa a', names(l.ex)) : '') + (l.amended ? row('Reformas', String(l.amended)) : '') : ''}${need.length ? row('Requiere', esc(need.join(', '))) : ''}${d.inst.length ? row('La aplican', d.inst.map((i) => INST_NAMES[i].toLowerCase()).join(', ')) : ''}${d.pen ? row('Sanción', esc(d.pen)) : ''}${row('Costo', `${String(d.cost).replace('.', ',')} de carga administrativa`)}${effects(k, d)}</dl>${sheet(d.id)}${acts}`;
}
export const badge = (id: string): string => `<i class="tier t${tierOf(id)}">${TIER_NAMES[tierOf(id)].toLowerCase()}</i>`;
const act = (op: string, id: string, text: string, p?: number) => `<button data-act="law" data-op="${op}" data-id="${id}"${p === undefined ? '' : ` data-n="${p}"`}>${text}</button>`;
/** Botones para eximir a un bando o volver a cobrarle. */
const except = (k: Kingdom, l: LawRec) => (!PERSONAL.includes(l.id) ? '' : `<p class="mute">No pagan (tocá para cambiar):</p><div class="acts">${k.legal.fac.filter((f) => f.n && f.k !== 'esclavos').map((f) => { const on = l.ex.includes(f.k); return `<button data-act="law" data-op="reforma" data-id="${l.id}" data-ex="${(on ? l.ex.filter((q) => q !== f.k) : [...l.ex, f.k]).join(',')}" aria-pressed="${on}">${FACTION_NAMES[f.k]}</button>`; }).join('')}</div>`);
function laws(sim: Sim, k: Kingdom, ui: LawUi): string {
  const lg = k.legal, room = realmRoom(sim, k), used = realmUsed(k), mine = (id: string) => (ui.branch === 'todas' || LAW[id].branch === ui.branch) && (ui.tier === 'todas' || tierOf(id) === Number(ui.tier)), busy = new Set(lg.bills.map((b) => b.law));
  const head = pick(ui, 'list', [['vigentes', `Vigentes (${lg.laws.length})`], ['propuestas', `En trámite (${lg.bills.length})`], ['derogadas', 'Derogadas'], ['posibles', 'Por sancionar']], 'Qué leyes mostrar') + pick(ui, 'branch', [['todas', 'Todas'], ...(Object.entries(BRANCHES) as [Branch, string][])], 'Rama')
    + pick(ui, 'tier', [['todas', 'Toda dificultad'], ['1', `Simples (${used[1]})`], ['2', `Medias (${used[2]} de ${room[2]})`], ['3', `Complejas (${used[3]} de ${room[3]})`]], 'Dificultad') + (ui.tier === 'todas' ? '' : mute(TIER_NOTES[Number(ui.tier)] + (ui.tier === '1' ? '' : ' El tope sube con cada escuela de derecho y con sus juristas. Lo que trae un régimen o imponés vos puede superarlo.')));
  const how = `<p class="gap">Tus cambios:</p>${pick(ui, 'mode', [['impulsar', 'Impulsar'], ['imponer', 'Imponer']], 'Cómo intervenir')}${mute(ui.mode === 'impulsar' ? 'Entran como proyecto. Las instituciones los discuten y pueden rechazarlos.' : 'Rigen en el acto, sin votación.')}`;
  const card = (l: LawRec) => { const d = LAW[l.id], n = d.p && !l.off ? `<div class="acts"><span class="step">${act('reforma', l.id, '−', Math.max(d.p[2], l.p - d.p[4]))}<output>${shown(d, l.p)}</output>${act('reforma', l.id, '+', Math.min(d.p[3], l.p + d.p[4]))}</span></div>` : '';
    return fold('l-' + l.id, esc(d.name) + badge(l.id), `${l.off ? 'suspendida' : shown(d, l.p)}`, lawBody(sim, k, d, l, busy.has(l.id) ? mute('Hay un proyecto en trámite sobre esta ley.') : `${n}${l.off ? '' : except(k, l)}<div class="acts">${act('derogacion', l.id, 'Derogar')}${l.off ? act('restitucion', l.id, 'Restablecer') : act('suspension', l.id, 'Suspender')}</div>`)); };
  if (ui.list === 'vigentes') {
    const list = lg.laws.filter((l) => mine(l.id)), key = (l: LawRec) => (ui.order === 'fecha' ? `Año ${yearOf(l.t)}` : ui.order === 'autoridad' ? l.auth.replace(/ \(.*/, '') : FACTION_NAMES[sides(LAW[l.id], 1)[0]] ?? 'A nadie en particular'), by = new Map<string, LawRec[]>();
    for (const l of [...list].sort((a, b) => b.t - a.t)) { const q = key(l); by.set(q, [...(by.get(q) ?? []), l]); }
    return head + pick(ui, 'order', [['fecha', 'Por fecha'], ['autoridad', 'Por autoridad'], ['favorece', 'Por beneficio']], 'Ordenar') + how + ([...by].map(([t, l]) => sec(t[0].toUpperCase() + t.slice(1), l.map(card).join(''))).join('') || mute('No rige ninguna ley de esta rama.'));
  }
  if (ui.list === 'propuestas') {
    const bill = (b: (typeof lg.bills)[number]) => { const d = LAW[b.law]; return `<div class="card"><b>${OPS[b.op]} «${esc(d.name)}»${d.p && (b.op === 'sancion' || b.op === 'reforma') ? `: ${shown(d, b.p)}` : ''}</b><dl>${row('Impulsa', `${who(sim, b.by)}, por ${FACTION_NAMES[b.fac].toLowerCase()}`)}${row('Motivo', esc(b.why))}${b.votes.map((v) => row(INST_NAMES[v.i], `${v.yes} a favor, ${v.no} en contra`)).join('')}${b.res ? row('Resultado', `${b.res}, año ${yearOf(b.end)}`) : row('Falta que vote', b.path.slice(b.step).map((i) => INST_NAMES[i].toLowerCase()).join(', '))}</dl></div>`; };
    const done = lg.done.filter((b) => mine(b.law)).slice(-15).reverse(); return head + (lg.bills.filter((b) => mine(b.law)).map(bill).join('') || mute('No hay proyectos en trámite.')) + sec('Ya resueltos', done.map(bill).join(''));
  }
  if (ui.list === 'derogadas') { const l = lg.past.filter((q) => mine(q.id)).reverse(); return head + (l.slice(0, 60).map((q, i) => fold(`p-${q.id}-${q.end}-${i}`, esc(LAW[q.id].name), `${yearOf(q.t)}–${yearOf(q.end)}`, `<dl>${row('Cayó', esc(q.how))}</dl>${lawBody(sim, k, LAW[q.id], q, '')}`)).join('') || mute('Ninguna ley de esta rama fue derogada.')) + more(l.length, 60); }
  const have = new Set(lg.laws.map((l) => l.id)), free = CATALOG.filter((d) => mine(d.id) && !have.has(d.id)), groups = [...new Set(free.map((d) => d.group))];
  return head + how + groups.map((g) => sec(g, free.filter((d) => d.group === g).map((d) => { const no = lacks(sim, k, d), out = lg.laws.filter((l) => (d.slot && LAW[l.id].slot === d.slot) || d.vs?.includes(l.id) || LAW[l.id].vs?.includes(d.id)).map((l) => `«${LAW[l.id].name}»`);
    const full = !no.length && ui.mode === 'impulsar' && !fits(sim, k, d);
    return fold('n-' + d.id, esc(d.name) + badge(d.id), no.length || full ? 'no se puede' : d.p ? shown(d, d.p[1]) : '', lawBody(sim, k, d, undefined, (out.length ? `<p class="warn">Reemplaza a ${esc(out.join(', '))}.</p>` : '') + (full ? mute(`El reino ya sostiene todas las leyes ${tierOf(d.id) === 3 ? 'complejas' : 'medias'} que permiten sus escuelas de derecho. Con «Imponer» rige igual.`) : no.length ? mute(`Falta ${esc(no.join(', '))}.`) : busy.has(d.id) ? mute('Ya hay un proyecto en trámite.') : `<div class="acts">${act('sancion', d.id, 'Sancionar')}</div>`))); }).join(''))).join('');
}

// ---------------------------------------------------------------- justicia
const STAGE: Record<Case['stage'], string> = { oculto: 'nadie lo denunció', denunciado: 'en investigación', juicio: 'espera juicio', apelacion: 'en apelación', condena: 'condena firme', cerrado: 'cerrado', impune: 'impune' };
function caseCard(sim: Sim, c: Case): string {
  const d = CRIMES[c.crime], civil = d.cat === 'civil';
  return fold('c-' + c.id, d.name, `año ${yearOf(c.t)} · ${c.pen.length ? esc(c.pen.join(', ')) : STAGE[c.stage]}`, `<dl>${row('Lugar', settLink(sim, c.set))}${row(civil ? 'Demanda' : 'Víctima', who(sim, civil ? c.accuser : c.victim, 'el Estado'))}${row(civil ? 'Demandado' : 'Sospechoso', who(sim, c.suspect, 'nadie todavía'))}${civil ? '' : row('Autor', `${who(sim, c.author, 'desconocido')}${c.pen.length && c.author !== c.suspect ? ' <span class="warn">condenaron a otra persona</span>' : ''}`)}${c.wit.length ? row('Testigos', c.wit.slice(0, 5).map((w) => who(sim, w)).join(', ')) : ''}${row('Pruebas', `${Math.round(c.ev)} de 100`)}${c.guard ? row('Investiga', who(sim, c.guard)) : ''}${c.law?.[0] ? row('Defiende', who(sim, c.law[0])) : ''}${c.law?.[1] ? row('Abogado de la otra parte', who(sim, c.law[1])) : ''}${c.judge ? row('Juzga', who(sim, c.judge)) : ''}${c.yes + c.no ? row('Votos', `${c.yes} por condenar, ${c.no} en contra`) : ''}${c.loss > 0.1 ? row('Daño', `${num(c.loss)} de grano`) : ''}${c.fine > 0.1 ? row('Pagó', `${num(c.fine)} de grano`) : ''}${row('Estado', STAGE[c.stage])}${c.note ? row('Notas', esc(c.note)) : ''}</dl>`);
}
function justice(sim: Sim, k: Kingdom, ui: LawUi): string {
  const setts = sim.livingSetts(k.id), st = courtStats(sim, k), all = sim.st.cases.filter((c) => c.k === k.id), people = setts.flatMap((s) => sim.mem(s.id).filter((p) => !p.dead)), jail = setts.flatMap((s) => inmates(sim, s)), forced = people.filter((p) => p.forced > sim.tick), guards = people.filter((p) => p.job === 'guardia').length, judges = setts.flatMap((s) => s.judges), cells = setts.reduce((a, s) => a + sim.ofType(s, 'carcel').filter((b) => b.lvl).length * CELLS, 0);
  const open = (c: Case) => c.stage !== 'cerrado' && c.stage !== 'impune', civil = (c: Case) => CRIMES[c.crime].cat === 'civil', want = { abiertos: (c: Case) => open(c) && !civil(c), condenas: (c: Case) => c.stage === 'cerrado' && c.pen.length > 0 && !civil(c), impunes: (c: Case) => c.stage === 'impune' && !civil(c), civiles: civil }[ui.cases], list = all.filter(want).reverse();
  const kinds = new Map<string, number>(); for (const c of all) if (sim.tick - c.t <= TPY * 2) kinds.set(c.crime, (kinds.get(c.crime) ?? 0) + 1); const top = [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 10);
  return `${sec('Últimos dos años', `<dl>${row('Hechos', `${st.crimes}`)}${row('Resueltos', `${st.solved}`)}${row('Impunes', `${st.free}`)}${row('Pendientes', `${st.pending}`)}${st.wrong ? row('Inocentes', `<span class="warn">${st.wrong} con condena</span>`) : ''}</dl>` + bar('Confianza', k.legal.trust, 100, k.legal.trust < 30) + bar('Impunidad', k.legal.impunity * 100, 100, k.legal.impunity > 0.4))}
  ${sec('Medios', `<dl>${row('Jueces', judges.slice(0, 12).map((j) => who(sim, j)).join(', ') + (judges.length > 12 ? ` y ${judges.length - 12} más` : '') || 'juzga quien gobierna o los ancianos')}${row('Guardias', String(guards))}${row('Tribunales', String(setts.reduce((a, s) => a + sim.ofType(s, 'tribunal').filter((b) => b.lvl).length, 0)))}${row('Cárceles', cells ? `${jail.length} presos para ${cells} lugares` : 'no hay')}${forced.length ? row('Forzados', String(forced.length)) : ''}</dl>`)}
  ${sec('Expedientes', pick(ui, 'cases', [['abiertos', 'Pendientes'], ['condenas', 'Condenas'], ['impunes', 'Impunes'], ['civiles', 'Civiles']], 'Qué casos mostrar') + (list.slice(0, 40).map((c) => caseCard(sim, c)).join('') || mute('Ninguno.')) + more(list.length, 40))}
  ${sec('Qué se comete', top.map(([c, n]) => bar(CRIMES[c].name, n, top[0][1])).join(''))}
  ${jail.length ? sec('Presos', jail.slice(0, 20).map((p) => `<div class="kv"><dt>hasta el ${yearOf(p.jail)}</dt><dd>${who(sim, p.id)}</dd></div>`).join('') + more(jail.length, 20)) : ''}
  ${sec('Es delito acá', `<p class="tags">${Object.keys(CRIMES).filter((c) => CRIMES[c].cat !== 'civil' && typified(k, c)).map((c) => `<b>${CRIMES[c].name}</b>`).join('')}</p>`)}`;
}

// ---------------------------------------------------------------- tributos
const PAID: Record<string, string> = { atrasos: 'Deudas atrasadas', multa: 'Multas', tributo: 'Tributo de vasallos', confiscacion: 'Confiscaciones', donativo: 'Donativo de los pueblos para la guerra', sosten: 'Sostén de la guarnición y el gobierno' };
const taxName = (id: string) => LAW[id]?.name ?? PAID[id] ?? id[0].toUpperCase() + id.slice(1);
function taxes(sim: Sim, k: Kingdom): string {
  const lg = k.legal, y = lg.fy, z = lg.last, t = treasuryOf(sim, k), rs = reserveOf(sim, k), setts = sim.livingSetts(k.id), people = setts.flatMap((s) => sim.mem(s.id).filter((p) => !p.dead)), owing = people.filter((p) => p.due > 0.5).sort((a, b) => b.due - a.due), pay = setts.reduce((a, s) => a + payrollOf(sim, s), 0) * 12, goods = RES.map((_, r) => setts.reduce((a, s) => a + s.fisc[r], 0));
  const both = (a: Record<string, number>, b: Record<string, number>, name: (id: string) => string) => [...new Set([...Object.keys(a), ...Object.keys(b)])].sort((p, q) => (b[q] ?? 0) + (a[q] ?? 0) - (b[p] ?? 0) - (a[p] ?? 0)).map((id) => [esc(name(id)), num(a[id] ?? 0), num(b[id] ?? 0)]);
  const on = active(k).filter((l) => LAW[l.id].branch === 'tributaria' && LAW[l.id].p), adults = people.filter((p) => sim.adult(p) && !p.master).length;
  return `${mute('Las cuentas están en medidas de grano. Una de oro vale veinte.')}
  ${sec('Situación', bar('Presión fiscal', lg.burden * 100, 100, lg.burden > 0.35) + bar('Evasión', lg.evasion * 100, 100, lg.evasion > 0.3) + bar('Corrupción', lg.corr, 100, lg.corr > 25) + `<dl>${row('Reservas', `${num(rs.all)} en total: ${num(t.gold)} de oro y ${num(t.grain)} de grano`)}${t.tithe > 0.5 ? row('Diezmo', `${num(t.tithe)} de grano en los templos`) : ''}${row('Sueldos', `${num(pay)} al año`)}${row('Alcanza para', lasting(rs))}${rs.months >= 0 ? row('Gasto', SQUEEZE[tighten(rs.months, sim.person(k.ruler))]) : ''}${row('Contribuyentes', num(adults))}</dl>`)}
  ${budget(sim, k)}
  ${sec('Impuestos y prestaciones', on.map((l) => `<div class="kv"><dt>${shown(LAW[l.id], l.p)}</dt><dd>${esc(LAW[l.id].name)}${l.ex.length ? `, salvo ${names(l.ex)}` : ''}</dd></div>`).join('') || mute('No rige ningún impuesto.'))}
  ${sec('Recaudación', table(['', 'Este año', 'El pasado'], [...both(y.paid, z.paid, taxName), ['Total', num(total(y.paid)), num(total(z.paid))], ['Exigido', num(y.due), num(z.due)], ['Evadido', num(y.evaded), num(z.evaded)], ['Robado', num(y.stolen), num(z.stolen)]]))}
  ${sec('Gastos', table(['', 'Este año', 'El pasado'], [...both(y.spent, z.spent, (s) => s[0].toUpperCase() + s.slice(1)), ['Total', num(total(y.spent)), num(total(z.spent))], ['Sin pagar', num(y.unpaid), num(z.unpaid)]]))}
  ${sec('Bienes del Estado', `<p>${goods.map((n, r) => (n >= 0.5 ? `${good(r)}${num(n)} de ${RES[r].toLowerCase()}` : '')).filter(Boolean).join(', ') || 'Los depósitos públicos están vacíos.'}</p>`)}
  ${setts.length > 1 ? sec('Por pueblo', table(['Pueblo', 'Grano', 'Sueldos'], setts.slice(0, 20).map((s) => [settLink(sim, s.id), num(s.fisc[R.FOOD]), num(payrollOf(sim, s) * 12)]))) : ''}
  ${sec('Deben impuestos', owing.length ? `<p>${owing.length} ${owing.length === 1 ? 'persona debe' : 'personas deben'} ${num(owing.reduce((a, p) => a + p.due, 0))} de grano.</p>` + owing.slice(0, 10).map((p) => `<div class="kv"><dt>${num(p.due)}</dt><dd>${who(sim, p.id)}</dd></div>`).join('') : mute('Nadie debe impuestos.'))}`;
}

// ---------------------------------------------------------------- historia
const history = (k: Kingdom, ui: LawUi): string => { const l = k.legal.hist.filter((h) => ui.hist === 'todo' || h.k === ui.hist).reverse(); return pick(ui, 'hist', [['todo', 'Todo'], ['ley', 'Leyes'], ['gobierno', 'Gobierno'], ['juicio', 'Juicios'], ['crisis', 'Crisis'], ['revuelta', 'Revueltas']], 'Qué hechos mostrar') + (l.length ? `<ol class="bio">${l.slice(0, 120).map((h) => `<li><time>${yearOf(h.t)}</time>${esc(h.s)}</li>`).join('')}</ol>` : mute('Nada registrado todavía.')) + more(l.length, 120); };

// -------------------------------------------------- personas y pueblos
/** Forastero, ciudadano, noble, liberto y esclavo. */
const CITIZEN_NOTE = ['No vota ni ocupa cargos.', 'Puede votar y ocupar cargos.', 'Puede votar y ocupar cargos, con los privilegios que la ley le dé.', 'Libre, sin voto.', 'No dispone de su trabajo.'];
/** Condición, servicio y condenas de una persona. */
export function legalStatus(sim: Sim, p: Person): string {
  if (p.dead) return ''; const cases = sim.st.cases.filter((c) => c.suspect === p.id && c.stage === 'cerrado' && c.pen.length && CRIMES[c.crime].cat !== 'civil');
  return `${row('Condición', `${civName(p)}. ${CITIZEN_NOTE[p.master ? 4 : p.civ]}`)}${p.master > 0 ? row('Pertenece a', who(sim, p.master)) : p.master < 0 ? row('Pertenece a', 'el Estado') : ''}${p.jail > sim.tick ? row('Preso hasta', `año ${yearOf(p.jail)}`) : ''}${p.forced > sim.tick ? row('Trabaja forzado', `hasta el año ${yearOf(p.forced)}, ${p.forced - sim.tick} días más`) : ''}${cases.map((c) => row('Condena', `${CRIMES[c.crime].name.toLowerCase()}, año ${yearOf(c.t)}: ${esc(c.pen.join(', '))}`)).join('')}`;
}
/** Grado, instrucción y a quién sirve con las armas. */
export const armsRows = (sim: Sim, p: Person): string => (p.dead ? '' : serviceRows(sim, p) + bearing(sim, p));
/** Tierra, casas y deudas de una persona. */
export function estate(sim: Sim, p: Person): string {
  if (p.dead) return ''; const debts = sim.st.debts.filter((d) => d.to === p.id), lent = sim.st.debts.filter((d) => d.from === p.id), land = landOf(sim, p), houses = housesOf(sim, p);
  return `${land ? row('Tierra', `${land} ${land === 1 ? 'parcela' : 'parcelas'}`) : ''}${houses ? row('Casas', String(houses)) : ''}${p.due > 0.05 ? row('Impuestos que debe', `${num(p.due)} de grano`) : ''}${p.tab > 0.3 ? row('Fiado', `debe ${num(p.tab)} de grano a la despensa`) : p.tab < -0.3 ? row('Le deben', `${num(-p.tab)} de grano en jornales`) : ''}${debts.map((d) => row('Debe', `${num(d.sum)} a ${who(sim, d.from)}, por ${esc(d.why)}`)).join('')}${lent.slice(0, 6).map((d) => row('Le deben', `${num(d.sum)}, ${who(sim, d.to)}`)).join('')}`;
}
const REG = { comunal: 'de la comunidad', privada: 'de cada familia', estatal: 'del Estado', noble: 'de la nobleza' };
export function publicGoods(sim: Sim, s: Settlement): string {
  const o = { priv: 0, com: 0, est: 0, tem: 0 }; for (const q of s.parcels) o[q.o > 0 ? 'priv' : q.o === 0 ? 'com' : q.o === -1 ? 'est' : 'tem']++; const debts = sim.st.debts.filter((d) => d.set === s.id);
  return sec('Tierra y Estado', `<dl>${row('La tierra es', REG[regimeOf(sim, s)])}${s.parcels.length ? row('Parcelas', [o.priv && `${o.priv} privadas`, o.com && `${o.com} comunales`, o.est && `${o.est} del Estado`, o.tem && `${o.tem} del templo`].filter(Boolean).join(', ')) : ''}${row('Fisco local', RES.map((n, r) => (s.fisc[r] >= 0.5 ? `${num(s.fisc[r])} de ${n.toLowerCase()}` : '')).filter(Boolean).join(', ') || 'vacío')}${row('En las casas', `${num(sim.mem(s.id).reduce((a, p) => a + (p.dead ? 0 : p.grain), 0))} de grano`)}${debts.length ? row('Deudas', `${debts.length} por ${num(debts.reduce((a, d) => a + d.sum, 0))} de grano`) : ''}${s.judges.length ? row('Jueces', s.judges.map((j) => who(sim, j)).join(', ')) : ''}</dl>`);
}
