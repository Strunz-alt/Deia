/**
 * Modelos económicos, en funciones puras. Cada una dice de dónde sale, qué supone y qué deja afuera.
 * Las constantes son de calibración: están elegidas para la escala del juego, no estimadas con datos.
 */
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- mercado
/** Elasticidad de la demanda y de la oferta de cada bien, en valor absoluto. El orden es el de `R`. El alimento es lo más rígido; ropa y herramientas se postergan. */
export const ELAST: readonly [number, number][] = [[0.35, 0.55], [0.5, 0.6], [0.5, 0.6], [0.5, 0.4], [0.5, 0.4], [0.6, 0.4], [0.8, 0.7], [0.6, 0.5], [0.7, 0.7], [0.5, 0.4], [0.5, 0.4], [0.5, 0.6], [0.7, 0.7], [0.6, 0.6], [0.7, 0.4], [0.6, 0.5], [0.6, 0.5], [0.9, 0.7], [0.3, 0.7], [0.6, 0.8]];
/**
 * Precio que vacía el mercado, con oferta y demanda de elasticidad constante:
 *   Qd = D·(P/Pb)^−εd,  Qo = S·(P/Pb)^εo  ⇒  P = Pb·(D/S)^(1/(εd+εo)).
 * Pb es el costo de producir (precio natural de los clásicos). Límite: D es lo que el pueblo quiere tener, no una curva observada, y el precio no baja de 0,3 ni sube de `top` veces el costo.
 */
export const clearing = (base: number, want: number, have: number, [ed, eo]: readonly [number, number], top: number): number => base * clamp(((want + 2) / (have + 2)) ** (1 / (ed + eo)), 0.3, top);
/** Parte de la demanda que queda sin atender con un tope por debajo del equilibrio: 1 − Qo/Qd = 1 − (P/P*)^(εd+εo). Un tope por encima no hace nada. */
export const shortfall = (p: number, eq: number, [ed, eo]: readonly [number, number]): number => (p >= eq ? 0 : clamp(1 - (p / eq) ** (ed + eo), 0, 1));

// -------------------------------------------------------------- producción
/** Participación del capital en el campo y en los talleres, y elasticidad de la obra pública. */
export const ALPHA = { field: 0.22, craft: 0.32, pub: 0.08 };
/** Capital normal por trabajador, en grano, y desgaste anual. */
export const KN = { field: 5, craft: 9, pub: 1.2 }, DELTA = { field: 0.08, craft: 0.1, pub: 0.06 };
/** Cobb-Douglas por trabajador, frente a lo normal: (k/kₙ)^α. Rendimientos decrecientes: duplicar el capital no duplica nada. La tierra entra aparte, porque cada campo del mapa tiene su fertilidad. */
export const capitalGain = (k: number, workers: number, normal: number, alpha: number): number => clamp(Math.max(0.02, k / Math.max(1, workers * normal)) ** alpha, 0.6, 1.5);
/**
 * Capital que conviene tener, según el costo de uso (Jorgenson): se invierte hasta que el rendimiento marginal iguala
 * interés + desgaste + riesgo. (kq/kₙ, con kq el capital querido) = (c₀/c)^(1/(1−α)). `cert` es la certeza de conservar lo invertido (instituciones).
 */
export const wantedCapital = (rate: number, delta: number, cert: number, demand: number, alpha: number): number => clamp((0.3 / Math.max(0.05, rate + delta + (1 - cert) * 0.22)) ** (1 / (1 - alpha)) * demand, 0.3, 2.2);
/** Oferta de trabajo: cuando se llevan una parte τ de lo producido, se trabaja (1−τ)^ε. Con ε = 0,2 el efecto es chico, como suele encontrarse, y crece con tasas altas. Se mide contra una carga normal del 10 %. */
export const EFFORT = 0.2;
export const effort = (tau: number): number => (Math.max(0.05, 1 - tau) / 0.9) ** EFFORT;

// ----------------------------------------------------------------- trabajo
/** Curva de salarios (Blanchflower y Oswald): el jornal real baja 1 % cuando la desocupación sube 10 %. Elasticidad −0,1. */
export const NATURAL = 0.1;
export const wageCurve = (un: number): number => (clamp(un, 0.02, 0.6) / NATURAL) ** -0.1;
/** Demanda de trabajo de los talleres: baja con el jornal real frente a lo que rinde cada uno (productividad marginal) y sube con las ventas (demanda efectiva). */
export const hiring = (real: number, product: number, sales: number): number => clamp((product / Math.max(0.3, real)) ** 0.4 * sales, 0.45, 1.25);

// ------------------------------------------------------------------ dinero
/**
 * Ecuación de cambio, M·V = P·Q. Acá P = (M·V)/(k·Q), donde k es la liquidez habitual; el resultado se eleva a la parte
 * de la economía que usa moneda, porque el trueque y los pagos en grano no se enteran. Es un destino, no un hecho del mes.
 */
export const moneyLevel = (coins: number, vel: number, output: number, habit: number, share: number): number => clamp(((coins * vel) / Math.max(1e-6, output * habit)) ** share, 0.5, 8);
/** Huida del dinero: si se espera inflación, cada moneda pasa más rápido de mano (Cagan). */
export const velocity = (expected: number): number => clamp(1 + 1.2 * expected, 0.8, 2.2);

// ----------------------------------------------------------------- Estado
/** Probabilidad de esconder lo que se debe (Allingham y Sandmo): sube con la carga y la mala voluntad, baja con el control. */
export const dodgeOdds = (loyal: number, honest: number, burden: number, control: number, consent: number): number => clamp((0.7 - loyal / 150 - honest / 500 + burden * 0.6) * (1.3 - control) * (1 - consent * 0.35), 0.01, 0.95);
/** Recaudación de una tasa sobre un producto: R = τ·Y·(1−τ)^ε·(1−evasión). De acá sale la curva de Laffer; el máximo es muy alto porque ε es bajo, y pasarlo recauda menos. */
export const revenue = (tau: number, output: number, control: number, loyal = 55): number => tau * output * effort(tau) * (1 - dodgeOdds(loyal, 55, tau, control, 0) * 0.8);
export function bestRate(control: number, loyal = 55): number { let b = 0, bs = 0; for (let t = 0.01; t < 0.99; t += 0.01) { const r = revenue(t, 1, control, loyal); if (r > bs) { bs = r; b = t; } } return Math.round(b * 100) / 100; }
/** Tasa que pide un prestamista: base + inflación esperada (Fisher) + riesgo según deuda, historia y capacidad de cobrar impuestos. */
export const lendRate = (debt: number, rev: number, stain: number, able: number, expected: number): number => 0.05 + Math.max(0, expected) + 0.05 * (debt / Math.max(4, rev)) + 0.14 * stain + 0.08 * (1 - able);
/** Dinámica de la deuda: Δd = (r − g)·d − superávit primario, todo sobre el producto. Si r > g, estabilizarla exige superávit. */
export const debtDrift = (d: number, r: number, g: number, primary: number): number => (r - g) * d - primary;
/** Costo puesto en destino de un bien importado: (precio + viaje)/(1 − arancel). El que vende sólo va si el destino paga más que eso. */
export const landed = (p: number, freight: number, tariff: number): number => (p + freight) / Math.max(0.05, 1 - tariff);
/** Índice de Gini de una lista. */
export function giniOf(l: number[]): number { const v = [...l].sort((a, b) => a - b), n = v.length; let cum = 0, area = 0; for (const x of v) { cum += x; area += cum; } return cum > n * 0.5 ? Math.max(0, 1 - (2 * area) / (cum * n) + 1 / n) : 0; }
