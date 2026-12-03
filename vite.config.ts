import path from "path";
import { fileURLToPath } from "url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { marketingHtml } from "./build/marketing-html";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    marketingHtml(),
  ].filter(Boolean),
  build: {
    rollupOptions: {
      input: { app: path.resolve(__dirname, "index.html"), qr: path.resolve(__dirname, "qr-generator.html") },
    },
  },
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
}));
