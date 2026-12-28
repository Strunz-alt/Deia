import { editView } from '../src/ui/edit';
import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { HANDS, NORMS, townLock, treatyLock, wedLock, type RealmCommand } from '../src/divine/realm';
import { migrate } from '../src/persistence/migrate';
import { fromText, toText } from '../src/persistence/serialize';
import { foundReligion } from '../src/politics/beliefs';
import { makePeace, relOf } from '../src/politics/diplomacy';
import { startWar } from '../src/politics/war';
import type { Command } from '../src/sim/commands';
import { VERSION, type Sim } from '../src/sim/sim';
import type { Kingdom } from '../src/sim/state';
import { GROUPS } from '../src/ui/tools';
import { make, run, settle, sound } from './helpers';

const base = make('tratados-2'); settle(base); run(base, TPY * 2); const saved = toText(base);
/** Un mundo joven con varios reinos, siempre el mismo. */
const open = (): [Sim, Kingdom[]] => { const s = fromText(saved); return [s, s.livingKings().sort((a, b) => b.pop - a.pop)]; };
const send = (sim: Sim, ...l: Command[]) => { for (const c of l) sim.send(c); sim.flush(); };
const pact = (op: Extract<RealmCommand, { k: 'trato' }>['op'], a: Kingdom, b?: Kingdom): Command => ({ k: 'trato', op, a: a.id, b: b?.id ?? 0 });

test('los tratados cambian la relación entre dos reinos', () => {
  const [sim, [a, b]] = open(); expect(b).toBeTruthy();
  send(sim, pact('guerra', a, b)); expect(sim.atWar(a.id, b.id)).toBe(true); expect(treatyLock(sim, 'guerra', a, b)).not.toBe('');
  send(sim, pact('paz', a, b)); expect(sim.atWar(a.id, b.id)).toBe(false);
  send(sim, pact('guerra', a, b), pact('alianza', a, b)); expect(sim.atWar(a.id, b.id)).toBe(false); expect(a.rel[b.id].ally && b.rel[a.id].ally).toBe(true);
  send(sim, pact('comercio', a, b)); expect(a.rel[b.id].trade).toBe(true); send(sim, pact('romper', a, b)); expect(a.rel[b.id].ally || b.rel[a.id].trade).toBe(false);
  const o = relOf(a, b.id).op; send(sim, pact('amistad', a, b)); expect(a.rel[b.id].op).toBeGreaterThan(o); send(sim, pact('rencor', a, b), pact('rencor', a, b)); expect(a.rel[b.id].op).toBeLessThan(o);
  send(sim, pact('tributo', a, b)); expect(b.tributeTo).toBe(a.id); run(sim, 60); sound(sim);
});

test('un vasallo sirve a su señor hasta que lo liberan', () => {
  const [sim, [a, b]] = open(); send(sim, pact('vasallo', a, b)); expect(b.overlord).toBe(a.id); expect(treatyLock(sim, 'alianza', a, b)).not.toBe('');
  send(sim, pact('vasallo', b, a)); expect([a.overlord, b.overlord]).toEqual([b.id, 0]); send(sim, pact('liberar', a)); expect(a.overlord).toBe(0);
  send(sim, pact('vasallo', a, b), pact('guerra', a, b)); expect(b.overlord).toBe(0); expect(sim.atWar(a.id, b.id)).toBe(true); run(sim, 60); sound(sim);
});

test('una ciudad cambia de reino, se independiza, se rebela o pasa a ser capital', () => {
  const [sim, [a, b]] = open(), n = sim.livingSetts(b.id).length, people = sim.st.people.length;
  send(sim, pact('unir', a, b)); expect(b.dead).toBeGreaterThan(0); expect(sim.st.people.length).toBe(people); expect(n).toBeGreaterThan(0); sound(sim);
  const s = sim.livingSetts(a.id).find((q) => q.id !== a.capital)!; expect(townLock(sim, 'independencia', sim.sett(a.capital))).not.toBe('');
  send(sim, { k: 'villa', op: 'independencia', s: s.id }); const c = sim.king(s.kingdom)!; expect(c).not.toBe(a); expect(sim.atWar(a.id, c.id)).toBe(false); expect(sim.person(c.ruler)!.set).toBe(s.id);
  send(sim, { k: 'villa', op: 'ceder', s: s.id, r: a.id }); expect(s.kingdom).toBe(a.id); expect(c.dead).toBeGreaterThan(0);
  send(sim, { k: 'villa', op: 'capital', s: s.id }); expect(a.capital).toBe(s.id); const t = sim.livingSetts(a.id).find((q) => q !== s)!;
  send(sim, { k: 'villa', op: 'revuelta', s: t.id }); expect(t.kingdom).not.toBe(a.id); run(sim, 90); sound(sim);
});

