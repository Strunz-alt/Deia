import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// El juego se compila a un único HTML autocontenido: se puede abrir con doble clic o alojar en cualquier lado.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
