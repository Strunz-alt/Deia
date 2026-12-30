# Ejércitos variados

Pedido: [docs/pedidos/ejercitos.md](../pedidos/ejercitos.md). Se mide con `scripts/armas.ts`: cuatro mundos con las mismas semillas, 110 años, una mirada cada dos años desde el 40.

## Etapa 1: que aparezca lo que ya existe

### Antes de cambiar nada

Qué frena a cada clase, en hoy (de cada cien miradas a un reino):

| Clase | De la tropa | la tiene | poca gente | saber | caballos | doctrina | plata o señor que la sostenga | es de otra gente |
|---|---|---|---|---|---|---|---|---|
| Milicia | 18.9 % | 47 |  |  |  |  | 53 |  |
| Infantería pesada | 9.8 % | 28 | 8 |  |  | 64 |  |  |
| Infantería ligera | 4.9 % | 18 | 0 |  |  | 81 |  |  |
| Lanceros | 24.3 % | 49 | 3 |  |  | 49 |  |  |
| Espadachines |  |  |  | 7 |  | 93 |  |  |
| Piqueros | 1.0 % | 3 | 2 | 70 |  | 25 |  |  |
| Hostigadores | 12.7 % | 40 | 59 |  |  | 1 |  |  |
| Arqueros | 0.1 % | 1 |  | 5 |  | 94 |  |  |
| Ballesteros |  |  |  | 81 |  | 19 |  |  |
| Caballería ligera |  |  |  | 36 | 40 | 23 |  |  |
| Caballería pesada |  |  |  | 93 | 2 | 6 |  |  |
| Arqueros a caballo |  |  |  | 36 | 40 | 23 |  |  |
| Carros de guerra |  |  |  | 7 | 70 | 23 |  |  |
| Exploradores | 0.3 % | 3 | 16 |  |  | 81 |  |  |
| Ingenieros |  |  |  | 81 |  | 19 |  |  |
| Zapadores |  |  | 1 | 45 |  | 54 |  |  |
| Artillería |  |  |  | 57 |  | 43 |  |  |
| Tropas auxiliares |  |  |  |  |  |  | 100 |  |
| Mercenarios | 0.3 % | 2 |  |  |  |  | 98 |  |
| Hacheros | 0.1 % | 1 | 40 |  |  | 60 |  |  |
| Escuderos | 3.6 % | 6 | 25 |  |  | 68 |  |  |
| Honderos | 0.1 % | 1 | 39 |  |  | 60 |  |  |
| Infantería de marina | 2.7 % | 7 |  | 67 |  | 26 |  |  |
| Guardia real | 4.0 % | 25 |  |  |  |  | 75 |  |
| Campeones | 0.6 % | 2 |  |  |  |  | 98 |  |
| Mesnaderos | 11.5 % | 23 |  |  |  |  | 77 |  |
| Hermanos de armas | 0.3 % | 1 |  |  |  |  | 99 |  |
| Guardia de élite |  |  |  | 93 |  | 7 |  |  |

Las clases propias de un pueblo fantástico casi siempre caen en «es de otra gente», y está bien. Lo que frenaba a las demás:

- **Doctrina.** Los arqueros faltaban 94 de cada 100 veces en los primeros mundos medidos: la doctrina de una tribu no los nombraba, aunque el pueblo viviera de la caza.
- **Caballos.** Ningún reino llegó a tener uno. El establo pedía equitación, el carro sólo domesticación, y quien salía a cazar no iba más allá de su comarca. Las manadas estaban a treinta o sesenta casillas.
- **Una sola clase por unidad de veinticuatro.** Con diez soldados había una unidad, y por lo tanto una clase.
- **La leva daba el arco a mano**, a uno de cada tres, sin mirar su clase: uno de cada diez peleaba con un arma que no era la de su puesto.

### Qué cambió

- `military/classes.ts` decide qué quiere cada reino: doctrina, tierra (monte, llano, lomas, hierro, puerto, muralla), caballos y gusto de su cultura. Lo que no sabe hacer lo hace en una versión anterior: cazadores antes que arqueros, carros antes que jinetes, lanceros antes que piqueros.
- Una compañía de cinco o más es mixta: un tercio tira desde atrás. Con siete adelante y cinco atrás se parte en dos.
- Reconvertirse lleva al menos seis meses, cuesta oro y tarda más con años de oficio.
- `economy/horses.ts`: el establo pide domesticación, se camina hasta sesenta casillas por una manada, y quien cría de más les vende a los suyos o a quien comercia con él.
- El puesto sale de la clase, y el arma del puesto. Un jinete sin caballo pelea a pie.

### Después

