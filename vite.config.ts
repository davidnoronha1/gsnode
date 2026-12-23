import { fileURLToPath, URL } from "node:url";
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

const uiSrc = fileURLToPath(new URL("../../ui/src", import.meta.url));

// The preset also aliases react and react-dom to preact/compat, for @xyflow/react and Radix UI.
export default defineConfig({
  plugins: [preact()],
  resolve: {
    alias: {
      "@md/ui": uiSrc,
    },
    dedupe: ["preact", "preact/hooks", "preact/compat", "preact/jsx-runtime", "react", "react-dom"],
  },
});
