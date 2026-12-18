import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("UPI importer does not contain statement-specific payee alias dictionaries", async () => {
  const source = await readFile(new URL("../upi-tracker.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /importPayeeAliases|normalizeImportedPayee|verifiedPayeeAliases/);
  assert.match(source, /desc=clean\(description\)/);
  assert.match(source, /function makeRow/);
  assert.match(source, /if\(!person\|\//);
});