| | hoy | e1b |
|---|---|---|
| Clases distintas vistas | 22 | 22 |
| Reinos con 30 o más en armas que tienen 3 clases | 98 % de 60 | 100 % de 65 |
| Clase más común desde el año 80 | Lanceros, 26 % | Lanceros, 19 % |
| Peor mundo: la más común desde el 80 | 37 % | 35 % |
| Reinos con tiradores | 41 % | 64 % |
| Reinos con caballos y llanura que tienen jinetes | — de 0 | — de 0 |
| Reinos con jinetes | 0 % | 7 % |
| En campaña: a pie, tiradores, jinetes, élite | 68 %, 28 %, 5 %, 0 % | 72 %, 21 %, 7 %, 0 % |
| En campaña: puesto y arma coinciden | 90 % | 100 % |
| En campaña: quien figura a caballo tiene montura | 100 % | 100 % |
| Paladines, alquimistas y círculos, de la tropa | 0 % | 0 % |
| Guerras por mundo | 8.0 | 9.3 |
| Población final | 2027 | 1712 |
| Milisegundos por año | 1263 | 1495 |


Qué frena a cada clase, en e1b (de cada cien miradas a un reino):

| Clase | De la tropa | la tiene | poca gente | saber | caballos | doctrina | plata o señor que la sostenga | es de otra gente |
|---|---|---|---|---|---|---|---|---|
| Milicia | 20.1 % | 60 |  |  |  |  | 40 |  |
| Infantería pesada | 9.0 % | 35 | 11 |  |  | 54 |  |  |
| Infantería ligera | 4.6 % | 18 | 2 |  |  | 79 |  |  |
| Lanceros | 17.7 % | 47 | 2 |  |  | 51 |  |  |
| Espadachines | 0.7 % | 4 |  | 10 |  | 86 |  |  |
| Piqueros |  |  |  | 82 |  | 18 |  |  |
| Hostigadores | 8.4 % | 44 | 56 |  |  |  |  |  |
| Arqueros cazadores | 2.0 % | 7 |  |  |  | 93 |  |  |
| Arqueros | 8.6 % | 42 |  | 5 |  | 54 |  |  |
| Ballesteros | 2.0 % | 5 |  | 93 |  | 2 |  |  |
| Caballería ligera | 2.9 % | 7 |  | 33 | 40 | 20 |  |  |
| Caballería pesada |  |  |  | 97 | 0 | 2 |  |  |
| Arqueros a caballo | 0.1 % | 0 |  | 33 | 40 | 26 |  |  |
| Carros de guerra |  |  | 0 | 4 | 66 | 30 |  |  |
| Exploradores | 1.1 % | 6 | 7 |  |  | 87 |  |  |
| Ingenieros |  |  |  | 93 |  | 7 |  |  |
| Zapadores |  |  |  | 43 |  | 57 |  |  |
| Artillería |  |  |  | 64 |  | 36 |  |  |
| Tropas auxiliares |  |  |  |  |  |  | 100 |  |
| Mercenarios | 0.4 % | 2 |  |  |  |  | 98 |  |
| Hacheros |  |  | 53 |  |  | 47 |  |  |
| Escuderos | 3.0 % | 13 | 23 |  |  | 63 |  |  |
| Honderos | 2.2 % | 15 | 45 |  |  | 40 |  |  |
| Infantería de marina | 1.8 % | 8 |  | 76 |  | 17 |  |  |
| Guardia real | 5.6 % | 27 |  |  |  |  | 73 |  |
| Campeones |  |  |  |  |  |  | 100 |  |
| Mesnaderos | 2.0 % | 8 |  |  |  |  | 92 |  |
| Hermanos de armas |  |  |  |  |  |  | 100 |  |
| Guardia de élite |  |  |  | 97 |  | 3 |  |  |

### Qué quedó flojo

- La caballería pesada, los piqueros y la guardia de élite siguen sin verse antes del año 110: les falta saber, y no se regaló.
- Los hacheros no aparecen en estos cuatro mundos: compiten con otras tres clases de línea y dependen de pocas culturas.
- Hay menos tiradores en campaña que antes, porque ya no se reparte un arco a uno de cada tres sin mirar quién es.

## Etapa 2: que cada una importe

Cada clase contra cada clase, con el mismo gasto en víveres, monturas y armadura (`scripts/duelos.ts`). Seis encuentros por par y por suelo, la mitad con los lugares cambiados. El número es cuántos de cada cien gana, en promedio contra las otras quince. **Nunca**: ni en su mejor suelo llega a 40. **Siempre**: ni en el peor baja de 60.

