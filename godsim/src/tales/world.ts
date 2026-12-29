import { TPY } from '../core/calendar';
import { foodYears } from '../economy/labor';
import { fullName } from '../entities/life';
import { MYTHS } from '../myth/bestiary';
import { mythName } from '../myth/creatures';
import { levelOf } from '../news/events';
import { CAUSES } from '../politics/revolt';
import type { Sim } from '../sim/sim';
import type { Battle, Creature, HistEvent, Kingdom, Settlement, War } from '../sim/state';
import { cast, count, died, finish, join, pc, person, say, seat, sig, span, town, up, write } from './tell';
import type { Genre, Seed } from './types';

/** Historias más grandes que una persona: una guerra, una ciudad que resiste, una criatura con nombre. */
const soldiers = (sim: Sim, k: Kingdom): number => sim.st.people.filter((p) => !p.dead && p.job === 'soldado' && sim.kingOf(p) === k).length;
const lands = (sim: Sim, k: number): number => sim.livingSetts().filter((s) => s.kingdom === k).length;
const why = (s: Settlement): string => CAUSES[s.riot!.cause as keyof typeof CAUSES]?.why.replace(/\.$/, '') ?? s.riot!.cause;
const siegeOf = (sim: Sim, s: Settlement) => sim.st.armies.find((a) => a.state === 'asedio' && a.target === s.id && a.men.length);

