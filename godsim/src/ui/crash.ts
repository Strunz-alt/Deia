import { esc } from './html';

/**
 * Qué hacer cuando algo falla con el juego andando. El bucle nunca se corta: cada parte corre aparte y lo que falle se anota acá.
 * No conoce la página ni la simulación; `ui/app.ts` le pasa las partes y dibuja el cartel.
 */
export type Where = 'simulación' | 'pantalla';
export interface Fault { where: Where; msg: string; stack: string; /** Fecha del mundo. */ date: string; /** Hora del equipo. */ at: number; times: number }
/** `avisar`: es la primera vez. `callar`: ya se avisó. `pausar`: se repite, conviene detener el tiempo. */
export type Verdict = 'avisar' | 'callar' | 'pausar';
const WINDOW = 10_000, LIMIT = 3, KEEP = 20;

export class Guard {
  faults: Fault[] = [];
  /** Un día quedó a medio simular: lo que siga ya no es confiable y no debe pisar una copia buena. */ tainted = false;
  private recent: number[] = []; private stopped = false;
  report(where: Where, e: unknown, date: string, at: number): Verdict {
    const err = e instanceof Error ? e : new Error(String(e)), msg = err.message || err.name, spot = (err.stack ?? '').split('\n').find((l) => /:\d+:\d+/.test(l)) ?? '';
    if (where === 'simulación') this.tainted = true;
    const old = this.faults.find((f) => f.where === where && f.msg === msg && f.stack.includes(spot)); if (old) { old.times++; old.at = at; } else { this.faults.unshift({ where, msg, stack: err.stack ?? '', date, at, times: 1 }); this.faults.length = Math.min(this.faults.length, KEEP); }
    this.recent = [...this.recent.filter((t) => at - t < WINDOW), at];
    if (this.recent.length >= LIMIT && !this.stopped) { this.stopped = true; return 'pausar'; }
    return old ? 'callar' : 'avisar';
  }
  /** Quien juega decidió seguir: se le da otra oportunidad antes de volver a pausar. */
  resume(): void { this.recent = []; this.stopped = false; }
  /** Otro mundo: lo anterior no lo mancha. */
  reset(): void { this.faults = []; this.tainted = false; this.resume(); }
}

/** Corre cada parte por separado: si una falla, las demás siguen. Avisar tampoco puede cortar el bucle. */
export function beat(parts: [Where, () => void][], fail: (w: Where, e: unknown) => void): void {
  for (const [w, f] of parts) try { f(); } catch (e) { try { fail(w, e); } catch (e2) { console.error(e, e2); } }
}

/** El detalle, en texto, para guardarlo o mandarlo. */
export const report = (faults: Fault[], head: string): string => [head, ...faults.map((f) => `\n[${f.where}] ${f.msg}\nFecha del mundo: ${f.date}. Hora: ${new Date(f.at).toISOString()}. Veces: ${f.times}.\n${f.stack}`)].join('\n');

export const crashHtml = (g: Guard, paused: boolean, copy: boolean): string => { const f = g.faults[0]; if (!f) return ''; return `<p><b>${f.where === 'simulación' ? 'Falló un cálculo del mundo' : 'Falló algo de la pantalla'}</b><span>${paused ? 'Como se repite, el tiempo quedó en pausa.' : 'El juego sigue andando.'} ${g.tainted ? 'El guardado automático queda suspendido en este mundo para no pisar la última copia buena.' : 'Tu partida se sigue guardando.'}</span><small>${esc(f.msg)}</small></p>
<nav><button data-act="export">Exportar la partida</button><button data-act="fault-save">Guardar el detalle</button>${g.tainted && copy ? '<button data-act="saves">Volver a una copia</button>' : ''}<button data-act="fault-ok" class="go">${paused ? 'Seguir igual' : 'Entendido'}</button></nav>`; };
