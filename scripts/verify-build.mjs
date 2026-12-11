// Checks the built entry: it imports only its peers, it holds no eval and no Function constructor
// (a formula is text and must never become code), the ES module and CommonJS export the same
// names, and every path package.json promises exists.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const PEERS = /^@handijitcom\/(?:date|decimal|tr)$/;
const CODE_FROM_TEXT = /\beval\s*\(|\bFunction\s*\(|\bimport\s*\(/;

const failures = [];
const fail = (message) => failures.push(message);

const IMPORT_PATTERN = /^import\s[\s\S]*?from\s+["']([^"']+)["'];?$/gm;
const REQUIRE_PATTERN = /require\(["']([^"']+)["']\)/g;

const esm = readFileSync("build/index.mjs", "utf8");
const cjs = readFileSync("build/index.cjs", "utf8");
const specifiers = new Set([
  ...[...esm.matchAll(IMPORT_PATTERN)].map((match) => match[1]),
  ...[...cjs.matchAll(REQUIRE_PATTERN)].map((match) => match[1]),
]);
for (const specifier of specifiers) {
  if (!PEERS.test(specifier)) {
    fail(`build/index: imports "${specifier}", which is not a peer`);
  }
}
for (const [file, code] of [
  ["build/index.mjs", esm],
  ["build/index.cjs", cjs],
]) {
  const found = CODE_FROM_TEXT.exec(code);
  if (found !== null) fail(`${file}: "${found[0]}" can turn text into code`);
}

const require = createRequire(import.meta.url);
const esmNames = Object.keys(
  await import(pathToFileURL("build/index.mjs").href)
).sort();
const cjsNames = Object.keys(require("../build/index.cjs")).sort();
if (JSON.stringify(esmNames) !== JSON.stringify(cjsNames)) {
  fail(
    `build/index: ES module exports [${esmNames}] but CommonJS exports [${cjsNames}]`
  );
}

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const promised = new Set([manifest.main, manifest.module, manifest.types]);
const collect = (target) => {
  if (typeof target === "string") promised.add(target);
  else if (target !== null && typeof target === "object") {
    Object.values(target).forEach(collect);
  }
};
collect(manifest.exports);
for (const path of promised) {
  if (!existsSync(path))
    fail(`package.json promises ${path}, which the build lacks`);
}

if (failures.length > 0) {
  for (const message of failures) console.error(`verify-build: ${message}`);
  process.exit(1);
}
console.log(
  `verify-build: ${esmNames.length} exports, imports only [${[...specifiers].sort()}], no eval, ${promised.size} promised paths OK`
);
