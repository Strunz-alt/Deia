# Más soldados por ciudad, con una economía que los sostenga

Pedido, tal cual:

En GODSIM (carpeta godsim/) quiero más soldados por ciudad, sostenidos por una economía que rinda más. Tiene que salir de la simulación: nada de tropa gratis ni comida de la nada. Leé antes ARCHITECTURE.md (economía, oficios, militar). Este trabajo prepara el de campañas (varias huestes por reino): no lo repitas.

## Lo que se midió (delta y beta, 192×144, año 120)
- Agricultores: 18 a 19 % de los adultos. Entre toda la comida (campo, pesca, pastoreo y caza), 34 % en beta.
- Sin oficio: 25 % en delta, 3 % en beta.
- Soldados: 7 a 8 %. Son 59 en 22 ciudades (delta) y 39 en 23 (beta).
- Leñadores y mineros juntos: 14 a 16 %. Aventureros: 4 a 7 %.
- Muchas ciudades tienen entre 10 y 30 adultos.

## Pistas (verificalas)
- economy/labor.ts, demand: el cupo de soldado ronda el 14 % en guerra y mucho menos en paz, y después lo recortan la comida (fed) y la plata (means, standingFor). La gente libre no aumenta el cupo.
- En assignJobs, soldado queda casi al final de la lista de reparto.
- La parte que va a comida (share) va de 20 a 76 % según la reserva.
- military/service.ts: milicias y levas por tipo de sociedad.

## 1. Más rendimiento, ganado de a poco
- Subí lo que produce cada trabajador de comida, madera y piedra. Que la mayor parte venga de saberes, herramientas, animales de tiro, riego, molino, experiencia y buena tierra, no de un número fijo para todos.
- Punto de partida: alrededor de 20 % más al comienzo y hasta 60 % más en un pueblo avanzado. Ajustalo midiendo.
- Mejorá también el tiempo perdido: viajes largos al campo, acarreo, esperas y trabajadores sin tarea.
- Una mala cosecha, una sequía o una guerra en los campos se tienen que seguir sintiendo.
- El sobrante no puede ir todo a más nacimientos: tiene que poder sostener gente que no cultiva.

## 2. Que la gente libre pueda ser tropa
- Si hay desocupados sanos, comida y con qué pagarles, el cupo sube. Quien no tiene oficio puede alistarse por sueldo, techo o ambición.
- El cupo depende del tipo de sociedad: un pueblo guerrero puede llegar al 15 % en paz; uno mercantil tiene pocos y paga mercenarios.
- Punto de partida: 8 a 12 % en paz y 15 a 20 % en guerra larga.
- Un ejército grande cuesta: sueldo, comida, armas, cuartel y brazos que faltan. Si no se puede pagar, se achica, se atrasa o se amotina, con los sistemas que ya existen.

## 3. Soldados de carrera y reservistas
- La guarnición es permanente. Además, cada ciudad tiene reservistas: gente con otro oficio, entrenada algunos días por año, con su arma y su unidad.
- En guerra se los llama por tandas. Meta: entre soldados y reservistas, una ciudad puede movilizar del 25 al 35 % de sus adultos sanos por un tiempo corto.
- En la cosecha cuesta más llamarlos. Si la guerra se alarga, bajan la comida y el ánimo.
- Nadie se cuenta dos veces: un reservista movilizado deja su trabajo.

## 4. Ciudades más grandes
- Que fundar una aldea nueva pida más: gente de sobra, comida y un motivo (tierra, recurso, frontera, conflicto).
- Un pueblo diminuto y sin futuro puede ser absorbido por el vecino, con su gente y su memoria.
- No quiero menos variedad: siguen existiendo aldeas, pero cada reino tiene que tener una o dos ciudades fuertes.
- Meta: ciudad mediana de 40 adultos o más en el año 120.

## 5. Que se vea
- Guardias en puertas y muralla, práctica en el patio, relevos y patrullas en los caminos. No veinte soldados quietos sobre la bandera.
- En la ficha de la ciudad: soldados, reservistas, cuántos puede sostener y qué la limita ("falta comida", "falta plata", "falta gente").
- Quien juega puede fijar "poca tropa", "normal" o "mucha", y ver el costo antes de aceptar.

## Metas (mismas semillas, 120 años, antes y después)
- El doble de soldados permanentes por ciudad, o más.
- Una ciudad de 50 adultos sostiene 5 o 6 soldados en paz y puede sacar 12 o más combatientes.
- Sin oficio: menos de 10 % en tiempos normales.
- Los otros oficios no desaparecen, y hay reinos militares y reinos que no.
- No aumentan la hambruna ni las guerras sin fin.
- La población total no cambia más de 15 % sin una razón que me expliques. No subas el tope de población para llegar.
Son señales, no números para forzar.

## Reglas
- Determinismo con sim.rng, partidas viejas que abren, y conservación de comida, oro y armas.
- Respetá cupos fijados a mano, servicio militar, leyes, razas y culturas.
- Medí ms por año antes y después; hasta 5 % más es aceptable.
- Pruebas: rendimiento con y sin mejoras, alistamiento de desocupados, tope por comida y por plata, llamado y regreso de reservistas, nadie contado dos veces, fundación y absorción, guardar y cargar.
- No debilites pruebas para que pasen.

## Orden
1. Medición por ciudad y línea de base.
2. Cupo y alistamiento de desocupados. Medí solo esto, porque puede resolver una parte.
3. Rendimiento.
4. Reservistas.
5. Ciudades más grandes.
6. Lo que se ve y la ficha.
Un commit por etapa, con su tabla. Si una etapa ya cumple las metas, no fuerces la siguiente. En cada una: npm run typecheck, pruebas y npm run build. Al final actualizá ARCHITECTURE.md y ROADMAP.md y decime qué quedó flojo.
