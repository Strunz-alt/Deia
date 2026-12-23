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

## Rendimiento

- Trabajo escalonado por id: animales cada 3 días, vegetación en 60 franjas, revisiones mensuales y anuales repartidas.
- Vecindad con rejilla de celdas de 8×8; caminos con A* acotado y descarte por regiones conexas.
- El terreno se pinta una vez en un lienzo y sólo se repintan los tiles sucios.
- Medido en Chromium sin GPU, mapa 192×144, año 225 y 1.650 habitantes: 60 cuadros por segundo a ×1 y ×10, 30 a ×30.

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
- La simulación corre en el hilo de la interfaz. Con más de ~3.000 habitantes convendría un Web Worker; la separación por órdenes ya lo permite.
- `State.version` rechaza partidas de versiones más nuevas. Todavía no hay migraciones porque existe una sola versión.

## Agregar contenido

- **Especie**: entrada en `entities/species.ts`, sílabas en `entities/names.ts`, colores en `render/sprites.ts`.
- **Técnica**: entrada en `politics/tech.ts` y consultar su id donde tenga efecto.
- **Poder**: entrada en `POWERS` y su caso en `castPower`; la interfaz lo muestra sola.
- **Capa**: entrada en `LAYERS` y su color en `Overlay.update`.