| Clase | Antes: llano, monte, paso | | Ahora: llano, monte, paso | |
|---|---|---|---|---|
| Lanceros | 68, 40, 57 |  | 72, 48, 65 |  |
| Inf. pesada | 44, 34, 34 |  | 59, 54, 34 |  |
| Inf. ligera | 40, 79, 36 |  | 40, 86, 49 |  |
| Hacheros | 44, 74, 40 |  | 40, 87, 39 |  |
| Escuderos | 67, 42, 64 |  | 68, 49, 75 |  |
| Espadachines | 56, 57, 41 |  | 63, 61, 50 |  |
| Piqueros | 41, 29, 45 |  | 42, 35, 38 |  |
| Hostigadores | 71, 67, 72 | siempre | 29, 26, 42 |  |
| Honderos | 94, 82, 93 | siempre | 51, 40, 61 |  |
| Cazadores | 69, 76, 77 | siempre | 39, 68, 41 |  |
| Arqueros | 77, 84, 75 | siempre | 35, 42, 39 |  |
| Ballesteros | 86, 83, 88 | siempre | 64, 57, 73 |  |
| Cab. ligera | 16, 11, 28 | nunca | 42, 37, 44 |  |
| Cab. pesada | 14, 15, 20 | nunca | 59, 45, 61 |  |
| Arq. a caballo | 0, 12, 12 | nunca | 52, 37, 41 |  |
| Carros | 13, 17, 18 | nunca | 45, 28, 49 |  |

Antes, los cinco tipos de tirador ganaban siempre y las cuatro caballerías no servían nunca. Ahora no queda ninguna clase en ninguno de los dos extremos.

### Qué se corrigió

- Los tiradores pegaban igual con el enemigo encima. Ahora, trabados, pelean mal; de lejos la armadura los frena, la honda rebota en el hierro y la ballesta lo atraviesa.
- Quien hostiga cansa y desordena más de lo que mata, y retrocede mientras le quede aire.
- La caballería llegaba de a un paso, veía que eran menos y se iba antes de pegar. Ahora cubre el doble de terreno, el general cuenta a quien monta como más que a quien va a pie, y una hueste sólo de jinetes carga. De frente contra lanzas en orden sigue perdiendo; por el costado y contra tiradores, gana.
- Una unidad a caballo podía formar un muro de escudos. Ya no. Los piqueros forman su cuadro aunque la doctrina no lo traiga.
- Quien recibía flechas sin poder contestar se quedaba quieto. Ahora el general lo nota, antes o después según lo capaz que sea, y sale a buscarlos.
- Cada clase usa la armadura que le toca y la paga. Una tropa liviana sale más barata, así que son más.

### Matriz completa

**Llano.** De cada cien encuentros, cuántos gana la fila contra la columna.

| | Lanceros | Inf. pesada | Inf. ligera | Hacheros | Escuderos | Espadachines | Piqueros | Hostigadores | Honderos | Cazadores | Arqueros | Ballesteros | Cab. ligera | Cab. pesada | Arq. a caballo | Carros | Media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lanceros (24) | · | 50 | 67 | 67 | 33 | 33 | 33 | 83 | 100 | 100 | 83 | 50 | 100 | 100 | 75 | 100 | **72** |
| Inf. pesada (20) | 50 | · | 67 | 17 | 100 | 50 | 83 | 67 | 54 | 83 | 100 | 0 | 83 | 17 | 67 | 50 | **59** |
| Inf. ligera (28) | 33 | 33 | · | 50 | 50 | 0 | 17 | 50 | 50 | 50 | 17 | 17 | 83 | 33 | 21 | 100 | **40** |
| Hacheros (25) | 33 | 83 | 50 | · | 50 | 25 | 33 | 67 | 33 | 0 | 17 | 33 | 67 | 33 | 25 | 50 | **40** |
| Escuderos (24) | 67 | 0 | 50 | 50 | · | 50 | 67 | 67 | 100 | 83 | 83 | 50 | 100 | 100 | 50 | 100 | **68** |
| Espadachines (24) | 67 | 50 | 100 | 75 | 50 | · | 50 | 67 | 83 | 67 | 83 | 17 | 83 | 17 | 42 | 100 | **63** |
| Piqueros (24) | 67 | 17 | 83 | 67 | 33 | 50 | · | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 13 | 100 | **42** |
| Hostigadores (28) | 17 | 33 | 50 | 33 | 33 | 33 | 100 | · | 0 | 33 | 29 | 0 | 0 | 0 | 67 | 0 | **29** |
| Honderos (29) | 0 | 46 | 50 | 67 | 0 | 17 | 100 | 100 | · | 88 | 100 | 100 | 0 | 0 | 100 | 0 | **51** |
| Cazadores (28) | 0 | 17 | 50 | 100 | 17 | 33 | 100 | 67 | 13 | · | 67 | 67 | 0 | 0 | 58 | 0 | **39** |
| Arqueros (26) | 17 | 0 | 83 | 83 | 17 | 17 | 100 | 71 | 0 | 33 | · | 58 | 0 | 0 | 42 | 0 | **35** |
| Ballesteros (26) | 50 | 100 | 83 | 67 | 50 | 83 | 100 | 100 | 0 | 33 | 42 | · | 50 | 33 | 67 | 100 | **64** |
| Cab. ligera (14) | 0 | 17 | 17 | 33 | 0 | 17 | 0 | 100 | 100 | 100 | 100 | 50 | · | 50 | 21 | 33 | **42** |
| Cab. pesada (12) | 0 | 83 | 67 | 67 | 0 | 83 | 0 | 100 | 100 | 100 | 100 | 67 | 50 | · | 75 | 0 | **59** |
| Arq. a caballo (14) | 25 | 33 | 79 | 75 | 50 | 58 | 88 | 33 | 0 | 42 | 58 | 33 | 79 | 25 | · | 96 | **52** |
| Carros (12) | 0 | 50 | 0 | 50 | 0 | 0 | 0 | 100 | 100 | 100 | 100 | 0 | 67 | 100 | 4 | · | **45** |

