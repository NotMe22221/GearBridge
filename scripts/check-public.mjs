// Checks the hostable bundle in public/ without a browser:
//  - every required public file exists and parses;
//  - the manifest's references resolve (network file, front agent, actions module);
//  - the reference runtime is byte-for-byte the agentic-web 0.1.0 copy;
//  - no key, token or secret-looking string is in any public file;
//  - sample data is labelled.
// Exit code 1 on any failure.
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pub = path.join(root, "public");
const failures = [];
const passes = [];
const ok = (msg) => passes.push(msg);
const fail = (msg) => failures.push(msg);

async function exists(rel) {
  try {
    await stat(path.join(pub, rel));
    return true;
  } catch {
    return false;
  }
}

async function json(rel) {
  const text = await readFile(path.join(pub, rel), "utf8");
  return JSON.parse(text);
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

// 1. Required files.
const required = [
  "index.html",
  "agent-manifest.json",
  "gearbridge.network.json",
  "gearbridge.hocon",
  "links.json",
  "agent-mcp.json",
  ".well-known/nsdeploy.json",
  ".well-known/nsdeploy-agent.json",
  "runtime/index.js",
  "runtime/sandbox-worker.js",
  "js/site/app.js",
  "js/site/site-actions.js",
  "js/core/dataset.js",
  "DATA_FORMAT.md",
  "_headers",
];
for (const rel of required) {
  if (await exists(rel)) ok(`present: ${rel}`);
  else fail(`missing: ${rel}`);
}
for (const rel of required.filter((r) => r.endsWith(".json"))) {
  try {
    await json(rel);
    ok(`parses: ${rel}`);
  } catch (e) {
    fail(`does not parse: ${rel}: ${e.message}`);
  }
}

// 2. Manifest references.
const manifest = await json("agent-manifest.json");
const entry = manifest.networks?.[0];
if (!entry?.name || !entry.front_man || !entry.hocon) fail("manifest.networks[0] needs name, front_man and hocon");
else {
  const networkRel = entry.hocon.replace(/^\.\//, "");
  if (await exists(networkRel)) ok(`manifest hocon resolves: ${entry.hocon}`);
  else fail(`manifest hocon does not resolve: ${entry.hocon}`);
  const network = await json(networkRel);
  const names = (network.tools || []).map((a) => a.name);
  if (names.includes(entry.front_man)) ok(`front_man ${entry.front_man} is an agent in the network`);
  else fail(`front_man ${entry.front_man} not in network`);
  const links = await json("links.json");
  if (links.version === 1 && Object.hasOwn(links.networks || {}, entry.name)) ok("links.json names the network");
  else fail("links.json must be version 1 and name the network");
}
const moduleRel = manifest.actions?.module?.replace(/^\.\//, "");
if (moduleRel && (await exists(moduleRel))) ok(`actions.module resolves: ${manifest.actions.module}`);
else fail(`actions.module does not resolve: ${manifest.actions?.module}`);
if (manifest.deployment?.mode === "static") ok("deployment.mode is static");
else fail("deployment.mode must be static");
if (manifest.peer_policy?.mode === "closed") ok("peer_policy is closed");
else fail("peer_policy should be closed (GearBridge contacts no peers)");
const headers = await readFile(path.join(pub, "_headers"), "utf8");
for (const rel of ["/agent-manifest.json", "/gearbridge.network.json", "/links.json", "/.well-known/nsdeploy.json"]) {
  const block = headers.split(/\n(?=\/)/).find((b) => b.startsWith(rel + "\n"));
  if (block && block.includes("Access-Control-Allow-Origin: *")) ok(`_headers: CORS for ${rel}`);
  else fail(`_headers: no CORS for ${rel}`);
}

// 3. Runtime unchanged.
const sums = (await readFile(path.join(root, "vendor/agentify-website/runtime.sha256"), "utf8")).trim().split(/\r?\n/);
let changed = 0;
for (const line of sums) {
  const [hash, file] = line.split(/\s+\*?/);
  const rel = file.replace(/^\.\//, "");
  const data = await readFile(path.join(pub, "runtime", rel));
  if (createHash("sha256").update(data).digest("hex") !== hash) {
    changed += 1;
    fail(`runtime file changed: runtime/${rel}`);
  }
}
if (!changed) ok(`runtime unchanged: ${sums.length} files match agentic-web 0.1.0`);

// 4. Secrets.
const patterns = [
  [/sk-(proj-|ant-)?[A-Za-z0-9_-]{20,}/, "OpenAI/Anthropic-style key"],
  [/AKIA[0-9A-Z]{16}/, "AWS access key id"],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, "GitHub token"],
  [/xox[abprs]-[A-Za-z0-9-]{10,}/, "Slack token"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
  [/Bearer\s+[A-Za-z0-9._-]{24,}/, "literal bearer token"],
  [/"(api[_-]?key|apiKey|secret|token|password)"\s*:\s*"[^"]{6,}"/i, "key/secret field with a value"],
];
let scanned = 0;
for (const file of await walk(pub)) {
  const rel = path.relative(pub, file).replace(/\\/g, "/");
  if (/\.(png|jpg|ico)$/i.test(rel)) continue;
  if (/(^|\/)\.env/.test(rel)) fail(`env file in public: ${rel}`);
  const text = await readFile(file, "utf8");
  scanned += 1;
  for (const [re, label] of patterns) {
    const m = re.exec(text);
    if (m) fail(`possible ${label} in ${rel}: ${m[0].slice(0, 12)}…`);
  }
}
if (!failures.some((f) => f.startsWith("possible"))) ok(`no secrets found in ${scanned} public files`);

// 5. No demo data ships. Fixture names (tests/fixtures/), the names of the retired sample
//    desks, and sample/fictional wording must not appear in any public file outside the
//    unmodified runtime. The page must start from an empty state.
const fixtureDir = path.join(root, "tests", "fixtures");
const banned = new Set(["TEST FIXTURE", "SAMPLE DATA", "SAMPLE INVENTORY", "fictional", "Northgate", "Riverside", "Lantern Hall", "Quarry Engineering"]);
for (const f of await readdir(fixtureDir)) {
  const fx = JSON.parse(await readFile(path.join(fixtureDir, f), "utf8"));
  for (const list of [fx.desks, fx.locations]) for (const x of list || []) banned.add(x.name);
  if (fx.source) banned.add(fx.source);
}
let demoHits = 0;
for (const file of await walk(pub)) {
  const rel = path.relative(pub, file).replace(/\\/g, "/");
  if (rel.startsWith("runtime/") || /\.(png|jpg|ico|svg)$/i.test(rel)) continue;
  const text = await readFile(file, "utf8");
  for (const word of banned) {
    if (text.toLowerCase().includes(word.toLowerCase())) {
      demoHits += 1;
      fail(`demo/fixture text "${word}" in public/${rel}`);
    }
  }
}
if (!demoHits) ok(`no demo or fixture data in public files (${banned.size} names checked)`);
const html = await readFile(path.join(pub, "index.html"), "utf8");
const state = await readFile(path.join(pub, "js/site/state.js"), "utf8");
if (/id="empty-state"/.test(html) && /new GearBridgeStore\(\)/.test(state)) ok("page starts from an empty state (no data passed to the store)");
else fail("page must start from an empty state");
if (await exists("DATA_FORMAT.md")) ok("data format documented at public/DATA_FORMAT.md");
else fail("public/DATA_FORMAT.md missing");

for (const p of passes) console.log(`ok   ${p}`);
for (const f of failures) console.log(`FAIL ${f}`);
console.log(failures.length ? `\n${failures.length} check(s) failed.` : `\nAll ${passes.length} public-artifact checks passed.`);
process.exitCode = failures.length ? 1 : 0;
