import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

// `vite build --mode demo` builds the hosted preview instead: same page, with a mock backend
// and sample data (src/demo/), into web/dist-demo. It never touches board/static.
const demoEntry: Plugin = {
  name: "demo-entry",
  transformIndexHtml: { order: "pre", handler: (html) => html.replace("/src/main.tsx", "/src/demo/main.tsx") },
}

// Built files go into the Python package (board/static) so `pip install .` needs no Node.
// vendor/ and icons/ already live there, so don't empty the folder.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === "demo" ? [demoEntry] : [])],
  base: "/static/",
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build:
    mode === "demo"
      ? { outDir: "dist-demo/static", emptyOutDir: true, assetsDir: "assets" }
      : { outDir: "../board/static", emptyOutDir: false, assetsDir: "assets" },
  server: { proxy: { "/api": "http://127.0.0.1:8000", "^/static/(vendor/|chart[.]|board[.])": "http://127.0.0.1:8000" } },
}))
