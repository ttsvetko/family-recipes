import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => ({
  plugins: [angular(), {
    name: 'recipe-offline-shell',
    apply: 'build',
    writeBundle(options, bundle) {
      if (!options.dir) return;
      const compiled = Object.values(bundle).map(item => item.type === "chunk" ? item.code : "").join("");
      const prod = "family-recipes-8bbd3";
      const dev = "family-recipes-dev-8bbd3";
      const local = "demo-family-recipes";
      const expected = mode === "production" ? prod : mode === "cloud" ? dev : local;
      if ([prod, dev, local].some(id => compiled.includes(id) !== (id === expected))) {
        this.error("Unexpected Firebase project in " + mode + " build");
      }
      const assets = Object.keys(bundle).filter(file => /\.(js|css|woff2)$/.test(file)).sort();
      const worker = readFileSync('public/sw.js', 'utf8');
      const hash = createHash('sha256').update(worker).update(assets.join('|'));
      const index = join(options.dir, 'index.html');
      const html = readFileSync(index, 'utf8');
      hash.update(html);
      for (const file of ['public/icons/app-32.png','public/icons/app-180.png','public/icons/app-192.png','public/icons/symbols.ttf','public/manifest.webmanifest','public/offline.html']) {
        hash.update(readFileSync(file));
      }
      const version = hash.digest('hex').slice(0,16);
      writeFileSync(index, html.replace('</head>', `<meta name="app-version" content="${version}"></head>`));
      writeFileSync(join(options.dir,'sw.js'),worker.replace('/* assets */',JSON.stringify(assets).slice(1,-1)).replace('development',version));
    },
  }],
  optimizeDeps: {
    // Pre-bundle lazy editor dependencies with the Angular runtime on cold dev starts.
    entries: ['src/main.ts', 'src/app/pages/*.page.ts', 'src/app/features/**/*.page.ts'],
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
              : mode === 'cloud' ? './src/environments/environment.cloud.ts'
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
            { name: 'framework', priority: 2, test: /node_modules\/(?:@angular\/(?:core|common|platform-browser|router|forms)|rxjs)\// },
            { name: 'firebase-auth', priority: 1, test: /src\/app\/core\/firebase\/firebase\.client\.ts$/ },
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
