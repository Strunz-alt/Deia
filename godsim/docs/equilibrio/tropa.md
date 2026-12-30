# Tropa por ciudad: mediciones

Se corren cuatro semillas en mapas de 192×144 durante 120 años con `npm run tropa -- semilla salida.json`, y se comparan con `npm run tropa -- --tabla título=a.json,b.json`. Los porcentajes son promedios de los últimos veinte años, mes por medio, y no del último día: una guerra o una cosecha cambian mucho una foto suelta. «Movilizables» y «ciudades» son del último día.

El azar pesa: una sola semilla puede moverse mucho por una guerra o un dragón. Vale mirar el total.

## Línea de base

| | delta | beta | alfa | gamma | total |
|---|---|---|---|---|---|
| Soldados por ciudad | 2,9 | 1,7 | 0,9 | 4,3 | 2,6 |
| Soldados, de los adultos | 8,1 % | 8,8 % | 4,9 % | 12,4 % | 9,5 % |
| En paz | 8,1 % | 9,2 % | 4,4 % | 10,9 % | 8,3 % |
| En guerra | — | 8,5 % | 6,7 % | 13,9 % | 11,9 % |
| Guardias | 4,3 % | 4,6 % | 3,0 % | 3,7 % | 3,8 % |
| Ciudad de 40 a 60 adultos: soldados en paz | 0,7 | 1,3 | 1,2 | 5,1 | 4,1 |
| Movilizables, de los aptos (al final) | 40,0 % | 29,9 % | 30,6 % | 39,7 % | 36,6 % |
| Sin oficio, contando ancianos | 19,4 % | 3,2 % | 10,4 % | 7,4 % | 10,0 % |
| Desocupados sanos | 19,1 % | 2,4 % | 9,0 % | 4,1 % | 8,1 % |
| Ancianos | 0,8 % | 1,2 % | 2,6 % | 6,2 % | 3,7 % |
| Agricultores | 20,0 % | 18,3 % | 15,5 % | 15,0 % | 16,6 % |
| Toda la comida | 29,7 % | 35,0 % | 30,6 % | 25,5 % | 28,6 % |
| Leña y minería | 14,8 % | 16,4 % | 20,9 % | 16,9 % | 17,2 % |
| Talleres y obra | 6,0 % | 13,2 % | 11,2 % | 10,9 % | 10,2 % |
| Saber, culto, comercio y gobierno | 13,8 % | 12,7 % | 13,0 % | 14,9 % | 14,0 % |
| Aventureros | 4,0 % | 6,2 % | 6,1 % | 8,3 % | 6,7 % |
| Tiempo de quien cultiva: labor, viaje, otra cosa, nada | 27 / 47 / 19 / 7 | 19 / 44 / 28 / 9 | 23 / 49 / 20 / 7 | 19 / 44 / 23 / 14 | 22 / 46 / 22 / 10 |
| Años de comida guardada | 1,9 | 0,8 | 2,7 | 3,0 | 2,3 |
| Adultos en la ciudad mediana | 22,5 | 18,0 | 18,1 | 36,2 | 23,7 |
| Adultos en la mayor de cada reino | 36,5 | 24,2 | 19,7 | 45,3 | 31,0 |
| Ciudades al final | 20,0 | 23,0 | 40,0 | 43,0 | 31,5 |
| Población final | 1855 | 1024 | 1919 | 2018 | 1704 |
| Muertes por hambre, de todas | 7,4 % | 19,9 % | 19,0 % | 19,4 % | 17,2 % |
| Guerras y años que duran | 5,0 y 3,5 | 40,0 y 3,1 | 13,0 y 3,1 | 18,0 y 3,1 | 19,0 y 3,1 |
| Milisegundos por año | 1008 | 1055 | 957 | 1946 | 1241 |


Lo que muestra:

- Hay dos problemas distintos. En las ciudades grandes de elfos sobra gente (de 26 a 55 adultos sin tarea por ciudad en delta) y falta pan a la vez: el campo no abre surcos para esas manos. En las aldeas de humanos y orcos no sobra nadie.
- Quien cultiva pasa 22 % del tiempo trabajando y 46 % caminando.
- El cupo de paz es de 3,5 a 9 % y no sube aunque haya desocupados; con pocos adultos, redondear para abajo deja a la aldea en cero.
- La mitad de los pueblos tiene 24 adultos o menos.

## Etapa 2: cupo y alistamiento de desocupados

