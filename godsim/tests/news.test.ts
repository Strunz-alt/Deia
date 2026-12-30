import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { fullName, kill, startEpidemic } from '../src/entities/life';
import { updateCrises } from '../src/economy/status';
import { enact } from '../src/law/legal';
import { LAW } from '../src/law/catalog';
import { alongside, anyQuery, causesOf, chain, digest, eyeOf, heirsOf, index, knows, sagas, search } from '../src/news/index';
import { catOf, levelOf, reveal, secret } from '../src/news/events';
import { MEDIA, blankPress, found, hears, issue, mediumLock } from '../src/news/press';
import { guess } from '../src/news/quotes';
import { headline, story, truthOf } from '../src/news/story';
import { migrate } from '../src/persistence/migrate';
import { fromText, toText } from '../src/persistence/serialize';
import { brew, launch } from '../src/politics/command';
import { makePeace, relOf } from '../src/politics/diplomacy';
import { crown } from '../src/politics/kingdom';
import { startWar } from '../src/politics/war';
import type { Command } from '../src/sim/commands';
import { legalCase } from '../src/sim/cases';
import { VERSION, type Sim } from '../src/sim/sim';
import { S, type HistEvent, type Kingdom, type Medium, type Person, type Settlement } from '../src/sim/state';
import { eventSheet, mediumSheet, newNewsUi, newsControls, newsPanel, openNews } from '../src/ui/news';
import { run, sound } from './helpers';

const base = legalCase('republica', 3); run(base, 40); const saved = toText(base);
const open = (): { sim: Sim; k: Kingdom; o: Kingdom; s: Settlement; free: Person[] } => { const sim = fromText(saved), [k, o] = sim.livingKings().sort((a, b) => b.pop - a.pop), s = sim.sett(k.capital)!; return { sim, k, o, s, free: sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && p.id !== k.ruler) }; };
const send = (sim: Sim, ...l: Command[]) => { for (const c of l) sim.send(c); sim.flush(); };
const last = (sim: Sim, f: (e: HistEvent) => boolean) => [...sim.st.events].reverse().find(f)!;
const paper = (sim: Sim, kind: Medium['kind'], s: Settlement, k: Kingdom, o: Partial<Medium> = {}): Medium => Object.assign(found(sim, kind, s, k)!, o);
/** Lo que publica un medio sobre un hecho, forzando que le llegue hoy. */
const tell = (sim: Sim, m: Medium, e: HistEvent, days = 40) => { sim.st.tick += days; const n = issue(sim, m).find((q) => q.ev === e.id); sim.st.tick -= days; return n && { n, s: story(sim, n, e, m) }; };
const all = (s: { title: string; body: string[] }) => [s.title, ...s.body].join('\n');

test('1 y 5: una ley importante genera su noticia y sus consecuencias quedan enlazadas', () => {
  const { sim, k, s } = open(), id = ['salario_min', 'multa', 'censo'].find((q) => LAW[q] && !k.legal.laws.some((l) => l.id === q)) ?? Object.keys(LAW).find((q) => !k.legal.laws.some((l) => l.id === q))!; enact(sim, k, id);
  const e = last(sim, (q) => q.type === 'ley'); expect(e.s).toContain(LAW[id].name); expect(catOf(e)).toBe('derecho'); const m = paper(sim, 'cronista', s, k), r = tell(sim, m, e)!; expect(r.n.sty).toBe('cronica_judicial'); expect(all(r.s)).toContain(LAW[id].name); expect(eventSheet(sim, e.id)).toContain('Orden jurídico');
  const f = sim.log('economia', 'Huelga en la ciudad por la ley nueva.', 3, { set: s.id, k: [k.id], why: [e.id] }); expect(heirsOf(sim, e)).toEqual([f]); expect(story(sim, r.n, e, m).cons).toContain(f.s); expect(eventSheet(sim, e.id)).toContain(`data-ev="${f.id}"`);
});

