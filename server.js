import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  scrypt,
  randomBytes,
  randomInt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { readFileSync, mkdirSync } from "node:fs";
import { day, shift } from "./public/common.js";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));
const { scenarios, cats } = JSON.parse(
  readFileSync(join(root, "public/library.json")),
);
const random = () => randomBytes(24).toString("base64url");
const digest = (s) => createHash("sha256").update(s).digest("hex");
async function derive(pass, salt = random()) {
  const hash = await promisify(scrypt)(pass, salt, 64, {
    N: 32768,
    maxmem: 64 * 1024 * 1024,
  });
  return salt + "." + hash.toString("hex");
}
function requireThat(
  ok,
  message = "Check the information and try again.",
  status = 400,
) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function str(val, max = 500, min = 1) {
  requireThat(
    typeof val === "string" &&
      val.trim().length >= min &&
      val.trim().length <= max,
  );
  return val.trim();
}
function num(val, max = 1e8) {
  requireThat(Number.isInteger(val) && val >= 0 && val <= max);
  return val;
}
function date(val) {
  requireThat(
    /^\d{4}-\d\d-\d\d$/.test(val) &&
      Number.isFinite(Date.parse(val)) &&
      shift(val, 0) === val,
  );
  return val;
}
function password(val) {
  requireThat(
    typeof val === "string" && val.trim().length >= 12 && val.length <= 200,
    "Use a password of 12–200 characters.",
  );
  return val;
}
function login(val) {
  const value = str(val, 60).toLowerCase();
  requireThat(
    /^[a-z0-9._@-]+$/.test(value),
    "Use letters, numbers, @, dots, hyphens or underscores for staff IDs.",
  );
  return value;
}
function series(fn) {
  return Array.from({ length: 42 }, (_, i) => fn(i + 1));
}
function demoData(run) {
  series((i) => {
    const uid = i + 1;
    run(
      "INSERT INTO people(id,name,login,role) VALUES(?,?,?,?)",
      uid,
      ["Ailsa", "Callum", "Iona", "Ross", "Amy", "Fraser"][i % 6] +
        " " +
        String(i).padStart(2, "0"),
      "worker" + i,
      "staff",
    );
    if (i > 38) return;
    for (let j = 0; j < 16; j++) {
      const s = (i * 7 + j * 13) % 100;
      const cat = scenarios[s].cat;
      const risk = (i + j * 3) % 11;
      const answer =
        risk === 0 || ([1, 3].includes(cat) && risk === 1)
          ? 2
          : risk < ([1, 3].includes(cat) ? 5 : 2)
            ? 1
            : 0;
      run(
        "INSERT INTO attempts(person,scenario,answer,confidence,day,first,barrier) VALUES(?,?,?,?,?,?,?)",
        uid,
        s,
        answer,
        (i + j) % 4,
        shift(day(), -((i + j * 2) % 26)),
        1,
        answer ? (i + j) % 6 : 0,
      );
    }
    if (i % 3)
      run(
        "INSERT INTO attempts(person,scenario,answer,confidence,day,first,barrier) VALUES(?,?,?,?,?,?,?)",
        uid,
        (i * 7) % 100,
        i % 7 ? 0 : 1,
        2,
        day(),
        0,
        0,
      );
  });
  for (let s = 0; s < 5; s++)
    run(
      "INSERT INTO tasks(person,scenario,start,due,author) VALUES(?,?,?,?,1)",
      2,
      s,
      day(),
      shift(day(), 6),
    );
}
export async function app({
  file = ":memory:",
  demo = false,
  secure = false,
  initial = process.env.INITIAL_PASSWORD,
} = {}) {
  const db = new DatabaseSync(file);
  db.exec(readFileSync(join(root, "schema.sql"), "utf8"));
  const one = (sql, ...p) => db.prepare(sql).get(...p);
  const all = (sql, ...p) => db.prepare(sql).all(...p);
  const run = (sql, ...p) => db.prepare(sql).run(...p);
  function transact(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const out = fn();
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  if (!one("SELECT id FROM people")) {
    requireThat(
      demo || initial,
      "For setup set INITIAL_PASSWORD to a private passphrase of at least 12 characters.",
    );
    run(
      "INSERT INTO people(name,login,role,secret) VALUES('Service manager','manager','manager',?)",
      demo ? null : await derive(password(initial)),
    );
    if (demo) demoData(run);
  }
  const dummy = await derive(random());
  const limits = new Map();
  const clean = setInterval(() => {
    limits.clear();
    run("DELETE FROM sessions WHERE expiry<?", Date.now());
  }, 600000);
  clean.unref();
  function issue(id) {
    const code = random().slice(0, 16);
    run(
      "UPDATE people SET secret=NULL,activation=?,expires=? WHERE id=?",
      digest(code),
      Date.now() + 48 * 3600000,
      id,
    );
    run("DELETE FROM sessions WHERE person=?", id);
    return code;
  }
  const cookie = (key, seconds) =>
    "huddle=" +
    key +
    "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
    seconds +
    (secure ? "; Secure" : "");
  const find = (id) =>
    one(
      "SELECT id,name,role,login,active FROM people WHERE active=1 AND id=?",
      num(id),
    );
  function worker(id) {
    const p = find(id);
    requireThat(p?.role === "staff", "Choose an active staff member.");
    return p;
  }
  function roomInfo(code, user) {
    const room = one("SELECT * FROM rooms WHERE code=?", str(code, 8));
    requireThat(
      room && (room.phase !== "closed" || user.role === "manager"),
      "This huddle is unavailable.",
      404,
    );
    const member = one(
      "SELECT voted FROM attendees WHERE room=? AND person=?",
      code,
      user.id,
    );
    const { a, b, c, ...rest } = room,
      total = a + b + c;
    return {
      ...rest,
      total,
      voted: !!member?.voted,
      joined: !!member,
      counts: room.phase !== "open" && total >= 3 ? [a, b, c] : null,
      attendance:
        user.role === "manager"
          ? all("SELECT person FROM attendees WHERE room=?", code).map(
              (r) => r.person,
            )
          : undefined,
    };
  }
  async function api(op, b, req, res) {
    const token = digest(
      req.headers.cookie?.match(/(?:^|;\s*)huddle=([\w-]+)/)?.[1] || "",
    );
    const me = one(
      "SELECT p.id,p.name,p.login,p.role FROM people p JOIN sessions s ON p.id=s.person WHERE s.token=? AND s.expiry>? AND p.active=1",
      token,
      Date.now(),
    );
    const today = day();
    if (op === "status") return { me, demo };
    if (["login", "activate", "demo"].includes(op)) {
      let account;
      if (op === "demo") {
        requireThat(demo, "Demo disabled.", 403);
        account = find(b.role === "manager" ? 1 : 2);
      } else {
        const key = login(b.login);
        limits.set(key, (limits.get(key) || 0) + 1);
        requireThat(
          limits.get(key) <= 12,
          "Too many attempts. Wait ten minutes.",
          429,
        );
        account = one("SELECT * FROM people WHERE login=? AND active=1", key);
        const denied =
          "Check your staff ID and password or ask for a fresh activation code.";
        if (op === "activate") {
          const hash = digest(str(b.code, 60));
          requireThat(
            account?.activation === hash && account.expires > Date.now(),
            denied,
            403,
          );
          const secret = await derive(password(b.password));
          requireThat(
            run(
              "UPDATE people SET secret=?,activation=NULL,expires=NULL WHERE id=? AND activation=? AND active=1",
              secret,
              account.id,
              hash,
            ).changes,
            denied,
            403,
          );
        } else {
          const ref = account?.secret || dummy;
          str(b.password, 200, 0);
          const check = await derive(b.password, ref.split(".")[0]);
          requireThat(
            timingSafeEqual(Buffer.from(ref), Buffer.from(check)) &&
              account?.secret &&
              one(
                "SELECT id FROM people WHERE id=? AND secret=? AND active=1",
                account.id,
                ref,
              ),
            denied,
            403,
          );
        }
        limits.delete(key);
      }
      const sid = random();
      run("DELETE FROM sessions WHERE token=?", token);
      run(
        "INSERT INTO sessions VALUES(?,?,?)",
        digest(sid),
        account.id,
        Date.now() + 8 * 3600000,
      );
      res.setHeader("Set-Cookie", cookie(sid, 28800));
      return {};
    }
    requireThat(me, "Please sign in again.", 401);
    const id = me.id,
      manager = me.role === "manager";
    if (op === "logout") {
      run("DELETE FROM sessions WHERE token=?", token);
      res.setHeader("Set-Cookie", cookie("", 0));
      return {};
    }
    if (op === "state") {
      const data = {
        me,
        demo,
        today,
        resources: all(
          "SELECT * FROM resources WHERE live=1 ORDER BY id DESC",
        ).map((r) =>
          !manager && r.review <= today ? { ...r, url: "", content: "" } : r,
        ),
        attempts: all(
          "SELECT id,person,scenario,answer,confidence,day,first,barrier" +
            (manager ? "" : ",reflection") +
            " FROM attempts WHERE person=? OR ? ORDER BY day DESC,id DESC",
          id,
          +manager,
        ),
        tasks: all(
          "SELECT * FROM tasks WHERE person=? OR ? ORDER BY due",
          id,
          +manager,
        ),
        actions: all(
          "SELECT * FROM actions WHERE subject=? OR owner=? OR ? ORDER BY due",
          id,
          id,
          +manager,
        ),
      };
      if (manager) {
        data.people = all(
          "SELECT id,login,name,active,role,activation IS NOT NULL AS pending FROM people ORDER BY name",
        );
        data.rooms = all("SELECT code FROM rooms ORDER BY rowid DESC").map(
          (r) => roomInfo(r.code, me),
        );
      }
      return data;
    }
    if (op === "room") return roomInfo(b.code, me);
    if (op === "join" || op === "vote") {
      const room = roomInfo(b.code, me);
      requireThat(
        room.phase === "open" && room.host !== id,
        "Voting is closed or you are the host.",
      );
      if (op === "join")
        run(
          "INSERT OR IGNORE INTO attendees(room,person) VALUES(?,?)",
          b.code,
          id,
        );
      else
        transact(() => {
          const col = ["a", "b", "c"][num(b.vote, 2)];
          requireThat(
            run(
              "UPDATE attendees SET voted=1 WHERE room=? AND person=? AND voted=0",
              b.code,
              id,
            ).changes,
            "Join first and vote only once.",
            409,
          );
          run(
            "UPDATE rooms SET " + col + "=" + col + "+1 WHERE code=?",
            b.code,
          );
        });
      return roomInfo(b.code, me);
    }
    if (op === "attempt") {
      requireThat(!manager, "Use a staff account to record practice.", 403);
      const s = num(b.scenario, 99),
        key = id + ":" + str(b.request, 100);
      return transact(() => {
        const existing = one("SELECT id FROM attempts WHERE request=?", key);
        if (existing) return existing;
        const first = !one(
          "SELECT id FROM attempts WHERE person=? AND scenario=?",
          id,
          s,
        );
        const result = run(
          "INSERT INTO attempts(person,scenario,answer,confidence,day,first,request) VALUES(?,?,?,?,?,?,?)",
          id,
          s,
          num(b.answer, 2),
          num(b.confidence, 3),
          today,
          +first,
          key,
        );
        run(
          "UPDATE tasks SET completed=? WHERE person=? AND scenario=? AND start<=? AND completed IS NULL",
          today,
          id,
          s,
          today,
        );
        return { id: result.lastInsertRowid };
      });
    }
    if (op === "reflect") {
      requireThat(
        run(
          "UPDATE attempts SET barrier=?,reflection=? WHERE id=? AND person=?",
          b.barrier === null ? null : num(b.barrier, 5),
          str(b.reflection, 1000, 0),
          num(b.id),
          id,
        ).changes,
        "Record unavailable.",
        404,
      );
      return {};
    }
    if (op === "closeAction") {
      requireThat(
        run(
          "UPDATE actions SET closed=?,outcome=? WHERE id=? AND (owner=? OR ?) AND closed IS NULL",
          today,
          str(b.outcome),
          num(b.id),
          id,
          +manager,
        ).changes,
        "Action unavailable.",
        403,
      );
      return {};
    }
    requireThat(manager, "Manager access required.", 403);
    if (op === "invite") {
      requireThat(
        Array.isArray(b.list) && b.list.length > 0 && b.list.length <= 150,
        "Enter up to 150 staff.",
      );
      return transact(() =>
        b.list.map((row) => {
          const key = login(row.login);
          requireThat(
            !one("SELECT id FROM people WHERE login=?", key),
            "Staff ID already exists: " + key,
          );
          const staff = run(
            "INSERT INTO people(login,name,role) VALUES(?,?,?)",
            key,
            str(row.name, 80),
            row.role === "manager" ? "manager" : "staff",
          );
          return { login: key, code: issue(staff.lastInsertRowid) };
        }),
      );
    }
    if (op === "reset" || op === "disable") {
      requireThat(find(b.id) && b.id !== id, "Choose another active account.");
      if (op === "reset") return { code: issue(b.id) };
      run(
        "UPDATE people SET active=0,secret=NULL,activation=NULL WHERE id=?",
        b.id,
      );
      run("DELETE FROM sessions WHERE person=?", b.id);
      return {};
    }
    if (op === "assign") {
      const start = date(b.start),
        due = date(b.due);
      requireThat(
        start >= today && due >= start,
        "Choose a start date from today and a due date on or after it.",
      );
      const targets = b.person
        ? [worker(b.person)]
        : all("SELECT id FROM people WHERE role='staff' AND active=1");
      requireThat(targets.length, "Add staff before assigning practice.");
      requireThat(
        Array.isArray(b.scenarios) &&
          b.scenarios.length &&
          b.scenarios.length <= 100,
        "Select scenarios.",
      );
      return transact(() => {
        let count = 0;
        for (const p of targets)
          for (const s of b.scenarios) {
            count += run(
              "INSERT OR IGNORE INTO tasks(person,scenario,start,due,author) VALUES(?,?,?,?,?)",
              p.id,
              num(s, 99),
              start,
              due,
              id,
            ).changes;
          }
        return { count };
      });
    }
    if (op === "publish") {
      const url = str(b.url, 600, 0);
      requireThat(
        !url || (/^https:\/\//i.test(url) && URL.canParse(url)),
        "Use an HTTPS link.",
      );
      requireThat(date(b.review) > today, "Choose a future review date.");
      const title = str(b.title, 100),
        cat = num(b.cat, cats.length);
      transact(() => {
        run("UPDATE resources SET live=0 WHERE title=? AND cat=?", title, cat);
        run(
          "INSERT INTO resources(cat,title,version,content,url,review,author,published) VALUES(?,?,?,?,?,?,?,?)",
          cat,
          title,
          str(b.version, 50),
          str(b.content, 4000),
          url,
          b.review,
          id,
          today,
        );
      });
      return {};
    }
    if (op === "withdraw") {
      run("UPDATE resources SET live=0 WHERE id=?", num(b.id));
      return {};
    }
    if (op === "host") {
      let code;
      do {
        code = String(randomInt(100000, 1000000));
      } while (one("SELECT code FROM rooms WHERE code=?", code));
      const order = ["012", "021", "102", "120", "201", "210"][randomInt(6)];
      run(
        "INSERT INTO rooms(code,scenario,host,day,phase,sequence) VALUES(?,?,?,?,'open',?)",
        code,
        num(b.scenario, 99),
        id,
        today,
        order,
      );
      return roomInfo(code, me);
    }
    if (op === "phase" || op === "attendance") {
      const room = roomInfo(b.code, me);
      if (op === "attendance") {
        worker(b.person);
        run(
          "INSERT OR IGNORE INTO attendees(room,person) VALUES(?,?)",
          room.code,
          b.person,
        );
      } else {
        const next = { open: "revealed", revealed: "closed" }[room.phase];
        requireThat(
          next && next === b.phase,
          "Refresh to see the current huddle.",
        );
        run(
          "UPDATE rooms SET phase=?,notes=? WHERE code=?",
          next,
          str(b.notes || "", 800, 0),
          room.code,
        );
      }
      return roomInfo(room.code, me);
    }
    if (op === "action") {
      requireThat(find(b.owner), "Choose an active owner.");
      if (b.subject) {
        worker(b.subject);
        requireThat(
          b.subject === b.owner || find(b.owner).role === "manager",
          "Only a manager or the staff member can own an individual review.",
        );
      }
      if (b.room) roomInfo(b.room, me);
      requireThat(date(b.due) >= today, "Choose a review date from today.");
      run(
        "INSERT INTO actions(subject,owner,room,topic,day,due) VALUES(?,?,?,?,?,?)",
        b.subject || null,
        b.owner,
        b.room || null,
        str(b.topic),
        today,
        b.due,
      );
      return {};
    }
    requireThat(false, "Unknown request.", 404);
  }
  const types = {
    html: "text/html",
    css: "text/css",
    js: "text/javascript",
    json: "application/json",
    png: "image/png",
    svg: "image/svg+xml",
    ttf: "font/ttf",
    txt: "text/plain",
  };
  const http = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:" +
        (path === "/offline.html" ? "; script-src 'unsafe-inline'" : ""),
    );
    try {
      if (path.startsWith("/api/")) {
        requireThat(
          req.method === "POST" &&
            req.headers["x-huddle"] === "1" &&
            req.headers["content-type"] === "application/json" &&
            (!req.headers.origin ||
              new URL(req.headers.origin).host === req.headers.host),
          "Use the app on this server.",
          403,
        );
        let body = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          body += part;
          requireThat(body.length <= 50000, "Request too large.", 413);
        }
        let input;
        try {
          input = JSON.parse(body);
        } catch {
          requireThat(false);
        }
        requireThat(input && typeof input === "object");
        const result = await api(path.slice(5), input, req, res);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result));
      } else {
        const file = path === "/" ? "index.html" : path.slice(1);
        requireThat(
          /^[a-z0-9.-]+$/.test(file) && types[file.split(".").pop()],
          "Not found.",
          404,
        );
        const content = readFileSync(join(root, "public", file));
        res.writeHead(200, { "Content-Type": types[file.split(".").pop()] });
        res.end(content);
      }
    } catch (e) {
      res.writeHead(e.status || (e.code === "ENOENT" ? 404 : 500), {
        "Content-Type": "application/json",
      });
      res.end(
        JSON.stringify({
          error: e.status ? e.message : "Request unavailable.",
        }),
      );
    }
  });
  http.on("close", () => {
    clearInterval(clean);
    db.close();
  });
  return http;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const demo = process.argv.includes("--demo");
  process.umask(0o077);
  const dir = process.env.DATA_DIR || join(root, "data");
  if (!demo) mkdirSync(dir, { recursive: true });
  const port = Number(process.env.PORT || 3000);
  const host = demo ? "127.0.0.1" : process.env.HOST || "127.0.0.1";
  const http = await app({
    demo,
    file: demo ? ":memory:" : join(dir, "care.sqlite"),
    secure: process.env.SECURE_COOKIES === "1",
  });
  http.listen(port, host, () =>
    console.log(
      "Care Practice Huddle " +
        (demo ? "(fictional demo) " : "") +
        "on " +
        host +
        ":" +
        port,
    ),
  );
}