// ------------------------------------------------------------------ guerra
const war = (sim: Sim, key: string): War | undefined => sim.st.wars.find((w) => w.id === +key.slice(1));
/** Lo que decidió la batalla, si fue algo que se cuenta: una muerte o un duelo. */
const key = (b: Battle): string => { const a = b.acts.filter((q) => /^(Cae |Muere |Duelo)/.test(q.s)).at(-1); return a ? ` ${a.s}` : ''; };
const guerra: Genre = {
  name: 'Guerra', icon: 'conflictos', hush: 9,
  seek: (sim) => sim.st.wars.filter((w) => !w.end).map((w) => { const A = sim.king(w.a[0]), D = sim.king(w.d[0]); return { key: `g${w.id}`, w: (w.name.startsWith('Guerra') ? 30 : 16) + Math.min(20, (w.lossA + w.lossD) * 0.35) + (w.a.length + w.d.length > 2 ? 8 : 0) + (sim.st.armies.some((a) => a.war === w.id && a.state === 'asedio') ? 8 : 0), who: [['reino', w.a[0]], ['reino', w.d[0]], ...[A, D].flatMap((k) => (k?.ruler ? [['persona', k.ruler]] : []))] as Seed['who'] }; }),
  start(sim, t) {
    const w = war(sim, t.key), A = w && sim.king(w.a[0]), D = w && sim.king(w.d[0]); if (!w || w.end || !A || !D) return false; const a = sim.person(A.ruler), d = sim.person(D.ruler); t.title = up(w.name); t.cast = [cast('reino', A.id, A.name, 'empezó la guerra'), cast('reino', D.id, D.name, 'se defiende'), ...(a ? [pc(a, `gobierna ${A.name}`)] : []), ...(d ? [pc(d, `gobierna ${D.name}`)] : [])];
    t.stake = `${A.name}, con ${A.pop} habitantes y ${count(soldiers(sim, A), 'soldado', 'soldados')}, contra ${D.name}, con ${D.pop} y ${soldiers(sim, D)}.`; t.q = { win: 0, ra: A.ruler, rd: D.ruler, ca: lands(sim, A.id), cd: lands(sim, D.id), bat: 0 };
    write(sim, t, `${A.name} le declara la guerra a ${D.name}. La causa: ${w.cause.replace(/\.$/, '')}.${w.start < sim.tick - 60 ? ` De eso hace ${span(sim.tick - w.start)}; ${w.lossA + w.lossD ? `ya cayeron ${w.lossA + w.lossD}` : 'todavía no cayó nadie'}.` : ''}`, { at: seat(sim, D) }); return true;
  },
  step(sim, t, fresh) {
    const w = war(sim, t.key), q = t.q; if (!w) { finish(sim, t, 'La guerra se apaga sin que nadie firme nada.'); return; } const A = sim.king(w.a[0])!, D = sim.king(w.d[0])!, mine = fresh.filter((e) => e.th === `g${w.id}`), nm = (id: number) => sim.king(id)?.name ?? 'nadie';
    for (const [f, k] of [['ra', A], ['rd', D]] as const) if (k.ruler !== q[f]) { const o = person(sim, q[f]), n = sim.person(k.ruler); q[f] = k.ruler; if (n && !w.end) { write(sim, t, `${o?.dead ? `${died(sim, o)}, en plena guerra` : `${o ? fullName(o) : 'Quien mandaba'} deja el gobierno en plena guerra`}. En ${k.name} gobierna ahora ${fullName(n)}.`, { at: seat(sim, k), g: `rey:${n.id}` }); join(t, pc(n, `gobierna ${k.name}`)); } }
    for (const id of w.battles) { const b = sim.st.battles.find((v) => v.id === id); if (!b?.closed || b.id <= q.bat || !b.winner) continue; q.bat = b.id; const n = b.lossA + b.lossD, turn = b.winner !== q.win; if (n < 4 || (!turn && n < 18)) continue; const again = q.win && turn; q.win = b.winner; write(sim, t, `${again ? 'La suerte cambia. ' : ''}${nm(b.winner)} gana en la ${b.name}: caen ${b.lossA} de un lado y ${b.lossD} del otro.${key(b)}`, { at: b, g: `bat:${b.id}` }); break; }
    const e = mine.filter((v) => (v.type === 'guerra' || v.type === 'caida' || /sitio|brecha|Ceden|resiste|embosca|socorro|rinde/i.test(v.s)) && !/reúne|estrategia|Estalla|^Termina|^La hueste de/.test(v.s)).sort((a, b) => levelOf(b) - levelOf(a) || b.imp - a.imp)[0]; if (e) write(sim, t, e.s, { ev: e, g: `ev:${sig(e.s)}:${e.type === 'guerra' || e.type === 'caida' ? e.id : e.set}` });
    if (w.end) finish(sim, t, `Termina la ${w.name} después de ${span(w.end - w.start)} y ${w.lossA + w.lossD} caídos. ${w.result}`, { at: seat(sim, D.dead ? A : D), ev: mine.find((v) => v.type === 'tratado') });
  },
  ask(sim, t) { const w = war(sim, t.key); if (!w) return ''; const A = sim.king(w.a[0]), D = sim.king(w.d[0]); if (!A || !D) return ''; const l = sim.st.armies.filter((a) => a.war === w.id && a.men.length), s = l.find((a) => a.state === 'asedio' && sim.sett(a.target)), m = l.find((a) => a.state === 'marcha' && sim.sett(a.target)); if (s) return `¿Aguantará ${town(sim, s.target)} el sitio?`; if (m) return `Una hueste de ${m.men.length} va hacia ${town(sim, m.target)}. ¿Van a llegar a tiempo para defenderla?`; const lose = w.score >= 0 ? D : A; return Math.abs(w.score) > 8 ? `¿Cuánto más va a pelear ${lose.name} con ${count(soldiers(sim, lose), 'soldado', 'soldados')}?` : `¿Quién va a pedir la paz primero?`; },
  after(sim, t) { const w = war(sim, t.key), l: string[] = []; if (!w) return ''; for (const [id, f] of [[w.a[0], 'ca'], [w.d[0], 'cd']] as const) { const k = sim.king(id); if (k && !k.dead) { const n = lands(sim, id), d = n - t.q[f]; l.push(`${k.name} ${d > 0 ? `ganó ${count(d, 'ciudad', 'ciudades')}` : d < 0 ? `perdió ${count(-d, 'ciudad', 'ciudades')}` : `conserva sus ${n === 1 ? 'tierras' : `${n} ciudades`}`} y le quedan ${k.pop} habitantes`); } } return l.length ? `${l.join('. ')}.` : ''; },
};