| | base | etapa 2 |
|---|---|---|
| Soldados por ciudad | 2,6 | 3,0 |
| Soldados, de los adultos | 9,5 % | 12,5 % |
| En paz | 8,3 % | 11,9 % |
| En guerra | 11,9 % | 13,6 % |
| Guardias | 3,8 % | 4,7 % |
| Ciudad de 40 a 60 adultos: soldados en paz | 4,1 | 4,5 |
| Movilizables, de los aptos (al final) | 36,6 % | 40,8 % |
| Sin oficio, contando ancianos | 10,0 % | 8,1 % |
| Desocupados sanos | 8,1 % | 7,1 % |
| Ancianos | 3,7 % | 1,8 % |
| Agricultores | 16,6 % | 18,0 % |
| Toda la comida | 28,6 % | 30,2 % |
| Leña y minería | 17,2 % | 16,5 % |
| Talleres y obra | 10,2 % | 10,0 % |
| Saber, culto, comercio y gobierno | 14,0 % | 12,6 % |
| Aventureros | 6,7 % | 5,4 % |
| Tiempo de quien cultiva: labor, viaje, otra cosa, nada | 22 / 46 / 22 / 10 | 22 / 46 / 22 / 10 |
| Años de comida guardada | 2,3 | 1,6 |
| Adultos en la ciudad mediana | 23,7 | 21,6 |
| Adultos en la mayor de cada reino | 31,0 | 38,9 |
| Ciudades al final | 31,5 | 31,5 |
| Población final | 1704 | 1532 |
| Muertes por hambre, de todas | 17,2 % | 13,7 % |
| Guerras y años que duran | 19,0 y 3,1 | 14,3 y 3,2 |
| Milisegundos por año | 1241 | 1239 |


El cupo sale ahora de `src/military/muster.ts`. En paz se pasa de 8,3 a 11,9 % de los adultos y en guerra de 11,9 a 13,6. Los soldados por ciudad suben poco (2,6 a 3,0) porque las ciudades siguen siendo chicas. El primer intento no movió nada: el recorte por plata se activaba con menos de cinco meses de reserva, y casi ningún reino tiene tanto. Ahora recorta con menos de dos, o si la tropa lleva meses sin cobrar.

## Etapa 3: rendimiento

| | base | etapa 2 | etapa 3 |
|---|---|---|---|
| Soldados por ciudad | 2,6 | 3,0 | 4,2 |
| Soldados, de los adultos | 9,5 % | 12,5 % | 12,3 % |
| En paz | 8,3 % | 11,9 % | 11,3 % |
| En guerra | 11,9 % | 13,6 % | 16,2 % |
| Guardias | 3,8 % | 4,7 % | 3,8 % |
| Ciudad de 40 a 60 adultos: soldados en paz | 4,1 | 4,5 | 5,4 |
| Movilizables, de los aptos (al final) | 36,6 % | 40,8 % | 43,7 % |
| Sin oficio, contando ancianos | 10,0 % | 8,1 % | 14,9 % |
| Desocupados sanos | 8,1 % | 7,1 % | 13,4 % |
| Ancianos | 3,7 % | 1,8 % | 3,2 % |
| Agricultores | 16,6 % | 18,0 % | 14,5 % |
| Toda la comida | 28,6 % | 30,2 % | 24,0 % |
| Leña y minería | 17,2 % | 16,5 % | 14,5 % |
| Talleres y obra | 10,2 % | 10,0 % | 8,8 % |
| Saber, culto, comercio y gobierno | 14,0 % | 12,6 % | 15,3 % |
| Aventureros | 6,7 % | 5,4 % | 6,5 % |
| Tiempo de quien cultiva: labor, viaje, otra cosa, nada | 22 / 46 / 22 / 10 | 22 / 46 / 22 / 10 | 23 / 45 / 24 / 9 |
| Años de comida guardada | 2,3 | 1,6 | 2,0 |
| Adultos en la ciudad mediana | 23,7 | 21,6 | 32,7 |
| Adultos en la mayor de cada reino | 31,0 | 38,9 | 44,1 |
| Ciudades al final | 31,5 | 31,5 | 32,5 |
| Población final | 1704 | 1532 | 1872 |
| Muertes por hambre, de todas | 17,2 % | 13,7 % | 10,7 % |
| Guerras y años que duran | 19,0 y 3,1 | 14,3 y 3,2 | 15,0 y 3,2 |
| Milisegundos por año | 1241 | 1239 | 1437 |


