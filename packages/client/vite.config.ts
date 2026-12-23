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
          groups: [{ name: "manual", test: /srd[\\/]data[\\/](?!.*monsters)/ }],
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
