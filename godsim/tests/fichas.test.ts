import { describe, expect, it } from 'vitest';
import { relOf } from '../src/politics/diplomacy';
import { toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import type { Kingdom, Settlement } from '../src/sim/state';
import { deeds } from '../src/news/books';
import { KPARTS, KPLACES, KTABS, kingdom, placeKing, type KingTab } from '../src/ui/kingdom';
import { LAW_PARTS, newLawUi } from '../src/ui/law';
import { NPARTS, NPLACES, NTABS, newNewsUi, newsControls, newsPanel, openNews } from '../src/ui/news';
import { PARTS } from '../src/ui/person';
import { TPARTS, TPLACES, TTABS, placeTown, town, type TownTab } from '../src/ui/town';
import { run } from './helpers';

const BAD = /undefined|NaN|\[object|null/, ids = (h: string) => [...h.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]);
const cut = (h: string, at: string): string => { const i = h.indexOf(`data-part="${at}"`); expect(i, at).toBeGreaterThan(0); const j = h.indexOf('data-part="', i + 12); return h.slice(i, j < 0 ? undefined : j); };
const big = (sim: Sim) => sim.livingKings().reduce((a, k) => (k.pop > a.pop ? k : a)), capital = (sim: Sim) => sim.sett(big(sim).capital)!;
const world = () => { const sim = legalCase('republica', 4); run(sim, 200); const k = big(sim), o = sim.livingKings().find((q) => q !== k)!; relOf(k, o.id).met ||= 1; relOf(o, k.id).met ||= 1; /* que dos reinos ya se hayan cruzado depende del azar */ return { sim, k, s: capital(sim) }; };
const king = (sim: Sim, k: Kingdom, tab: KingTab, part = 'normas', brief = false) => kingdom(sim, k, { ...newLawUi(), tab, part: part as 'normas' }, brief), city = (sim: Sim, s: Settlement, tab: TownTab, brief = false) => town(sim, s.id, tab, 'todo', brief);

describe('ciudad y reino en pocas solapas', () => {
  it('todo lo que decían las once solapas de la ciudad está en su sección nueva', () => {
    const OLD: Record<string, string[]> = {
      resumen: ['Qué le falta'], saberes: ['En el reino'], trabajo: ['data-act="quota"', 'Mano de obra que falta'], economia: ['De dónde sale', 'Bosque', 'Campos', 'Pesca', 'Arbustos', 'Animales'], obras: ['Obras'], gente: ['Los más diestros en su oficio'],
      gobierno: ['Autonomía', 'Apoyo vecinal', 'Alcaldía', 'Concejo', 'Arcas'], instituciones: ['class="org"'], jerarquia: ['class="'], pueblo: ['Malestar del pueblo', 'Qué se pide y qué se odia'], ejercito: ['Manda la plaza', 'Guarnición', 'Cuartel', 'Pertrechos en depósito'],
    }, NEW: Record<string, string[]> = {
      datos: ['Gobierna', 'Economía', 'Agua', 'Territorio', 'Cultura', 'Religión', 'Fundó', 'Fe en vos', 'Este año', 'Máximo'], poblacion: ['Adultos', 'Niños', 'Trabajan', 'Disponibles', 'Dependientes', 'Vivienda', 'Densidad', 'Qué hacen ahora'], condiciones: ['Cansancio', 'Seguridad', 'Descontento', 'Jornada', 'Salario real', 'Compran', 'Accidentes'],
      comercio: ['Vendió', 'Compró', 'Rutas'], edificios: ['Conservación', 'Viviendas', 'Depósitos'], cuentas: ['Producto', 'Jornales'], tierra: ['La tierra es', 'Fisco local', 'En las casas'], ordenanzas: ['Ordenanzas vigentes', 'Otras ordenanzas'], costumbres: ['Pensamiento jurídico', 'Costumbres'], escuelas: ['Academia'], encender: ['data-act="riot"'],
      murallas: ['Amenaza', 'Defienden', 'Contra criaturas', 'Armados', 'Torres', 'Podría venir', 'Para tomarla', 'Fortificaciones'], mandos: ['class="card post"'], anales: ['class="bio"'], razas: ['Alimento', 'Clima'], actas: ['<section>'], arcas: ['<section>'], propias: ['<section>'],
    };
    const { sim, s } = world(); expect(TTABS).toHaveLength(5); expect(Object.keys(TPLACES)).toHaveLength(11); expect(Object.keys(OLD).sort()).toEqual(Object.keys(TPLACES).sort());
    for (const [id, l] of [...Object.entries(OLD), ...Object.entries(NEW)]) { const [t, at] = placeTown(id), h = cut(city(sim, s, t), at); for (const w of l) expect(h, `${w} en ${id}`).toContain(w); }
    const head = city(sim, s, 'defensa'); for (const w of ['Habitantes', 'Días de comida', 'Lealtad', 'Oro', 'Soldados']) expect(head).toContain(w);
  }, 60000);
  it('todo lo que decían las catorce solapas del reino está en su sección nueva', () => {
    const OLD: Record<string, string[]> = {
      resumen: ['Capital', 'Cultura', 'Culto oficial', 'Especie', 'Hartazgo bélico', 'Estabilidad', 'Confianza', 'Corrupción', 'Cumplimiento'], instituciones: ['class="org"'], jerarquia: ['class="'], gobierno: ['El mando pasa', 'La administración puede con'], leyes: ['data-id="list:posibles"'], doctrina: ['Corrientes que pesan', 'Escuelas de derecho', 'Precedentes'], codigos: ['Quién dicta las normas', 'Códigos'],
      economia: ['Indicadores', 'Moneda', 'Capacidad del Estado'], justicia: ['Últimos dos años', 'Hechos', 'Resueltos', 'Impunidad', 'Jueces', 'Expedientes'], ejercito: ['Mando supremo', 'General', 'Tropa', 'Los mandos se dan'], tributos: ['Presión fiscal', 'Evasión', 'Impuestos y prestaciones', 'Recaudación'], historia: ['data-act="lui"'], pensamiento: ['Historia jurídica'], sociedad: ['class="'],
    }, NEW: Record<string, string[]> = {
      ciudades: ['hab. · lealtad'], relaciones: ['class="rel"'], tecnicas: ['class="tags"'], gobernantes: ['class="bio"'], bandos: ['Apoyo', 'Influencia', 'Referente', 'Reclama'], cambiar: ['data-act="regime"'], ascenso: ['De qué familia vino cada quien'], casas: ['Casa reinante', 'Casas del reino'], delitos: ['Es delito acá'], rumbo: ['Cambiar el rumbo'],
      presupuesto: ['Recaudó en un año', 'Resultado', 'Gastos', 'Bienes del Estado'], deuda: ['Debe', 'Le prestarían al'], jornales: ['Trabajo en cada pueblo', 'Leyes del trabajo', 'data-act="part" data-id="normas"'], cadena: ['data-key="mil-'], cuartel: ['<section>'],
    };
    const { sim, k } = world(); expect(KTABS).toHaveLength(6); expect(Object.keys(KPLACES)).toHaveLength(14); expect(Object.keys(OLD).sort()).toEqual(Object.keys(KPLACES).sort()); expect(KPARTS.leyes).toEqual(LAW_PARTS.map(([p]) => p));
    for (const [id, l] of [...Object.entries(OLD), ...Object.entries(NEW)]) { const [t, at] = placeKing(id), h = king(sim, k, t, t === 'leyes' ? at : 'normas'), c = id === 'pensamiento' ? h : cut(h, at); for (const w of l) expect(c, `${w} en ${id}`).toContain(w); }
  }, 60000);
  it('en todos los reinos y ciudades se lee bien, sin huecos, sin repetir y sin tocar el mundo', () => {
    for (const id of ['republica', 'antiguo', 'militar'] as const) {
      const sim = legalCase(id, 4); run(sim, 160); const before = toText(sim), links = new Set([...Object.keys(TPLACES), ...Object.values(TPARTS).flat(), ...Object.keys(KPLACES), ...Object.values(KPARTS).flat()]);
      const look = (h: string, order: readonly string[], deep: string, name: string) => { expect(h, name).not.toMatch(BAD); const l = ids(h), keys = [...h.matchAll(/data-key="(p-[^"]+)"/g)].map((m) => m[1]); expect(l, name).toEqual(order.filter((q) => l.includes(q))); expect(new Set(keys).size, name).toBe(keys.length); expect(h, name).not.toMatch(/<\/summary><div>\s*(<section>\s*<\/section>)?\s*<\/div>/); for (const m of h.matchAll(/data-act="part" data-id="([^"]+)"/g)) expect(links.has(m[1]), m[1]).toBe(true); expect((deep.match(/class="fold part[^>]* open/g) ?? []).length, name).toBeLessThanOrEqual(1); };
      for (const s of sim.livingSetts()) for (const [t] of TTABS) look(city(sim, s, t), TPARTS[t], city(sim, s, t, true), `${s.name} ${t}`);
      for (const k of sim.livingKings()) for (const [t] of KTABS) if (t === 'leyes') for (const [p] of LAW_PARTS) expect(ids(king(sim, k, t, p))).toEqual([p]); else look(king(sim, k, t), KPARTS[t], king(sim, k, t, 'normas', true), `${k.name} ${t}`);
      expect(toText(sim) === before, `mirar no cambia ${id}`).toBe(true);
    }
  }, 90000);
  it('ninguna sección comparte nombre con la de otra ficha: abrir una no abre otra', () => {
    const all = [...Object.values(PARTS), ...Object.values(TPARTS), ...Object.values(KPARTS), ...Object.values(NPARTS).slice(-1)].flat(); expect(all.filter((q, i) => all.indexOf(q) !== i)).toEqual([]);
    for (const [t, at] of Object.values(TPLACES)) expect(TPARTS[t]).toContain(at); for (const [t, at] of Object.values(KPLACES)) expect(KPARTS[t]).toContain(at); expect(placeTown('cualquiera')).toEqual(['resumen', '']); expect(placeKing('toString')).toEqual(['resumen', '']); expect(placeTown('defensa')).toEqual(['defensa', '']); expect(placeKing('delitos')).toEqual(['sociedad', 'delitos']);
  });
});

describe('Crónica en cinco solapas', () => {
  it('cada una de las nueve solapas viejas se abre en su lugar nuevo y las de ahora conservan la vista elegida', () => {
    const { sim, k } = world(), u = newNewsUi(); run(sim, 120); expect(NTABS).toHaveLength(5); expect(Object.keys(NPLACES)).toHaveLength(9);
    const seen = new Set<string>(); for (const id of Object.keys(NPLACES)) { openNews(u, id); const [tab, at] = NPLACES[id], h = newsControls(sim, u) + newsPanel(sim, u, () => '<i>siglos</i>'); expect(h, id).not.toMatch(BAD); expect(u.tab).toBe(tab); if (at) expect(NPARTS[tab]).toContain(at); expect(h).toContain(`data-id="tab:${tab}" aria-pressed="true"`); seen.add(h); } expect(seen.size).toBe(8);
    openNews(u, 'linea'); openNews(u, 'libros'); openNews(u, 'historia'); expect(u.hist).toBe('linea'); expect(newsControls(sim, u)).toContain('id="n-text"'); openNews(u, 'cronicas'); expect(newsControls(sim, u)).toBe(''); openNews(u, 'nada'); expect(u.tab).toBe('portada');
    openNews(u, 'personajes'); u.shelf = `r:${k.id}`; expect(newsPanel(sim, u, () => '')).toContain(k.name); expect(deeds(sim, { k: 'r', id: k.id }, () => true).length).toBeGreaterThan(0); openNews(u, 'avisos'); const h = newsPanel(sim, u, () => ''); for (const w of ['Importancia mínima', 'Frecuencia', 'Categorías', 'Por los ojos de quién']) expect(h).toContain(w);
  }, 60000);
});
