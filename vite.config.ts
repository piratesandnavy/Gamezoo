import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    // React 18 cannot accept the JSX source runtime's injected refs on
    // ordinary function components. Keep the tagger's other features.
    mode === "development" && componentTagger({ jsxSource: false }),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: {
        enabled: false, // Strategy 3: Never register SW in dev/preview
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        navigateFallbackDenylist: [/^\/~oauth/],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        importScripts: ["/sw-push.js"],
        runtimeCaching: [
          {
            urlPattern: /\/auth\/v1\//,
            handler: "NetworkOnly",
          },
          {
            urlPattern: /\/rest\/v1\//,
            handler: "NetworkOnly",
          },
          {
            urlPattern: /\/realtime\/v1\//,
            handler: "NetworkOnly",
          },
          {
            urlPattern: /\/storage\/v1\//,
            handler: "NetworkOnly",
          },
          {
            urlPattern: /\/functions\/v1\//,
            handler: "NetworkOnly",
          },
        ],
      },
      manifest: {
        name: "GameZoo Central",
        short_name: "GameZoo",
        description: "Your arcade of AI-native games",
        theme_color: "#7c3aed",
        background_color: "#0f0f1a",
        display: "standalone",
        orientation: "portrait",
        categories: ["games", "entertainment"],
        icons: [
          {
            src: "/pwa-icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
