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