**Monte.** De cada cien encuentros, cuántos gana la fila contra la columna.

| | Lanceros | Inf. pesada | Inf. ligera | Hacheros | Escuderos | Espadachines | Piqueros | Hostigadores | Honderos | Cazadores | Arqueros | Ballesteros | Cab. ligera | Cab. pesada | Arq. a caballo | Carros | Media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lanceros (24) | · | 33 | 13 | 0 | 54 | 17 | 83 | 67 | 67 | 0 | 17 | 17 | 100 | 100 | 50 | 100 | **48** |
| Inf. pesada (20) | 67 | · | 54 | 0 | 79 | 50 | 100 | 67 | 17 | 0 | 17 | 0 | 100 | 100 | 63 | 100 | **54** |
| Inf. ligera (28) | 88 | 46 | · | 50 | 100 | 33 | 100 | 83 | 100 | 100 | 100 | 100 | 100 | 100 | 83 | 100 | **86** |
| Hacheros (25) | 100 | 100 | 50 | · | 100 | 25 | 100 | 100 | 92 | 100 | 100 | 100 | 100 | 100 | 42 | 100 | **87** |
| Escuderos (24) | 46 | 21 | 0 | 0 | · | 21 | 92 | 83 | 83 | 0 | 33 | 17 | 100 | 100 | 42 | 100 | **49** |
| Espadachines (24) | 83 | 50 | 67 | 75 | 79 | · | 100 | 33 | 50 | 17 | 0 | 0 | 100 | 100 | 58 | 100 | **61** |
| Piqueros (24) | 17 | 0 | 0 | 0 | 8 | 0 | · | 67 | 83 | 0 | 38 | 0 | 100 | 100 | 13 | 100 | **35** |
| Hostigadores (28) | 33 | 33 | 17 | 0 | 17 | 67 | 33 | · | 4 | 0 | 42 | 46 | 0 | 0 | 100 | 0 | **26** |
| Honderos (29) | 33 | 83 | 0 | 8 | 17 | 50 | 17 | 96 | · | 63 | 83 | 75 | 0 | 0 | 79 | 0 | **40** |
| Cazadores (28) | 100 | 100 | 0 | 0 | 100 | 83 | 100 | 100 | 38 | · | 88 | 83 | 50 | 0 | 96 | 83 | **68** |
| Arqueros (26) | 83 | 83 | 0 | 0 | 67 | 100 | 63 | 58 | 17 | 13 | · | 42 | 33 | 0 | 38 | 33 | **42** |
| Ballesteros (26) | 83 | 100 | 0 | 0 | 83 | 100 | 100 | 54 | 25 | 17 | 58 | · | 50 | 67 | 71 | 50 | **57** |
| Cab. ligera (14) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 50 | 67 | 50 | · | 33 | 58 | 100 | **37** |
| Cab. pesada (12) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 100 | 100 | 33 | 67 | · | 88 | 83 | **45** |
| Arq. a caballo (14) | 50 | 38 | 17 | 58 | 58 | 42 | 88 | 0 | 21 | 4 | 63 | 29 | 42 | 13 | · | 29 | **37** |
| Carros (12) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 17 | 67 | 50 | 0 | 17 | 71 | · | **28** |

**Paso.** De cada cien encuentros, cuántos gana la fila contra la columna.

