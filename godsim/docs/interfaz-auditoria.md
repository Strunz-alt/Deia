# Interfaz: auditoría y plan

Pedido completo en `docs/pedidos/interfaz.md`. Regla que manda sobre todo lo demás: **misma estética**. Los colores, texturas, marcos, tipografías e íconos salen de `style.css`, `tema.css` e `iconos.json`; lo nuevo reutiliza `.slot`, `.pick`, `.note`, `.menu`, `.rule`, `.x` y el marco de las ventanas.

## Qué había

| Zona | Problema encontrado |
|---|---|
| Mapa | Para saber qué es algo hay que hacer clic, y la ventana tapa el mapa. No hay ninguna información al pasar el cursor. |
| Barra | La bandeja ocupa siempre 217 px de alto (28 % de una pantalla de 768). Se podía plegar tocando la pestaña abierta, pero nada lo decía. |
| Barra | Casi doscientas herramientas en once pestañas ordenadas por cómo está hecho el programa: la guerra está en Reinos, armar gente en Personas, las murallas en Construir. |
| Barra | Sin buscador, favoritas, recientes, orden propio ni teclas asignables. |
| Poderes | Una bomba atómica se dispara con un solo clic, igual que una lluvia. |
| Poderes | El motivo por el que algo no se puede aparece recién después de intentarlo. Los pinceles de terreno sólo muestran un círculo. |
| Poderes | No hay forma de volver a la herramienta anterior. |
| Ventanas | Una sola, centrada, de 980 px: tapa el mapa entero en una portátil. No se puede fijar, achicar ni mover. |
| Ventanas | Tocar cualquier enlace mueve el mapa aunque sólo se quiera leer. |
| Ventanas | Volver recuerda la ficha, pero no la pestaña ni la altura en que se estaba. |
| Ventanas | Ciudades y reinos abren en Instituciones y no en el resumen. |
| Capas | No hay leyendas. Faltan una capa económica y una militar. Tocar la capa encendida no la apaga. |
| Búsqueda | Sólo dentro del panel Gente. No se puede buscar una ciudad, un reino ni un poder. |
| Avisos | Tocar una noticia lleva a la noticia; para llegar a la ciudad hace falta otro clic. Diplomacia está mezclada con Política. La importancia se distingue casi sólo por el tamaño. |
| Cifras de arriba | Informan pero no llevan a ningún lado. |
| Ajustes | Nada de tamaño, posición de paneles, teclas ni cantidad de información. Los que hay no se recuerdan entre sesiones. |

## Plan

1. `ui/prefs.ts`: preferencias de quien juega. Se guardan en el navegador, nunca en la partida.
2. `ui/catalog.ts`: las categorías pedidas, como datos. Agregar una herramienta es sumarla a una lista; una prueba exige que todas estén.
3. `ui/glance.ts` + `ui/hover.ts`: ficha al pasar el cursor. El primero sólo lee la simulación y arma los datos; el segundo decide cuándo y dónde se muestran.
4. `ui/bar.ts`: categorías, subcategorías, A mano (favoritas y recientes), orden propio, plegado.
5. `ui/find.ts`: un buscador para poderes, ventanas, capas, ciudades, reinos y personas.
6. `ui/aim.ts`: qué va a pasar si toco acá: vista previa, destinos válidos, motivo y daño.
7. Ventanas: a un lado por defecto, mover, achicar, fijar, y volver al punto exacto.
8. Capas con leyenda, más Economía y Guarniciones.
9. Avisos con enlace directo, sin repeticiones y con Diplomacia aparte.
10. Modos Básico, Avanzado y Administración; panel Comparar; tamaño de la interfaz y teclas propias.
