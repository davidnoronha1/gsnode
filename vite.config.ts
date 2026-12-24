import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

// The preset also aliases react and react-dom to preact/compat, for @xyflow/react and Radix UI.
export default defineConfig({
  plugins: [preact()],
  resolve: {
    dedupe: ["preact", "preact/hooks", "preact/compat", "preact/jsx-runtime", "react", "react-dom"],
  },
});
