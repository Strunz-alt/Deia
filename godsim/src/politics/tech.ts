import type { Kingdom } from '../sim/state';

export type TechBranch = 'Sustento' | 'Oficios' | 'Saber' | 'Guerra';
export interface TechDef { id: string; name: string; branch: TechBranch; cost: number; req: string[]; effect: string; tier: number }
const t = (id: string, name: string, branch: TechBranch, tier: number, cost: number, req: string[], effect: string): TechDef => ({ id, name, branch, cost: Math.round(cost * (1.1 + tier * 0.55)), req, effect, tier });

/** Árbol tecnológico. Cada `effect` describe algo que el código realmente consulta con hasTech(). */
export const TECHS: TechDef[] = [
  t('agricultura', 'Agricultura', 'Sustento', 0, 45, [], 'Permite roturar, sembrar y cosechar campos.'),
  t('domesticacion', 'Domesticación', 'Sustento', 1, 110, ['agricultura'], 'Los cazadores capturan ganado para el corral.'),
  t('almacenaje', 'Cerámica y silos', 'Sustento', 1, 90, ['agricultura'], 'El alimento se echa a perder a la mitad de velocidad; almacenes mayores.'),
  t('redes', 'Redes y aparejos', 'Sustento', 1, 85, [], 'La pesca rinde un tercio más, desde la orilla o embarcada.'),
  t('irrigacion', 'Irrigación', 'Sustento', 2, 320, ['agricultura', 'construccion'], 'Cosechas +25 % y resistencia a la sequía.'),
  t('medicina', 'Medicina', 'Sustento', 3, 650, ['escritura'], 'Reduce la mortalidad infantil y la letalidad de las epidemias.'),
  t('construccion', 'Construcción', 'Oficios', 0, 80, [], 'Pozos, casas de piedra, materiales y caminos permanentes.'),
  t('metalurgia', 'Metalurgia', 'Oficios', 1, 170, ['construccion'], 'Extracción de hierro y carbón; herrerías, herramientas y armas.'),
  t('comercio', 'Comercio', 'Oficios', 1, 130, [], 'Mercados, caravanas y pactos comerciales.'),
  t('navegacion', 'Navegación', 'Oficios', 2, 300, ['construccion', 'comercio'], 'Puertos, barcos, colonias e invasiones de ultramar.'),
  t('moneda', 'Moneda', 'Oficios', 3, 480, ['comercio', 'metalurgia'], 'Las caravanas cargan el doble y la recaudación sube.'),
  t('ingenieria', 'Ingeniería', 'Oficios', 3, 780, ['matematicas', 'metalurgia'], 'Obras 50 % más rápidas y máquinas de asedio.'),
  t('arquitectura', 'Arquitectura', 'Oficios', 4, 1050, ['ingenieria'], 'Casas de varios pisos, palacios y murallas mayores.'),
  t('escritura', 'Escritura', 'Saber', 1, 190, [], 'Bibliotecas; el estudio rinde un 50 % más. Habilita leyes y repúblicas.'),
  t('matematicas', 'Matemáticas', 'Saber', 2, 420, ['escritura'], 'El estudio rinde otro 30 %.'),
  t('filosofia', 'Filosofía', 'Saber', 3, 700, ['escritura'], 'Más legitimidad y tolerancia religiosa.'),
  t('imprenta', 'Imprenta', 'Saber', 5, 1900, ['ingenieria', 'filosofia'], 'El estudio se duplica y el saber cruza fronteras.'),
  t('arqueria', 'Arquería', 'Guerra', 0, 90, [], 'Unidades de arqueros.'),
  t('fortificacion', 'Fortificación', 'Guerra', 2, 330, ['construccion'], 'Murallas que detienen a los sitiadores.'),
  t('equitacion', 'Equitación', 'Guerra', 2, 280, ['domesticacion'], 'Caballería, si se capturaron monturas.'),
  t('armada', 'Guerra naval', 'Guerra', 3, 520, ['navegacion', 'metalurgia'], 'Galeras de guerra: combates en el mar, bloqueo de puertos y captura de mercantes.'),
  t('estrategia', 'Estrategia militar', 'Guerra', 3, 560, ['escritura'], 'Más moral y disciplina; retiradas ordenadas.'),
  t('acero', 'Acero', 'Guerra', 4, 980, ['metalurgia', 'ingenieria'], 'Armas de acero y tropas de élite.'),
];
export const TECH_BY_ID: Record<string, TechDef> = Object.fromEntries(TECHS.map((x) => [x.id, x]));
export const hasTech = (k: Kingdom | undefined, id: string): boolean => !!k && k.techs[id] !== undefined;
export const available = (k: Kingdom): TechDef[] => TECHS.filter((x) => k.techs[x.id] === undefined && x.req.every((r) => k.techs[r] !== undefined));