| | Lanceros | Inf. pesada | Inf. ligera | Hacheros | Escuderos | Espadachines | Piqueros | Hostigadores | Honderos | Cazadores | Arqueros | Ballesteros | Cab. ligera | Cab. pesada | Arq. a caballo | Carros | Media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lanceros (24) | · | 50 | 58 | 42 | 50 | 67 | 83 | 50 | 67 | 50 | 67 | 17 | 100 | 100 | 71 | 100 | **65** |
| Inf. pesada (20) | 50 | · | 17 | 0 | 8 | 17 | 17 | 50 | 50 | 67 | 33 | 17 | 96 | 0 | 38 | 50 | **34** |
| Inf. ligera (28) | 42 | 83 | · | 58 | 33 | 8 | 67 | 33 | 33 | 0 | 17 | 17 | 100 | 100 | 50 | 100 | **49** |
| Hacheros (25) | 58 | 100 | 42 | · | 17 | 83 | 33 | 50 | 33 | 17 | 33 | 0 | 67 | 0 | 13 | 33 | **39** |
| Escuderos (24) | 50 | 92 | 67 | 83 | · | 50 | 67 | 83 | 83 | 83 | 83 | 17 | 100 | 100 | 63 | 100 | **75** |
| Espadachines (24) | 33 | 83 | 92 | 17 | 50 | · | 67 | 33 | 17 | 50 | 54 | 0 | 83 | 33 | 33 | 100 | **50** |
| Piqueros (24) | 17 | 83 | 33 | 67 | 33 | 33 | · | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 4 | 100 | **38** |
| Hostigadores (28) | 50 | 50 | 67 | 50 | 17 | 67 | 100 | · | 0 | 50 | 83 | 17 | 0 | 0 | 83 | 0 | **42** |
| Honderos (29) | 33 | 50 | 67 | 67 | 17 | 83 | 100 | 100 | · | 100 | 100 | 96 | 0 | 0 | 100 | 0 | **61** |
| Cazadores (28) | 50 | 33 | 100 | 83 | 17 | 50 | 100 | 50 | 0 | · | 63 | 33 | 0 | 0 | 33 | 0 | **41** |
| Arqueros (26) | 33 | 67 | 83 | 67 | 17 | 46 | 100 | 17 | 0 | 38 | · | 38 | 17 | 0 | 67 | 0 | **39** |
| Ballesteros (26) | 83 | 83 | 83 | 100 | 83 | 100 | 100 | 83 | 4 | 67 | 63 | · | 29 | 50 | 100 | 67 | **73** |
| Cab. ligera (14) | 0 | 4 | 0 | 33 | 0 | 17 | 0 | 100 | 100 | 100 | 83 | 71 | · | 50 | 46 | 50 | **44** |
| Cab. pesada (12) | 0 | 100 | 0 | 100 | 0 | 67 | 0 | 100 | 100 | 100 | 100 | 50 | 50 | · | 100 | 50 | **61** |
| Arq. a caballo (14) | 29 | 63 | 50 | 88 | 38 | 67 | 96 | 17 | 0 | 67 | 33 | 0 | 54 | 0 | · | 17 | **41** |
| Carros (12) | 0 | 50 | 0 | 67 | 0 | 0 | 0 | 100 | 100 | 100 | 100 | 33 | 50 | 50 | 83 | · | **49** |

### Huestes combinadas

Lo que más importa en el juego: si, con el mismo gasto, mezclar sirve. Seis encuentros por casilla.

| Hueste combinada | Contra | Llano | Monte | Paso |
|---|---|---|---|---|
| Lanceros con Arqueros | Lanceros | 67 | 100 | 100 |
| Lanceros con Arqueros | Arqueros | 83 | 8 | 67 |
| Infantería pesada con Arqueros | Infantería pesada | 25 | 67 | 25 |
| Lanceros con Caballería ligera | Lanceros | 8 | 17 | 8 |
| Infantería pesada con Caballería pesada | Infantería pesada | 58 | 0 | 33 |
| Lanceros con Caballería ligera | Arqueros | 100 | 33 | 0 |
| Escuderos con Ballesteros | Espadachines | 75 | 75 | 100 |
| Lanceros con Arqueros con Caballería ligera | Infantería pesada | 33 | 17 | 50 |
| Lanceros con Arqueros | Caballería pesada | 100 | 100 | 100 |

### El mundo, con las mismas semillas

| | hoy | e1b | e2b |
|---|---|---|---|
| Clases distintas vistas | 22 | 22 | 24 |
| Reinos con 30 o más en armas que tienen 3 clases | 98 % de 60 | 100 % de 65 | 100 % de 65 |
| Clase más común desde el año 80 | Lanceros, 26 % | Lanceros, 19 % | Lanceros, 15 % |
| Peor mundo: la más común desde el 80 | 37 % | 35 % | 23 % |
| Reinos con tiradores | 41 % | 64 % | 63 % |
| Reinos con caballos y llanura que tienen jinetes | — de 0 | — de 0 | 87 % de 53 |
| Reinos con jinetes | 0 % | 7 % | 15 % |
| En campaña: a pie, tiradores, jinetes, élite | 68 %, 28 %, 5 %, 0 % | 72 %, 21 %, 7 %, 0 % | 65 %, 25 %, 9 %, 1 % |
| En campaña: puesto y arma coinciden | 90 % | 100 % | 100 % |
| En campaña: quien figura a caballo tiene montura | 100 % | 100 % | 100 % |
| Paladines, alquimistas y círculos, de la tropa | 0 % | 0 % | 0 % |
| Guerras por mundo | 8.0 | 9.3 | 7.5 |
| Población final | 2027 | 1712 | 1708 |
| Milisegundos por año | 1263 | 1495 | 1325 |

