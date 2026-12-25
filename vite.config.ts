import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => ({
  plugins: [angular()],
  optimizeDeps: {
    // Pre-bundle lazy editor dependencies with the Angular runtime on cold dev starts.
    entries: ['src/main.ts', 'src/app/pages/*.page.ts'],
    include: [
      '@angular/core', '@angular/common', '@angular/forms',
      '@angular/material/dialog', '@angular/material/autocomplete',
      '@angular/cdk/bidi', '@angular/cdk/scrolling', '@angular/cdk/text-field',
    ],
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  resolve: {
    dedupe: ['@angular/core', '@angular/common', '@angular/forms', '@angular/cdk', '@angular/material'],
    alias: [
      {
        find: /^(?:\.\.?\/)+environments\/environment$/,
        replacement: fileURLToPath(
          new URL(
            mode === 'demo'
              ? './src/environments/environment.demo.ts'
              : mode === 'production'
              ? './src/environments/environment.prod.ts'
              : './src/environments/environment.ts',
            import.meta.url,
          ),
        ),
      },
    ],
  },
  appType: 'spa',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Priorities keep shared runtime code out of the navigation bundle.
            { name: 'framework', priority: 2, test: /node_modules\/(?:@angular\/(?:core|common|platform-browser|router|forms)|rxjs)\// },
            { name: 'firebase-auth', priority: 1, test: /src\/app\/core\/firebase\/firebase\.client\.ts$/ },
            { name: 'navigation', test: /src\/app\/app\.component\.ts$/ },
            { name: 'category-grid', test: /src\/app\/features\/recipes\/category-grid\.component\.ts$/ },
            {
              name: 'recipe-data',
              test: /src\/app\/(?:domain\/recipes\/recipe\.model|data-access\/(?:recipes\/recipe\.service|recipes\/recipe-document|favorites\/favorite\.service))\.ts$/,
              includeDependenciesRecursively: false,
            },
            // Firestore imports RE2. Keep it lazy alongside the database SDK.
            { name: 're2', test: /node_modules\/re2js\// },
          ],
        },
      },
    },
  },
}));
