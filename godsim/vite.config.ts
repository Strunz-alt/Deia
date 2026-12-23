import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// El juego se compila a un único HTML autocontenido: se puede abrir con doble clic o alojar en cualquier lado.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  // Las pruebas simulan décadas enteras: necesitan minutos, no segundos.
  test: { testTimeout: 90_000, hookTimeout: 90_000 },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
