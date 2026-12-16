import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["x-grid-logo.png", "pixcomp.svg", "x-grid-apple.png"],
      manifest: {
        id: "./",
        name: "X Grid",
        short_name: "X Grid",
        lang: "es",
        description: "Hojas de cálculo libres, online y offline.",
        theme_color: "#006847",
        background_color: "#f3f7f4",
        display: "standalone",
        start_url: "./",
        scope: "./",
        categories: ["productivity", "utilities"],
        icons: [
          { src: "x-grid-192.png", sizes: "192x192", type: "image/png" },
          { src: "x-grid-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "x-grid-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg}"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        navigateFallback: "index.html",
      },
    }),
  ],
  test: { environment: "jsdom", include: ["src/**/*.test.ts"] },
});