test('2 y 7: un golpe es noticia extraordinaria, sale de un secreto y arrastra importancia', () => {
  const { sim, k, s } = open(), ruler = sim.person(k.ruler)!, l = sim.mem(s.id).filter((p) => p.job === 'soldado' && !p.army && !p.dead), head = l[0]; expect(l.length).toBeGreaterThan(3); for (const p of l) { p.loyal = 0; p.pers[1] = 90; } ruler.hp = 999; head.rank = 3; for (const p of l) p.skills[S.COMBAT] = 100;
  const ev = brew(sim, k, ruler, head), plan = sim.st.events.at(-1)!; expect(secret(plan)).toBe(true); expect(knows(sim, k.id, plan)).toBe(false); k.mil.plot = { head: head.id, in: l.map((p) => p.id), t: sim.tick, heat: 50, why: 'la tropa no cobra', ev };
  for (let i = 0; i < 25 && k.ruler === ruler.id && !ruler.dead && !head.dead; i++) { k.mil.plot ??= { head: head.id, in: l.map((p) => p.id), t: sim.tick, heat: 50, why: 'la tropa no cobra', ev }; head.rank = 3; head.hp = 100; launch(sim, k, ruler, head); }
  const e = last(sim, (q) => /Golpe militar|Fracasa el golpe/.test(q.s)); expect(e).toBeTruthy(); expect(secret(plan)).toBe(false); expect(causesOf(sim, e)).toContain(plan); expect(e.th).toBe(`c${head.id}`); expect(knows(sim, k.id, plan)).toBe(true);
  if (/Golpe militar/.test(e.s)) { expect(levelOf(e)).toBe(4); expect(levelOf(plan)).toBeGreaterThanOrEqual(3); const c = last(sim, (q) => q.type === 'coronacion'); expect(causesOf(sim, c)).toContain(e); } const html = newsPanel(sim, newNewsUi(), () => ''); expect(html).toContain(`data-ev="${e.id}"`); if (levelOf(e) === 4) expect(html).toContain('Edición extraordinaria');
});

test('3 y 4: una batalla se cuenta como crónica militar y su peso depende de las bajas', () => {
  const { sim, k, o, s } = open(), w = startWar(sim, k, o, 'divina')!, num = (a: number, b: number) => sim.log('batalla', `Batalla de prueba: vence ${k.name}. Caen ${a} por ${k.name} y ${b} por ${o.name}.`, 3, { k: [k.id, o.id], x: s.x, y: s.y, num: [k.id, a, o.id, b], th: `g${w.id}` });
  const small = num(1, 3), big = num(10, Math.ceil(o.pop * 0.2)); expect(levelOf(small)).toBe(2); expect(levelOf(big)).toBe(4); const start = causesOf(sim, big)[0]; expect(start.s).toContain(w.name);
  const m = paper(sim, 'cronista', s, k, { cred: 95, lean: 0 }), r = tell(sim, m, big)!; expect(r.n.sty).toBe('cronica_guerra'); expect(all(r.s)).toContain('10'); expect(truthOf(r.n, big, m)).toBe('');
  const p = paper(sim, 'parte', s, k, { lean: 85 }), q = tell(sim, p, big)!; expect(q.n.f).toBeLessThan(1); expect(all(q.s)).toMatch(/5 bajas/); expect(truthOf(q.n, big, p)).toContain('fueron 10'); makePeace(sim, w); const peace = last(sim, (v) => v.type === 'tratado'); expect(peace.th).toBe(`g${w.id}`); expect(chain(sim, peace)[0]).toBe(start);
  const saga = sagas(sim).find((v) => v.th === `g${w.id}`)!; expect(saga.title).toContain(w.name); expect(saga.events.map((v) => v.t)).toEqual([...saga.events.map((v) => v.t)].sort((a, b) => a - b)); expect(newsPanel(sim, { ...newNewsUi(), tab: 'historia' }, () => '')).toContain('saga');
});

