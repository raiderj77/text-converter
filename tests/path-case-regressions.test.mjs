import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "..");
const conversionsPath = path.join(root, "lib/conversions.ts");
const source = fs.readFileSync(conversionsPath, "utf8");

function loadConversions() {
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const testModule = { exports: {} };
  new Function("module", "exports", output)(testModule, testModule.exports);
  return testModule.exports;
}

const { toPathCase, conversions } = loadConversions();

test("toPathCase converts space-separated words", () => {
  assert.equal(toPathCase("hello world"), "hello/world");
});

test("toPathCase splits camelCase boundaries", () => {
  assert.equal(toPathCase("helloWorld"), "hello/world");
});

test("toPathCase splits acronym-to-word boundaries", () => {
  assert.equal(toPathCase("HTTPServer"), "http/server");
});

test("toPathCase splits on underscores and spaces", () => {
  assert.equal(toPathCase("snake_case input"), "snake/case/input");
});

test("toPathCase returns empty string for empty input", () => {
  assert.equal(toPathCase(""), "");
});

test("registry contains exactly one path-case entry bound to toPathCase", () => {
  const matches = conversions.filter((entry) => entry.id === "path-case");
  assert.equal(matches.length, 1);
  assert.equal(matches[0].fn, toPathCase);
  assert.equal(matches[0].category, "developer");
});
