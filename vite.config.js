import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { headerHtml, footerHtml } from './src/nav.js';

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

// Üst menü ve alt bilgi HTML'e gömülür: sayfa açılırken içerik kaymaz
const layoutHtml = {
  name: 'card-check-layout',
  transformIndexHtml(html) {
    const page = html.match(/<body data-page="([^"]+)"/)?.[1] ?? '';
    return html
      .replace(/<header id="site-header"(?: class="([^"]*)")?><\/header>/, (_, cls) => `<header id="site-header" class="site-header${cls ? ` ${cls}` : ''}">${headerHtml(page)}\n    </header>`)
      .replace('<footer id="site-footer"></footer>', `<footer id="site-footer" class="site-footer">${footerHtml()}\n    </footer>`);
  },
};

export default defineConfig({
  base: './',
  plugins: [layoutHtml],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: r('./index.html'),
        hilo: r('./hi-lo.html'),
        poker: r('./poker.html'),
        istatistik: r('./istatistik.html'),
        antrenman: r('./antrenman.html'),
        blackjack: r('./blackjack.html'),
        ayarlar: r('./ayarlar.html'),
      },
      output: {
        // Three.js ayrı bir dosyada: sayfalar arasında önbellekten gelir
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
});
