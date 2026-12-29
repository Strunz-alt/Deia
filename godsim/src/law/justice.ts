import { appease, remember } from '../mind/memory';
import { chron, houseOf } from '../society/houses';
import { knows } from '../juris/concepts';
import { forumBar } from '../juris/mind';
import { bench } from '../juris/schools';
import { onVerdict } from '../juris/spread';
import { nameAny, reveal } from '../news/events';
import { resolve } from '../combat/duel';
import { lawSchool } from './tiers';
import { closing, hire, plead } from './counsel';
import { force } from '../entities/gear';
import { TPY } from '../core/calendar';
import { fullName, hurt, kill, relate } from '../entities/life';
import { hasBuilding } from '../economy/buildings';
import { W } from '../economy/jobs';
import { dropAll } from '../economy/storage';
import { succession } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { P, R, S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { CRIMES, openCase, typified } from './crime';
import { cash, citizen, eligible, enforcement, fact, has, hasIn, transfer, under } from './legal';
import { certainty } from './codes';
import { holds } from './principles';
import { doctrine } from './thought';
import { housesOf, transferToState } from './property';
import type { Case } from './types';

/**
 * Un delito recorre: hecho → denuncia → investigación (guardias que van al lugar) → juicio (un juez que
 * dedica días a cada caso) → sentencia → ejecución. Si falta alguno de esos medios, queda impune.
 */
const guards = (sim: Sim, s: Settlement) => sim.mem(s.id).filter((p) => p.job === 'guardia' && !p.dead && !p.army);
export const openCases = (sim: Sim, s: Settlement): Case[] => sim.st.cases.filter((c) => c.set === s.id && c.stage !== 'cerrado' && c.stage !== 'impune');
const close = (sim: Sim, c: Case, stage: 'cerrado' | 'impune', note = '') => { c.stage = stage; c.at = sim.tick; if (note) c.note = c.note ? `${c.note}; ${note}` : note; if (stage === 'impune' && CRIMES[c.crime].sev > 1) { const v = sim.person(c.victim); if (v) { v.loyal = Math.max(0, v.loyal - 6 - CRIMES[c.crime].sev); v.happy = Math.max(0, v.happy - 8); } } if (c.crime === 'deuda') { const d = sim.st.debts.find((q) => q.id === c.ref); if (d) d.suit = 0; } };

export function justiceMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  const { rng } = sim, lg = k.legal, G = guards(sim, s).length, list = openCases(sim, s);
  pickJudges(sim, s, k);
  for (const c of list) {
    if (c.k !== k.id) { close(sim, c, 'impune', 'cambió la soberanía'); continue; }
    const d = CRIMES[c.crime];
    if (c.stage === 'oculto') {
      if (!typified(under(sim, s), c.crime)) { close(sim, c, 'impune', 'ninguna ley lo castiga'); continue; }
      const v = sim.person(c.victim), who = v && !v.dead ? v : c.wit.map((w) => sim.person(w)).find((q) => q && !q.dead && q.loyal > 20);
      const pr = 0.22 + knows(k, 'accion') * 0.14 + lg.trust / 220 + c.wit.length * 0.08 + (d.sev > 6 ? 0.3 : 0) + (d.cat === 'estado' || d.cat === 'sacros' ? 0.15 : 0) + (hasIn(sim, s, 'prot_cultivos') && (c.crime === 'hurto' || c.crime === 'abigeato') ? 0.2 : 0) + (hasIn(sim, s, 'grupos_cinco') ? 0.3 : 0);
      if ((who || d.cat === 'estado') && rng.chance(pr)) { c.stage = 'denunciado'; c.accuser = who?.id ?? 0; c.at = sim.tick; c.ev += 12 + c.wit.length * 9 + (v ? 14 : 0); } else if (sim.tick - c.t > 90) close(sim, c, 'impune', who ? 'nadie se atrevió a denunciar' : 'sin denuncia');
    } else if (c.stage === 'denunciado') {
      if (!G) { const m = sim.person(s.mayor) ?? sim.person(k.ruler); if (m && m.set === s.id && rng.chance(0.3 * enforcement(k))) probe(sim, c, s, k, m); }
      if (c.stage === 'denunciado' && (sim.tick - c.at > TPY * 1.5 || c.tries > 5)) close(sim, c, 'impune', G ? 'no se halló al culpable' : 'no había guardias que investigaran');
    } else if ((c.stage === 'juicio' || c.stage === 'apelacion') && sim.tick - c.at > TPY * 2.5) close(sim, c, 'impune', 'ningún juez llegó a tratarlo');
  }
  prison(sim, s, k, G);
}
export function pruneCases(sim: Sim): void { const st = sim.st; if (st.cases.length > 1400) { let n = st.cases.length - 1000; st.cases = st.cases.filter((c) => !(n > 0 && (c.stage === 'cerrado' || c.stage === 'impune') && CRIMES[c.crime].sev < 8 && n--)); } }

