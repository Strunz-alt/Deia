/**
 * Estado económico de pueblos y reinos. Sólo datos: las fórmulas están en models.ts y las cuentas en accounts.ts.
 * Todo valor está en medidas de grano salvo donde se diga otra cosa. Las sumas «del último año» son móviles.
 */
export interface TownEcon {
  /** Capital del campo, de los talleres y obra pública. −1 hasta la primera medición. */ kf: number; kt: number; pub: number;
  /** Quiénes pusieron el capital privado y cuánto. */ own: [number, number][];
  /** Precio que igualaría oferta y demanda, y parte de la demanda que queda sin atender por un tope legal, 0-1. */ eq: number[]; gap: number[];
  /** Jornal nominal, 1 es el de siempre; empleo que ofrecen los talleres, 1 es normal; desocupación, 0-1. */ nom: number; hire: number; un: number;
  /** Cuánto encarece o abarata el trabajo la ley de jornales, 1 es nada. */ push: number;
  /** Rendimiento por jornada en campo, talleres y resto (incluye capital, obra pública y ganas de trabajar), y esa última parte sola. */ eff: [number, number, number]; will: number;
  /** Último año: cosecha que no pasó por la despensa común, jornales, inversión, renta del capital, ventas y compras a otros reinos. */ priv: number; pay: number; inv: number; rent: number; x: number; m: number;
  /** Producto real del año (a precios fijos) y a precios de hoy, y su reparto por sector. */ y: number; yn: number; sec: number[]; gini: number;
  /** Fotos trimestrales: tick y las series de TOWN_SERIES. Fotos semestrales de precios: tick y un precio por bien. */ hist: number[][]; ph: number[][];
}
export interface Bond { /** Acreedor: persona si es positivo, reino si es negativo. */ from: number; /** Capital que falta devolver. */ sum: number; rate: number; t: number; /** Meses que faltan. */ left: number; /** Nivel de precios al emitir: la deuda está en moneda y la inflación la licúa. */ p0: number }
export interface RealmEcon {
  /** Metal bajo mezclado en la moneda, en monedas. */ base: number; /** Monedas en circulación (sin el tesoro). */ coin: number; /** Liquidez habitual: monedas por unidad de producto. 0 sin medir. */ k0: number;
  /** Velocidad, inflación anual, la que la gente espera y nivel de precios al que tiende. */ vel: number; pi: number; exp: number; goal: number;
  bonds: Bond[]; /** Recuerdo de impagos, 0-1; meses de pagos salteados; veces que no pagó; lo que pagó de intereses en el año. */ stain: number; missed: number; fails: number; cost: number;
  /** Recargo de arancel contra cada reino, por represalia. */ tar: Record<number, number>; /** Comercio del último año con cada reino: vendido y comprado. */ flow: Record<number, [number, number]>;
  /** Capacidad del Estado, 0-1, y sus partes. */ able: number; parts: Record<string, number>;
  y: number; un: number; grow: number; /** Fin de la recesión en curso, 0 si no hay. */ slump: number; hist: number[][]; /** Qué movió la economía y con qué cuentas. */ log: { t: number; s: string }[]; /** Exportaciones premiadas en el año. */ prize: number;
}
/** Series trimestrales. El orden es el del arreglo guardado, después del tick. */
export const TOWN_SERIES = ['pc', 'un', 'wage', 'price', 'cap', 'spend'] as const;
export const REALM_SERIES = ['y', 'pc', 'un', 'price', 'pi', 'wage', 'debt', 'rev', 'out', 'x', 'm', 'gini', 'able', 'coin', 'vel', 'cap', 'will', 'fine', 'pop'] as const;
export type RealmKey = (typeof REALM_SERIES)[number];
export const blankTown = (nres: number): TownEcon => ({ kf: -1, kt: -1, pub: -1, own: [], eq: [], gap: new Array<number>(nres).fill(0), nom: 1, hire: 1, un: 0.1, push: 1, eff: [1, 1, 1], will: 1, priv: 0, pay: 0, inv: 0, rent: 0, x: 0, m: 0, y: 0, yn: 0, sec: [], gini: 0, hist: [], ph: [] });
export const blankRealm = (): RealmEcon => ({ base: 0, coin: 0, k0: 0, vel: 1, pi: 0, exp: 0, goal: 1, bonds: [], stain: 0, missed: 0, fails: 0, cost: 0, tar: {}, flow: {}, able: 0.5, parts: {}, y: 0, un: 0.1, grow: 0, slump: 0, hist: [], log: [], prize: 0 });
