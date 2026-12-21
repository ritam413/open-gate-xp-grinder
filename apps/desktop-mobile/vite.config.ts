import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Tauri reads devUrl on port 1420 and ignores unrelated Rust files during HMR.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
