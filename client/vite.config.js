import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo, el cliente llama a /api/... y Vite lo reenvía a la API en el
// puerto 3000 quitando el prefijo /api. Así página y API comparten origen
// (no hace falta CORS) y las rutas de React (/jugadores/3) no chocan con las
// de la API (/jugadores/3).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:3000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
