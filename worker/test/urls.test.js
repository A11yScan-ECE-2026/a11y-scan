import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl, isSameSite } from "../src/urls.js";

test("normalizeUrl retire l'ancre et résout les liens relatifs", () => {
  assert.equal(normalizeUrl("/a#x", "http://site.test/"), "http://site.test/a");
});
test("normalizeUrl ignore mailto, fichiers et autres protocoles", () => {
  assert.equal(normalizeUrl("mailto:a@b.c", "http://site.test/"), null);
  assert.equal(normalizeUrl("/doc.pdf", "http://site.test/"), null);
  assert.equal(normalizeUrl("javascript:void(0)", "http://site.test/"), null);
});
test("isSameSite compare les domaines", () => {
  assert.equal(isSameSite("http://site.test/x", "http://site.test/"), true);
  assert.equal(isSameSite("http://autre.test/x", "http://site.test/"), false);
});