// ------------------------------------------------------ ciudad que resiste
const TROUBLE = ['sitio', 'revuelta', 'peste', 'hambre'] as const;
const troubles = (sim: Sim, s: Settlement): Record<(typeof TROUBLE)[number], number> => ({ sitio: siegeOf(sim, s)?.id ?? 0, revuelta: s.riot?.t ?? 0, peste: s.plague, hambre: s.hungry > 28 ? 1 : 0 });
const ciudad: Genre = {
  name: 'Ciudad que resiste', icon: 'ciudades', hush: 6,
  seek: (sim) => sim.livingSetts().flatMap((s) => { const c = troubles(sim, s), w = (c.sitio ? 34 : 0) + (c.revuelta ? 20 : 0) + (c.peste ? 16 : 0) + (c.hambre ? 14 : 0); return w && s.pop >= 25 ? [{ key: `c${s.id}`, w: w + Math.min(12, s.pop / 18), who: [['asentamiento', s.id], ['reino', s.kingdom]] as Seed['who'] }] : []; }),
  start(sim, t) {
    const s = sim.sett(+t.key.slice(1)); if (!s) return false; const c = troubles(sim, s), k = sim.king(s.kingdom), m = sim.person(s.mayor), a = siegeOf(sim, s), foe = a && sim.king(a.kingdom), ill = sim.st.diseases.find((d) => d.id === c.peste); if (!TROUBLE.some((x) => c[x])) return false;
    t.title = a ? say(t, 1, [`El sitio de ${s.name}`, `${s.name} cierra las puertas`]) : c.revuelta ? say(t, 1, [`${s.name} se levanta`, `La calle en ${s.name}`]) : say(t, 1, [`Los días malos de ${s.name}`, `Lo que aguanta ${s.name}`]); t.cast = [cast('asentamiento', s.id, s.name, 'la ciudad'), ...(k ? [cast('reino', k.id, k.name, 'su reino')] : []), ...(m ? [pc(m, 'gobierna la ciudad')] : []), ...(foe ? [cast('reino', foe.id, foe.name, 'la sitia')] : [])]; const lead = s.riot && sim.person(s.riot.lead); if (lead) t.cast.push(pc(lead, 'encabeza la revuelta'));
    t.stake = `${s.name}: ${s.pop} habitantes y comida para ${span(Math.round(foodYears(s) * TPY))}.`; t.q = { ...c, pop: s.pop, king: s.kingdom, calm: 0, top: s.pop };
    write(sim, t, [foe ? `${foe.name} pone sitio a ${s.name} con ${count(a!.men.length, 'soldado', 'soldados')}` : '', s.riot ? `La gente de ${s.name} está en la calle: ${why(s)}` : '', ill ? `La enfermedad que llaman ${ill.name} entra en ${s.name}` : '', c.hambre ? `Falta comida en ${s.name}` : ''].filter(Boolean).join('. ') + `. Viven ahí ${s.pop} personas.`, { at: s }); return true;
  },
  step(sim, t, fresh) {
    const s = sim.setts.get(+t.key.slice(1)), q = t.q; if (!s || s.dead) { finish(sim, t, `${t.cast[0].n} queda vacía. Había llegado a tener ${q.top} habitantes en estos años.`, { at: s }); return; } const c = troubles(sim, s), at = s, era = Math.floor(sim.tick / TPY / 4); q.top = Math.max(q.top, s.pop);
    if (s.kingdom !== q.king) { const n = sim.king(s.kingdom), o = sim.king(q.king); q.king = s.kingdom; const free = n?.capital === s.id && n.founded >= t.from; finish(sim, t, free ? `${s.name} se gobierna sola: nace ${n!.name}.` : `${s.name} pasa a manos de ${n?.name ?? 'nadie'}${o ? `; antes era de ${o.name}` : ''}.`, { at }); return; }
    if (c.sitio !== q.sitio) { const foe = sim.king(sim.st.armies.find((a) => a.id === c.sitio)?.kingdom ?? 0); if (c.sitio && foe) { write(sim, t, `${foe.name} acampa frente a ${s.name}. Adentro hay comida para ${span(Math.round(foodYears(s) * TPY))}.`, { at, g: `sitio:${c.sitio}` }); join(t, cast('reino', foe.id, foe.name, 'la sitia')); } else write(sim, t, `Se levanta el sitio de ${s.name}. Quedan ${s.pop} habitantes.`, { at, g: `libre:${q.sitio}` }); }
    if (c.revuelta !== q.revuelta) { if (c.revuelta) write(sim, t, `Estalla una revuelta en ${s.name}: ${why(s)}.`, { at, g: `rev:${c.revuelta}` }); else { const e = fresh.find((v) => v.type === 'rebelion' && v.set === s.id); write(sim, t, e?.s ?? `La gente de ${s.name} vuelve a sus casas.`, { at, ev: e, g: `calma:${q.revuelta}` }); } }
    if (c.peste && !q.peste) { const d = sim.st.diseases.find((v) => v.id === c.peste); write(sim, t, `Llega a ${s.name} la enfermedad que llaman ${d?.name ?? 'peste'}.`, { at, g: `peste:${c.peste}` }); } else if (!c.peste && q.peste) { const d = sim.st.diseases.find((v) => v.id === q.peste); write(sim, t, `No quedan enfermos en ${s.name}.${d?.deaths ? ` ${d.name} mató a ${d.deaths} en todas partes.` : ''}`, { at, g: `sana:${q.peste}` }); }
    if (c.hambre && !q.hambre) write(sim, t, `Se acaba la comida en ${s.name}.`, { at, g: `hambre:${era}` }); Object.assign(q, c);
    for (const n of [0.75, 0.5, 0.25]) if (s.pop < q.pop * n) { if (write(sim, t, `${s.name} perdió ${n === 0.75 ? 'un cuarto' : n === 0.5 ? 'la mitad' : 'tres cuartos'} de su gente desde que empezó todo. Quedan ${s.pop}.`, { at, g: `pop:${n}` })) break; }
    const e = fresh.filter((v) => v.set === s.id && levelOf(v) >= 2 && /brecha|Ceden|resiste|Salida|socorro|recupera|toque de queda|declara/i.test(v.s))[0]; if (e) write(sim, t, e.s, { ev: e, g: `ev:${sig(e.s)}:${era}` });
    if (TROUBLE.some((x) => c[x])) q.calm = 0; else if (!q.calm) q.calm = sim.tick; else if (sim.tick - q.calm > TPY * 1.5) finish(sim, t, `${s.name} lleva más de un año sin sitio, revuelta, peste ni hambre. Viven ahí ${s.pop} personas; eran ${q.pop} al empezar.`, { at });
  },
  ask(sim, t) { const s = sim.sett(+t.key.slice(1)); if (!s) return ''; const a = siegeOf(sim, s), f = Math.round(foodYears(s) * TPY); if (a) return f < 60 ? `Queda comida para ${span(f)}. ¿Se rendirá ${s.name}?` : `¿Aguantará ${s.name} a ${sim.king(a.kingdom)?.name ?? 'los sitiadores'}?`; if (s.riot) return `¿Va a ceder el gobierno de ${s.name} o va a mandar tropa?`; if (s.plague) return `¿Cuántos van a quedar en ${s.name} cuando pase la enfermedad?`; if (s.hungry > 28) return `¿Llegará ${s.name} a la próxima cosecha?`; return `¿Ya pasó lo peor en ${s.name}?`; },
  after(sim, t) { const s = sim.sett(+t.key.slice(1)), k = s && sim.king(s.kingdom); return s && k ? `${s.name} pertenece a ${k.name}, con ${count(s.pop, 'habitante', 'habitantes')} y comida para ${span(Math.round(foodYears(s) * TPY))}.` : ''; },
};

