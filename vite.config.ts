import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => ({
  plugins: [angular(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  resolve: {
    alias: [
      {
        find: '../../../environments/environment',
        replacement: fileURLToPath(
          new URL(
            mode === 'production'
              ? './src/environments/environment.prod.ts'
              : './src/environments/environment.ts',
            import.meta.url,
          ),
        ),
      },
    ],
  },
  appType: 'spa',
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
}));