test('6: una crisis encadena varias noticias que nacen unas de otras', () => {
  const { sim, k, s } = open(); sim.st.droughts.push({ x: s.x, y: s.y, r: 20, until: sim.tick + 200 } as never); const dry = sim.log('catastrofe', `Una sequía agrieta la tierra alrededor de ${s.name}.`, 3, { x: s.x, y: s.y, k: [k.id] }); s.crises = []; s.lastCrisis = {}; s.hungry = 80; updateCrises(sim, s, 0);
  const h = last(sim, (e) => /^El hambre/.test(e.s)); expect(causesOf(sim, h)).toEqual([dry]); s.left = 15; const go = sim.log('migracion', `15 habitantes abandonan ${s.name} empujados por el hambre.`, 2, { set: s.id, why: [h.id] }); expect(chain(sim, dry).map((e) => e.id)).toEqual([dry.id, h.id, go.id]); expect(heirsOf(sim, h)).toEqual([go]);
});

test('7: un crimen sin resolver da rumores contradictorios y la verdad sale con la condena', () => {
  const { sim, k, s, free } = open(), [a, v, foe] = free; relOf(k, 1); foe.rel.unshift({ id: v.id, v: -60 } as never); const e = sim.log('asesinato', `${fullName(a)} asesina a ${fullName(v)} en ${s.name}.`, 3, { who: [a.id, v.id], set: s.id, k: [k.id], hid: true, th: `a${v.id}` }); const got = new Set<string>(), marks = new Set<boolean>();
  for (let i = 0; i < 14; i++) { const m = { ...paper(sim, 'pregon', s, k, { cred: 50 }) }; m.id = 90000 + i; sim.st.press.media.push(m); for (let j = 0; j < 12; j++) { const r = tell(sim, m, e, 20 + j * 7); if (r) { got.add(r.n.ver!.s); marks.add(r.n.ver!.ok); expect(r.s.tag).toBe('Rumor'); expect(all(r.s)).not.toContain('asesina a'); break; } } }
  expect(got.size).toBeGreaterThan(1); expect(marks.size).toBe(2); sim.st.press.eye = k.id; const u = newNewsUi(); openNews(u, 'rumores'); expect(newsPanel(sim, u, () => '')).not.toContain('Lo que sólo vos sabés'); expect(eventSheet(sim, e.id)).toContain('nadie lo probó'); const cards = () => newsPanel(sim, u, () => '').split('class="news rum"').slice(1); expect(cards().length).toBeGreaterThan(2);
  for (const p of [a, v]) { u.q.who = p.id; for (const c of cards()) expect(c).toContain(fullName(p)); } u.q.who = 0; u.q.text = 'nadie dice esto'; expect(newsPanel(sim, u, () => '')).toContain('Ningún rumor coincide'); u.q.text = ''; expect(eventSheet(sim, e.id)).not.toContain(e.s); expect(search(sim, anyQuery())).not.toContain(e);
  sim.st.press.eye = 0; expect(newsPanel(sim, u, () => '')).toContain('Lo que sólo vos sabés'); reveal(sim, e.id); sim.st.press.eye = k.id; expect(search(sim, anyQuery())).toContain(e);
});

test('8: la ficha abre el sistema real que hay detrás', () => {
  const { sim, k, o, s, free } = open(), w = startWar(sim, k, o, 'divina')!, e = last(sim, (q) => q.th === `g${w.id}`), html = eventSheet(sim, e.id); expect(html).toContain(`data-see="${e.id}"`); expect(html).toContain('data-panel="guerras"'); expect(html).toContain(`data-go="reino:${k.id}"`); expect(html).toContain('sigue abierta');
  startEpidemic(sim, s, 0.2); const p = sim.st.events.at(-1)!; expect(eventSheet(sim, p.id)).toContain(`eco:${s.id}`); crown(sim, k, free[0], 'es elegida'); expect(eventSheet(sim, sim.st.events.at(-1)!.id)).toContain(`gov:${k.id}`);
});