// ------------------------------------------------------ criatura legendaria
const beast = (sim: Sim, key: string): Creature | undefined => sim.st.creatures.find((c) => c.id === +key.slice(1) && c.hp > 0);
const near = (sim: Sim, c: { x: number; y: number }): Settlement | undefined => sim.livingSetts().sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y) || a.id - b.id)[0];
const hunters = (sim: Sim, c: Creature) => sim.st.parties.find((p) => p.men.length && ((p.goal === 'cazar' && p.aim === c.id) || (p.goal === 'guarida' && !!c.lair && p.aim === c.lair)));
const about = (c: string, e: HistEvent): boolean => e.s.includes(c);
const criatura: Genre = {
  name: 'Criatura legendaria', icon: 'mitos', hush: 12,
  seek: (sim) => sim.st.creatures.filter((c) => c.hp > 0 && c.name && (c.lord || c.saga || c.kills >= 5)).map((c) => ({ key: `m${c.id}`, w: 14 + Math.min(20, c.kills * 0.6) + (c.goal === 'ataque' ? 10 : 0) + (hunters(sim, c) ? 14 : 0) + (c.saga ? 5 : 0), who: [['criatura', c.id]] })),
  start(sim, t) {
    const c = beast(sim, t.key); if (!c) return false; const s = near(sim, c), d = MYTHS[c.sp], far = s && Math.hypot(s.x - c.x, s.y - c.y); t.title = c.lord ? `${c.name}, ${c.lord.title}` : say(t, 1, [up(mythName(c)), `Lo que se cuenta de ${c.name}`]); t.cast = [cast('criatura', c.id, up(mythName(c)), c.kills ? `mató a ${c.kills}` : d.good ? 'no le hizo daño a nadie' : 'todavía no mató a nadie'), ...(s ? [cast('asentamiento', s.id, s.name, 'la ciudad más cercana')] : [])]; t.stake = s ? `${s.name}, a ${Math.round(far!)} casillas, con ${s.pop} habitantes.` : 'Tierras donde no vive nadie.'; t.q = { kills: c.kills, set: s?.id ?? 0, hunt: 0 };
    if (c.saga?.past) write(sim, t, c.saga.past, { at: c, g: 'antes', sure: 'rumor' }); write(sim, t, `${up(mythName(c))}, ronda ${s ? `cerca de ${s.name}` : 'lejos de todo'}.${c.kills ? ` Ya mató a ${count(c.kills, 'persona', 'personas')}.` : ''}`, { at: c, p: t.ch.length ? 1 : 0, g: 'ronda' }); return true;
  },
  step(sim, t, fresh) {
    const c = beast(sim, t.key), q = t.q, name = t.cast[0].n.split(',')[0], l = fresh.filter((e) => about(name, e)); if (!c) { const e = l.filter((v) => /muert|muere|mata a|cae |acaban|derrota|abat/i.test(v.s)).at(-1); finish(sim, t, e?.s ?? `Nadie vuelve a ver a ${name}.`, { ev: e }); const w = e?.who[0] ? person(sim, e.who[0]) : undefined; if (w) join(t, pc(w, 'estuvo en su final')); return; }
    for (const n of [200, 150, 120, 90, 60, 45, 30, 15, 5]) if (c.kills >= n && q.kills < n) { write(sim, t, `${c.name} ya mató a ${c.kills} personas.`, { at: c, g: `mata:${n}` }); break; } q.kills = c.kills; t.cast[0].r = c.kills ? `mató a ${c.kills}` : t.cast[0].r;
    const h = hunters(sim, c); if (h && h.id !== q.hunt) { q.hunt = h.id; const p = sim.person(h.leader); if (p) { write(sim, t, `${fullName(p)} sale de ${town(sim, h.from)} con ${count(h.men.length - 1, 'compañero', 'compañeros')} a buscar a ${c.name}.`, { at: h, g: `caza:${h.id}` }); join(t, pc(p, `salió a buscar a ${c.name}`)); } } else if (!h && q.hunt) { const p = t.cast.filter((v) => v.k === 'persona').map((v) => person(sim, v.id)).at(-1); if (p) write(sim, t, p.dead ? `${fullName(p)} no vuelve: ${died(sim, p).replace(`${fullName(p)} `, '')}.` : `${fullName(p)} vuelve sin haber terminado con ${c.name}.`, { at: p, g: `vuelta:${q.hunt}` }); q.hunt = 0; }
    const e = l.filter((v) => v.type === 'criatura').sort((a, b) => b.imp - a.imp)[0]; if (e) write(sim, t, e.s, { ev: e, g: `ev:${sig(e.s)}` }); const s = near(sim, c); if (s && s.id !== q.set && Math.hypot(s.x - c.x, s.y - c.y) < 22) { q.set = s.id; if (c.goal === 'ataque') write(sim, t, `${c.name} va hacia ${s.name}.`, { at: c, g: `cerca:${s.id}` }); if (!t.cast.some((v) => v.k === 'asentamiento' && v.id === s.id)) { t.cast = t.cast.filter((v) => v.k !== 'asentamiento'); join(t, cast('asentamiento', s.id, s.name, 'la ciudad más cercana')); } }
  },
  ask(sim, t) { const c = beast(sim, t.key); if (!c) return ''; const h = hunters(sim, c), s = near(sim, c), p = h && sim.person(h.leader); if (p) return `¿Volverá ${fullName(p)}?`; if (c.goal === 'ataque' && s) return `¿Quién va a frenar a ${c.name} en ${s.name}?`; return c.kills ? `¿Quién se va a animar con ${c.name}?` : s ? `¿Va a dejar ${c.name} en paz a ${s.name}?` : `¿Adónde va ${c.name}?`; },
  after(_, t) { return t.q.kills ? `Mató a ${count(t.q.kills, 'persona', 'personas')}.` : ''; },
};
export const WORLD = { guerra, ciudad, criatura };
