# Arquitectura

## Idea central

La simulación es una función del estado, el azar sembrado y las órdenes del jugador. No sabe que existe una pantalla.

```
interfaz ──Command──▶ Sim.step() ──▶ State ──(sólo lectura)──▶ render / paneles
                          └──fx, dirty──▶ render (efectos y tiles a repintar)
```

- `State` (`src/sim/state.ts`) es todo lo que se guarda. Los índices de `Sim` (mapas por id, rejillas espaciales, miembros) se reconstruyen.
- Toda intervención es un `Command` serializable que queda en `sim.journal`. Misma semilla y misma bitácora dan la misma historia; lo verifica `tests/determinism.test.ts`.
- `fx` y `dirty` sólo salen de la simulación. Las posiciones suavizadas y las partículas viven en el render.

## Módulos (`src/`)

| Carpeta | Responsabilidad |
|---|---|
| `core` | azar, ruido, calendario |
| `world` | biomas, generación, clima, fuego, vegetación |
| `sim` | estado, bucle de tiempo, órdenes, rejilla espacial, mundo inicial (`genesis`) |
| `entities` | especies, animales, nombres, ciclo de vida |
| `ai` | decisiones de personas y animales, caminos |
| `economy` | edificios, oficios, producción, comercio, expansión |
| `politics` | técnica, reinos, diplomacia, guerra, religión y cultura |
| `divine` | poderes |
| `history` | redacción y crónica por siglos |
| `persistence` | serialización, IndexedDB, archivos |
| `render` | terreno, sprites, capas, cámara |
| `ui` | aplicación, entrada, herramientas, paneles, diálogos |

`ui/app.ts` es el único punto que une simulación, render y persistencia.

## Tiempo

1 tick = 1 día; 10 días por mes, 12 meses, 120 ticks por año. A ×1 corren 6 ticks por segundo (un año en 20 s). La interfaz reparte: hasta 22 ms de simulación por cuadro y después dibuja; si el equipo no alcanza, baja la velocidad real, nunca el resultado.

Un día dura 0,17 s a ×1, así que el ciclo visual de día y noche es ambiental (120 s) y no afecta a la simulación.

## Economía física

Regla: **ningún bien aparece en un depósito si alguien no lo sacó de su fuente y lo llevó.** `tests/economy.test.ts` compara lo que hay arriba con lo que falta abajo.

| Módulo (`economy/`) | Qué resuelve |
|---|---|
| `sources` | qué fuentes conoce cada pueblo, cuál conviene, exploración y campamentos |
| `jobs` | ciclo de cada oficio: ir, trabajar, levantar, acarrear, descargar |
| `storage` | carga personal, suelo, capacidad, pérdidas por fuego, saqueo, agua y podredumbre |
| `planning` | metas, necesidades, precios y consejo mensual de proyectos |
| `labor` | censo, demanda por oficio, reasignación, cupos del jugador y salarios |
| `status` | etapas, crisis y el estado legible de cada persona |
| `buildings`, `settlement`, `trade`, `expansion` | obras, consumo mensual, caravanas y convoyes, fundación |

- Fuentes en capas del mapa: `oreN` (finito), `trees`, `berry`, `fish`, `crop` y `fert` (`world/deposits.ts`). Un yacimiento vacío queda como mina agotada.
- La extracción es 1 a 1. Pericia y herramientas cambian el **tiempo**, nunca la cantidad que sale de la tierra.
- Una tarea es `{k, ph, …}`: `k` dice qué y `ph` en qué fase va. Hambre, sed, sueño, peligro y guerra la interrumpen; lo cargado cae al suelo y otro puede recogerlo. Ninguna tarea dura más de 260 días.
- Un proyecto se abre sólo si el pueblo tiene sus materiales. Si no, lo que falta pasa a ser meta de producción.
- El trabajo diario no cruza el mar. Sin esa regla, un pescador elegía la orilla de enfrente y cada búsqueda de camino recorría 27.000 casillas.
- El relevamiento de fuentes se guarda en el estado (`s.near`, `s.ores`): si se recalculara al cargar, la partida seguiría otro rumbo.

## Rendimiento

- Trabajo escalonado por id: animales cada 3 días, vegetación en 60 franjas, revisiones mensuales y anuales repartidas.
- Vecindad con rejilla de celdas de 8×8; caminos con A* acotado y descarte por regiones conexas.
- El terreno se pinta una vez en un lienzo y sólo se repintan los tiles sucios.
- Medido en Chromium sin GPU, mapa 192×144, año 225 y 1.650 habitantes: 57 cuadros por segundo a ×1, 35 a ×10 y 22 a ×30.
- Valle de prueba, costo de un año simulado: unos 0,2 s con 100 habitantes, 0,4 con 500, 1 con 2.000 y 5 con 10.000. Con 10.000 y sin GPU el navegador dibuja entre 17 y 24 cuadros por segundo a ×1.
- `Sim.advance(ms)` reparte un día entre varios cuadros sin cambiar el resultado (lo verifica `tests/determinism.test.ts`). Guardar o dar una orden completa antes el día a medias.
- El dibujo de personas usa sellos ya pintados y filas en vez de ordenar; con más de 1.500 habitantes dibuja hasta 4 figuras por casilla.

**No** se simulan con menos detalle las zonas fuera de cámara: la historia dependería de dónde se mira y se perdería la reproducibilidad.

## Decisiones

| Decisión | Motivo |
|---|---|
| TypeScript, Vite y Canvas 2D, sin dependencias en ejecución | el cuello de botella es la simulación, no el dibujo |
| Un único HTML | se comparte y se abre sin servidor |
| Interfaz en HTML | texto accesible, selección y móvil sin rehacer controles |
| Sprites definidos en código | arte propio, recoloreable por reino y oficio |
| Tope blando de población (`popCap`, configurable) | mantiene fluido el juego; la natalidad cae al acercarse |
| Archivo de muertos y hechos con límite (9.000 cada uno) | se olvida primero a los anónimos remotos; los ilustres quedan |

## Riesgos conocidos

- `Math.pow` y `Math.exp` pueden diferir en el último bit entre motores. Una semilla es idéntica en un mismo navegador; entre navegadores distintos podría divergir. Las partidas guardadas no dependen de esto.
- La simulación corre en el hilo de la interfaz. El día se reparte entre cuadros, pero guardar con miles de habitantes produce un tirón; un Web Worker lo evitaría y la separación por órdenes ya lo permite.
- `State.version` rechaza partidas de versiones más nuevas; las viejas pasan por `persistence/migrate.ts`. Todo campo nuevo del estado necesita su valor por defecto ahí.

## Agregar contenido

- **Recurso**: entrada en `RES` y `R` (`sim/state.ts`), color en `render/palette.ts` y, si se fabrica, su receta en `RECIPES`.
- **Edificio**: entrada en `BUILDINGS`, puntaje en `planning.ts` y dibujo en `render/sprites.ts`.
- **Especie**: entrada en `entities/species.ts`, sílabas en `entities/names.ts`, colores en `render/sprites.ts`.
- **Técnica**: entrada en `politics/tech.ts` y consultar su id donde tenga efecto.
- **Poder**: entrada en `POWERS` y su caso en `castPower`; la interfaz lo muestra sola.
- **Capa**: entrada en `LAYERS` y su color en `Overlay.update`.
