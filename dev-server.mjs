// Local preview: static files plus the /api/ask function, the way Vercel serves them.
// Run: node dev-server.mjs [port] [seconds-to-live]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
const ask = createRequire(import.meta.url)("./api/ask.js");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".pdf": "application/pdf", ".jpg": "image/jpeg", ".png": "image/png" };
const root = new URL(".", import.meta.url).pathname;
const port = Number(process.argv[2] || 8740);

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/ask") return ask({ query: Object.fromEntries(url.searchParams) }, res);
  const file = join(root, normalize(url.pathname === "/" ? "/index.html" : url.pathname));
  if (!file.startsWith(root)) { res.statusCode = 403; return res.end(); }
  try {
    res.setHeader("content-type", TYPES[extname(file)] || "application/octet-stream");
    res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end("not found"); }
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));
if (process.argv[3]) setTimeout(() => process.exit(0), Number(process.argv[3]) * 1000);
