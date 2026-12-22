import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const server = "http://localhost:4000";

export default defineConfig({
  plugins: [react()],
  // three.js alone is bigger than the default warning, and only the 3D view loads it.
  build: { target: "es2023", chunkSizeWarningLimit: 700 },
  server: {
    proxy: { "/assets/": server, "/assets": server, "/live": { target: server, ws: true } },
  },
});
