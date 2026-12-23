import { expect, test } from 'vitest';
import { fingerprint, fromText, restore, snapshot, toText } from '../src/persistence/serialize';
import { Sim } from '../src/sim/sim';
import { make, run, settle } from './helpers';

test('misma semilla, mismo mapa; distinta semilla, distinto mapa', () => {
  expect(fingerprint(make('a'))).toBe(fingerprint(make('a')));
  expect(fingerprint(make('a'))).not.toBe(fingerprint(make('b')));
});

test('guardar y cargar no altera el futuro (copia nativa y texto)', () => {
  const a = make(); settle(a); run(a, 120 * 22 + 37);
  const b = restore(snapshot(a)), c = fromText(toText(a));
  run(a, 120 * 9); run(b, 120 * 9); run(c, 120 * 9);
  expect(fingerprint(b)).toBe(fingerprint(a));
  expect(fingerprint(c)).toBe(fingerprint(a));
});

test('misma semilla + misma bitácora de órdenes = misma historia', () => {
  const a = make('replay'); settle(a, [2, 3]); run(a, 900);
  a.send({ k: 'poder', p: 'meteorito', x: 50, y: 40, r: 5 }); a.send({ k: 'terreno', x: 40, y: 40, r: 4, op: 'subir' }); run(a, 700);
  a.send({ k: 'poder', p: 'plaga', x: a.livingSetts()[0].x, y: a.livingSetts()[0].y, r: 4 }); run(a, 500);
  const b = Sim.create({ ...a.st.opts }); const log = [...a.journal]; // `settle` consume azar al explorar: se repite igual.
  settle(b, [2, 3]); const rest = log.filter((e) => e.c.k !== 'gente');
  while (b.tick < a.tick) { while (rest.length && rest[0].t === b.tick) b.send(rest.shift()!.c); b.step(); }
  expect(fingerprint(b)).toBe(fingerprint(a));
});

test('rechaza archivos que no son partidas', () => { expect(() => fromText('{"x":1}')).toThrow(); expect(() => fromText('hola')).toThrow(); });