/** ¿Sigue alguien ocupado con esta causa? Si murió, cambió de tarea o emigró, otro puede tomarla. */
const taken = (sim: Sim, who: number, work: number, c: Case): boolean => { const t = who ? sim.person(who)?.task : undefined; return !!t && t.k === 'trabajar' && t.a === work && t.id === c.id; };
/** Causa que un guardia puede ir a investigar. */
export const toProbe = (sim: Sim, s: Settlement): Case | undefined => { let b: Case | undefined; for (const c of sim.docket(s.id)) if (c.stage === 'denunciado' && !taken(sim, c.guard, W.INQUIRE, c) && (!b || CRIMES[c.crime].sev > CRIMES[b.crime].sev)) b = c; return b; };
export function probe(sim: Sim, c: Case, s: Settlement, k: Kingdom, g: Person): void {
  if (c.stage !== 'denunciado') return; const { rng } = sim; c.tries++; c.guard = g.id; c.ev = Math.min(100, c.ev + 7 + g.skills[S.LORE] * 0.12 + g.pers[P.CUR] * 0.09 + c.wit.length * 4);
  if (c.ev < 46 && c.tries < 5) return;
  const truth = sim.person(c.author), sure = rng.chance(Math.min(0.96, 0.35 + c.ev / 130)); let who = truth && !truth.dead && truth.set === s.id && sure ? truth : undefined;
  if (!who) { if (truth && (truth.dead || truth.set !== s.id)) { close(sim, c, 'impune', 'el culpable huyó'); return; } const v = sim.person(c.victim), foe = v?.rel.filter((r) => r.v < 0).map((r) => sim.person(r.id)).find((q) => q && !q.dead && q.set === s.id && q !== truth); who = foe ?? sim.mem(s.id).find((q) => !q.dead && sim.adult(q) && q !== truth && q.id !== k.ruler && (q.civ === 0 || cash(q) < 1) && rng.chance(0.2)); }
  if (!who || c.ev < 28) { close(sim, c, 'impune', 'las pistas no alcanzaron'); return; }
  // El tormento arranca confesiones, verdaderas o no. Donde rige la presunción de inocencia es delito del guardia.
  if (c.ev < 62 && g.pers[P.AGR] > 62 && CRIMES[c.crime].sev >= 4 && rng.chance(0.4)) { hurt(sim, who, 16, 'el tormento', g.id); if (who.dead) { close(sim, c, 'impune', 'el sospechoso murió'); return; } relate(who, g.id, -60); c.ev = Math.min(100, c.ev + 16); c.note = c.note ? c.note + '; confesión bajo tormento' : 'confesión bajo tormento'; if (hasIn(sim, s, 'presuncion')) openCase(sim, s, k, { crime: 'tortura', author: g.id, victim: who.id, x: who.x, y: who.y, ev: 20 }); }
  c.suspect = who.id; c.stage = 'juicio'; c.at = sim.tick; c.judge = 0;
  if (CRIMES[c.crime].sev >= 5 && !guards(sim, s).length && rng.chance(0.4)) flee(sim, c, who, k);
}
function flee(sim: Sim, c: Case, p: Person, k: Kingdom): void { banish(sim, p, k, `Huyó de la justicia de ${k.name}.`); close(sim, c, 'impune', 'el acusado huyó antes del juicio'); }
export function banish(sim: Sim, p: Person, k: Kingdom, text: string): void { dropAll(sim, p); p.exiled = k.id; p.set = 0; p.home = 0; p.job = 'ninguno'; p.office = ''; p.task = null; p.path = null; p.jail = p.forced = 0; sim.bio(p, text); remember(sim, p, 'destierro', { k, set: undefined }); }

