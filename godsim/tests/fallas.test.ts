import { describe, expect, it } from 'vitest';
import { Guard, beat, crashHtml, report, type Where } from '../src/ui/crash';
import { legalCase } from '../src/sim/cases';

describe('algo falla con el juego andando', () => {
  it('si una parte falla, las demás corren igual y el bucle sigue', () => {
    const ran: string[] = [], bad: Where[] = []; for (let i = 0; i < 3; i++) beat([['simulación', () => { throw new Error('x'); }], ['pantalla', () => ran.push('dibujo')]], (w) => bad.push(w));
    expect(ran.length).toBe(3); expect(bad).toEqual(['simulación', 'simulación', 'simulación']);
    expect(() => beat([['pantalla', () => { throw new Error('x'); }]], () => { throw new Error('el aviso también falla'); })).not.toThrow();
  });
  it('avisa una vez, calla la segunda y pausa cuando se repite', () => {
    const g = new Guard(), e = new Error('se rompió'); expect(g.report('pantalla', e, 'día 1', 0)).toBe('avisar'); expect(g.report('pantalla', e, 'día 1', 100)).toBe('callar'); expect(g.report('pantalla', e, 'día 1', 200)).toBe('pausar');
    for (let i = 0; i < 50; i++) expect(g.report('pantalla', e, 'día 1', 300 + i)).toBe('callar'); expect(g.faults.length).toBe(1); expect(g.faults[0].times).toBe(53);
    g.resume(); expect([1, 2, 3].map((i) => g.report('pantalla', e, 'día 2', 20_000 + i))).toEqual(['callar', 'callar', 'pausar']);
  });
  it('sólo una falla de la simulación suspende el guardado automático', () => {
    const g = new Guard(); g.report('pantalla', new Error('a'), '', 0); expect(g.tainted).toBe(false); g.report('simulación', new Error('b'), '', 0); expect(g.tainted).toBe(true); expect(crashHtml(g, false, true)).toContain('Exportar la partida'); expect(report(g.faults, 'GODSIM')).toContain('[simulación] b'); g.reset(); expect(g.tainted).toBe(false);
  });
  it('una orden que falla no se lleva las que venían detrás', () => {
    const sim = legalCase('antiguo', 3), n = sim.st.name; sim.send({ get k(): never { throw new Error('orden rota'); } } as never); sim.send({ k: 'dios', v: 'Segunda' });
    expect(() => sim.flush()).toThrow('orden rota'); sim.flush(); expect(sim.st.god.name).toBe('Segunda'); expect(sim.st.name).toBe(n); sim.step();
  });
});
