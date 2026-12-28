# Sistema militar: auditoría y resultado

Pedido completo en `docs/pedidos/militar.md`.

## Lo que ya estaba y se conservó

- Movilizar, marchar, sitiar, saquear y firmar la paz (`politics/war.ts`), con víveres por convoy, campamentos y máquinas.
- Unidades con nombre, jefe, segundo, portaestandarte, historia y tradiciones, y una jerarquía por cultura (`military/units.ts`, `tables.ts`).
- Aptitudes y carácter de cada general, ascensos, rivalidades, golpes y motines (`leaders.ts`, `politics/command.ts`).
- Nueve doctrinas con reforma lenta y paga (`reform.ts`), órdenes por mensajero que tardan y se pierden (`battle.ts`).
- Exploración imperfecta, murallas, puertos, galeras y cruce del mar.

## Lo que faltaba

| Faltante | Dónde está ahora |
|---|---|
| Quién pelea según la sociedad, censo, reserva y práctica | `service.ts` |
| Tropa que no paga el fisco: mesnada, orden, guardia, destacamento | `corps.ts` |
| Mercenarios como gente con jefe, precio, fama y memoria | `bands.ts` |
| Prisioneros, rescate, canje, fuga y esclavitud | `captives.ts` |
| Estrategia de toda la guerra, tierra arrasada y rendición negociada | `policy.ts` |
| Formaciones con requisitos, a favor y en contra | `forms.ts` |
| Clima y suelo en la batalla | `sky.ts`, `ground.ts` |
| Tropa propia de cada raza | `kinroles.ts` |
| Reconocer lo que hace el otro y contestar | `battle.ts` |
| Copiar formaciones, tropa y maniobras ajenas | `reform.ts` (`borrow`) |
| Acecho, escolta y concentración naval | `sea/fleets.ts` |
| Censo, estrategia, compañías, prisioneros y mandos en pantalla | `ui/forces.ts` |

## Reglas que ordenan todo

- **Nadie aparece de la nada.** Toda hueste, compañía o guarnición son personas del mundo, que dejan de hacer lo que hacían.
- **Todo se paga con algo que alguien pierde.** La paga sale de un tesoro, una casa o un templo y entra en el bolsillo de quien la cobra. El rescate pasa de un tesoro a otro.
- **La riqueza está en los graneros.** Un reino de esta época casi no tiene oro. El arca de guerra junta parte del grano que a cada pueblo le sobra y paga con él al cambio de veinte por uno. Medido en dos guerras de cuatro años del mundo antiguo, antes y después: lo recaudado sube de 546 a 1.263 y los sueldos impagos bajan de 725 a 500; en los dos primeros años, de 377 a 63. La cantidad de soldados no cambió.
- **Huestes más grandes.** Con soldada, las primeras huestes de dos guerras de prueba pasan de 80 a 106 y de 103 a 127. Vale 1,6 medidas de grano por persona, sale del arca o del granero del pueblo y sólo atrae a gente pobre y apta. En mundos naturales de 45 años, empezar con 40 personas por civilización en vez de 16 lleva la población de unas 320 a unas 620; con la soldada, la hueste más grande de tres mundos pasó de 17, 19 y 23 a 53, 23 y 32.
- **Precio de un mercenario.** Cobraba unas siete veces lo que un soldado; ahora, cerca del doble, y cuatro de grano al firmar.
- **El llamado tiene freno.** Parte de la forma de sociedad y lo achican la despensa, la cosecha, el desgano y el cansancio. Ningún oficio del que come el pueblo se vacía.
- **Una maniobra pide cabeza, instrucción y unidades.** Si falta algo puede ordenarse igual y salir mal. La ficha dice qué falta.
- **La raza inclina, no obliga.** Lo que depende del cuerpo no se aprende. El resto se copia peleando o firmando la paz.

## Equilibrio medido

Todos contra todos, con bandos cambiados para que el terreno no favorezca a nadie. El número es victorias menos derrotas por combate.

| Llano, sólo infantería | Media | Monte | Media |
|---|---|---|---|
| Falange hoplítica | +0,53 | Orden abierto | +0,75 |
| Falange macedónica | +0,32 | Muro de escudos | +0,54 |
| Muro de escudos | +0,29 | Línea | +0,40 |
| Orden abierto | −0,06 | Falange hoplítica | −0,44 |
| Testudo | −0,51 | Falange macedónica | −0,88 |

Entre maniobras, con armas combinadas en el llano: mantener la posición +0,31, flanco +0,29, contraataque +0,15, doble envolvimiento +0,04, orden oblicuo −0,28 y embestida −0,51. Son 16 combates por cruce: diferencias de menos de 0,2 no dicen nada. El flanco le ganaba a todas; ahora quien espera guarda gente suelta y le sale al paso.