test('la mano, las mudanzas, las bodas y la prédica', () => {
  const [sim, [a, b]] = open(), s = sim.sett(a.capital)!, t = sim.sett(b.capital)!, free = sim.mem(s.id).filter((p) => sim.adult(p) && !p.army && !p.exp && p.id !== a.ruler && p.jail <= sim.tick), p = free[0], beast = sim.st.animals.find((q) => q.hp > 0 && !q.rider)!;
  send(sim, { k: 'mover', ids: [p.id], beasts: [beast.id], x: t.x, y: t.y }); expect(Math.hypot(p.x - t.x, p.y - t.y)).toBeLessThan(9); expect(Math.hypot(beast.x - t.x, beast.y - t.y)).toBeLessThan(9); expect(p.set).toBe(s.id);
  send(sim, { k: 'mudar', id: p.id, s: t.id }); expect(p.set).toBe(t.id); expect(sim.mem(t.id)).toContain(p); expect(sim.mem(s.id)).not.toContain(p);
  const m = free.find((q) => q !== p && !q.spouse && q.sex), f = m && sim.mem(s.id).find((q) => q.sp === m.sp && sim.adult(q) && !q.spouse && !q.sex && !q.army && !q.exp && (!q.mother || q.mother !== m.mother) && (!q.father || q.father !== m.father) && q.id !== m.mother && m.id !== q.father); if (m && f) { expect(wedLock(sim, m, f)).toBe(''); send(sim, { k: 'casar', a: m.id, b: f.id }); expect(m.spouse).toBe(f.id); expect(f.spouse).toBe(m.id); }
  const r = sim.st.religions.find((q) => !q.dead) ?? foundReligion(sim, free.find((q) => q !== p)!, s); send(sim, { k: 'predicar', rel: r.id, s: t.id }, { k: 'predicar', rel: r.id, s: s.id }); const L = [...sim.mem(t.id), ...sim.mem(s.id)].filter((q) => !q.dead); expect(L.filter((q) => q.religion === r.id).length / L.length).toBeGreaterThan(0.5); run(sim, 90); sound(sim);
});

test('una regla apagada deja de regir y las órdenes propias siguen valiendo', () => {
  const [sim, [a, b]] = open(); for (const id of Object.keys(NORMS)) send(sim, { k: 'norma', id, on: false }); expect(sim.st.off.length).toBe(Object.keys(NORMS).length);
  const w = sim.st.wars.length, n = sim.livingSetts().length; send(sim, pact('paz', a, b)); for (const k of sim.livingKings()) for (const r of Object.values(k.rel)) r.op = -100;
  for (const p of sim.st.people) p.hunger = 100; const g = new Set(sim.st.graves.map((q) => q.id)); run(sim, TPY); expect(sim.st.wars.length).toBe(w); expect(sim.livingSetts().length).toBeLessThanOrEqual(n + sim.st.expeditions.length + 2); const why = sim.st.graves.filter((q) => !g.has(q.id)).map((q) => q.cause).join(' '); expect(why).not.toMatch(/hambre|sed|vejez/);
  send(sim, pact('guerra', a, b)); expect(sim.atWar(a.id, b.id)).toBe(true); send(sim, { k: 'norma', id: 'guerras', on: true }); expect(sim.st.off).not.toContain('guerras'); sound(sim);
});

test('una edad nueva mueve el clima', () => { const [sim] = open(), c = sim.st.climate; send(sim, { k: 'era', v: -9 }); expect(sim.st.climateGoal).toBe(-9); expect(sim.st.climate).toBeLessThan(c); run(sim, 90); sound(sim); });

test('los poderes nuevos y el pincel nuevo dejan un mundo sano', () => {
  const [sim, [a]] = open(), s = sim.sett(a.capital)!, L = sim.livingSetts().filter((q) => q !== s);
  send(sim, { k: 'terreno', x: s.x, y: s.y, r: 3, op: 'borrar' }); expect(sim.st.buildings.filter((q) => q.set === s.id && Math.hypot(q.x - s.x, q.y - s.y) < 2).length).toBe(0);
  const id = sim.mem(s.id).find((p) => !p.dead)!.id; send(sim, { k: 'poder', p: 'locura', x: s.x, y: s.y, r: 0, id }); expect(sim.person(id)!.traits).toContain('loco'); send(sim, { k: 'poder', p: 'cordura', x: sim.person(id)!.x, y: sim.person(id)!.y, r: 4 }); expect(sim.person(id)!.traits).not.toContain('loco');
  for (const p of ['fuerza', 'acido', 'lava', 'bomba', 'vacio', 'atomica'] as const) { send(sim, { k: 'poder', p, x: s.x + 4, y: s.y, r: 5 }); sim.step(); sound(sim); } send(sim, { k: 'terreno', x: L[0]?.x ?? s.x, y: s.y, r: 4, op: 'calor' }, { k: 'terreno', x: s.x, y: s.y, r: 4, op: 'frio' }); run(sim, 90); sound(sim);
});

