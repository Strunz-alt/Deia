import { expect, it } from 'vitest';
import { kill } from '../src/entities/life';
import { M } from '../src/myth/bestiary';
import { spawnCreature } from '../src/myth/creatures';
import { farewell, favOf } from '../src/news/favs';
import { fromText, toText } from '../src/persistence/serialize';
import { VERSION } from '../src/sim/sim';
import { valley } from '../src/sim/scenario';
import { favPanel } from '../src/ui/favs';
import { run } from './helpers';

const open = () => { const sim = valley(60, { seed: 3 }); run(sim, 20); return sim; };
it('se marca, se guarda, sigue al favorito y cuenta su final', () => {
  const sim = open(), p = sim.st.people.find((q) => sim.adult(q))!, c = spawnCreature(sim, M.unicornio, p.x, p.y, { quiet: true }), s = sim.livingSetts()[0];
  for (const [f, id] of [['persona', p.id], ['criatura', c.id], ['asentamiento', s.id], ['reino', s.kingdom], ['persona', p.id]] as const) sim.send({ k: 'favorito', f, id, on: true }); sim.flush(); expect(sim.st.favs).toHaveLength(4); run(sim, 5);
  const twin = fromText(toText(sim)); expect(twin.st.favs).toEqual(sim.st.favs); expect(favOf(sim, 'persona', p.id)).toMatchObject({ end: 0, x: p.x, y: p.y });
  kill(sim, p, 'vejez'); c.hp = 0; run(sim, 2); const f = favOf(sim, 'persona', p.id)!; expect(f.end).toBeGreaterThan(0); expect(farewell(f)).toContain('vejez'); expect(favOf(sim, 'criatura', c.id)!.end).toBeGreaterThan(0); expect(favPanel(sim)).toContain('†');
  sim.send({ k: 'favorito', f: 'persona', id: p.id, on: false }); sim.flush(); expect(favOf(sim, 'persona', p.id)).toBeUndefined();
});
it('no le cambia la suerte a nadie: el mundo sigue igual con y sin favoritos', () => { const a = open(), b = open(); a.send({ k: 'favorito', f: 'persona', id: a.st.people[3].id, on: true }); run(a, 90); run(b, 90); a.st.favs = []; expect(toText(a)).toBe(toText(b)); });
it('una partida de la versión 26 abre sin favoritos', () => { const o = JSON.parse(toText(open())), st = o.st ?? o; st.version = 26; delete st.favs; const b = fromText(JSON.stringify(o)); expect(b.st.version).toBe(VERSION); expect(b.st.favs).toEqual([]); });