test('9: los medios saben distinto, dependen de la técnica y se juegan la credibilidad', () => {
  const { sim, k, o, s } = open(); relOf(k, o.id).met = relOf(o, k.id).met = 0; const near = sim.log('economia', `Obra en ${s.name}.`, 3, { set: s.id, k: [k.id] }), far = sim.log('economia', 'Obra lejana.', 3, { set: o.capital, k: [o.id] }), m = paper(sim, 'cronista', s, k); expect(hears(sim, m, far)).toBe(false); sim.st.tick += 200; expect(hears(sim, m, near)).toBe(true); expect(hears(sim, m, far)).toBe(false);
  relOf(k, o.id).met = 1; far.lvl = 3; const spy = paper(sim, 'cronista', s, k, { kind: 'informantes' }); expect(hears(sim, spy, far)).toBe(Math.hypot(sim.sett(o.capital)!.x - s.x, sim.sett(o.capital)!.y - s.y) <= MEDIA.informantes.reach);
  const was = k.techs; k.techs = [] as never; expect(mediumLock(sim, 'periodico', s, k)).toContain('escritura'); expect(mediumLock(sim, 'pregon', s, k)).toBe(''); k.techs = was; run(sim, TPY * 2); const l = sim.st.press.media.filter((q) => !q.dead); expect(l.length).toBeGreaterThan(1); for (const q of l) { expect(q.cred).toBeGreaterThanOrEqual(0); expect(q.aud).toBeLessThanOrEqual(sim.st.people.length); expect(Number.isFinite(q.cash)).toBe(true); expect(mediumSheet(sim, q.id)).toContain('Credibilidad'); } sound(sim);
});

test('9 bis: censurar calla a un medio de verdad', () => { const { sim, k, s } = open(), m = paper(sim, 'cronista', s, k), t = k.legal.trust; send(sim, { k: 'prensa', op: 'callar', id: m.id }); expect(m.gag).toBeGreaterThan(sim.tick); expect(k.legal.trust).toBeLessThan(t); run(sim, 60); expect(sim.st.press.news.some((n) => n.med === m.id)).toBe(false); send(sim, { k: 'prensa', op: 'callar', id: m.id }); expect(m.gag).toBe(0); });

