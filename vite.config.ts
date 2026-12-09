import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("echarts") || id.includes("zrender")) return "vendor-echarts";
          if (id.includes("@dnd-kit")) return "vendor-dnd";
          if (id.includes("motion") || id.includes("framer-motion")) return "vendor-motion";
          if (id.includes("@reduxjs") || id.includes("react-redux") || id.includes("immer")) {
            return "vendor-redux";
          }
          if (id.includes("lucide-react")) return "vendor-icons";
          if (id.includes("react-dom") || id.includes("react")) return "vendor-react";
          return "vendor-misc";
        },
      },
    },
  },
});
