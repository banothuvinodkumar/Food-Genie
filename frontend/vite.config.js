import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import process from "node:process";
const proxy = {
  "/api": { target: process.env.API_PROXY_TARGET || "http://127.0.0.1:4000", changeOrigin: true },
  "/uploads": { target: process.env.API_PROXY_TARGET || "http://127.0.0.1:4000", changeOrigin: true },
};
export default defineConfig({
  plugins: [react()],
  server: { port: Number(process.env.VITE_DEV_PORT) || 5173, strictPort: true, proxy },
  preview: { proxy },
});
