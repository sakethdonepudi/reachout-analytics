/**
 * Client bundle secret check. Run after `npm run build`.
 *   npx tsx scripts/client-bundle.test.ts
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";

function walk(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root)) {
    const path = `${root}/${entry}`;
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...walk(path));
    else if (/\.(js|mjs|css)$/.test(entry)) out.push(path);
  }
  return out;
}

const files = walk(".next/static");
const hits = files.filter((file) => readFileSync(file, "utf8").includes("262828"));
assert.deepEqual(hits, [], `DP code found in client bundle: ${hits.join(", ")}`);
console.log(`CLIENT BUNDLE 1 passed (${files.length} assets)`);
