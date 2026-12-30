import { defineConfig, transformWithOxc } from "vite";
import react from "@vitejs/plugin-react";

const jsxInJsPlugin = {
  name: "treat-js-files-as-jsx",
  enforce: "pre",
  async transform(code, id) {
    if (!/\/src\/.*\.js$/.test(id.replace(/\\/g, "/"))) return null;
    if (!/<[A-Za-z>/]/.test(code)) return null;
    return transformWithOxc(code, id, {
      lang: "jsx",
      jsx: { runtime: "automatic" },
    });
  },
};

export default defineConfig({
  base: "/Car-Parts-Shop.github.io/",
  plugins: [
    jsxInJsPlugin,
    react({
      include: /\.[jt]sx?$/,
    }),
  ],
  optimizeDeps: {
    rolldownOptions: {
      moduleTypes: {
        ".js": "jsx",
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
  },
});