test('una partida de la versión 5 se abre con todas las reglas encendidas', () => { const st = fromText(saved).st as unknown as { version: number; off?: string[] }; st.version = 5; delete st.off; const n = migrate(st as never); expect(n.off).toEqual([]); expect(n.version).toBe(VERSION); });

test('guardar y abrir no cambia lo que sigue', () => {
  const [x, [a, b]] = open(); send(x, pact('vasallo', a, b), { k: 'norma', id: 'vejez', on: false }); const y = fromText(toText(x)); run(x, 60); run(y, 60); expect(toText(y)).toBe(toText(x));
});

test('cada casillero de la barra da una orden o explica por qué no puede', () => {
  const [sim, L] = open(), s = sim.sett(L[0].capital)!, p = sim.mem(s.id).find((q) => !q.dead)!, ids = { reino: [L[0].id, L[1].id], ciudad: [s.id, sim.livingSetts()[1].id], persona: [p.id, sim.mem(s.id)[1].id], lugar: [sim.idx(s.x, s.y) + 1] }, seen = new Set<string>();
  for (const t of GROUPS.flatMap((g) => g.sets.flat())) {
    expect(seen.has(t.id), t.id).toBe(false); seen.add(t.id); if (t.grab) continue; if (t.begin) expect(t.begin(sim, s.x, s.y)).toBe('');
    if (t.edits) { expect(editView(sim, 'reino', L[0].id), t.id).toContain('Bandera y color'); continue; }
    const c = t.steps ? t.run!(sim, t.steps.map((q, i) => q.aim === 'lugar' ? ids.lugar[0] : ids[q.aim][q.aim === t.steps![0].aim ? i : 0])) : t.cast!(sim, s.x, s.y, t.radius, { kind: 'persona', id: p.id }); expect(typeof c === 'string' ? c.length > 5 : !!c.k, t.id).toBe(true);
  }
});

test('con la guerra y la paz en tus manos, nadie las decide por su cuenta', () => {
  const [sim, [a, b]] = open(), rule = (on: boolean): Command => ({ k: 'norma', id: HANDS, on }); for (const w of sim.st.wars) if (!w.end) makePeace(sim, w); send(sim, rule(false)); const n = sim.st.wars.length;
  for (const k of sim.livingKings()) { for (const o of sim.livingKings()) if (o !== k) { const r = relOf(k, o.id); r.met ||= 1; r.op = -100; r.truce = 0; } }
  run(sim, TPY * 3); expect(sim.st.wars.length).toBe(n); expect(startWar(sim, a, b, 'territorio')).toBeNull();
  // La guerra que abre quien juega no la cierra el cansancio, y nadie se suma solo.
  send(sim, pact('guerra', a, b)); const w = sim.st.wars.at(-1)!; expect(w.a.length + w.d.length).toBe(2); a.exhaustion = b.exhaustion = 140; w.start -= TPY * 9; for (let i = 0; i < 24; i++) { run(sim, 10); if (w.end) { expect(a.dead || b.dead).toBeTruthy(); return; } } expect(a.exhaustion).toBeLessThanOrEqual(82);
  const y = fromText(toText(sim)); expect(y.st.off).toContain(HANDS); send(sim, pact('paz', a, b)); expect(w.end).toBeGreaterThan(0);
  // Al apagarla, vuelven a decidir ellos.
  send(sim, rule(true)); expect(sim.st.off).not.toContain(HANDS); const r = relOf(a, b.id), q = relOf(b, a.id); r.truce = q.truce = 0; expect(startWar(sim, a, b, 'territorio')).not.toBeNull(); a.exhaustion = b.exhaustion = 140; const last = sim.st.wars.at(-1)!; for (let i = 0; i < 40 && !last.end; i++) { a.exhaustion = b.exhaustion = 140; run(sim, 10); } expect(last.end).toBeGreaterThan(0); sound(sim);
});
