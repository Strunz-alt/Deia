/** Movimientos del combate individual. Tabla suelta: la usan el motor y el panel de quien juega. */
export type MoveId = 'golpe' | 'fuerte' | 'empujon' | 'finta' | 'bloqueo' | 'esquiva';
export interface MoveDef { id: MoveId; name: string; sta: number; dmg: number; hit: number; /** Días que tarda en salir. */ wind: number; desc: string }
export const MOVES: Record<MoveId, MoveDef> = {
  golpe: { id: 'golpe', name: 'Golpe', sta: 6, dmg: 1, hit: 0, wind: 0, desc: 'Rápido y seguro.' }, fuerte: { id: 'fuerte', name: 'Golpe cargado', sta: 17, dmg: 1.9, hit: -0.06, wind: 3, desc: 'Tarda en salir y se ve venir, pero rompe la guardia, empuja y puede voltear.' },
  empujon: { id: 'empujon', name: 'Empujón', sta: 11, dmg: 0.25, hit: 0.05, wind: 0, desc: 'Aparta al rival, corta su golpe cargado y a veces lo tira al suelo.' }, finta: { id: 'finta', name: 'Finta', sta: 8, dmg: 0, hit: 0, wind: 0, desc: 'Le abre la guardia: tu próximo golpe entra más fácil.' },
  bloqueo: { id: 'bloqueo', name: 'Bloquear', sta: 4, dmg: 0, hit: 0, wind: 0, desc: 'Cinco días en guardia: frena los golpes, mejor con escudo. Si acertás el momento, abrís un contragolpe.' }, esquiva: { id: 'esquiva', name: 'Esquivar', sta: 12, dmg: 0, hit: 0, wind: 0, desc: 'Saltás a un costado: por dos días casi nada te toca, y después podés contragolpear.' },
};