Sumar monturas no alcanzaba: con las reglas de arriba, sólo 12 % de los reinos con caballos y llanura tenía jinetes. Se le dio más peso a la caballería donde ya hay monturas y subió a la cifra de la tabla. Las historias son distintas en cada columna, así que guerras, población y tiempo no se comparan uno a uno.

### Qué quedó flojo

- Lanceros con caballería ligera pierden contra lanceros solos: los jinetes no llegan a rodear una línea que ya está formada.
- Sumar arqueros a la infantería pesada no le gana a la pesada sola en el llano ni en el paso.
- La honda le gana al arco en casi todos los cruces, y la infantería ligera y los hacheros dominan el monte.
- Los carros valen lo mismo en el paso angosto que en el llano, cuando ahí deberían estorbarse.
- Son seis encuentros por par: una diferencia de quince puntos puede ser azar.

## Corrección de lo flojo

Lo que había quedado débil salía de tres errores, no de los números:

- El puesto de una compañía a caballo quedaba clavado cuando la línea se trababa: sus jinetes esperaban para siempre a once casillas de la pelea.
- Una línea trabada de frente giraba en redondo hacia quien la rodeaba: de 134 golpes de jinete, ninguno entraba por detrás.
- Una hueste con jinetes o arcos cargaba con todo a la vez, sin que la línea esperara a los que rodean ni a los que tiran.

Además, los carros y la caballería pesan menos en un paso angosto, la ballesta rinde contra armadura (y no contra todo) y quien hostiga ya no se impone a otros tiradores.

Un segundo ajuste, después de correr todas las pruebas: la línea que esperaba a sus jinetes ahora sale al encuentro si el enemigo se le viene encima, y sólo un jefe capaz, con jinetes o arcos de sobra, sabe hacerla esperar. Sin eso, aguardar y contraatacar le ganaba a cualquier otro plan. Los números de abajo son los de esa versión.

**Llano.** De cada cien encuentros, cuántos gana la fila contra la columna.

| | Lanceros | Inf. pesada | Inf. ligera | Hacheros | Escuderos | Espadachines | Piqueros | Hostigadores | Honderos | Cazadores | Arqueros | Ballesteros | Cab. ligera | Cab. pesada | Arq. a caballo | Carros | Media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lanceros (24) | · | 67 | 67 | 33 | 50 | 33 | 50 | 67 | 100 | 100 | 83 | 50 | 100 | 100 | 58 | 100 | **71** |
| Inf. pesada (20) | 33 | · | 50 | 17 | 92 | 50 | 79 | 50 | 54 | 83 | 67 | 33 | 50 | 33 | 75 | 83 | **57** |
| Inf. ligera (28) | 33 | 50 | · | 42 | 25 | 0 | 33 | 50 | 50 | 17 | 17 | 50 | 83 | 67 | 42 | 83 | **43** |
| Hacheros (25) | 67 | 83 | 58 | · | 50 | 50 | 33 | 50 | 33 | 0 | 17 | 17 | 58 | 17 | 17 | 33 | **39** |
| Escuderos (24) | 50 | 8 | 75 | 50 | · | 50 | 67 | 83 | 100 | 83 | 67 | 67 | 100 | 100 | 54 | 100 | **70** |
| Espadachines (24) | 67 | 50 | 100 | 50 | 50 | · | 42 | 67 | 50 | 67 | 83 | 0 | 75 | 33 | 29 | 67 | **55** |
| Piqueros (24) | 50 | 21 | 67 | 67 | 33 | 58 | · | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 13 | 100 | **41** |
| Hostigadores (28) | 33 | 50 | 50 | 50 | 17 | 33 | 100 | · | 71 | 50 | 42 | 0 | 0 | 0 | 17 | 0 | **34** |
| Honderos (29) | 0 | 46 | 50 | 67 | 0 | 50 | 100 | 29 | · | 13 | 50 | 21 | 0 | 0 | 38 | 0 | **31** |
| Cazadores (28) | 0 | 17 | 83 | 100 | 17 | 33 | 100 | 50 | 88 | · | 67 | 67 | 0 | 0 | 58 | 0 | **45** |
| Arqueros (26) | 17 | 33 | 83 | 83 | 33 | 17 | 100 | 58 | 50 | 33 | · | 83 | 0 | 0 | 25 | 0 | **41** |
| Ballesteros (26) | 50 | 67 | 50 | 83 | 33 | 100 | 100 | 100 | 79 | 33 | 17 | · | 17 | 17 | 50 | 67 | **58** |
| Cab. ligera (14) | 0 | 50 | 17 | 42 | 0 | 25 | 0 | 100 | 100 | 100 | 100 | 83 | · | 58 | 33 | 33 | **49** |
| Cab. pesada (12) | 0 | 67 | 33 | 83 | 0 | 67 | 0 | 100 | 100 | 100 | 100 | 83 | 42 | · | 92 | 33 | **60** |
| Arq. a caballo (14) | 42 | 25 | 58 | 83 | 46 | 71 | 88 | 83 | 63 | 42 | 75 | 50 | 67 | 8 | · | 42 | **56** |
| Carros (12) | 0 | 17 | 17 | 67 | 0 | 33 | 0 | 100 | 100 | 100 | 100 | 33 | 67 | 67 | 58 | · | **51** |

