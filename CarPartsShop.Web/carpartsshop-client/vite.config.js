import { defineConfig, transformWithOxc } from "vite";
import react from "@vitejs/plugin-react";

const jsxInJsPlugin = {
  name: "treat-js-files-as-jsx",
  enforce: "pre",
  async transform(code, id) {
    const norm = id.replace(/\\/g, "/");
    if (!/\/src\/.*\.js$/.test(norm)) return null;
    if (/\.test\.js$/.test(norm)) return null;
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
      exclude: [/node_modules/, /\.test\.js$/],
    }),
  ],
  test: {
    environment: "node",
    include: ["src/__tests__/**/*.test.js"],
  },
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
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("react-dom") || id.includes("react-router") || id.includes("/react/")) {
              return "react-vendor";
            }
            if (id.includes("react-bootstrap") || id.includes("bootstrap") || id.includes("@restart")) {
              return "ui-vendor";
            }
            if (id.includes("@tanstack") || id.includes("axios")) {
              return "data-vendor";
            }
          }
          return undefined;
        },
      },
    },
  },
});