// ------------------------------------------------------------------ jueces
const PRIEST = (k: Kingdom) => has(k, 'jueces_sacer');
export const hasCourts = (k: Kingdom): boolean => has(k, 'jueces_elect') || has(k, 'jueces_desig');
/** Nombra jueces donde faltan. Elegidos: vota el pueblo. Designados: los elige quien gobierna. */
function pickJudges(sim: Sim, s: Settlement, k: Kingdom): void {
  const peace = s.city.ord.some((o) => o.id === 'juez_paz'), courts = hasCourts(k) || (peace && !PRIEST(k));
  s.judges = s.judges.filter((id) => { const p = sim.person(id), ok = !!p && !p.dead && p.set === s.id && !p.army && p.jail <= sim.tick && (PRIEST(k) ? p.job === 'sacerdote' : courts && p.office === 'juez'); if (!ok && p && p.office === 'juez') { p.office = ''; if (p.job === 'juez') p.job = 'ninguno'; } return ok; });
  const want = PRIEST(k) || courts ? (s.pop < 70 ? (peace && s.adults > 12 ? 1 : 0) : Math.min(8, Math.ceil(s.pop / 450) + (sim.docket(s.id).filter((c) => c.stage === 'juicio').length > 6 ? 1 : 0))) : 0; if (s.judges.length >= want) return;
  const m = sim.mem(s.id).filter((p) => eligible(sim, p) && !p.office && !p.army && p.id !== k.ruler && p.id !== s.mayor && !s.city.council.includes(p.id) && !s.judges.includes(p.id) && (!PRIEST(k) || p.job === 'sacerdote') && p.record === 0); if (!m.length) return;
  const noble = has(k, 'privilegios'), elect = has(k, 'jueces_elect') || !hasCourts(k), r = sim.person(k.ruler), val = (p: Person) => (elect ? p.fame + p.skills[S.LEAD] + p.pers[P.LOY] * 0.5 + p.skills[S.LORE] * 0.5 : p.skills[S.LORE] + p.loyal * 0.6 + (r?.rel.find((q) => q.id === p.id)?.v ?? 0) * 0.3 + cash(p) * 0.2) + (noble && p.civ === 2 ? 25 : 0);
  let best = m[0]; if (elect) { const top = [...m].sort((a, b) => val(b) - val(a) || a.id - b.id).slice(0, 3), votes = top.map(() => 0); for (const v of sim.mem(s.id)) if (eligible(sim, v)) { let bi = 0, bs = -1e9; top.forEach((q, i) => { const z = val(q) * 0.4 + (v.rel.find((o) => o.id === q.id)?.v ?? 0) + (v.job === q.job ? 12 : 0) + (v.fam === q.fam ? 30 : 0) + sim.rng.bell() * 25; if (z > bs) { bs = z; bi = i; } }); votes[bi]++; } best = top[votes.indexOf(Math.max(...votes))]; sim.bio(best, `Sus vecinos lo eligieron juez de ${s.name} con ${Math.max(...votes)} votos.`.replace('lo eligieron', best.sex ? 'lo eligieron' : 'la eligieron')); }
  else { for (const p of m) if (val(p) > val(best)) best = p; sim.bio(best, `Fue ${best.sex ? 'nombrado' : 'nombrada'} juez de ${s.name}.`); }
  s.judges.push(best.id); if (!PRIEST(k)) { best.office = 'juez'; best.job = 'juez'; best.task = null; best.path = null; } best.fame += 4;
}
/** Próximo caso para quien juzga en un pueblo: los del lugar o, desde la capital, los de pueblos sin juez. */
export function toTry(sim: Sim, p: Person, s: Settlement, k: Kingdom): Case | undefined {
  const ruler = p.id === k.ruler; let b: Case | undefined; const see = (q: Settlement) => { for (const c of sim.docket(q.id)) if ((c.stage === 'juicio' || (c.stage === 'apelacion' && (ruler || q.id === k.capital))) && !taken(sim, c.judge, W.JUDGE, c) && c.suspect !== p.id && c.victim !== p.id && (!b || CRIMES[c.crime].sev > CRIMES[b.crime].sev)) b = c; };
  see(s); if (!b && s.id === k.capital) for (const q of sim.livingSetts(k.id)) if (q !== s && !q.judges.length && !sim.person(q.mayor)) see(q); return b;
}
export const courtroom = (sim: Sim, s: Settlement, k: Kingdom): [number, number] => { const b = (PRIEST(k) ? hasBuilding(sim, s, 'templo') : undefined) ?? hasBuilding(sim, s, 'tribunal') ?? hasBuilding(sim, s, 'juzgado') ?? hasBuilding(sim, s, 'ayuntamiento') ?? hasBuilding(sim, s, 'palacio'); return b ? [b.x, b.y] : [s.x, s.y]; };
export const trialDays = (sim: Sim, s: Settlement, k: Kingdom): number => Math.round((hasIn(sim, s, 'juicio_privado') ? 5 : 10) * (hasBuilding(sim, s, 'tribunal') ? 0.7 : 1) * (hasBuilding(sim, s, 'juzgado') ? 0.75 : 1) * (hasIn(sim, s, 'jurado') || hasIn(sim, s, 'heliea') ? 1.3 : 1) * (hasIn(sim, s, 'pretor') ? 0.8 : 1) * (holds(k, 'debido') ? 1.2 : 1) * (holds(k, 'cosa_juzgada') ? 0.85 : 1) * (1 - 0.3 * certainty(k, 'procesal')) / Math.max(0.5, enforcement(k)));

