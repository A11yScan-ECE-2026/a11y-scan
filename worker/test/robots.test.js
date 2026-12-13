import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { loadRobots } from "../src/robots.js";

function serve(handler) {
  return new Promise((resolve) => {
    const s = http.createServer(handler).listen(0, () => resolve(s));
  });
}

test("robots.txt : les chemins interdits sont refusés", async () => {
  const s = await serve((req, res) => res.end("User-agent: *\nDisallow: /private/\n"));
  const origin = `http://localhost:${s.address().port}`;
  const robots = await loadRobots(origin, "A11yScanBot/1.0");
  assert.equal(robots.isAllowed(origin + "/"), true);
  assert.equal(robots.isAllowed(origin + "/private/secret.html"), false);
  s.close();
});

test("pas de robots.txt (404) : tout est autorisé", async () => {
  const s = await serve((req, res) => { res.statusCode = 404; res.end(); });
  const origin = `http://localhost:${s.address().port}`;
  const robots = await loadRobots(origin, "A11yScanBot/1.0");
  assert.equal(robots.isAllowed(origin + "/private/x"), true);
  s.close();
});
