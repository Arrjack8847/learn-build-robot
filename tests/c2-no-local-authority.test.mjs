// C2.8 guard: the application and the localhost review server must not reach the
// test-only SQLite harness in scripts/v2/backend (see scripts/v2/backend/TEST-ONLY.md).
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const harness = join(root, "scripts", "v2", "backend") + "/";
const importPattern = /(?:\bfrom\s*|\bimport\s*\(?\s*)["'`]([^"'`]+)["'`]/g;

function walkSource(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walkSource(full, out);
    else if (/\.(ts|tsx|mjs|js)$/.test(name)) out.push(full);
  }
  return out;
}

function resolveRelative(from, spec) {
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, base + ".mjs", base + ".js", base + ".ts", join(base, "index.mjs")]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

test("src/ never imports the scripts/v2/backend harness or node:sqlite", () => {
  const offenders = [];
  for (const file of walkSource(join(root, "src"))) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(importPattern)) {
      const spec = match[1];
      if (spec === "node:sqlite" || spec.includes("scripts/v2/backend")) offenders.push(relative(root, file) + " -> " + spec);
      if (spec.startsWith(".") && resolve(dirname(file), spec).startsWith(harness)) offenders.push(relative(root, file) + " -> " + spec);
    }
  }
  assert.deepEqual(offenders, []);
});

test("localhost review server import graph excludes the harness and node:sqlite", () => {
  const entry = join(root, "scripts", "v2", "start-local-cloud-review.mjs");
  assert.ok(existsSync(entry), "review entry exists");
  const seen = new Set();
  const offenders = [];
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (file.startsWith(harness)) offenders.push(relative(root, file));
    for (const match of readFileSync(file, "utf8").matchAll(importPattern)) {
      const spec = match[1];
      if (spec === "node:sqlite") offenders.push(relative(root, file) + " -> node:sqlite");
      if (spec.startsWith(".")) {
        const next = resolveRelative(file, spec);
        if (next) visit(next);
      }
    }
  };
  visit(entry);
  assert.deepEqual(offenders, []);
});
