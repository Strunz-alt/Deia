# Fe y narrador: diseño

El pedido completo está en `fe.md`. Acá va lo mínimo para construirlo: datos, archivos y riesgos.

## Qué se reutiliza

- **Hechos**: todo sigue en `st.events`. Un acto divino es un renglón aparte que apunta a su hecho (`ev`); la ficha del hecho lo lee.
- **Credos**: `Religion` y `foundReligion`. Uno me tiene como dios si alguno de sus `gods` lleva `me`. No hay una lista paralela.
- **Recuerdos**: `remember(…, 'milagro' | 'desastre')`. La fe personal es un campo chico en `Person`.
- **Metas, casas, guerras, reclamos, criaturas**: el narrador los lee; no guarda copias de su estado.
- **Resúmenes**: `digest()`. **Seguimiento**: `follow` de `ui/app.ts`.

## Datos nuevos

| Dónde | Qué | Límite |
|---|---|---|
| `State.god` | nombre, actos y hasta qué hecho se interpretó | 160 actos |
| `Act` | qué, si fue mío, cuándo, dónde, a quién tocó, cuántos lo vieron, su hecho y lecturas | 6 lecturas |
| `Reading` | pueblo, credo, a quién se lo atribuyen (vos, otro dios, alguien, nadie), tono, motivo, cuántos | |
| `Person.awe` | fe, amor, temor, de dónde salió, bocas por las que pasó | uno por persona |
| `Religion.gods[].me`, `Religion.view` | que soy yo, y cómo me entendieron | |
| `State.tales` | historias elegidas, fijadas, terminadas y descartadas | 4 abiertas, 40 cerradas, 24 capítulos |

Etapas siguientes: `god.pleas` (3 con decisión), `god.rites`, `god.prophets`, `god.goals`.

La versión pasa a 31 con la fe y a 32 con el narrador. Las partidas viejas reciben nombre divino sacado de la semilla y ninguna fe anotada.

## Archivos

| Etapa | Nuevos | Tocados |
|---|---|---|
| 1 | `faith/deeds.ts` (registro), `faith/read.ts` (interpretación), `faith/awe.ts` (fe de cada persona y sumas), `faith/creeds.ts` (profetas, cismas, ritos y nombre), `ui/faith.ts` | `sim/commands`, `politics/beliefs`, `politics/diplomacy`, `law/reform`, `ui/news`, `ui/dialogs` |
| 2 | `tales/people.ts` y `tales/world.ts` (los ocho tipos), `tales/tell.ts` (redacción), `tales/index.ts` (elegir, seguir, cerrar), `tales/recap.ts`, `ui/tales.ts` | `sim/sim`, `ui/app`, `ui/panels` |
| 3 | `faith/pleas.ts` | bandeja en `ui/app` |
| 4 | `faith/prophets.ts`, `faith/rites.ts` | |
| 5 | `faith/hecatomb.ts` | `sim/cases` |
| 6 | `ui/director.ts` | `render/camera` |
| 7 | `faith/cost.ts`, `faith/aims.ts` | `ui/tools`, `ui/dialogs` |

## Decisiones

- **Qué es un acto.** Todo lo que alguien podría ver: poderes, terreno, gente, criaturas, objetos que aparecen. Editar una ficha, imponer una ley o firmar un tratado no tiene testigos: no es un acto y no da fe. Las pinceladas seguidas en el mismo lugar cuentan como uno.
- **Atribución.** Cada pueblo con testigos elige una lectura entre cuatro, con pesos según su credo, su religiosidad, su cultura, sus enemigos y lo claro que fue el prodigio. El motivo que inventan sale de un problema real del pueblo. Lo natural pasa por el mismo camino, así que pueden cargármelo.
- **Total.** Nunca se guarda: se suma cada vez.
- **Narrador.** Corre una vez por mes dentro de la simulación, para que saltar a ×30 no pierda capítulos, pero sólo escribe `st.tales`, no usa `sim.rng` y nada lo lee. Una prueba compara el mundo con y sin él.

## Riesgos

- **Historias que cambian de rumbo.** Interpretar lo que hace quien juega usa `sim.rng`. Lo natural, mientras nadie crea en vos, se redacta con `mix()`: un mundo que no tocaste sigue siendo idéntico al de antes, comprobado con la misma semilla a 60 años.
- **Costo.** Interpretar se hace por hecho y la fe se mueve una vez por año y pueblo. Se mide antes y después.
- **Fe que explota o se apaga.** Hay que mirar 100 años con y sin intervención.
- **Texto repetido.** Los capítulos salen de hechos ya redactados; se descarta el que repite la misma frase.
- **Tamaño de partida.** Límites de la tabla.
