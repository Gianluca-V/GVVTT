import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const server = "http://localhost:4000";

export default defineConfig({
  plugins: [react()],
  build: {
    target: "es2023",
    // three.js, which only the 3D view loads, and the texts of the manual are long by themselves.
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "manual", test: /srd[\\/]data[\\/](?!.*monsters)/ },
            // Together, so that zod is already set up when the rest creates its schemas.
            { name: "zod", test: /node_modules[\\/]zod[\\/]|client[\\/]src[\\/]setup/ },
          ],
        },
      },
    },
  },
  server: {
    proxy: {
      "/assets/": server,
      "/assets": server,
      "/api": server,
      "/modules": server,
      "/live": { target: server, ws: true },
    },
  },
});