// ------------------------------------------------------------------ sentencia
export function sentence(sim: Sim, c: Case, j: Person, k: Kingdom, forced?: { guilty: boolean; bribe: boolean }): void {
  if (c.stage !== 'juicio' && c.stage !== 'apelacion') return; const { rng } = sim, s = sim.setts.get(c.set)!, lg = k.legal, d = CRIMES[c.crime], p = sim.person(c.suspect), again = c.stage === 'apelacion';
  if (!p || p.dead || !p.set) { close(sim, c, 'impune', 'el acusado ya no está'); return; } if (p.id === k.ruler && !has(k, 'limite_const')) { close(sim, c, 'impune', 'nadie juzga a quien gobierna'); return; }
  c.judge = j.id; const real = c.author === p.id, bar = d.cat === 'civil' ? 50 + (c.crime === 'linderos' ? knows(k, 'posesion') * 8 : 0) : (hasIn(sim, s, 'presuncion') ? 62 : 42) + (hasIn(sim, s, 'defensa_letrada') && lawSchool(sim, s) ? 8 : 0) + (holds(k, 'dubio') ? 12 : 0) + (holds(k, 'legalidad') ? 4 : 0) + (d.sev >= 4 && c.wit.length < 2 && hasIn(sim, s, 'dos_testigos') ? 24 : 0) + knows(k, 'garantias') * 6 + bench(j) + forumBar(c.forum) - lean(k, c.crime), sharp = (1 - 0.5 * certainty(k, d.cat === 'civil' ? 'civil' : 'penal')) * (hasIn(sim, s, 'pretor') ? 0.6 : 1) * (1 - knows(k, 'prueba') * 0.35), blind = holds(k, 'igualdad_trato');
  let ev = c.ev + (real ? 8 : -12) + (j.skills[S.LORE] - 30) * 0.15 + (again ? (real ? 12 : -22) : 0) + (holds(k, 'debido') ? (real ? 4 : -6) : 0) + knows(k, 'prueba') * (real ? 5 : -9) + (real ? (c.crime === 'deuda' ? knows(k, 'contrato') * 8 + (c.forum === 'mercantil' ? 8 : 0) : c.crime === 'usurpacion' || c.crime === 'falsedad' ? knows(k, 'propiedad') * 10 : 0) : 0); const kept = c.how === 'con defensa' ? sim.person(c.law?.[0] ?? 0) : undefined; c.how = 'pruebas';
  // Donde se decide por pruebas, las partes llevan abogados. En un duelo o una ordalía no hay nada que alegar.
  const [def, acc] = d.cat !== 'civil' && !again && (hasIn(sim, s, 'combate') || hasIn(sim, s, 'ordalia')) && !forced ? [] : hire(sim, s, c, j, hasIn(sim, s, 'defensa_letrada'), kept); ev += plead(acc) - (kept ? 0 : plead(def)); // Quien ya alegó antes del juicio no lo hace dos veces.
  // El soborno depende del bolsillo del acusado y de la honradez y la exposición del juez.
  const bribe = forced ? forced.bribe : cash(p) > 14 && j.pers[P.LOY] < 48 && rng.chance((hasIn(sim, s, 'juicio_publico') ? 0.12 : hasIn(sim, s, 'juicio_privado') ? 0.45 : 0.28) * (has(k, 'resp_judicial') ? 0.4 : 1) * (hasIn(sim, s, 'heliea') ? 0.06 : hasIn(sim, s, 'kenbet') ? 0.4 : 1) * (1 + lg.corr / 60));
  if (bribe) { const n = transfer(p, j, Math.min(12, cash(p) * 0.3)); j.loot += n; ev -= 45; lg.fy.stolen += n; openCase(sim, s, k, { crime: 'corrupcion', author: j.id, x: s.x, y: s.y, loss: n, note: 'por recibir un soborno', ev: has(k, 'resp_judicial') ? 34 : has(k, 'auditoria') ? 18 : 4 }); }
  let guilty: boolean;
  if (forced) { guilty = forced.guilty; c.how = 'criterio del juez'; }
  else if (d.cat !== 'civil' && hasIn(sim, s, 'combate') && !again) { const a = sim.person(c.accuser) ?? sim.person(c.guard), pow = (q?: Person) => (q ? force(q) * 2 : 25); if (a && a !== p && !a.dead) guilty = resolve(sim, a, p, false) === a; else { guilty = pow(a) + rng.next() * 40 > pow(p) + rng.next() * 40; if (guilty) hurt(sim, p, 22, 'un duelo judicial'); } c.how = 'combate'; if (p.dead) { close(sim, c, 'cerrado', 'murió en el duelo'); return; } }
  else if (d.cat !== 'civil' && hasIn(sim, s, 'ordalia') && !again) { hurt(sim, p, 14, 'una ordalía'); c.how = 'ordalía'; if (p.dead) { close(sim, c, 'cerrado', 'no sobrevivió a la prueba'); return; } guilty = rng.chance(0.5 + (50 - p.hp) / 200); }
  else if (hasIn(sim, s, 'kenbet')) { const old = sim.mem(s.id).filter((q) => !q.dead && sim.adult(q) && !q.master && q !== p && q.id !== c.victim).sort((a, b) => a.born - b.born || a.id - b.id).slice(0, 5); c.yes = c.no = 0; for (const q of old) if (ev + rng.bell() * 11 + (q.skills[S.LORE] - 25) * (real ? 0.1 : -0.1) > bar) c.yes++; else c.no++; guilty = c.yes > c.no; c.how = 'consejo de notables'; }
  else if (hasIn(sim, s, 'jurado') || hasIn(sim, s, 'heliea')) { const many = hasIn(sim, s, 'heliea') ? 15 : 7, m = sim.mem(s.id), jury: Person[] = []; for (let t = 0; t < 120 && jury.length < many; t++) { const q = rng.pick(m); if (eligible(sim, q) && q !== p && q !== j && q.id !== c.victim && !jury.includes(q)) jury.push(q); } c.yes = c.no = 0; for (const q of jury) if (ev + rng.bell() * 22 - (q.rel.find((r) => r.id === p.id)?.v ?? 0) * 0.3 + (q.fam === p.fam ? -25 : 0) > bar) c.yes++; else c.no++; guilty = c.yes > c.no; c.how = many > 7 ? 'tribunal popular' : 'jurado'; }
  else guilty = ev + rng.bell() * 14 * sharp - (j.rel.find((r) => r.id === p.id)?.v ?? 0) * 0.25 - (has(k, 'privilegios') && p.civ === 2 && !blind ? 14 : 0) + (p.civ === 0 && !has(k, 'igualdad') && !blind ? 6 * (1 - knows(k, 'persona')) : 0) > bar;
  if (!forced) { const q = lg.prec[c.crime] ?? { n: 0, g: 0 }; lg.prec = { ...lg.prec, [c.crime]: { n: Math.min(60, q.n * 0.98 + 1), g: Math.min(60, q.g * 0.98 + (guilty ? 1 : 0)) } }; }
  closing(sim, c, guilty); if (!forced) onVerdict(sim, k, s, c, j, guilty);
  if (d.cat === 'civil') { settleCivil(sim, c, s, k, guilty, p); return; }
  if (!guilty) { close(sim, c, 'cerrado', again ? 'absuelto en apelación' : 'absuelto'); if (!real) { lg.trust = Math.min(100, lg.trust + 0.3); if (again) amends(s, k, p); } else lg.trust = Math.max(0, lg.trust - 0.4); p.loyal = Math.min(100, p.loyal + 3); return; }
  if (!again && !c.appealed && d.sev >= 4 && hasIn(sim, s, 'apelacion') && (cash(p) > 1 || citizen(p)) && rng.chance(0.55)) { c.appealed = true; c.stage = 'apelacion'; c.at = sim.tick; c.judge = 0; return; }
  if (!real) { lg.trust = Math.max(0, lg.trust - (has(k, 'resp_estado') ? 0.5 : 1.2) * (1 - knows(k, 'responsabilidad') * 0.5)); amends(s, k, p); if (has(k, 'resp_judicial') && rng.chance(0.3)) openCase(sim, s, k, { crime: 'corrupcion', author: j.id, victim: p.id, x: s.x, y: s.y, ev: 24, note: 'por condenar a un inocente' }); }
  remember(sim, p, real ? 'condena' : 'injusticia', { a: j, s: d.name.toLowerCase(), k: real ? undefined : k, f: 0.6 + d.sev * 0.06 });
  // Quien sufrió el delito ya tiene a quién culpar, sea o no quien lo hizo.
  const hurtOne = sim.person(c.victim), wound = hurtOne?.mem.find((m) => m.k === 'agravio' && !m.a); if (hurtOne && wound && hurtOne !== p) { wound.a = p.id; wound.an = fullName(p); relate(hurtOne, p.id, -25); }
  punish(sim, c, s, k, p);
}
/** Peso de lo ya fallado en casos iguales: si se condenó más de siete veces de cada diez, condenar cuesta menos, y al revés. */
export function lean(k: Kingdom, crime: string): number { const q = k.legal.prec[crime]; if (!q || q.n < 3) return 0; return (q.g / q.n - 0.7) * 2 * Math.min(1, q.n / 10) * Math.max(1, 5 + doctrine(k, 'prec') * 5) * (holds(k, 'precedente') ? 2 : 1); }
/** Donde el Estado responde por sus errores, quien fue condenado sin culpa cobra una reparación del depósito público. */
function amends(s: Settlement, k: Kingdom, p: Person): void { if (!has(k, 'resp_estado')) return; const n = Math.min(4, s.fisc[R.FOOD] * 0.2); if (n < 0.1) return; s.fisc[R.FOOD] -= n; p.grain += n; k.legal.fy.spent.reparaciones = (k.legal.fy.spent.reparaciones ?? 0) + n; }
/** Elige las penas entre las que la ley permite y las ejecuta con los medios que hay. */
function punish(sim: Sim, c: Case, s: Settlement, k: Kingdom, p: Person): void {
  const { rng } = sim, d = CRIMES[c.crime], L = (id: string) => hasIn(sim, s, id), v = sim.person(c.victim) ?? sim.anyone(c.victim)?.children.map((q) => sim.person(q)).find((q) => !!q), pen = c.pen, noble = p.civ === 2 && L('privilegios') && !L('igualdad'), high = p.civ === 2 || !!p.office || p.job === 'funcionario'; p.record++;
  if (L('grupos_cinco')) { const near = sim.mem(s.id).filter((q) => q !== p && !q.dead && sim.adult(q) && (q.home === p.home && !!p.home || q.fam === p.fam)).slice(0, 4); for (const q of near) { c.fine += transferToState(s, q, 0.5); q.happy = Math.max(0, q.happy - 5); relate(q, p.id, -12); } if (near.length) pen.push('responden sus vecinos'); }
  if (L('indulto') && (p.fame > 30 || (sim.person(k.ruler)?.rel.find((r) => r.id === p.id)?.v ?? 0) > 35 || p.fam === k.dynasty) && rng.chance(0.6)) { pen.push('indulto'); k.legit = Math.max(0, Math.min(100, k.legit + (p.fame > 40 && p.fam !== k.dynasty ? 2 : -2))); close(sim, c, 'cerrado', 'recibió el indulto'); famous(sim, c, s, k, p); return; }
  if (c.crime === 'usurpacion' || c.crime === 'falsedad') { const q = s.parcels.find((o) => o.b === c.ref && o.o === p.id); if (q) { q.o = c.victim && sim.person(c.victim) ? c.victim : 0; q.by = 'restitución judicial'; pen.push('restitución'); } }
  if (c.loss > 0.3 && (L('indemnizacion') || d.sev < 3)) { const n = v ? transfer(p, v, c.loss) : transferToState(s, p, c.loss); if (n > 0.1) pen.push('indemnización'); c.fine += n; }
  const fit = holds(k, 'proporcion') || knows(k, 'culpa') >= 0.5, strict = high && L('rigor_nobles'), heavy = d.sev >= (strict ? 6 : 8), mid = d.sev >= 4; let done = false;
  if (L('composicion') && !L('tarifa_rango') && !(L('wergeld') && c.crime === 'homicidio') && v && d.cat === 'personas' && cash(p) > d.sev * 1.2) { c.fine += transfer(p, v, d.sev * 1.5); relate(v, p.id, 25); appease(v, p.id); pen.push('composición'); done = true; }
  if (strict && d.sev >= 5 && p.civ === 2) { p.civ = 1; pen.push('pérdida del rango'); }
  if (!done && c.crime === 'homicidio' && L('wergeld') && v) {
    let left = 14; for (const q of [p, ...sim.mem(s.id).filter((o) => o !== p && !o.dead && o.fam === p.fam && sim.adult(o))]) { if (left <= 0.1) break; left -= transfer(q, v, Math.min(left, cash(q) * 0.6)); } c.fine += 14 - left;
    if (left < 8) { for (const q of sim.mem(s.id)) if (q.fam === v.fam && !q.dead) { const r = q.rel.find((o) => o.id === p.id); if (r && r.v < -10) r.v = -10; appease(q, p.id); } pen.push('precio de sangre'); done = true; } else { pen.push('la familia no pudo pagar el precio de sangre', 'exilio'); famous(sim, c, s, k, p); banish(sim, p, k, `Salió de ${k.name}: su familia no pudo pagar el precio de sangre.`); close(sim, c, 'cerrado'); if (p.id === k.ruler) { k.ruler = 0; p.title = ''; succession(sim, k, p); } return; }
  }
  // Tarifa según el rango: con plata si la víctima vale menos ante la ley, con el cuerpo si es igual o más.
  if (!done && L('tarifa_rango') && v && d.cat === 'personas' && (c.crime === 'homicidio' || c.crime === 'lesiones')) {
    const rank = (q: Person) => (q.master ? 0 : q.civ === 2 ? 2 : 1); if (rank(v) < rank(p)) { c.fine += transfer(p, v, d.sev * 1.2); pen.push('tarifa en plata'); done = true; }
    else if (c.crime === 'homicidio') { pen.push('muerte'); famous(sim, c, s, k, p); close(sim, c, 'cerrado'); kill(sim, p, 'ejecución'); return; } else { hurt(sim, p, 20, 'la pena de la tarifa'); pen.push('herida por herida'); done = true; if (p.dead) { close(sim, c, 'cerrado'); return; } }
  }
  if (!done && L('danda') && p.record <= 1 && d.sev < 9) { const f = (1 + d.sev) * (high ? 3 : 1), n = transferToState(s, p, f, 0.5); c.fine += n; k.legal.fy.paid.multa = (k.legal.fy.paid.multa ?? 0) + n; p.due += f - n; pen.push('multa escalonada'); done = true; }
  if (!done && L('harae') && d.sev < 6) { const n = Math.min(cash(p) * 0.5, 0.5 + d.sev * 0.5), had = s.fisc[R.FOOD]; transferToState(s, p, n); const got = Math.max(0, s.fisc[R.FOOD] - had); s.fisc[R.FOOD] -= got; s.tithe += got; c.fine += n; p.record = Math.max(0, p.record - 1); p.happy = Math.min(100, p.happy + 3); pen.push('purificación'); done = true; }
  const body = !noble && !done;
  if (body && c.crime === 'homicidio' && L('talion')) { pen.push('muerte'); famous(sim, c, s, k, p); close(sim, c, 'cerrado'); kill(sim, p, 'ejecución'); return; }
  if (body && c.crime === 'lesiones' && L('talion')) { hurt(sim, p, 20, 'la pena del talión'); pen.push('talión'); done = true; if (p.dead) { close(sim, c, 'cerrado'); return; } }
  if (heavy && L('confiscacion')) { seize(sim, s, p); pen.push('confiscación'); }
  if (body && heavy && L('pena_muerte') && !done && (!fit || d.sev >= 9)) { pen.push('muerte'); famous(sim, c, s, k, p); close(sim, c, 'cerrado'); kill(sim, p, 'ejecución'); return; }
  if (body && !done && mid && L('prision') && lockUp(sim, s, p, Math.round(TPY * d.sev * (fit ? 0.26 : 0.35)))) { pen.push('prisión'); done = true; }
  if (body && !done && mid && L('trabajos_forz')) { p.forced = sim.tick + Math.round(TPY * d.sev * 0.35); p.office = ''; p.task = null; p.path = null; pen.push('trabajos forzados'); done = true; }
  if (body && !done && mid && L('corporales')) { hurt(sim, p, 18, 'los azotes'); p.happy = Math.max(0, p.happy - 15); if (holds(k, 'dignidad')) k.legal.trust = Math.max(0, k.legal.trust - 0.6); pen.push('castigo corporal'); done = true; if (p.dead) { close(sim, c, 'cerrado'); return; } }
  if (!done && d.sev >= 6 && (L('exilio') || heavy)) { pen.push('exilio'); famous(sim, c, s, k, p); const boss = p.id === k.ruler; banish(sim, p, k, `Fue ${p.sex ? 'desterrado' : 'desterrada'} de ${k.name} por ${d.name.toLowerCase()}.`); close(sim, c, 'cerrado'); if (boss) { k.ruler = 0; p.title = ''; succession(sim, k, p); } return; }
  if (!done && (L('multa') || noble)) { const f = (1 + d.sev) * (noble ? 2.5 : 1), n = transferToState(s, p, f, 0.5); c.fine += n; k.legal.fy.paid.multa = (k.legal.fy.paid.multa ?? 0) + n; p.due += f - n; pen.push('multa'); done = true; }
  if (!done && !pen.length) { const n = v ? transfer(p, v, 1 + d.sev) : transferToState(s, p, 1 + d.sev); c.fine += n; pen.push(n > 0.3 ? 'reparación según la costumbre' : 'reprensión pública'); p.happy = Math.max(0, p.happy - 8); }
  if (p.office && d.sev >= 5) { p.office = ''; p.job = 'ninguno'; pen.push('pérdida del cargo'); }
  sim.bio(p, `Fue ${p.sex ? 'condenado' : 'condenada'} por ${d.name.toLowerCase()}: ${pen.join(', ')}.`); famous(sim, c, s, k, p); close(sim, c, 'cerrado');
}
function famous(sim: Sim, c: Case, s: Settlement, k: Kingdom, p: Person): void { const d = CRIMES[c.crime]; if (d.sev < 8 && p.fame < 40 && !(d.sev >= 6 && s.pop < 400)) return; const e = sim.log('justicia', `En ${s.name} se condena a ${fullName(p)} por ${d.name.toLowerCase()}: ${c.pen.join(', ') || 'exilio'}.`, d.sev >= 9 && (p.fame > 40 || c.crime === 'rebelion') ? 3 : 1, { set: s.id, k: [k.id], who: [p.id, c.judge].filter(Boolean), ...(c.fact && c.author === p.id ? { th: `a${c.victim}`, why: [c.fact] } : c.fact ? { th: `a${c.victim}`, truth: `La condena es un error: el crimen fue de ${nameAny(sim, c.author)}.` } : {}) }); if (c.fact && c.author === p.id) reveal(sim, c.fact); fact(sim, k, 'juicio', e.s); }
/** Los bienes y títulos pasan al Estado. */
export function seize(sim: Sim, s: Settlement, p: Person): number { let n = transferToState(s, p, 1e6); for (const q of s.parcels) if (q.o === p.id) { q.o = -1; q.by = `confiscada a ${fullName(p)}`; q.t = sim.tick; n += 12; } for (const b of sim.ofType(s, 'casa')) if (b.own === p.id) b.own = 0; return n; }

