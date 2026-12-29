# Pedido: animaciones (textual)

En GODSIM (carpeta godsim/) las animaciones se ven mal, sobre todo a ×0,5: la gente avanza a tirones, frena en cada casilla, patina y parece un muñeco. Quiero que a ×0,5 y ×1 caminar, trabajar y pelear se vea fluido y natural. Leé antes "Dibujo y animación" y "Rendimiento" en ARCHITECTURE.md.

## Diagnóstico (salió de leer el código; verificalo midiendo)
A ×0,5 pasan 3 días por segundo: cada día dura 333 ms.

1. Tirones. En render/renderer.ts, ease() acerca la figura a su casilla con una exponencial (k = 1 - exp(-dt * max(7, …))). Arranca a toda velocidad y frena: a ×0,5, al terminar el día va a un 10 % de la velocidad inicial. A ×1 se nota menos porque el paso siguiente llega antes.
2. Paradas falsas. Muchas casillas cuestan más de un día. En una medición de un año, más de la mitad de los pasos llegó 2 o más días después del anterior (algunas son paradas reales). La figura llega, q.go baja a 0, la fase vuelve a cero y arranca de nuevo.
3. Patinaje. La fase de las piernas avanza a ritmo fijo (10,5 por segundo; 15 al correr), sin importar cuánto se mueve la figura. A ×0,5 recorre la mitad de terreno con la misma cantidad de pasos.
4. Pocos cuadros. cuerpo_*, ropa_* y animal_* tienen 3 (quieto y dos pasos); mito_*, 2. Lo demás se disimula con saltos, aplastamiento e inclinación, que de cerca y lento quedan de goma.
5. Gestos de trabajo. step = floor(now / 170): cuatro tiempos fijos, con herramientas que saltan de arriba a abajo sin recorrido, iguales a cualquier velocidad.
6. Amontonamiento. Hay hasta unas 20 personas en una misma casilla y quedan apiladas, sobre todo guardias y soldados alrededor de la bandera.

Antes de cambiar nada: armá una herramienta de medición y guardá un antes. Grabá clips de 5 segundos a ×0,5, ×1 y ×5 con la misma semilla, los mismos personajes y la cámara cerca. Medí por figura la velocidad cuadro a cuadro (variación dentro de un tramo recto), las paradas falsas y la distancia recorrida por ciclo de piernas.

## Etapa 1: movimiento continuo (lo más importante)
- Interpolá con el tiempo real del día: el dibujo tiene que conocer la fracción del día en curso (hoy draw recibe rate, pero no acc). Usá posición anterior y actual a velocidad constante, no una persecución exponencial.
- Cuando un paso lleva varios días, la figura tiene que avanzar todo ese tiempo. Podés leer p.path, p.pi, p.mp y el costo de la casilla para saber cuánto le falta. Sólo leer.
- Sim.advance reparte un día entre varios cuadros: tomá las posiciones cuando el día está completo, para no mezclar gente que ya se movió con gente que no.
- Se acepta un retraso visual de hasta un día.
- Redondeá las esquinas: que un cambio de dirección no sea un quiebre. Acelerar y frenar suavemente, sólo al empezar y al terminar el viaje.
- Si el camino se corta, cambia o lo bloquean, la figura corrige sin saltar ni volver a los tirones. Un traslado real (nacer, un poder, subir a un barco) no se interpola.
- Que no atraviese agua, murallas ni edificios al cortar una esquina.
- Pausa: todo queda congelado en su lugar y al seguir no hay salto. Lo mismo al cambiar de velocidad.
- Aplicalo a personas, animales, criaturas, barcos, máquinas y ejércitos. Los soldados mantienen la formación y no "nadan" hacia su lugar.
- Lo que va con la figura (arma, carga, montura, sombra, estrella, nombre, cámara que sigue) usa exactamente la misma posición.

## Etapa 2: pasos que pisan el suelo
- La fase de caminar depende de la distancia recorrida en pantalla, no del reloj. El largo del paso depende del tamaño y la especie.
- Si no se mueve, no camina. Si se mueve, no queda con los pies quietos.
- Bajá el salto vertical y el aplastamiento al caminar: un balanceo leve, de un píxel de arte. Saltos sólo para chicos, festejos y criaturas que saltan.
- Correr tiene que distinguirse por paso largo e inclinación.
- Giros: que no cambie de lado varias veces por segundo cuando el camino zigzaguea.

