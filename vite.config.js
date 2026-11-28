import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  base: './',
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
        // Three.js ayrý bir dosyada: sayfalar arasýnda önbellekten gelir
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
});
