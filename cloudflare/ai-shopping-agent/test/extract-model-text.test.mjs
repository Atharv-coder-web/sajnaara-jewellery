import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const match = source.match(/function extractModelText\(result\)\s*\{[\s\S]*?\n\}/);
assert.ok(match, "extractModelText function must exist");
const extractModelText = new Function("return (" + match[0] + ")")();

test("reads Workers AI chat-completion content", () => {
  assert.equal(
    extractModelText({ choices: [{ message: { content: "AI reply" } }] }),
    "AI reply"
  );
});

test("prefers chat-completion content when multiple formats exist", () => {
  assert.equal(
    extractModelText({
      choices: [{ message: { content: "preferred" } }],
      response: "fallback"
    }),
    "preferred"
  );
});

test("preserves existing response formats", () => {
  assert.equal(extractModelText("plain"), "plain");
  assert.equal(extractModelText({ response: "response" }), "response");
  assert.equal(extractModelText({ output_text: "output" }), "output");
  assert.equal(extractModelText({ text: "text" }), "text");
});

test("returns an empty string when no text is available", () => {
  for (const value of [null, undefined, {}, { choices: [] }, { choices: [{ message: {} }] }]) {
    assert.equal(extractModelText(value), "");
  }
});
