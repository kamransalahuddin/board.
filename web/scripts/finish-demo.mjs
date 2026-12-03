// After `vite build --mode demo`: put index.html at the site root and copy the files the page
// loads from /static/ (vendored libraries, icons, chart frame) next to the built assets.
import { cpSync, renameSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const web = join(dirname(fileURLToPath(import.meta.url)), "..")
const out = join(web, "dist-demo")
const pkgStatic = join(web, "..", "board", "static")
renameSync(join(out, "static", "index.html"), join(out, "index.html"))
for (const f of ["vendor", "icons", "chart.html", "chart.js", "board.svg", "MagicUI-LICENSE.txt"]) {
  cpSync(join(pkgStatic, f), join(out, "static", f), { recursive: true })
}
