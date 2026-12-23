import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

// The preset also aliases react and react-dom to preact/compat, for @xyflow/react.
export default defineConfig({
  plugins: [preact()],
});