Rendimiento medido aparte, desde las mismas partidas del año 100 y durante ocho años con cada versión:

| | etapa 2 | etapa 3 |
|---|---|---|
| Comida al año por quien la produce | 14,8 | 17,0 (+15 %) |
| Madera y piedra al año por quien las saca | 9,2 | 11,3 (+23 %) |
| Milisegundos por año | 3306 | 3317 |

De dónde sale (`src/economy/yield.ts`): la buena tierra rinde más, el techo de la pericia pasa de 1,9 a 2,3, y los animales de tiro, las bolsas y las carretillas aumentan lo que se trae por viaje. Cargar más por viaje no crea nada: el monte y la mina pierden lo mismo que gana el depósito. Quien viaja menos atiende más campos, y donde sobran brazos y falta pan se rotura tierra más lejana.

Queda flojo: el viaje sigue siendo el 45 % del tiempo de quien cultiva. Y en `delta`, un reino élfico con ciudades de 130 a 230 adultos se queda sin tierra y tiene a un tercio de la gente sin trabajo. En los otros tres mundos los desocupados son entre 4 y 8 %.

## Etapa 4: reservistas

| | base | etapa 2 | etapa 3 | etapa 4 |
|---|---|---|---|---|
| Soldados por ciudad | 2,6 | 3,0 | 4,2 | 3,6 |
| Soldados, de los adultos | 9,5 % | 12,5 % | 12,3 % | 10,9 % |
| En paz | 8,3 % | 11,9 % | 11,3 % | 10,4 % |
| En guerra | 11,9 % | 13,6 % | 16,2 % | 11,5 % |
| Guardias | 3,8 % | 4,7 % | 3,8 % | 4,2 % |
| Ciudad de 40 a 60 adultos: soldados en paz | 4,1 | 4,5 | 5,4 | 4,6 |
| La misma ciudad: soldados y vecinos que puede poner en el campo | — | — | — | 12,9 |
| Reservistas, de los adultos | 0,0 % | 0,0 % | 0,0 % | 11,3 % |
| Movilizables, de los aptos (al final) | 36,6 % | 40,8 % | 43,7 % | 42,5 % |
| Sin oficio, contando ancianos | 10,0 % | 8,1 % | 14,9 % | 10,4 % |
| Desocupados sanos | 8,1 % | 7,1 % | 13,4 % | 8,5 % |
| Ancianos | 3,7 % | 1,8 % | 3,2 % | 3,6 % |
| Agricultores | 16,6 % | 18,0 % | 14,5 % | 14,1 % |
| Toda la comida | 28,6 % | 30,2 % | 24,0 % | 25,8 % |
| Leña y minería | 17,2 % | 16,5 % | 14,5 % | 15,0 % |
| Talleres y obra | 10,2 % | 10,0 % | 8,8 % | 11,4 % |
| Saber, culto, comercio y gobierno | 14,0 % | 12,6 % | 15,3 % | 15,6 % |
| Aventureros | 6,7 % | 5,4 % | 6,5 % | 6,8 % |
| Tiempo de quien cultiva: labor, viaje, otra cosa, nada | 22 / 46 / 22 / 10 | 22 / 46 / 22 / 10 | 23 / 45 / 24 / 9 | 20 / 44 / 26 / 10 |
| Comida al año por quien la produce | 0,0 | 0,0 | 18,0 | 17,4 |
| Madera y piedra al año por quien las saca | 0,0 | 0,0 | 8,6 | 8,7 |
| Años de comida guardada | 2,3 | 1,6 | 2,0 | 1,9 |
| Adultos en la ciudad mediana | 23,7 | 21,6 | 32,7 | 32,9 |
| Adultos en la mayor de cada reino | 31,0 | 38,9 | 44,1 | 45,6 |
| Ciudades al final | 31,5 | 31,5 | 32,5 | 33,8 |
| Población final | 1704 | 1532 | 1872 | 2038 |
| Muertes por hambre, de todas | 17,2 % | 13,7 % | 10,7 % | 9,6 % |
| Guerras y años que duran | 19,0 y 3,1 | 14,3 y 3,2 | 15,0 y 3,2 | 24,3 y 3,0 |
| Milisegundos por año | 1241 | 1239 | 1437 | 1699 |


Una fila en 0,0 en una columna vieja quiere decir que esa versión todavía no lo medía.

