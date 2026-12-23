# GODSIM

Simulador de mundos vivos: se genera un mundo, se sueltan pueblos y se observa qué historia hacen. Se modela la tierra, se interviene con dones y desastres, y se puede jugar con cualquier persona del mundo.

```bash
npm install
npm run dev        # desarrollo
npm run build      # genera dist/index.html, un único archivo que se abre con doble clic
npm test           # pruebas de los sistemas críticos
npm run sim -- alfa 200   # simulación sin interfaz: semilla y años
npm run valle -- 500 30    # valle de prueba: habitantes y años
```

- [ARCHITECTURE.md](ARCHITECTURE.md): cómo está hecho y por qué.
- [ROADMAP.md](ROADMAP.md): qué está terminado, qué no y qué sigue.

Controles: arrastrar o WASD para mover, rueda o pellizco para acercar, espacio para pausar, 1 a 5 para la velocidad, `[` y `]` para el pincel, Escape para soltar la herramienta.
