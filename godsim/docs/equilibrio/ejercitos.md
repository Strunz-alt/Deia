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