function settleCivil(sim: Sim, c: Case, s: Settlement, k: Kingdom, won: boolean, p: Person): void {
  const a = sim.person(c.accuser); close(sim, c, 'cerrado', won ? 'gana quien demandó' : 'gana quien fue demandado'); if (!a) return; c.pen.push(won ? 'a favor de la demanda' : 'demanda rechazada');
  if (c.crime === 'linderos') { if (won) { const q = s.parcels.find((o) => o.b === c.ref && o.o === p.id); if (q && c.note.includes('límite')) { q.o = a.id; q.by = `sentencia contra ${fullName(p)}`; q.t = sim.tick; c.pen.push('pasa el título'); } else { c.fine = transfer(p, a, 3); c.pen.push('paga el paso'); } } else transfer(a, p, 1); return; }
  if (c.crime === 'herencia') { c.fine = won ? transfer(p, a, c.loss) : transfer(a, p, 1); if (won) c.pen.push('entrega su parte'); relate(won ? p : a, won ? a.id : p.id, -20); sim.bio(a, `${won ? 'Ganó' : 'Perdió'} el pleito ${c.note}.`); const h = houseOf(sim, a.house); if (h) chron(sim, h, `${fullName(a)} y ${fullName(p)} llevan a los tribunales una herencia; ${won ? 'gana quien reclamaba' : 'pierde quien reclamaba'}.`); return; }
  const d = sim.st.debts.find((q) => q.id === c.ref); if (!d) return; d.suit = 0; if (!won) { d.sum = 0; return; }
  // Embargo: primero bienes, después tierra y casa; por último, la persona o la quiebra.
  let got = transfer(p, a, d.sum); d.sum -= got; for (const q of s.parcels) if (d.sum > 0.5 && q.o === p.id) { q.o = a.id; q.by = `embargo a ${fullName(p)}`; q.t = sim.tick; d.sum -= 12; got += 12; c.pen.push('embargo de tierra'); }
  if (d.sum > 0.5 && housesOf(sim, p)) { const b = sim.ofType(s, 'casa').find((q) => q.own === p.id); if (b) { b.own = a.id; d.sum -= 10; c.pen.push('embargo de la casa'); } }
  d.sum = Math.max(0, d.sum); if (d.sum <= 0.5) { d.sum = 0; return; } sim.bio(p, 'No pudo pagar sus deudas y perdió lo que tenía.'); remember(sim, p, 'despojo', { a, s: 'todo lo que tenía' });
  if (hasIn(sim, s, 'quiebra')) { d.sum = 0; c.pen.push('quiebra'); } else if (has(k, 'esclav_deudas') && knows(k, 'obligacion') < 0.5 && !p.fame && p.id !== k.ruler && !p.master) { p.master = a.id; p.civ = 0; p.office = ''; d.sum = 0; remember(sim, p, 'cautiverio', { a }); c.pen.push('servidumbre por deudas'); sim.bio(p, `Quedó en servidumbre de ${fullName(a)} por deudas.`); } else { p.forced = Math.max(p.forced, L2(sim, s) ? sim.tick + TPY : 0); d.missed = 0; }
}
const L2 = (sim: Sim, s: Settlement) => hasIn(sim, s, 'trabajos_forz');

