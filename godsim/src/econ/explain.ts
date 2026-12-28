import { has } from '../law/legal';
import { gauge } from '../law/policy';
import type { Sim } from '../sim/sim';
import type { Kingdom } from '../sim/state';
import { barred, debtOf, rateFor, reserves, revenueOf } from './debt';
import { ALPHA, debtDrift } from './models';
import { coinShare } from './realm';
import { REALM_SERIES } from './types';

/**
 * Por qué pasó lo que pasó. No opina: toma las mismas variables que usa la simulación y dice cuánto aportó cada una.
 * Los aportes son logarítmicos, así que se suman; lo que no explican las variables medidas se muestra como resto.
 */
export interface Cause { what: string; from: number; to: number; /** Aporte en puntos porcentuales al cambio del total. */ add: number }
export interface Account { title: string; from: number; to: number; causes: Cause[]; note: string }
const ln = (a: number, b: number) => Math.log(Math.max(1e-4, b) / Math.max(1e-4, a)) * 100;
export type Shot = Record<string, number>;
/** La foto trimestral más cercana a hace `q` trimestres. */
export function past(k: Kingdom, q: number): Shot | null { const h = k.eco.hist.at(-1 - q); if (!h) return null; const o: Shot = { t: h[0] }; REALM_SERIES.forEach((key, i) => { o[key] = h[i + 1]; }); return o; }
function account(title: string, a: number, b: number, l: [string, number, number, number][], note: string): Account {
  const causes = l.map(([what, from, to, w]) => ({ what, from, to, add: ln(from, to) * w })), all = ln(a, b), rest = all - causes.reduce((x, c) => x + c.add, 0); causes.push({ what: 'Lo demás', from: 0, to: 0, add: rest }); return { title, from: a, to: b, causes, note };
}
export function accounts(k: Kingdom, a: Shot, b: Shot): Account[] {
  const w = coinShare(k), out: Account[] = [];
  if (a.y > 0 && b.y > 0) out.push(account('Producto por persona', a.pc, b.pc, [['Gente ocupada', 1 - a.un, 1 - b.un, 1], ['Capital por persona', a.cap, b.cap, (ALPHA.field + ALPHA.craft) / 2], ['Ganas de trabajar', a.will, b.will, 1]], 'Lo demás es clima, tierra, saber, salud y a qué oficio se dedicó cada uno.'));
  if (b.price > 0) out.push(account('Precios que paga la gente', a.price, b.price, [['Ley de la moneda (menos oro en cada pieza)', 1 / (a.fine || 1), 1 / (b.fine || 1), w], ['Velocidad del dinero', a.vel, b.vel, w], ['Oro circulante frente al producto', (a.coin * a.fine) / Math.max(1, a.y), (b.coin * b.fine) / Math.max(1, b.y), (b.coin * b.fine * 20) / Math.max(1, b.y) > 0.4 ? w : 0]], 'Lo demás es escasez o abundancia de bienes, y la demora con que los precios siguen a la moneda.'));
  if (a.rev > 1 && b.rev > 1) out.push(account('Recaudación', a.rev, b.rev, [['Producto que se puede gravar', a.y, b.y, 1], ['Capacidad del Estado', a.able, b.able, 1]], 'Lo demás es cambio de tasas y de impuestos, y lo que se escondió o se robó.'));
  return out;
}
/** Frases sobre la política vigente, con cuentas de hoy. */
export function reading(sim: Sim, k: Kingdom): string[] {
  const p = k.legal.plan, l: string[] = [], n1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('es-AR'), pc = (v: number) => `${Math.round(v * 100)} %`, y = Math.max(1, k.eco.y), now = gauge(sim, k), a = p?.base ?? now, sp = (id: string) => (k.legal.fy.spent[id] ?? 0) + (k.legal.last.spent[id] ?? 0), ch = (id: string) => (a[id] ? now[id] / a[id] - 1 : 0), dir = (v: number) => (v >= 0 ? `subió ${pc(v)}` : `bajó ${pc(-v)}`);
  const id = p?.id ?? '', on = id !== '' && has(k, id);
  if (on) switch (id) {
    case 'ec_moneda': l.push(`Hay ${n1(k.eco.base)} monedas de metal bajo y la pieza conserva el ${pc(now.fine)} del oro. Con el ${pc(coinShare(k))} de los tratos en moneda, los precios tienden a ${n1(k.eco.goal)} y hoy van por ${n1(k.legal.infl)}.`, `El salario real ${dir(ch('wage'))} desde que empezó.${ch('wage') < -0.05 ? ' Los sueldos van detrás de los precios.' : ''}`); if (now.fine > 0.99) l.push('Todavía no se acuñó nada: falta cobre, estaño o hierro en la capital, o no hay moneda que recoger.'); break;
    case 'ec_metal': l.push(k.eco.base > 0.05 ? `Quedan ${n1(k.eco.base)} monedas malas. El tesoro tiene ${n1(k.treasury)} de oro para cambiarlas.` : 'Ya no queda moneda mala: la política sólo sostiene la confianza.'); break;
    case 'ec_mercant': l.push(`Se vendió afuera por ${n1(now.x)} y se compró por ${n1(now.m)}. Los premios costaron ${n1(k.eco.prize)} en el último año.`); if (!now.x) l.push('Nadie vendió nada afuera: faltan vecinos en paz, comerciantes o grano en el fisco para el premio.'); break;
    case 'ec_libre': l.push(`Se vendió afuera por ${n1(now.x)} y se compró por ${n1(now.m)}. Antes eran ${n1(a.x ?? 0)} y ${n1(a.m ?? 0)}.`); break;
    case 'ec_agro': case 'ec_taller': { const s = sp(id === 'ec_agro' ? 'fomento agrario' : 'fomento de talleres'); l.push(s > 0.1 ? `El Estado invirtió ${n1(s)} desde el año pasado. El capital por persona ${dir(ch('cap'))} y el producto por persona ${dir(ch('pc'))}.` : 'Todavía no se invirtió nada: el fisco no tiene grano o no hay madera ni herramientas que comprar.'); break; }
    case 'ec_obras': case 'ec_ciclica': { const s = sp('obras públicas'); l.push(s > 0.1 ? `Se pagaron ${n1(s)} en jornales y obra desde el año pasado. La desocupación pasó de ${pc(a.un ?? 0)} a ${pc(now.un)}.` : id === 'ec_ciclica' ? `No se gastó: la desocupación es ${pc(now.un)} y el producto por persona cambió ${pc(k.eco.grow)} en el año. Por ahora el Estado guarda.` : 'No hubo obras: el fisco no tiene con qué pagar jornales.'); break; }
    case 'ec_bienestar': l.push(sp('reparto social') > 0.1 ? `Se repartieron ${n1(sp('reparto social'))} desde el año pasado. Los adultos endeudados pasaron de ${Math.round(a.owe ?? 0)} % a ${Math.round(now.owe)} %.` : 'No se repartió nada: el fisco está vacío o nadie está por debajo de lo necesario.'); break;
    case 'ec_austero': l.push(`Las reservas del Estado pasaron de ${n1(a.treasury ?? 0)} a ${n1(now.treasury)} y la deuda de ${n1(a.debt ?? 0)} a ${n1(now.debt)}.`); break;
    case 'ec_plan': break;
    default: l.push(`Desde que empezó, el producto por persona ${dir(ch('pc'))} y el salario real ${dir(ch('wage'))}.`);
  }
  const gaps = sim.livingSetts(k.id).flatMap((s) => s.eco.gap.map((g, r) => [g, r, s.name] as const)).filter((g) => g[0] > 0.08).sort((p1, q) => q[0] - p1[0]).slice(0, 3); if (gaps.length) l.push(`Con el tope de precios queda sin atender ${gaps.map(([g, r, s]) => `el ${pc(g)} de lo que se pide de ${GOODS[r]} en ${s}`).join(', ')}.`); else if (has(k, 'precios_reg') || has(k, 'ec_plan')) l.push('El tope de precios hoy no muerde: ningún precio de equilibrio lo pasa por mucho.');
  const debt = debtOf(k), r = rateFor(k), prim = (now.rev - now.out + (k.legal.fy.spent.deuda ?? 0)) / y; if (debt > 1) l.push(`La deuda es el ${pc(debt / y)} del producto. Con una tasa del ${pc(r)} y un crecimiento del ${pc(k.eco.grow)}, a este ritmo ${debtDrift(debt / y, r, k.eco.grow, prim) > 0 ? 'sigue subiendo' : 'baja'}.`);
  return l;
}
const GOODS = ['comida', 'madera', 'piedra', 'hierro', 'carbón', 'oro', 'herramientas', 'armas', 'ladrillos', 'cobre', 'estaño', 'arcilla', 'tablas', 'lingotes', 'armaduras', 'cuero', 'lana', 'ropa', 'agua', 'pan'];
export { barred, reserves, revenueOf };
