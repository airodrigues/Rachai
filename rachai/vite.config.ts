import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// `--mode teste` usa um banco local à parte (.wrangler/state-teste), para conferir
// telas sem tocar nos dados de quem está usando o app em desenvolvimento.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    cloudflare(mode === "teste" ? { persistState: { path: ".wrangler/state-teste" } } : {}),
    VitePWA({
      // a pessoa decide quando atualizar: um aviso aparece e ela toca em "Atualizar"
      registerType: "prompt",
      includeAssets: ["favicon.ico", "icon.svg", "apple-touch-icon-180x180.png"],
      manifest: {
        name: "Rachaí",
        short_name: "Rachaí",
        description: "A conta de todo mundo, rachada sem briga.",
        lang: "pt-BR",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#f3f5f7",
        theme_color: "#1d46c2",
        icons: [
          { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
        navigateFallback: "/index.html",
        // a API nunca passa pelo service worker: dado de saldo não pode vir de cache antigo
        navigateFallbackDenylist: [/^\/api\//, /^\/agenda-teste/],
        cleanupOutdatedCaches: true,
        // a parte das notificações (push, toque na notificação) fica em public/push-sw.js
        importScripts: ["push-sw.js"],
      },
    }),
  ],
}));