// ------------------------------------------------------------------ cárcel
export const CELLS = 12;
export const inmates = (sim: Sim, s: Settlement): Person[] => sim.mem(s.id).filter((p) => !p.dead && p.jail > sim.tick);
function lockUp(sim: Sim, s: Settlement, p: Person, days: number): boolean {
  const L = sim.ofType(s, 'carcel').filter((b) => b.lvl); if (!L.length || !guards(sim, s).length || inmates(sim, s).length >= L.length * CELLS) return false;
  const b = L[p.id % L.length]; dropAll(sim, p); p.jail = sim.tick + days; p.office = ''; p.job = 'ninguno'; p.path = null; p.task = { k: 'preso', x: b.x, y: b.y, ph: 0, t: 0, id: b.id, a: 0, b: 0 }; return true;
}
/** Ración pública y fugas: cada guardia vigila a seis. */
function prison(sim: Sim, s: Settlement, k: Kingdom, g: number): void {
  const L = inmates(sim, s); if (!L.length) return; const jail = sim.ofType(s, 'carcel').some((b) => b.lvl), cost = Math.min(s.fisc[R.FOOD], L.length * 0.2); s.fisc[R.FOOD] -= cost; s.stock[R.FOOD] += cost; k.legal.fy.spent.justicia = (k.legal.fy.spent.justicia ?? 0) + cost;
  if (holds(k, 'dignidad')) for (const p of L) { p.happy = Math.min(100, p.happy + 2); p.hp = Math.min(100, p.hp + 2); }
  for (const p of L) if (!jail || (L.length > g * 6 && sim.rng.chance(0.07 * (1 - (g * 6) / L.length) + 0.01))) { banish(sim, p, k, jail ? 'Se fugó de la cárcel.' : 'Escapó cuando cayó la cárcel.'); k.legal.trust = Math.max(0, k.legal.trust - 0.5); }
}

/** Estadística judicial del reino en los últimos dos años. */
export function courtStats(sim: Sim, k: Kingdom): { crimes: number; solved: number; free: number; wrong: number; pending: number } {
  const o = { crimes: 0, solved: 0, free: 0, wrong: 0, pending: 0 }; for (let n = sim.st.cases.length - 1; n >= 0; n--) { const c = sim.st.cases[n]; if (c.k !== k.id || sim.tick - c.t > TPY * 2) continue; if (CRIMES[c.crime].cat === 'civil') { if (c.stage === 'juicio') o.pending++; continue; } o.crimes++; if (c.stage === 'impune') { if (typified(k, c.crime)) o.free++; } else if (c.stage === 'cerrado') { o.solved++; if (c.pen.length && c.author !== c.suspect) o.wrong++; } else o.pending++; }
  return o;
}
