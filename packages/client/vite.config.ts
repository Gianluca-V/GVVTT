import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const server = "http://localhost:4000";

export default defineConfig({
  plugins: [react()],
  build: { target: "es2023" },
  server: {
    proxy: { "/assets/": server, "/assets": server, "/live": { target: server, ws: true } },
  },
});
