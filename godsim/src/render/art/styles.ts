/** Arquitectura de cada cosmovisión: materiales, colores y forma de cubrir. Sin cultura rige el modo de cada especie. */
export type Kind = 'liso' | 'tabla' | 'piedra' | 'sillar' | 'ladrillo' | 'tronco';
export type Mat = 'paja' | 'teja' | 'tablilla' | 'pizarra';
/** `plano` azotea con parapeto; `almenado` azotea de adobe escalonado; `alero` tejado curvo de puntas levantadas; `cupula` azotea con cúpula; `templo` frontón bajo; `choza` paja alta; `talud` cuerpo en gradas; `tejado` dos aguas. */
export type Form = 'plano' | 'almenado' | 'alero' | 'cupula' | 'templo' | 'choza' | 'talud' | 'tejado'
  | 'arbol' | 'cueva' | 'colmena' | 'coral' | 'nido' | 'cripta' | 'hongo' | 'carpa' | 'megalito' | 'madriguera' | 'chatarra';
export interface Style { wall: string; kind: Kind; beam: string; /** Vigas a la vista. */ half?: boolean; roof: string; mat: Mat; form: Form; /** Color de cenefas y remates. */ trim: string }
export const STYLES: Record<string, Style> = {
  mesopotamia: { wall: '#d3a873', kind: 'ladrillo', beam: '#8a5a34', roof: '#b9864f', mat: 'paja', form: 'almenado', trim: '#3f78a8' },
  egipto: { wall: '#ecd6a2', kind: 'sillar', beam: '#a8763e', roof: '#d9b877', mat: 'paja', form: 'plano', trim: '#c4553a' },
  atenas: { wall: '#f4eee0', kind: 'liso', beam: '#4f7fa8', roof: '#c9683f', mat: 'teja', form: 'templo', trim: '#3f76b0' },
  esparta: { wall: '#cdb994', kind: 'piedra', beam: '#5f3a2a', roof: '#9c3f34', mat: 'teja', form: 'templo', trim: '#8f2a2a' },
  roma: { wall: '#e9cfa4', kind: 'ladrillo', beam: '#8a4a34', roof: '#cc5b36', mat: 'teja', form: 'templo', trim: '#a8323a' },
  india: { wall: '#e8b27c', kind: 'sillar', beam: '#a04a34', roof: '#e0d2b4', mat: 'pizarra', form: 'cupula', trim: '#c8486a' },
  china: { wall: '#e9dcc4', kind: 'liso', beam: '#b23a30', half: true, roof: '#4f7f6a', mat: 'teja', form: 'alero', trim: '#d8a838' },
  hebrea: { wall: '#e6d3ab', kind: 'piedra', beam: '#7a5a3a', roof: '#d8c08c', mat: 'paja', form: 'plano', trim: '#4a6fb0' },
  persia: { wall: '#dcb988', kind: 'ladrillo', beam: '#8a5a3a', roof: '#3f9a9c', mat: 'pizarra', form: 'cupula', trim: '#2f86a4' },
  germania: { wall: '#96683f', kind: 'tronco', beam: '#5b3a24', half: true, roof: '#b0914c', mat: 'paja', form: 'choza', trim: '#7a2f2a' },
  mexica: { wall: '#e2d4bc', kind: 'liso', beam: '#8a3a30', roof: '#c2553f', mat: 'paja', form: 'talud', trim: '#2f9484' },
  andina: { wall: '#a99f92', kind: 'piedra', beam: '#6b523a', roof: '#c2a04e', mat: 'paja', form: 'choza', trim: '#c8443a' },
  japon: { wall: '#f3ecdc', kind: 'liso', beam: '#4d3a32', half: true, roof: '#4c5a72', mat: 'pizarra', form: 'alero', trim: '#c23f34' },
  otomana: { wall: '#e8dcc6', kind: 'sillar', beam: '#8a5f48', roof: '#7c93a4', mat: 'pizarra', form: 'cupula', trim: '#2f8a7c' },
};
