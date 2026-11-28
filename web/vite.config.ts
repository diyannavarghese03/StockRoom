import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development the web app calls the API through this proxy, so the
// browser only ever talks to http://localhost:5173.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:4000",
      "/socket.io": { target: "http://localhost:4000", ws: true },
    },
  },
});