## Etapa 3: más cuadros
- Caminata de 6 cuadros para humanos, elfos, enanos y orcos: contacto, bajada, paso, y lo mismo con la otra pierna, con los brazos en contrafase. Más reposo de 2 o 3 cuadros, con respiración y algún gesto suelto.
- Cuerpo y ropa están en archivos separados: tienen que calzar en todos los cuadros.
- Las especies dibujadas por código (render/art/bodies.ts y people.ts) reciben el mismo ciclo según sus patas: cuatro patas, alas, cola de pez, flotar.
- Animales: 4 a 6 cuadros, con marcha propia al menos para caballo, vaca, oveja, lobo y ave. Criaturas: 4 como mínimo en las más vistas.
- Mismo estilo, paleta, contorno y escala. Lo nuevo va en art/sprites con su nombre y pasa por scripts/atlas.py. Si falta un cuadro, se usa el anterior: nada se rompe.
- No dupliques código para tres y seis cuadros: la cantidad sale de la hoja.
- Empezá por el humano (hombre, mujer, niñez) con la ropa de agricultor y de soldado. Mostrámelo y esperá mi visto bueno antes de hacer el resto.

## Etapa 4: trabajo y combate
- Cada gesto en tres momentos: preparación, golpe rápido, recuperación. Con recorrido entre ellos, no dos poses que se alternan.
- La herramienta gira desde la mano. Astillas, chispas o tierra salen justo en el golpe.
- Empezá por: talar, picar, cosechar, martillar, cargar y descargar, pescar.
- Ritmo propio por persona, para que diez leñadores no golpeen a la vez.
- Combate: anticipación, impacto y retroceso. El destello y la caída, en el momento del impacto. Flechas con arco, a velocidad creíble.
- A ×0,5 y ×1 los gestos van a ritmo natural. A ×5 o más, se simplifican.

## Etapa 5: que no se apilen
- Sólo en el dibujo: repartí a los que comparten casilla en lugares estables alrededor del centro, sin salirse a agua, muro o edificio.
- Nadie cambia de lugar cada día: la separación tiene que ser estable y moverse suave.
- Los guardias alrededor de la bandera quedan en semicírculo o en puestos, no uno encima del otro.
- Si son demasiados, mostrá un grupo legible y mantené la posibilidad de elegir a cada uno.
- El clic y el toque tienen que caer sobre lo que se ve.

## Etapa 6: según la velocidad
- ×0,5 a ×2: animación completa.
- ×5 y ×10: movimiento continuo y piernas, sin gestos finos.
- ×30: sin parpadeos; mejor deslizarse que mover las piernas a una velocidad imposible.
- El ambiente (agua, humo, fuego, banderas, árboles) va a ritmo real, suave, y se detiene con la pausa donde hoy ya lo hace.

## Metas medibles, a ×0,5 y ×1
- En línea recta y terreno parejo, la velocidad en pantalla varía menos de un 10 % entre cuadros, fuera del arranque y la llegada.
- Cero paradas falsas mientras el viaje sigue.
- El pie apoyado se desliza menos de 1 píxel de arte.
- Ningún salto mayor a media casilla en un cuadro, salvo traslados reales.
- Cambiar de velocidad o pausar no mueve a nadie de golpe.

## Reglas
- La simulación no cambia: ni posiciones, ni tiempos, ni combates. Misma semilla y mismas órdenes = mismo mundo, byte por byte. No agregues campos al estado guardado.
- Usá tiempo real (dt), no cantidad de cuadros: igual a 30, 60 y 144 por segundo.
- Rendimiento: el costo por cuadro no sube más de 10 % con 1.500 habitantes. El modo liviano y "reducir movimiento" siguen funcionando. No crees objetos por figura en cada cuadro.
- El archivo final no debería crecer más de 400 KB. Si hace falta más, avisame antes.
- Los píxeles no tienen que temblar al moverse: revisá el redondeo a píxel físico con la cámara quieta, siguiendo a alguien y a distintos aumentos.
- Pruebas para la interpolación, separada en un archivo sin lienzo: día completo, paso de varios días, giro, bloqueo, traslado, pausa, cambio de velocidad y 30 contra 144 cuadros por segundo.

## Cómo trabajar
Un commit por etapa. Primero 1 y 2, y pará: con eso debería arreglarse la mayor parte, y quiero probarlo antes de dibujar cuadros nuevos.
En cada etapa corré npm run typecheck, las pruebas y npm run build, y abrí el juego. No me digas que quedó bien por una captura quieta: grabá un clip o una tira de 16 cuadros seguidos del mismo personaje, miralo y mostrame antes y después a ×0,5.
Al final, actualizá ARCHITECTURE.md y ROADMAP.md y decime qué quedó flojo.