**Monte.** De cada cien encuentros, cuántos gana la fila contra la columna.

| | Lanceros | Inf. pesada | Inf. ligera | Hacheros | Escuderos | Espadachines | Piqueros | Hostigadores | Honderos | Cazadores | Arqueros | Ballesteros | Cab. ligera | Cab. pesada | Arq. a caballo | Carros | Media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lanceros (24) | · | 17 | 13 | 0 | 54 | 0 | 92 | 67 | 50 | 0 | 17 | 17 | 100 | 100 | 54 | 100 | **45** |
| Inf. pesada (20) | 83 | · | 46 | 0 | 83 | 50 | 100 | 50 | 33 | 0 | 0 | 0 | 100 | 100 | 63 | 83 | **53** |
| Inf. ligera (28) | 88 | 54 | · | 58 | 100 | 50 | 100 | 83 | 92 | 83 | 83 | 100 | 100 | 100 | 83 | 100 | **85** |
| Hacheros (25) | 100 | 100 | 42 | · | 100 | 42 | 100 | 100 | 92 | 100 | 100 | 100 | 100 | 100 | 50 | 100 | **88** |
| Escuderos (24) | 46 | 17 | 0 | 0 | · | 0 | 92 | 67 | 83 | 0 | 17 | 17 | 100 | 100 | 42 | 100 | **45** |
| Espadachines (24) | 100 | 50 | 50 | 58 | 100 | · | 100 | 50 | 54 | 17 | 0 | 0 | 100 | 100 | 50 | 100 | **62** |
| Piqueros (24) | 8 | 0 | 0 | 0 | 8 | 0 | · | 83 | 83 | 0 | 38 | 0 | 100 | 100 | 13 | 100 | **36** |
| Hostigadores (28) | 33 | 50 | 17 | 0 | 33 | 50 | 17 | · | 46 | 0 | 13 | 13 | 0 | 0 | 75 | 0 | **23** |
| Honderos (29) | 50 | 67 | 8 | 8 | 17 | 46 | 17 | 54 | · | 21 | 58 | 46 | 0 | 0 | 50 | 17 | **31** |
| Cazadores (28) | 100 | 100 | 17 | 0 | 100 | 83 | 100 | 100 | 79 | · | 92 | 83 | 67 | 0 | 79 | 83 | **72** |
| Arqueros (26) | 83 | 100 | 17 | 0 | 83 | 100 | 63 | 88 | 42 | 8 | · | 50 | 50 | 0 | 46 | 33 | **51** |
| Ballesteros (26) | 83 | 100 | 0 | 0 | 83 | 100 | 100 | 88 | 54 | 17 | 50 | · | 67 | 50 | 54 | 67 | **61** |
| Cab. ligera (14) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 33 | 50 | 33 | · | 50 | 75 | 67 | **34** |
| Cab. pesada (12) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 100 | 100 | 50 | 50 | · | 92 | 67 | **44** |
| Arq. a caballo (14) | 46 | 38 | 17 | 50 | 58 | 50 | 88 | 25 | 50 | 21 | 54 | 46 | 25 | 8 | · | 42 | **41** |
| Carros (12) | 0 | 17 | 0 | 0 | 0 | 0 | 0 | 100 | 83 | 17 | 67 | 33 | 33 | 33 | 58 | · | **29** |

**Paso.** De cada cien encuentros, cuántos gana la fila contra la columna.

