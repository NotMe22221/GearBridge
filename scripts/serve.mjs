// Local static server for public/, for testing and recording only. Binds to 127.0.0.1.
// Why not `python -m http.server`: its listen backlog is 5, and on Windows the burst of
// ~30 ES-module requests gets connections reset, so the agent runtime fails to import.
// This server also applies the rules in public/_headers (CORS and the worker CSP), so
// the headers a Netlify/Cloudflare-style host would send can be checked locally.
//
// Usage: node scripts/serve.mjs [port]     (default 8090)
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const port = Number(process.argv[2] || process.env.PORT || 8090);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

/** Parse Netlify-style _headers: a path line, then indented "Name: value" lines. */
async function loadHeaderRules() {
  const rules = [];
  let text = "";
  try {
    text = await readFile(path.join(root, "_headers"), "utf8");
  } catch {
    return rules;
  }
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      current = { path: line.trim(), headers: [] };
      rules.push(current);
    } else if (current) {
      const i = line.indexOf(":");
      if (i > 0) current.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}

const rules = await loadHeaderRules();

const server = createServer(async (req, res) => {
  try {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    let urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (urlPath.endsWith("/")) urlPath += "index.html";
    const file = path.resolve(root, "." + urlPath);
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    const info = await stat(file).catch(() => null);
    if (!info || !info.isFile() || path.basename(file) === "_headers") {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    const headers = {
      "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    };
    for (const rule of rules) if (rule.path === urlPath) for (const [k, v] of rule.headers) headers[k] = v;
    res.writeHead(200, headers);
    if (req.method === "HEAD") res.end();
    else res.end(await readFile(file));
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }).end("Server error");
    console.error(error);
  }
});

server.listen(port, "127.0.0.1", 511, () => {
  console.log(`GearBridge: http://127.0.0.1:${port}/  (serving ${root}; Ctrl+C to stop)`);
});
