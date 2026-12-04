import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        rag: resolve(import.meta.dirname, 'projetos/rag.html'),
        tokenmeter: resolve(import.meta.dirname, 'projetos/tokenmeter.html'),
        atendimento: resolve(import.meta.dirname, 'projetos/atendimento.html'),
      },
    },
  },
});
