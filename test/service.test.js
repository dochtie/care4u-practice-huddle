import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { app } from "../server.js";
import { shift, day, measures } from "../public/common.js";

test("100 scenarios, three feedback options and seven areas", () => {
  const { scenarios, cats } = JSON.parse(readFileSync("public/library.json"));
  assert.equal(scenarios.length, 100);
  assert.equal(new Set(scenarios.map((s) => s.title)).size, 100);
  assert.deepEqual(
    cats.map((_, i) => scenarios.filter((s) => s.cat === i).length),
    [15, 14, 14, 15, 14, 14, 14],
  );
  scenarios.forEach((s, i) => {
    assert.equal(i, s.id);
    assert.equal(s.choices.length, 3);
    for (const [choice, feedback] of s.choices) assert.ok(choice && feedback);
    assert.ok(
      s.principle &&
        s.story &&
        s.why &&
        s.steps.length >= 2 &&
        s.prompt.endsWith("?"),
    );
  });
});
test("Edinburgh dates and first-attempt measures", () => {
  assert.equal(day(new Date("2026-07-01T23:30Z")), "2026-07-02");
  assert.equal(shift("2026-03-29", 1), "2026-03-30");
  assert.equal(measures([]).score, "—");
  assert.equal(
    measures([{ answer: 0 }, { answer: 2, confidence: 3 }]).priority,
    1,
  );
});
test("service rollout, ownership, anonymous tally and restart", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "care-test-"));
  const file = join(dir, "care.sqlite");
  const password = randomBytes(22).toString("hex");
  let server, url;
  async function start(initial) {
    server = await app({ file, initial });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    url = "http://127.0.0.1:" + server.address().port;
  }
  async function stop() {
    server.close();
    await once(server, "close");
  }
  await start(password);
  t.after(async () => {
    if (server.listening) await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  function client() {
    let cookie = "";
    return async (op, b = {}, status = 200) => {
      const res = await fetch(url + "/api/" + op, {
        method: "POST",
        body: JSON.stringify(b),
        headers: {
          cookie,
          "content-type": "application/json",
          "x-huddle": "1",
          origin: url,
        },
      });
      const payload = await res.json();
      assert.equal(
        res.status,
        status,
        op + " " + JSON.stringify(payload).slice(0, 150),
      );
      if (res.headers.has("set-cookie")) {
        assert.match(
          res.headers.get("set-cookie"),
          /HttpOnly; SameSite=Strict/,
        );
        cookie = res.headers.get("set-cookie").split(";")[0];
      }
      return payload;
    };
  }
  const m = client(),
    a = client(),
    b = client(),
    c = client();
  await m("state", {}, 401);
  await m("demo", {}, 403);
  await m("login", { login: "manager", password });
  const list = Array.from({ length: 45 }, (_, i) => ({
    login: "ed" + i,
    name: "Worker " + i,
  }));
  const codes = await m("invite", { list });
  assert.equal(codes.length, 45);
  await m(
    "invite",
    { list: [{ login: "extra", name: "Extra" }, list[0]] },
    400,
  );
  assert.equal((await m("state")).people.length, 46);
  for (const [i, client] of [a, b, c].entries())
    await client("activate", { ...codes[i], password });
  await client()("activate", { ...codes[0], password }, 403);
  const staff = await a("state");
  assert.ok(!staff.people);
  await a("invite", { list }, 403);
  await a("publish", {}, 403);
  await a("host", {}, 403);
  const task = {
    start: day(),
    due: shift(day(), 6),
    scenarios: [0, 1, 2, 3, 4],
  };
  assert.equal((await m("assign", task)).count, 225);
  assert.equal((await m("assign", task)).count, 0);
  assert.equal((await a("state")).tasks.length, 5);
  const r = { scenario: 0, answer: 2, confidence: 3, request: "once" };
  const first = await a("attempt", r);
  assert.equal(first.id, (await a("attempt", r)).id);
  await a("attempt", { ...r, answer: 0, request: "again" });
  await a("attempt", { ...r, scenario: 999 }, 400);
  await a("reflect", { ...first, barrier: 2, reflection: "private" });
  await b("reflect", { ...first, barrier: 2, reflection: "other" }, 404);
  const summary = await m("state");
  assert.equal(summary.attempts[1].reflection, undefined);
  assert.equal(summary.attempts[1].barrier, 2);
  assert.deepEqual(
    summary.attempts.map((x) => x.first),
    [0, 1],
  );
  assert.equal(summary.tasks.filter((t) => t.completed).length, 1);
  assert.equal((await b("state")).attempts.length, 0);
  const action = {
    topic: "Review",
    subject: staff.me.id,
    owner: staff.me.id,
    due: day(),
  };
  await m("action", action);
  assert.equal((await b("state")).actions.length, 0);
  await b("closeAction", { id: 1, outcome: "Wrong owner" }, 403);
  await a("closeAction", { id: 1, outcome: "Reviewed" });
  const resource = {
    title: "Example",
    cat: 0,
    content: "Policy",
    version: "v1",
    review: shift(day(), 2),
    url: "",
  };
  await m("publish", resource);
  await m("publish", { ...resource, version: "v2" });
  assert.equal((await b("state")).resources.length, 1);
  await m("publish", { ...resource, url: "http://example.org" }, 400);
  for (const n of [2, 3]) {
    const { code } = await m("host", { scenario: 0 });
    await a("vote", { code, vote: 0 }, 409);
    await Promise.all(
      [a, b, c].slice(0, n).map(async (user, i) => {
        await user("join", { code });
        await user("vote", { code, vote: i });
      }),
    );
    await a("vote", { code, vote: 1 }, 409);
    const open = await m("room", { code });
    assert.equal(open.counts, null);
    assert.equal(open.total, n);
    assert.equal(open.attendance.length, n);
    assert.equal(open.a, undefined);
    await a("phase", { code, phase: "revealed" }, 403);
    await m("phase", { code, phase: "revealed" });
    const result = await a("room", { code });
    assert.equal(result.attendance, undefined);
    assert.deepEqual(result.counts, n === 3 ? [1, 1, 1] : null);
    await b("vote", { code, vote: 1 }, 400);
    await m("phase", { code, phase: "closed", notes: "Example" });
  }
  await m("disable", { id: staff.me.id });
  await a("state", {}, 401);
  await stop();
  await start();
  await m("logout");
  await m("login", { login: "manager", password });
  assert.equal((await m("state")).rooms.length, 2);
  assert.equal((await m("state")).tasks.length, 225);
});
