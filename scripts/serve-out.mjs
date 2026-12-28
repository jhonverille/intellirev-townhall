// Serves the built app from out/ the way Firebase Hosting does: /login answers with login.html,
// and an unknown address with 404.html. For checking a build on this computer: npm start [-- port]
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "out");
const port = Number(process.argv[2]) || 3000;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain; charset=utf-8",
  ".json": "application/json", ".ico": "image/x-icon", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2",
};

const isFile = (file) => file.startsWith(root + path.sep) && existsSync(file) && statSync(file).isFile();

const find = (url) => {
  try {
    const asked = path.join(root, decodeURIComponent(new URL(url, "http://localhost").pathname));
    return [asked, `${asked}.html`, path.join(asked, "index.html")].find(isFile);
  } catch {
    return undefined; // a malformed address
  }
};

if (!existsSync(path.join(root, "index.html"))) {
  console.error("There is no build yet. Run npm run build first.");
  process.exit(1);
}

createServer((req, res) => {
  const file = find(req.url);
  const body = file ?? path.join(root, "404.html");
  res.writeHead(file ? 200 : 404, { "Content-Type": TYPES[path.extname(body)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
  createReadStream(body).pipe(res);
}).listen(port, () => console.log(`Townhall is on http://localhost:${port}`));