Cada ciudad tiene vecinos anotados (`src/military/reserve.ts`) con otro oficio, arma propia y su unidad. Al empezar una guerra sale primero una tanda de dos tercios, y el resto si la guerra se alarga o va mal. Quien sale deja su puesto, y no figura a la vez como soldado y como reservista.

Queda flojo: los movilizables son el 42,5 % de los aptos, por encima del 25 a 35 % que se buscaba. Bajarlos dejaba a la ciudad de cincuenta adultos por debajo de los doce que puede poner en el campo, y se prefirió esa meta. Hay más guerras (24 contra 19), de la misma duración. La población final sube 20 % porque muere menos gente de hambre.

## Etapa 5: ciudades más grandes

| | base | etapa 4 | etapa 5 |
|---|---|---|---|
| Soldados por ciudad | 2,6 | 3,6 | 6,0 |
| Soldados, de los adultos | 9,5 % | 10,9 % | 9,8 % |
| En paz | 8,3 % | 10,4 % | 9,3 % |
| En guerra | 11,9 % | 11,5 % | 12,2 % |
| Guardias | 3,8 % | 4,2 % | 3,8 % |
| Ciudad de 40 a 60 adultos: soldados en paz | 4,1 | 4,6 | 4,8 |
| La misma ciudad: soldados y vecinos que puede poner en el campo | — | 12,9 | 16,8 |
| Reservistas, de los adultos | 0,0 % | 11,3 % | 11,1 % |
| Movilizables, de los aptos (al final) | 36,6 % | 42,5 % | 43,7 % |
| Sin oficio, contando ancianos | 10,0 % | 10,4 % | 8,2 % |
| Desocupados sanos | 8,1 % | 8,5 % | 6,5 % |
| Ancianos | 3,7 % | 3,6 % | 3,8 % |
| Agricultores | 16,6 % | 14,1 % | 15,2 % |
| Toda la comida | 28,6 % | 25,8 % | 25,6 % |
| Leña y minería | 17,2 % | 15,0 % | 16,4 % |
| Talleres y obra | 10,2 % | 11,4 % | 11,3 % |
| Saber, culto, comercio y gobierno | 14,0 % | 15,6 % | 19,5 % |
| Aventureros | 6,7 % | 6,8 % | 5,4 % |
| Tiempo de quien cultiva: labor, viaje, otra cosa, nada | 22 / 46 / 22 / 10 | 20 / 44 / 26 / 10 | 24 / 43 / 25 / 8 |
| Comida al año por quien la produce | 0,0 | 17,4 | 15,9 |
| Madera y piedra al año por quien las saca | 0,0 | 8,7 | 7,8 |
| Años de comida guardada | 2,3 | 1,9 | 3,4 |
| Adultos en la ciudad mediana | 23,7 | 32,9 | 46,3 |
| Adultos en la mayor de cada reino | 31,0 | 45,6 | 73,7 |
| Ciudades al final | 31,5 | 33,8 | 21,8 |
| Población final | 1704 | 2038 | 2099 |
| Muertes por hambre, de todas | 17,2 % | 9,6 % | 7,5 % |
| Guerras y años que duran | 19,0 y 3,1 | 24,3 y 3,0 | 6,0 y 3,2 |
| Milisegundos por año | 1241 | 1699 | 1250 |


Fundar pide 105 habitantes (75 con la ley de colonización) y un motivo medido: no entran más, sobran brazos, no queda tierra, hay pelea con el gobierno, un mineral que el reino no tiene o una frontera que cuidar. El motivo queda en la crónica. Una aldea de menos de 24 personas que en catorce años no creció, sin fuerte ni mineral, se junta con una vecina que tenga comida y trabajo, con sus víveres y con lo que recordaba.

Queda flojo: las guerras bajan de 24 a 6 por mundo, por debajo de las 19 del comienzo. Hay menos pueblos y por eso menos fronteras que se tocan. El comienzo también es más lento: hacia el año 80 hay menos gente que antes, y recién se iguala cerca del 120.

## Etapa 6: que se vea

La tropa tiene turnos de doce días (`src/military/watch.ts`): puerta o salida del camino, ronda del muro, patrulla de caminos y práctica en el patio. En la ficha de la ciudad, en Defensa, se ve cuántos soldados y reservistas hay, cuántos puede sostener, qué la limita y una tabla con lo que comen y cobran al pedir poca, normal o mucha tropa. No se midió otra vez el mundo entero después de esta etapa: los turnos cambian dónde está cada soldado, y el cupo normal es el mismo salvo en las plazas reforzadas, que ahora pasan el tope común.
