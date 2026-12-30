import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/chat": "http://localhost:3001",
      "/health": "http://localhost:3001",
      "/course": "http://localhost:3001",
      "/feedback": "http://localhost:3001",
      "/opened": "http://localhost:3001",
      "/creator/": "http://localhost:3001",
      "/uploads": "http://localhost:3001",
      "/courses": "http://localhost:3001",
      "/quiz": "http://localhost:3001",
    },
  },
});
