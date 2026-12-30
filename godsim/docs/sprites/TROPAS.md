# Tropas: qué falta dibujar

Hoy las figuras de cada clase se arman con el cuerpo y la ropa de la hoja más piezas chicas dibujadas por código (`src/render/art/troops.ts`). Si en la hoja aparece un dibujo con el nombre de abajo, el juego lo usa en lugar del suyo, sin tocar nada más.

Valen las reglas de [SPRITES.md](SPRITES.md): PNG transparente, sin suavizado, miran a la derecha, contorno `#2F262B`, y el color del reino en los tres magentas (`#FF66FF`, `#FF00FF`, `#990099`). El apoyo es abajo al centro.

## Piezas que llevan los soldados

| Archivo | Ancho × alto | Qué es | Lleva color del reino |
|---|---|---|---|
| `tropa_escudo_torre` | 13 × 19 | Escudo alto de la infantería pesada. Tapa del hombro a la rodilla | sí |
| `tropa_rodela` | 10 × 10 | Escudo chico y redondo de la infantería ligera | sí |
| `tropa_jabalinas` | 10 × 27 | Tres jabalinas a la espalda | no |
| `tropa_pica` | 6 × 62 | Pica entera, de pie. El juego la baja cuando pelean | no |
| `tropa_hachon` | 15 × 38 | Hacha grande de dos manos | no |
| `tropa_arco` | 16 × 34 | Arco tenso con flecha, a la derecha | no |
| `tropa_carcaj` | 9 × 15 | Carcaj con flechas | no |
| `tropa_ballesta` | 22 × 15 | Ballesta de costado, apuntando a la derecha | no |
| `tropa_honda` | 20 × 13 | Honda girando sobre la cabeza, con la piedra | no |
| `tropa_capucha` | 15 × 12 | Capucha del explorador, de perfil | no |
| `tropa_penacho` | 13 × 9 | Penacho del casco de la infantería y la caballería pesadas | sí |
| `tropa_penacho_oro` | 13 × 11 | Penacho dorado de las tropas escogidas | no |
| `tropa_capa` | 13 × 19 | Capa de las tropas escogidas, vista desde atrás | sí |
| `tropa_lanza_gallardete` | 17 × 48 | Lanza de jinete con banderín | sí |
| `tropa_gualdrapa` | 27 × 17 | Tela que cubre el caballo de la caballería pesada. Calza sobre `animal_caballo` | sí |
| `tropa_carro` | 31 × 24 | Caja y rueda del carro de guerra. El caballo va aparte, a la derecha | sí |
| `tropa_mazo` | 14 × 33 | Mazo de ingeniero | no |
| `tropa_tablon` | 8 × 34 | Tablón a la espalda del ingeniero | no |
| `tropa_baculo` | 13 × 42 | Bastón de mago con la piedra encendida | no |
| `tropa_toca` | 15 × 15 | Sombrero de mago | sí |

## Signos junto al estandarte

De un solo color (`#1B1D22`) sobre transparente, para leerse a 12 píxeles. Medida: **9 × 9**.

`icono_tropa_infante` (escudo), `icono_tropa_tirador` (arco), `icono_tropa_jinete` (cabeza de caballo), `icono_tropa_asedio` (máquina), `icono_tropa_mago` (estrella), `icono_tropa_vista` (ojo).

## Lo que más ganaría con un dibujo propio

1. **Caballo al galope con jinete**, 44 × 40 y cuatro cuadros. Hoy el jinete es un infante apoyado sobre un caballo de tres cuadros.
2. **Arquero tirando**, 28 × 34 y tres cuadros: espera, tensa y suelta. Hoy el brazo no acompaña al arco.
3. **Piquero con la pica baja**, 60 × 32 y dos cuadros. Hoy se inclina la pica pero no el cuerpo.
4. **Carro de guerra completo**, 62 × 40 y tres cuadros, con dos caballos y dos personas.

Estos cuatro todavía no tienen lugar en el código: habría que sumarlos cuando estén.