| | Lanceros | Inf. pesada | Inf. ligera | Hacheros | Escuderos | Espadachines | Piqueros | Hostigadores | Honderos | Cazadores | Arqueros | Ballesteros | Cab. ligera | Cab. pesada | Arq. a caballo | Carros | Media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lanceros (24) | · | 83 | 58 | 46 | 50 | 50 | 67 | 67 | 67 | 50 | 83 | 17 | 100 | 50 | 63 | 100 | **63** |
| Inf. pesada (20) | 17 | · | 33 | 17 | 17 | 17 | 17 | 33 | 83 | 50 | 33 | 17 | 67 | 0 | 42 | 100 | **36** |
| Inf. ligera (28) | 42 | 67 | · | 50 | 17 | 25 | 50 | 33 | 33 | 0 | 21 | 17 | 100 | 83 | 33 | 100 | **45** |
| Hacheros (25) | 54 | 83 | 50 | · | 25 | 50 | 0 | 50 | 33 | 0 | 17 | 17 | 50 | 17 | 25 | 67 | **36** |
| Escuderos (24) | 50 | 83 | 83 | 75 | · | 63 | 67 | 67 | 67 | 100 | 83 | 83 | 100 | 67 | 67 | 100 | **77** |
| Espadachines (24) | 50 | 83 | 75 | 50 | 38 | · | 67 | 17 | 17 | 38 | 50 | 0 | 79 | 33 | 54 | 100 | **50** |
| Piqueros (24) | 33 | 83 | 50 | 100 | 33 | 33 | · | 0 | 0 | 0 | 0 | 0 | 100 | 100 | 4 | 100 | **43** |
| Hostigadores (28) | 33 | 67 | 67 | 50 | 33 | 83 | 100 | · | 42 | 17 | 17 | 0 | 0 | 0 | 50 | 0 | **37** |
| Honderos (29) | 33 | 17 | 67 | 67 | 33 | 83 | 100 | 58 | · | 25 | 58 | 58 | 0 | 0 | 58 | 0 | **44** |
| Cazadores (28) | 50 | 50 | 100 | 100 | 0 | 63 | 100 | 83 | 75 | · | 58 | 17 | 0 | 0 | 50 | 33 | **52** |
| Arqueros (26) | 17 | 67 | 79 | 83 | 17 | 50 | 100 | 83 | 42 | 42 | · | 54 | 29 | 0 | 100 | 33 | **53** |
| Ballesteros (26) | 83 | 83 | 83 | 83 | 17 | 100 | 100 | 100 | 42 | 83 | 46 | · | 17 | 17 | 100 | 50 | **67** |
| Cab. ligera (14) | 0 | 33 | 0 | 50 | 0 | 21 | 0 | 100 | 100 | 100 | 71 | 83 | · | 33 | 54 | 83 | **49** |
| Cab. pesada (12) | 50 | 100 | 17 | 83 | 33 | 67 | 0 | 100 | 100 | 100 | 100 | 83 | 67 | · | 92 | 67 | **71** |
| Arq. a caballo (14) | 38 | 58 | 67 | 75 | 33 | 46 | 96 | 50 | 42 | 50 | 0 | 0 | 46 | 8 | · | 17 | **42** |
| Carros (12) | 0 | 0 | 0 | 33 | 0 | 0 | 0 | 100 | 100 | 67 | 67 | 50 | 17 | 33 | 83 | · | **37** |

| Hueste combinada | Contra | Llano | Monte | Paso |
|---|---|---|---|---|
| Lanceros con Arqueros | Lanceros | 33 | 100 | 83 |
| Lanceros con Arqueros | Arqueros | 42 | 8 | 83 |
| Infantería pesada con Arqueros | Infantería pesada | 75 | 83 | 50 |
| Lanceros con Caballería ligera | Lanceros | 33 | 17 | 0 |
| Infantería pesada con Caballería pesada | Infantería pesada | 67 | 8 | 33 |
| Lanceros con Caballería ligera | Arqueros | 33 | 42 | 0 |
| Escuderos con Ballesteros | Espadachines | 83 | 75 | 100 |
| Lanceros con Arqueros con Caballería ligera | Infantería pesada | 67 | 42 | 17 |
| Lanceros con Arqueros | Caballería pesada | 17 | 100 | 50 |

Ninguna clase conviene siempre. Sigue flojo: los hostigadores quedan apenas por debajo de lo que haría falta (37 en su mejor suelo, el paso); lanceros con caballería ligera contra lanceros solos (33, 17 y 0); y en el monte mandan la infantería ligera (85) y los hacheros (88). Lanceros con arqueros ya no le ganan siempre a la caballería pesada en el llano (17).

## Etapa 3: reconocerse en el mapa

- La silueta sale de la clase y de lo que cada quien tiene en la mano: escudo alto, rodela y jabalinas, pica, hacha al hombro, arco en alto, ballesta apuntada, honda girando, lanza con gallardete, caballo cubierto, carro, mazo y tablón, bastón. Las tropas escogidas llevan capa y penacho dorado. El color del reino no cambió.
- Junto al estandarte van los signos de lo que más lleva la hueste, de más a menos. De lejos, cada unidad muestra su signo en vez del nombre de la formación, y esos nombres ahora son un velo transparente para no tapar a la tropa.
- En marcha, los exploradores van adelante, los jinetes a los costados y los tiradores atrás.
- Lo que falta dibujar está en `docs/sprites/TROPAS.md`.

Costo, con una batalla de 201 personas y la misma partida guardada: el cuadro pasó de 4,03 a 3,99 ms de cerca y de 8,08 a 7,88 de lejos; el día de simulación, de 5,83 a 6,01 ms (3 % más).