test('10: no inventa personas ni hechos, y nadie habla después de muerto', () => {
  const sim = fromText(saved); run(sim, TPY * 3); const ix = index(sim); expect(sim.st.press.news.length).toBeGreaterThan(5); for (const n of sim.st.press.news) { const e = ix.ev.get(n.ev)!, m = ix.med.get(n.med)!; expect(e).toBeTruthy(); expect(m).toBeTruthy(); expect(n.t).toBeGreaterThanOrEqual(e.t); const s = story(sim, n, e, m); expect(all(s)).not.toMatch(/undefined|NaN|\{\w/); expect(s.title.length).toBeGreaterThan(4); if (!n.ver && n.f === 1) expect(s.body[0].toLowerCase()).toContain(e.s.slice(1).toLowerCase()); }
  for (const e of sim.st.events) { expect(headline(sim, e)).not.toMatch(/undefined|\{\w|: *$/); for (const id of e.why ?? []) expect(ix.ev.get(id)!.t).toBeLessThanOrEqual(e.t); if (e.say) { expect(e.who.includes(e.say.who) || e.k.some((q) => sim.king(q)!.rulers.some((r) => r.id === e.say!.who))).toBe(true); expect(sim.anyone(e.say.who)?.dead || 1e9).toBeGreaterThanOrEqual(e.t); expect(guess(sim, e)).toBeNull(); } }
});
test('una declaración de alguien que ya murió se presenta como reconstrucción', () => { const { sim, k, s, free: [p] } = open(); kill(sim, p, 'vejez'); const e = sim.log('muerte', `Muere ${fullName(p)}.`, 4, { who: [p.id], set: s.id, k: [k.id] }); expect(e.say).toBeUndefined(); expect(guess(sim, e)!.s).toContain('No llegó a declarar'); expect(eventSheet(sim, e.id)).toContain('No es una declaración real'); });

test('11: los avisos, la lectura y las guardadas se configuran con órdenes', () => {
  const { sim } = open(), n = sim.st.press.note, e = sim.st.events[0]; send(sim, { k: 'aviso', f: 'min', v: 4 }, { k: 'aviso', f: 'gap', v: 8 }, { k: 'aviso', f: 'on', v: 0 }, { k: 'aviso', f: 'stop', v: 1 }, { k: 'aviso', f: 'off', v: 'economia' }, { k: 'prensa', op: 'guardar', id: e.id }, { k: 'prensa', op: 'leer', id: e.id }); expect(n).toEqual({ on: false, min: 4, off: ['economia'], gap: 8, stop: true }); expect([e.fav, e.rd]).toEqual([1, 1]); const y = fromText(toText(sim)); expect(y.st.press.note).toEqual(n);
  expect(search(sim, { ...anyQuery(), fav: true })).toEqual([e]); send(sim, { k: 'aviso', f: 'off', v: 'economia' }, { k: 'prensa', op: 'visto', id: 0 }); expect(n.off).toEqual([]); expect(sim.st.press.read).toBe(sim.tick);
});

test('12: miles de hechos no traban ni la crónica ni la búsqueda, y lo guardado no se poda', () => {
  const { sim, k, s } = open(); const fav = sim.log('economia', 'Una obra menor que alguien guardó.', 1, { set: s.id, k: [k.id] }); fav.fav = 1; for (let i = 0; i < 12000; i++) sim.log(i % 3 ? 'economia' : 'ley', `Hecho número ${i} en ${s.name}.`, 1 + (i % 4), { set: s.id, k: [k.id] });
  const t = performance.now(); for (const tab of ['portada', 'noticias', 'cronicas', 'linea', 'rumores', 'personajes', 'medios', 'avisos']) expect(newsPanel(sim, ((u) => { openNews(u, tab); return u; })(newNewsUi()), () => '').length).toBeGreaterThan(50); expect(search(sim, { ...anyQuery(), text: 'número 777 en' })).toHaveLength(1); newsControls(sim, { ...newNewsUi(), tab: 'noticias', more: true }); expect(performance.now() - t).toBeLessThan(2500);
  run(sim, TPY); expect(sim.st.events.length).toBeLessThan(9800); expect(sim.st.events).toContain(fav); const ids = new Set(sim.st.events.map((e) => e.id)); expect(sim.st.press.news.every((n) => ids.has(n.ev))).toBe(true); expect(digest(sim, 0).n).toBe(sim.st.events.length);
});

test('13: la crónica sobrevive al guardado y a que desaparezcan los protagonistas', () => {
  const a = fromText(saved); run(a, 90); const b = fromText(toText(a)); run(a, 60); run(b, 60); expect(toText(b)).toBe(toText(a)); const { sim, k, s, free: [p] } = open(), e = sim.log('coronacion', `${fullName(p)} es elegida y gobierna ${k.name} como cónsul.`, 3, { who: [p.id], k: [k.id], set: s.id }), n = fullName(p), h = headline(sim, e);
  sim.st.people = sim.st.people.filter((q) => q !== p); const st = JSON.parse(toText(sim)); void st; const y = fromText(toText(sim)); expect(y.anyone(p.id)).toBeFalsy(); const f = y.st.events.find((q) => q.id === e.id)!; expect(headline(y, f)).toBe(h); expect(eventSheet(y, e.id)).toContain(n);
});
test('una partida de la versión 14 abre con la crónica vacía y sus hechos intactos', () => { const st = JSON.parse(JSON.stringify(fromText(saved).st)) as { version: number; press?: unknown; events: HistEvent[] }; st.version = 14; delete st.press; for (const e of st.events) { delete e.nm; delete e.lvl; delete e.th; delete e.why; delete e.say; delete e.pub; } const n = migrate(st as never); expect(n.version).toBe(VERSION); expect(n.press).toEqual({ ...blankPress(), read: n.tick }); for (const e of n.events) expect(levelOf(e)).toBeGreaterThan(0); });

test('14: los hechos de un proceso se reconstruyen en orden, y lo cercano no se da por causa', () => {
  const { sim, k, s } = open(), th = 'r1-1', a = sim.log('rebelion', 'Empieza algo.', 3, { set: s.id, k: [k.id], th }); sim.st.tick += 5; const b = sim.log('rebelion', 'Crece.', 3, { set: s.id, k: [k.id], th, why: [a.id] }); sim.st.tick += 5; const c = sim.log('rebelion', 'Otra cosa el mismo día.', 3, { set: s.id, k: [k.id], th }); expect(chain(sim, b)).toEqual([a, b]); expect(alongside(sim, b)).toEqual([c]); expect(eyeOf(sim)).toBe(0); expect(eventSheet(sim, c.id)).toContain('No hay una causa comprobada');
});
