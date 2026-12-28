import { icon } from "./icons.js";
import {
  levels,
  confidence,
  barriers,
  shift,
  rate,
  measures,
} from "./common.js";

const $ = (s) => document.querySelector(s);
const main = $("#main");
const { cats, scenarios: S } = await (await fetch("library.json")).json();
let d,
  manager,
  noticeTimer,
  poll,
  route,
  param,
  extra,
  period = "30",
  filter = -1,
  query = "",
  limit = 12,
  room,
  requestId;
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const join = (arr, fn) => arr.map(fn).join("");
const unique = (arr) => [...new Set(arr)];
const date = (s) =>
  s
    ? new Date(s + "T12:00:00Z").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Europe/London",
      })
    : "—";
const person = (id) => d.people?.find((p) => p.id === id);
const name = (id) =>
  esc(person(id)?.name || (id === d.me.id ? d.me.name : "Manager"));
const staff = () => d.people.filter((p) => p.role === "staff" && p.active);
const title = (id) => esc(S[id].title);
const h = (label, pre = "Care4U 24/7 · Edinburgh") =>
  `<div><div class="eyebrow">${pre}</div><h1>${label}</h1></div>`;
const box = (heading, content) =>
  `<section class="panel"><h2>${heading}</h2>${content}</section>`;
const empty = (s) => `<div class="empty">${s}</div>`;
const list = (a, fn, msg = "Nothing here yet.") =>
  a.length ? `<div class="list">${join(a, fn)}</div>` : empty(msg);
const btn = (action, label, value = "", cls = "ghost") =>
  `<button type="button" class="${cls}" data-action="${action}" data-value="${esc(value)}">${label}</button>`;
const link = (to, label, cls = "link") =>
  `<a href="#${to}" class="${cls}">${label}</a>`;
const chip = (label, c = "") => `<span class="chip ${c}">${label}</span>`;
const bar = (v, n, cls = "") =>
  `<div class="bar"><span class="${cls}" style="width:${n ? (v / n) * 100 : 0}%"></span></div>`;
const metric = (label, value, info) =>
  `<div class="metric"><small>${label}</small><strong>${value}</strong><small>${info}</small></div>`;
const table = (head, rows) =>
  `<div class="table"><table><thead><tr>${join(head, (x) => `<th>${x}</th>`)}</tr></thead><tbody>${join(rows, (r) => `<tr>${join(r, (c) => `<td>${c}</td>`)}</tr>`)}</tbody></table></div>`;
const option = (v, l, current) =>
  `<option value="${esc(v)}" ${String(v) === String(current) ? "selected" : ""}>${esc(l)}</option>`;
const categoryOptions = (selected, all = true) =>
  (all ? option(-1, "All categories", selected) : "") +
  join(cats, ([label], i) => option(i, label, selected));
const tag = (i) =>
  `<span class="tag" style="--tone:${cats[i][3]};--tint:${cats[i][4]}"><span class="tile">${icon(cats[i][2], 23)}</span>${cats[i][1]}</span>`;
const field = (label, content) =>
  `<label class="field">${label}${content}</label>`;
const input = (label, key, type = "text", attrs = 'required maxlength="100"') =>
  field(label, `<input name="${key}" type="${type}" ${attrs}>`);
const select = (label, key, opts) =>
  field(label, `<select name="${key}" required>${opts}</select>`);
const textarea = (label, key, max = 500, required = true) =>
  field(
    label,
    `<textarea name="${key}" maxlength="${max}" ${required ? "required" : ""}></textarea>`,
  );
const form = (op, body, submit, attrs = "") =>
  `<form data-op="${op}" ${attrs}>${body}<button>${submit}</button></form>`;
const deadline = (label, key, n) =>
  input(
    label,
    key,
    "date",
    `required min="${d.today}" value="${shift(d.today, n)}"`,
  );
const optionsPeople = (a, id) =>
  join(a, (p) => option(p.id, p.name + " · " + p.login, id));
const privacy =
  "<small>Keep names and identifying details of people receiving care out of this record.</small>";
function toast(message, error = false) {
  clearTimeout(noticeTimer);
  $("#notice").textContent = message;
  $("#notice").className = error ? "error" : "";
  noticeTimer = setTimeout(() => ($("#notice").textContent = ""), 5000);
}
async function api(op, data = {}) {
  const r = await fetch("/api/" + op, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Huddle": "1" },
    body: JSON.stringify(data),
  });
  const result = await r.json();
  if (!r.ok) {
    if (r.status === 401) signOut();
    throw Error(result.error);
  }
  return result;
}
async function refresh() {
  d = await api("state");
  manager = d.me.role === "manager";
}
function signOut() {
  clearInterval(poll);
  location.replace("/");
}
function navigate(to) {
  if (location.hash === "#" + to) render();
  else location.hash = to;
}
function show(html) {
  main.innerHTML = html;
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function loginView(demo, activate = false) {
  const fields =
    input(
      "Staff ID",
      "login",
      "text",
      'required autocomplete="username" autocapitalize="none"',
    ) +
    (activate ? input("One-time activation code", "code") : "") +
    input(
      activate ? "Create a password · at least 12 characters" : "Password",
      "password",
      "password",
      `required minlength="12" maxlength="200" autocomplete="${activate ? "new" : "current"}-password"`,
    );
  show(`<div class="hero"><div>${h("Ready for a huddle?", "Care at home & housing support")}<p>Practise a care decision in two minutes. Reflect on what helped and plan your next step.</p></div></div><div class="grid">
 ${demo ? box("Explore the demo", `<p>Try the service with 42 fictional staff. Changes disappear on restart. Never enter real information here.</p>${btn("demo", "Open manager portal", "manager", "")}${btn("demo", "Open staff portal", "staff")}`) : box(activate ? "Set up your account" : "Sign in", form(activate ? "activate" : "login", fields, activate ? "Activate and sign in" : "Sign in " + icon("arrow")) + btn("toggleLogin", activate ? "Return to sign in" : "Activate an account or reset a password", activate ? "login" : "activate", "flat") + "<small>Ask your manager for a new code if you need access. Sign out on shared devices.</small>")}
 ${box("Your learning record", '<p>Managers can review practice choices, confidence, barriers and follow-up actions for supervision. Personal reflection text stays out of manager reports.</p><p>Live huddles record attendance separately from anonymous vote totals. Practice alone cannot establish competence.</p><a href="/offline.html">Practise privately without signing in →</a>')}
 </div>`);
}
function navigation() {
  const tabs = manager
    ? [
        ["home", "Overview", "all"],
        ["team", "Staff", "group"],
        ["assign", "Assignments", "clock"],
        ["report", "Reports", "shield"],
      ]
    : [
        ["home", "My practice", "all"],
        ["log", "Learning log", "mind"],
      ];
  tabs.push(
    ["library", "Scenarios", "chat"],
    ["huddles", "Team huddle", "group"],
    ["hub", "Practice hub", "house"],
  );
  $("#account").innerHTML =
    (d.demo ? '<b class="demo">Demo</b>' : "") +
    `<span>${esc(d.me.name)}</span>` +
    btn("logout", "Sign out");
  const current =
    { practice: "library", room: "huddles", profile: "team" }[route] || route;
  $("#tabs").innerHTML = join(tabs, ([key, label, symbol]) =>
    link(key, icon(symbol, 18) + label, key === current ? "active" : ""),
  );
  $("#tabs .active")?.scrollIntoView({ inline: "nearest", block: "nearest" });
}
function latest() {
  const seen = new Map();
  for (const a of d.attempts)
    if (!seen.has(a.scenario)) seen.set(a.scenario, a);
  return seen;
}
function recommendations() {
  const by = latest(),
    last = [...by.values()];
  const due = last
    .filter(
      (a) => (a.answer || a.confidence < 2) && shift(a.day, 14) <= d.today,
    )
    .reverse()
    .map((a) => a.scenario);
  const topics = unique(
    last
      .filter((a) => a.answer || a.confidence < 2)
      .sort((a, b) => b.answer - a.answer)
      .map((a) => S[a.scenario].cat),
  );
  const fresh = S.filter((s) => !by.has(s.id)).sort(
    (a, b) => a.position - b.position,
  );
  return unique([
    ...due,
    ...topics.flatMap((c) =>
      fresh
        .filter((s) => s.cat === c)
        .slice(0, 2)
        .map((s) => s.id),
    ),
    ...fresh.map((s) => s.id),
    ...last.reverse().map((a) => a.scenario),
  ]).slice(0, 3);
}
function cards(items) {
  const seen = latest();
  return `<div class="cards">${join(items, (s) => `<a class="card" href="#practice/${s.id}"><div class="row">${tag(s.cat)}<small class="flow">${icon("clock", 16)} 2 min</small></div><h3>${title(s.id)}</h3><p>${esc(s.story)}</p><span class="link">${manager ? "Preview" : seen.has(s.id) ? "Practise again" : "Start scenario"} ${icon("arrow", 18)}</span></a>`)}</div>`;
}
function library() {
  show(
    `<div class="stack"><div class="line">${h("Scenario library", "100 scenarios · 7 practice areas")}${btn("random", icon("shuffle") + "Random scenario", "", "")}</div><div class="controls"><input type="search" id="query" aria-label="Search scenarios" placeholder="Search scenarios…" value="${esc(query)}"><select id="filter" aria-label="Category">${categoryOptions(filter)}</select></div><div class="stack" id="results"></div></div>`,
  );
  results();
}
function pool() {
  return S.filter(
    (s) =>
      (filter < 0 || s.cat === filter) &&
      (s.title + " " + s.story)
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  ).sort((a, b) => a.position - b.position);
}
function results() {
  const a = pool();
  $("#results").innerHTML =
    `<small aria-live="polite">${a.length} scenarios found</small>` +
    (a.length
      ? cards(a.slice(0, limit))
      : empty("Try another term or category.")) +
    (a.length > limit ? btn("more", "Show more scenarios") : "");
}
function tasks(items, includeName = false) {
  return list(
    items,
    (t) =>
      `<div class="line"><div>${link("practice/" + t.scenario, title(t.scenario))}<small>${includeName ? name(t.person) + " · " : ""}${date(t.start)} – ${date(t.due)}</small></div>${t.completed ? chip("Done " + date(t.completed)) : t.due < d.today ? chip("Overdue", "risk") : t.start > d.today ? chip("Upcoming", "soft") : chip("Due " + date(t.due), "amber")}</div>`,
    "No assigned practice yet.",
  );
}
function actions(items) {
  return list(
    items,
    (a) =>
      `<div><b>${esc(a.topic)}</b><small>${name(a.owner)} · Review by ${date(a.due)} ${a.room ? "· Huddle " + a.room : ""}</small>${a.closed ? `<p>${chip("Reviewed " + date(a.closed))} ${esc(a.outcome)}</p>` : `<details><summary>Record outcome</summary>${form("closeAction", textarea("What changed?", "outcome") + privacy, "Complete review", `data-id="${a.id}"`)}</details>`}</div>`,
    "No follow-up actions.",
  );
}
function staffHome() {
  const by = latest(),
    week = shift(d.today, -((new Date(d.today).getUTCDay() + 6) % 7));
  const current = d.tasks.filter(
    (t) => t.start <= d.today && (!t.completed || t.completed >= week),
  );
  const todo = current.filter((t) => !t.completed),
    first = d.attempts.filter((a) => a.first);
  const revisit = [...by.values()].filter(
    (a) => (a.answer || a.confidence < 2) && shift(a.day, 14) <= d.today,
  );
  show(`<div class="hero"><div><div class="eyebrow">My practice · ${d.demo ? "Fictional demo" : esc(d.me.name)}</div><h1>Ready for a huddle?</h1><p>Practise real-life care decisions in just two minutes.</p>${btn("quick", icon("shuffle") + "Start a random 2-minute scenario", "", "")}</div></div>
 <div class="stack"><div class="grid">${box("My weekly practice", `<div>${chip(todo.length + " outstanding", todo.length ? "amber" : "")} <small>Week of ${date(week)}</small></div>${tasks(current)}${d.tasks.some((t) => !t.completed && t.due >= d.today) ? btn("reminders", "Download calendar reminders") + "<small>Import into your work calendar for one alert per due date. The file does not update automatically.</small>" : ""}${d.tasks.some((t) => t.start > d.today) ? "<details><summary>Upcoming practice</summary>" + tasks(d.tasks.filter((t) => t.start > d.today)) + "</details>" : ""}`)}
 <div class="stack">${box("My progress", `<div class="row"><b>${by.size} of 100 scenarios</b>${link("log", "Learning log " + icon("arrow", 17))}</div>${bar(by.size, 100)}<p>${measures(first).score} Best Practice on first attempts · ${d.attempts.length} total attempts</p>`)}${box("Follow-up actions", actions(d.actions))}</div></div>
 <div><div class="line"><h2>Recommended for you</h2>${link("library", "All scenarios " + icon("arrow", 17))}</div><p>${revisit.length ? revisit.length + " ready to revisit after two weeks. " : ""}Suggestions prioritise areas where you needed support or felt unsure.</p></div>${cards(recommendations().map((i) => S[i]))}</div>`);
}
function question(s) {
  return `<blockquote><b>Team huddle question</b><p>${esc(s.prompt)}</p></blockquote>`;
}
function coaching(s, n) {
  return `<div class="stack"><div>${chip(levels[n], ["", "amber", "risk"][n])}<p class="story">${esc(s.choices[n][1])}</p></div><div><h3>The Standards Link</h3><p><b>${s.principle}</b> · ${esc(s.why)}</p></div><h3>What Good Looks Like</h3><ul>${join(s.steps, (x) => "<li>" + esc(x) + "</li>")}</ul>${question(s)}</div>`;
}
function radios(rows, key) {
  return `<div class="choiceList">${join(rows, ([id, text], i) => `<label class="option"><input type="radio" name="${key}" value="${id}" required>${key === "confidence" ? "" : `<span class="letter">${"ABC"[i]}</span>`}${esc(text)}</label>`)}</div>`;
}
function practice(s) {
  if (!s) return navigate("library");
  requestId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  const order = ["012", "021", "102", "120", "201", "210"][
    Math.floor(Math.random() * 6)
  ].split("");
  const prompt = `<fieldset><legend>What would you do?</legend>${radios(
    order.map((i) => [i, s.choices[i][0]]),
    "answer",
  )}</fieldset>`;
  show(`<div class="narrow stack">${link("library", icon("back") + "Scenario library")}<article class="panel study stack">${tag(s.cat)}<h1>${title(s.id)}</h1><p class="story">${esc(s.story)}</p>
 ${manager ? btn("host", "Host a team huddle", s.id, "") : ""}
 ${form(
   "attempt",
   prompt +
     (manager
       ? ""
       : `<fieldset><legend>How confident are you?</legend>${radios(
           confidence.map((x, i) => [i, x]),
           "confidence",
         )}</fieldset><small>Your managers can see the choice and confidence you submit. Use private practice for unrecorded learning.</small>`),
   manager ? "Preview feedback" : "Save and show feedback",
 )}
 </article></div>`);
}
function reflection(a) {
  return form(
    "reflect",
    select(
      "Could you follow this guidance on your next shift?",
      "barrier",
      option("skip", "Prefer not to answer") +
        join(barriers, (x, i) => option(i, x, a.barrier)),
    ) +
      "<small>Managers can see this response.</small>" +
      field(
        "My private reflection",
        `<textarea name="reflection" maxlength="1000" placeholder="What would I do differently next time?">${esc(a.reflection)}</textarea>`,
      ) +
      privacy,
    "Save reflection",
    `data-id="${a.id}"`,
  );
}
function feedback(s, n, attempt) {
  show(`<div class="narrow stack">${link("practice/" + s.id, icon("back") + "Read scenario again")}<section class="panel study stack">${tag(s.cat)}<h1>${title(s.id)}</h1><b>${esc(s.choices[n][0])}</b>${coaching(s, n)}
 <details><summary>Compare other responses</summary>${join(s.choices, ([q, a], i) => (i === n ? "" : `<p><b>${esc(q)}</b></p>${chip(levels[i])}<p>${esc(a)}</p>`))}</details>
 ${resources(s.cat)}</section>${manager ? "" : box("Reflect on your practice", reflection(attempt))}
 <div class="line">${link("home", "Return to overview")}${btn("quick", "Next scenario " + icon("arrow"), s.id, "")}</div></div>`);
}
function logView() {
  show(
    `<div class="stack">${h("My learning log")}${box("Assigned practice", tasks(d.tasks))}${box(
      "My attempts",
      list(
        d.attempts,
        (a) =>
          `<details><summary>${title(a.scenario)} · ${date(a.day)} · ${a.first ? "First attempt" : "Repeat"}</summary><div class="stack"><p>${esc(S[a.scenario].choices[a.answer][0])}</p><div>${chip(levels[a.answer])} ${esc(confidence[a.confidence])}</div>${coaching(S[a.scenario], a.answer)}${reflection(a)}</div></details>`,
        "Record your first scenario to start your log.",
      ),
    )}</div>`,
  );
}
function resources(cat) {
  const rows = d.resources.filter(
    (r) => cat === undefined || r.cat === cat || r.cat === cats.length,
  );
  return list(
    rows,
    (
      r,
    ) => `<details><summary>${esc(r.title)} · ${esc(r.version)} ${r.review <= d.today ? chip("Review overdue", "risk") : ""}</summary><small>${cats[r.cat]?.[1] || "All areas"} · Published ${date(r.published)} · Review ${date(r.review)}</small>
 ${r.review <= d.today && !manager ? empty("Ask a manager for the current version.") : `<p class="copy">${esc(r.content)}</p>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open approved resource ↗</a>` : ""}`}
 ${manager ? btn("withdraw", "Withdraw resource", r.id) : ""}</details>`,
    "No approved resources published here yet. Check your organisation’s current policy or contact your duty lead.",
  );
}
function hub() {
  show(`<div class="narrow stack">${h("Practice hub")}<p>Use current Care4U procedures for adult protection, on-call escalation, medication, incident reporting, complaints, whistleblowing and lone working. For immediate danger call 999.</p>
 ${box("Service resources", resources())}
 ${manager ? box("Publish an approved resource", form("publish", select("Link to scenarios", "cat", option(cats.length, "All areas") + categoryOptions(null, false)) + input("Resource title", "title") + input("Approved version", "version", "text", 'required maxlength="50"') + textarea("Approved guidance or contact details", "content", 4000) + input("Policy or service link (optional)", "url", "url", 'placeholder="https://" maxlength="600"') + deadline("Review date", "review", 180) + '<small>Use the same title and category to replace a version. Staff cannot open overdue guidance here.</small><label class="option"><input type="checkbox" required>I have verified approval for staff use.</label>', "Publish to staff")) : ""}</div>`);
}

function inPeriod(day) {
  if (period === "all") return true;
  if (period === "30") return day >= shift(d.today, -29);
  return day.startsWith(period);
}
function periodPicker() {
  return `<select class="noprint" id="period" aria-label="Reporting period" style="width:auto">${option("30", "Last 30 days", period)}${join(
    unique(
      [
        d.today,
        ...["attempts", "tasks", "actions", "rooms"].flatMap((key) =>
          d[key].map((r) => r.day || r.start),
        ),
      ].map((x) => x.slice(0, 7)),
    )
      .sort()
      .reverse(),
    (x) =>
      option(
        x,
        new Date(x + "-01T12:00Z").toLocaleDateString("en-GB", {
          month: "long",
          year: "numeric",
        }),
        period,
      ),
  )}${option("all", "All time", period)}</select>`;
}
function byCat(a, i) {
  return a.filter((r) => S[r.scenario].cat === i);
}
function areaRows(data) {
  return cats.map(([full, label], i) => {
    const rows = byCat(data, i);
    const a = measures(rows.filter((x) => x.first)),
      b = measures(rows.filter((x) => !x.first));
    const colour =
      Math.round((a.best / a.n) * 100) < 70
        ? "attention"
        : Math.round((a.best / a.n) * 100) < 85
          ? "caution"
          : "";
    return [
      label,
      a.n,
      `<b>${a.score}</b>${bar(a.best, a.n, colour)}`,
      a.risk,
      b.n + " · " + b.score,
    ];
  });
}
const areaTable = (data) =>
  table(
    ["Area", "First", "Best Practice", "High Risk", "Repeats · best"],
    areaRows(data),
  );
function trend(rows) {
  const recent = rows.filter((a) => a.day >= shift(d.today, -13)),
    previous = rows.filter(
      (a) => a.day < shift(d.today, -13) && a.day >= shift(d.today, -27),
    );
  return [measures(previous), measures(recent)]
    .map((m) => m.score + " (" + m.n + ")")
    .join(" → ");
}
function reviewRows(rows) {
  return list(
    rows
      .filter((a) => a.answer === 2)
      .sort((a, b) => b.confidence - a.confidence),
    (a) =>
      `<div class="line"><div>${link("profile/" + a.person, name(a.person))} · ${title(a.scenario)}<small>${date(a.day)} · ${a.first ? "First" : "Repeat"} · ${esc(confidence[a.confidence])}</small></div>${link("assign/" + a.person + "/" + a.scenario, "Assign review")}</div>`,
    "No High Risk responses in this period.",
  );
}
function barrierTable(rows) {
  const totals = barriers
    .slice(1)
    .map((b, i) => [
      b,
      unique(rows.filter((a) => a.barrier === i + 1).map((r) => r.person))
        .length,
    ])
    .sort((a, b) => b[1] - a[1]);
  return table(["Reported barrier", "Staff"], totals);
}
function dashboard() {
  const data = d.attempts.filter((a) => inPeriod(a.day)),
    first = data.filter((a) => a.first);
  const active = staff(),
    participants = active.filter((p) => data.some((a) => a.person === p.id));
  const m = measures(first),
    repeat = measures(data.filter((a) => !a.first));
  const priorities = data.filter((a) => a.answer === 2 && a.confidence === 3);
  const missing = d.tasks.filter((t) => !t.completed && t.due < d.today);
  const needs = cats
    .map((c, i) => ({ i, ...measures(byCat(first, i)) }))
    .filter((m) => m.n)
    .sort((a, b) => a.best / a.n - b.best / b.n)[0];
  show(`<div class="stack">
 <div class="line">${h("Team overview", d.demo ? "Fictional demo · Manager portal" : "Manager portal · Edinburgh")}<div class="flow">${periodPicker()}${btn("refresh", "Refresh " + icon("reset", 16))}</div></div>
 <div class="metrics">${metric("Participation", participants.length + " / " + active.length, "Current staff practising")}${metric("Scenarios completed", data.length, first.length + " first · " + repeat.n + " repeat")}${metric("Best Practice", m.score, "First attempts · " + repeat.score + " on repeats")}${metric("High Risk", m.danger, m.risk + " of " + first.length + " first attempts")}</div>
 <div class="split"><div class="stack">${box("Practice by area", areaTable(data) + "<small>First means the first recorded attempt per person and scenario. Colour bands below 70%, 70–84% and 85%+ are discussion guides only. Check sample sizes.</small>")}
 ${box("Barriers to practice", barrierTable(data) + "<small>Unique people reporting each barrier. A person may report several across different scenarios.</small>")}</div>
 <div class="stack">
 ${box("Plan the next huddle", needs ? `<div class="box">${tag(needs.i)}<p>${needs.score} Best Practice across ${needs.n} first attempts. This area had the lowest proportion in the period.</p>${link("huddles/" + needs.i, "Choose a scenario " + icon("arrow", 17))}</div>` + link("assign/0/c" + needs.i, "Assign practice", "btn") : empty("Once staff practise, the lowest first-attempt area will appear here.") + link("assign", "Assign practice", "btn"))}
 ${box("Supervision prompts", `<div class="list"><div><b>${unique(priorities.map((a) => a.person)).length} staff to check in with</b><small>Very confident High Risk answers, including repeats</small></div><div><b>${unique(data.filter((a) => a.answer === 0 && a.confidence < 2).map((a) => a.person)).length} may need reassurance</b><small>Best Practice with low confidence</small></div><div>${link("assign", missing.length + " overdue assignments")}<small>Across all dates</small></div></div>${link("team", "View staff profiles " + icon("arrow", 17))}`)}
 ${box("Quick links", link("report", "Monthly report") + link("hub", "Manage resources") + link("team", "Set up staff accounts"))}</div></div>
 ${box("High Risk responses", `<p>Use these to start a supportive conversation. Check subsequent attempts and observed practice before drawing conclusions.</p><details><summary>Review responses (${measures(data).risk})</summary>${reviewRows(data)}</details>`)}
 ${box("Improvement actions · all dates", actions(d.actions) + actionForm())}</div>`);
}
function actionForm(subject = 0, roomCode = "") {
  const owners = subject
    ? d.people.filter(
        (p) => p.active && (p.role === "manager" || p.id === subject),
      )
    : d.people.filter((p) => p.active);
  return `<details><summary>Add a follow-up action</summary>${form("action", textarea("Agreed action or practice observation", "topic") + privacy + select("Owner", "owner", optionsPeople(owners, d.me.id)) + deadline("Review by", "due", 14), "Save action", `data-id="${subject}" data-room="${roomCode}"`)}</details>`;
}
function team() {
  show(`<div class="stack"><div class="line">${h("Staff and supervision")}${link("assign", "Assign practice", "btn")}</div>
 ${box("Account setup", `<details><summary>Add staff or a manager</summary>${form("invite", select("Role", "role", option("staff", "Staff") + option("manager", "Service manager · full service access")) + textarea("One person per line · staff ID, display name", "list", 15000) + "<small>Example: ED014, Sam B. Use a unique ID without spaces. Activation codes expire after 48 hours. Share each one privately.</small>", "Generate activation codes")}</details><div id="codes"></div>`)}
 ${box("Staff profiles", `<p>Use trends to guide supervision and review any concerns against practice. Percentages show Best Practice followed by the number of attempts.</p><input type="search" id="find" placeholder="Find a staff member…" aria-label="Find a staff member"><div id="directory"></div>`)}
 ${box(
   "Managers",
   list(
     d.people.filter((p) => p.role === "manager"),
     (p) =>
       `<div class="line"><b>${name(p.id)} · ${esc(p.login)}</b>${accountButtons(p)}</div>`,
   ),
 )}</div>`);
  directory("");
}
function directory(q) {
  const rows = d.people.filter(
    (p) =>
      p.role === "staff" &&
      (p.name + " " + p.login).toLowerCase().includes(q.toLowerCase()),
  );
  $("#directory").innerHTML = table(
    ["Name", "Status", "Previous 14 days → last 14 days", "Tasks done", ""],
    rows.map((p) => {
      const ts = d.tasks.filter((t) => t.person === p.id);
      return [
        link("profile/" + p.id, name(p.id)) +
          "<br><small>" +
          esc(p.login) +
          "</small>",
        p.active ? (p.pending ? "Invited" : "Active") : "Disabled",
        trend(d.attempts.filter((a) => a.person === p.id)),
        ts.filter((t) => t.completed).length + " / " + ts.length,
        link("profile/" + p.id, "Review"),
      ];
    }),
  );
}
function accountButtons(p) {
  return p.id === d.me.id
    ? chip("You")
    : p.active
      ? `<div class="flow">${btn("reset", "New code", p.id)}${btn("disable", "Disable", p.id)}</div>`
      : chip("Disabled", "risk");
}
function profile(p) {
  if (!p || p.role !== "staff") return navigate("team");
  const rows = d.attempts.filter((a) => a.person === p.id),
    a = d.actions.filter((x) => x.subject === p.id);
  const seen = new Set();
  const latestGap = rows.find((x) => {
    if (seen.has(x.scenario)) return false;
    seen.add(x.scenario);
    return x.answer || x.confidence < 2;
  });
  show(`<div class="stack">${link("team", icon("back") + "All staff")}<div class="line">${h(name(p.id), "Staff profile · " + esc(p.login))}${p.active ? link("assign/" + p.id, "Assign practice", "btn") : chip("Inactive")}</div>
 <div class="grid">${box("All recorded practice", areaTable(rows) + `<p>Previous 14 days → last 14 days · ${trend(rows)}</p>`)}
 ${box("Development plan", `<p>${latestGap ? "Explore " + title(latestGap.scenario) + " together. Ask what has changed and agree how to observe the next step." : "Agree an observation goal together."}</p>` + actions(a) + (p.active ? actionForm(p.id) : ""))}</div>
 ${box(
   "Attempts and confidence",
   list(
     rows,
     (r) =>
       `<details><summary>${date(r.day)} · ${title(r.scenario)} · ${r.first ? "First" : "Repeat"} · ${chip(levels[r.answer], ["", "amber", "risk"][r.answer])}</summary><p>${esc(S[r.scenario].choices[r.answer][0])}</p><b>${esc(confidence[r.confidence])}</b><p>${esc(barriers[r.barrier] || "No barrier response")}</p>${link("practice/" + r.scenario, "Review scenario")}</details>`,
   ),
 )}
 ${box(
   "Recent trends",
   table(
     [
       "Practice area",
       "Best Practice · previous 14 days → last 14 days (attempts)",
     ],
     cats.map(([area], i) => [area, trend(byCat(rows, i))]),
   ),
 )}
 ${box("Assignments", tasks(d.tasks.filter((t) => t.person === p.id)))}${box("Account", accountButtons(p) + '<div id="codes"></div>')}</div>`);
}
function assignmentPage() {
  const cat = extra?.startsWith("c") ? Number(extra.slice(1)) : -1;
  const rows = d.tasks;
  const outstanding = rows.filter((t) => !t.completed);
  show(`<div class="stack">${h("Assignments", "Weekly practice")}
 <div class="grid">${box("Assign a challenge", form("assign", select("Assign to", "person", option(0, "All active staff") + optionsPeople(staff(), param)) + '<div class="grid">' + deadline("Starts", "start", 0) + deadline("Due", "due", 6) + "</div>" + select("Filter scenarios", "area", categoryOptions(cat)) + btn("five", "Choose five from this area") + `<div class="checklist">${join(S, (s) => `<label class="option" data-cat="${s.cat}" ${cat >= 0 && cat !== s.cat ? "hidden" : ""}><input type="checkbox" name="scenario" value="${s.id}" ${String(s.id) === extra ? "checked" : ""}>${title(s.id)}</label>`)}</div><small id="numSelected"></small>`, "Assign selected scenarios"))}
 <div class="stack">${box("Assignment progress", `<h1>${rows.length - outstanding.length} of ${rows.length}</h1>${bar(rows.length - outstanding.length, rows.length)}<p>${outstanding.filter((t) => t.due < d.today).length} overdue. Staff see outstanding practice and due dates when they sign in. A repeat after the start date counts towards a new assignment.</p>`)}
 ${box("Four-week starter programme", `<p>Assign five scenarios a week to all current staff, starting today. Each set is due at the end of its week.</p><ol>${join([3, 5, 1, 2], (c) => `<li>${cats[c][0]}</li>`)}</ol>${btn("programme", "Schedule four weeks")}`)}</div></div>
 ${box("Activity by staff member", `<select aria-label="Filter by staff" id="taskPerson">${option(0, "All staff") + optionsPeople(staff(), param)}</select><div id="taskRows"></div>`)}</div>`);
  selectedCount();
  taskRows();
}
function selectedCount() {
  $("#numSelected").textContent =
    document.querySelectorAll("[name=scenario]:checked").length +
    " selected across all categories";
}
function taskRows() {
  const id = Number($("#taskPerson").value),
    a = d.tasks.filter((t) => !id || t.person === id);
  $("#taskRows").innerHTML = ["Overdue", "Outstanding", "Completed"]
    .map((label, i) => {
      const group = a.filter(
        (t) => (t.completed ? 2 : t.due < d.today ? 0 : 1) === i,
      );
      return `<details><summary>${label} (${group.length})</summary>${tasks(group, true)}</details>`;
    })
    .join("");
}

function reportData() {
  const attempts = d.attempts.filter((a) => inPeriod(a.day)),
    first = attempts.filter((a) => a.first);
  const assigned = d.tasks.filter((t) => inPeriod(t.start)),
    actions = d.actions.filter((a) => inPeriod(a.day)),
    rooms = d.rooms.filter((r) => inPeriod(r.day));
  const m = measures(first),
    repeat = measures(attempts.filter((x) => !x.first));
  const paired = attempts
    .filter((a) => !a.first)
    .filter(
      (a, i, all) =>
        all.findIndex(
          (x) => x.person === a.person && x.scenario === a.scenario,
        ) === i,
    );
  const baseline = paired
    .map((a) =>
      d.attempts.find(
        (b) => b.person === a.person && b.scenario === a.scenario && b.first,
      ),
    )
    .filter(Boolean);
  const common = unique(
    first.filter((a) => a.answer === 2).map((a) => a.scenario),
  )
    .map((s) => [
      S[s].title,
      first.filter((a) => a.scenario === s && a.answer === 2).length,
    ])
    .sort((a, b) => b[1] - a[1]);
  const actives = staff(),
    practising = actives.filter((p) => attempts.some((a) => a.person === p.id));
  return [
    [
      "Service summary",
      ["Measure", "Value"],
      [
        [
          "Reporting period",
          period === "30" ? "Last 30 days ending " + d.today : period,
        ],
        ["Report generated", d.today],
        ["Current staff", actives.length],
        ["Current staff practising", practising.length],
        ["Attempts", attempts.length],
        ["Best Practice · first", m.score],
        ["Best Practice · repeat", repeat.score],
        ["High Risk · first", m.risk],
        [
          "Very confident High Risk · all attempts",
          measures(attempts).priority,
        ],
        [
          "Best Practice but unsure or needing advice",
          attempts.filter((a) => !a.answer && a.confidence < 2).length,
        ],
        ["Matched person and scenario pairs", paired.length],
        ["Matched first attempt · any date", measures(baseline).score],
        ["Latest matched repeat · period", measures(paired).score],
        ["Assigned in period", assigned.length],
        [
          "Of these completed to date",
          assigned.filter((t) => t.completed).length,
        ],
      ],
    ],
    [
      "Training needs",
      [
        "Area",
        "First attempts",
        "Best Practice",
        "High Risk",
        "Repeat attempts",
        "Repeat Best Practice",
      ],
      cats.map(([area], i) => {
        const a = measures(byCat(first, i)),
          b = measures(
            byCat(
              attempts.filter((a) => !a.first),
              i,
            ),
          );
        return [area, a.n, a.score, a.risk, b.n, b.score];
      }),
    ],
    [
      "High Risk scenarios",
      ["Scenario", "First attempts rated High Risk"],
      common,
    ],
    [
      "Barriers",
      ["Barrier", "People"],
      barriers
        .slice(1)
        .map((b, i) => [
          b,
          unique(
            attempts.filter((a) => a.barrier === i + 1).map((a) => a.person),
          ).length,
        ]),
    ],
    [
      "Assigned learning",
      ["Staff ID", "Scenario", "Start", "Due", "Completed"],
      assigned.map((t) => [
        person(t.person).login,
        S[t.scenario].title,
        t.start,
        t.due,
        t.completed || "Open",
      ]),
    ],
    [
      "Team huddles",
      ["Date", "Scenario", "Attendance IDs", "Votes", "Discussion"],
      rooms.map((r) => [
        r.day,
        S[r.scenario].title,
        r.attendance.map((id) => person(id).login).join(", "),
        r.total,
        r.notes,
      ]),
    ],
    [
      "Follow-up",
      ["Action", "Owner ID", "Staff ID", "Huddle", "Review by", "Outcome"],
      actions.map((a) => [
        a.topic,
        person(a.owner).login,
        person(a.subject)?.login || "",
        a.room || "",
        a.due,
        a.outcome || "Open",
      ]),
    ],
  ];
}
function report() {
  show(`<div class="stack"><div class="line">${h("Practice review", "Care4U 24/7 · Confidential manager report")}${periodPicker()}</div><div class="flow noprint">${btn("print", "Print / Save PDF", "", "")}${btn("excel", "Export to Excel")}${btn("refresh", "Refresh")}</div>
 <p>First attempts and repeats are separate. Matched results compare the original attempt with the latest repeat in the period for each person and scenario. Assignments, actions and huddles are grouped by start date and show their current state. Use alongside observed practice. Store exports securely.</p>
 ${join(reportData(), ([section, headers, rows]) =>
   box(
     section,
     rows.length
       ? table(
           headers,
           rows.map((r) => r.map(esc)),
         )
       : empty("No records in this period."),
   ),
 )}</div>`);
}
function excel() {
  const xml = (s) =>
    esc(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  const content = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
 <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="Default"><Alignment ss:Vertical="Top" ss:WrapText="1"/></Style><Style ss:ID="head"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#00736C" ss:Pattern="Solid"/></Style></Styles>
 ${join(reportData(), ([label, head, rows]) => `<Worksheet ss:Name="${xml(label)}"><Table>${join(head, (_, i) => `<Column ss:Width="${i ? 155 : 225}"/>`)}${join([head, ...rows], (r, i) => `<Row>${join(r, (c) => `<Cell ${i ? "" : 'ss:StyleID="head"'}><Data ss:Type="${typeof c === "number" ? "Number" : "String"}">${xml(c)}</Data></Cell>`)}</Row>`)}</Table></Worksheet>`)}</Workbook>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], { type: "application/vnd.ms-excel" }),
  );
  a.download = "Care4U-" + d.today + "-" + period + ".xml";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function huddles() {
  const items = S.filter((s) => !param || s.cat === Number(param));
  show(`<div class="stack">${h("Team huddle", "Five minutes together")}
 <div class="grid">${
   manager
     ? box(
         "Facilitate a huddle",
         form(
           "host",
           select("Practice area", "area", categoryOptions(param)) +
             select(
               "Scenario",
               "scenario",
               join(items, (s) => option(s.id, s.title)),
             ) +
             "<small>Share the six-digit code. Use the presentation screen before projecting.</small>",
           "Start huddle",
         ),
       )
     : ""
 }
 ${box("Join from this device", form("join", input("Huddle code", "code", "text", 'required inputmode="numeric" pattern="[0-9]{6}" maxlength="6"') + "<small>Your attendance is recorded. Only combined votes are shown, after reveal and with at least three votes.</small>", "Join huddle"))}</div>
 ${
   manager
     ? box(
         "Huddle history",
         list(
           d.rooms,
           (r) =>
             `<div class="line"><div>${link("room/" + r.code, title(r.scenario))}<small>${date(r.day)} · ${r.attendance.length} attending · ${r.total} ${r.total === 1 ? "vote" : "votes"}</small></div>${chip(r.phase, r.phase === "open" ? "amber" : "")}</div>`,
         ),
       )
     : "<p>Ask the facilitator for the current code. Huddle votes are separate from your personal practice record.</p>"
 }</div>`);
}
function roomView(r) {
  room = r;
  const s = S[r.scenario],
    open = r.phase === "open",
    host = manager && r.host === d.me.id;
  const choices = [...r.sequence].map((n, i) => [i, s.choices[n][0]]);
  const answers = join(
    choices,
    ([i, text]) =>
      `<div><div class="choice"><span class="letter">${"ABC"[i]}</span><span>${esc(text)}</span>${r.counts ? chip(rate(r.counts[i], r.total)) : ""}</div>${r.counts ? bar(r.counts[i], r.total) : ""}</div>`,
  );
  show(`<div class="narrow stack"><div class="line">${link("huddles", icon("back") + "Team huddles")}${chip(r.phase)}</div><div class="panel stack study">
 <div class="line"><div><small>Huddle code</small><div class="code">${r.code}</div></div><b id="votes">${r.total} ${r.total === 1 ? "vote" : "votes"}</b></div>
 <h1>${title(r.scenario)}</h1><p class="story">${esc(s.story)}</p>
 ${open && !host && !r.voted ? (r.joined ? form("vote", radios(choices, "vote"), "Submit anonymous vote") : btn("joinRoom", "Join this huddle", r.code)) : `<div class="choiceList">${answers}</div>`}
 ${open ? (host ? btn("reveal", "Close voting and reveal", "", "") : r.voted ? empty("Vote recorded. Waiting for the facilitator to reveal feedback.") : "") : `${r.counts ? "" : empty("Fewer than three votes. The breakdown stays hidden.")}<h2>Discuss the choices</h2>${join([...r.sequence], (n, i) => `<div>${chip("Option " + "ABC"[i] + " · " + levels[n], ["", "amber", "risk"][n])}<p>${esc(s.choices[n][1])}</p></div>`)}<h3>${s.principle}</h3><p>${esc(s.why)}</p><ul>${join(s.steps, (x) => "<li>" + esc(x) + "</li>")}</ul>${question(s)}`}
 ${r.notes ? `<p class="copy">${esc(r.notes)}</p>` : ""}</div>
 ${
   manager
     ? `<div class="panel"><h2>Facilitator controls</h2><small>Stop projecting before opening the attendance register.</small>
 ${!host && open ? btn("reveal", "Close voting and reveal") : ""}
 <details><summary>Attendance register</summary><p id="register">${r.attendance.map(name).join(", ") || "Nobody recorded yet."}</p>${form("attendance", select("Add someone attending in person", "person", optionsPeople(staff())), "Record attendance")}</details>
 ${r.phase === "revealed" ? form("finish", textarea("Discussion summary for the group", "notes", 800) + privacy, "Finish huddle") : ""}
 ${actionForm(0, r.code)}${actions(d.actions.filter((a) => a.room === r.code))}</div>`
     : ""
 }</div>`);
}
async function watchRoom() {
  const code = param;
  main.innerHTML = "<p>Opening huddle…</p>";
  const r = await api("room", { code });
  if (route !== "room" || param !== code) return;
  clearInterval(poll);
  roomView(r);
  if (r.phase === "closed") return;
  poll = setInterval(async () => {
    if (document.hidden) return;
    try {
      const update = await api("room", { code });
      if (route !== "room" || param !== code) return;
      if (update.phase !== room.phase) {
        roomView(update);
        if (update.phase === "closed") clearInterval(poll);
      } else {
        $("#votes").textContent =
          update.total + (update.total === 1 ? " vote" : " votes");
        if (manager)
          $("#register").textContent =
            update.attendance
              .map((id) => person(id)?.name || "Staff member")
              .join(", ") || "Nobody recorded yet.";
      }
    } catch (e) {
      if (route === "room" && param === code) {
        clearInterval(poll);
        toast(e.message, true);
        navigate("huddles");
      }
    }
  }, 3000);
}
function render() {
  clearInterval(poll);
  [route, param, extra] = location.hash.slice(1).split("/");
  if (!route) route = "home";
  navigation();
  const views = {
    home: manager ? dashboard : staffHome,
    library,
    practice: () => practice(S[Number(param)]),
    hub,
    huddles,
    room: () =>
      watchRoom().catch((e) => {
        toast(e.message, true);
        navigate("huddles");
      }),
    ...(manager
      ? {
          assign: assignmentPage,
          team,
          profile: () => profile(person(Number(param))),
          report,
        }
      : { log: logView }),
  };
  if (!Object.hasOwn(views, route)) return navigate("home");
  views[route]();
}
async function saved(message) {
  await refresh();
  render();
  toast(message);
}
async function openRoom(s) {
  const r = await api("host", { scenario: Number(s) });
  navigate("room/" + r.code);
}
async function joinRoom(code) {
  await api("join", { code });
  if (route === "room") render();
  else navigate("room/" + code);
}
function codes(a) {
  $("#codes").innerHTML =
    `<div class="box"><b>One-time codes · visible now only</b><p>Share each code individually and securely. Do not send this list to the team.</p>${table(
      ["Staff ID", "Code"],
      a.map((r) => [esc(r.login), esc(r.code)]),
    )}</div>`;
  $("#codes").scrollIntoView({ block: "center" });
}
async function submit(f) {
  const payload = new FormData(f),
    b = Object.fromEntries(payload),
    op = f.dataset.op;
  switch (op) {
    case "login":
    case "activate":
      await api(op, b);
      return init();
    case "attempt": {
      const s = S[Number(param)],
        n = Number(b.answer);
      if (manager) return feedback(s, n);
      const result = await api(op, {
        request: requestId,
        scenario: s.id,
        answer: n,
        confidence: Number(b.confidence),
      });
      await refresh();
      return feedback(
        s,
        n,
        d.attempts.find((a) => a.id === result.id),
      );
    }
    case "reflect":
      await api(op, {
        id: Number(f.dataset.id),
        barrier: b.barrier === "skip" ? null : Number(b.barrier),
        reflection: b.reflection,
      });
      await refresh();
      return toast("Reflection saved");
    case "invite": {
      if (
        b.role === "manager" &&
        !confirm("This gives access to all staff learning records. Continue?")
      )
        return;
      const records = b.list
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => {
          const [login, ...parts] = line.split(",");
          return { login, name: parts.join(","), role: b.role };
        });
      const result = await api(op, { list: records });
      await refresh();
      render();
      return codes(result);
    }
    case "assign": {
      const ids = payload.getAll("scenario").map(Number);
      if (!ids.length) throw Error("Choose at least one scenario.");
      if (
        b.person === "0" &&
        !confirm(
          "Assign " +
            ids.length +
            " scenarios to all " +
            staff().length +
            " active staff?",
        )
      )
        return;
      const result = await api(op, {
        person: Number(b.person),
        start: b.start,
        due: b.due,
        scenarios: ids,
      });
      return saved(result.count + " new assignments saved");
    }
    case "publish":
      await api(op, { ...b, cat: Number(b.cat) });
      return saved("Published to the practice hub");
    case "host":
      return openRoom(b.scenario);
    case "join":
      return joinRoom(b.code);
    case "vote":
      await api(op, { code: room.code, vote: Number(b.vote) });
      return render();
    case "attendance":
      await api(op, { code: room.code, person: Number(b.person) });
      return saved("Attendance recorded");
    case "finish":
      await api("phase", { code: room.code, phase: "closed", notes: b.notes });
      return saved("Huddle completed");
    case "action":
      await api(op, {
        ...b,
        owner: Number(b.owner),
        subject: Number(f.dataset.id),
        room: f.dataset.room,
      });
      return saved("Action assigned");
    case "closeAction":
      await api(op, { id: Number(f.dataset.id), outcome: b.outcome });
      return saved("Review recorded");
  }
}
async function click(action, v) {
  const id = Number(v);
  switch (action) {
    case "logout":
      await api("logout");
      return signOut();
    case "demo":
      await api("demo", { role: v });
      return init();
    case "toggleLogin":
      return loginView(false, v === "activate");
    case "refresh":
      return saved("Up to date");
    case "print":
      return window.print();
    case "reminders":
      return reminders();
    case "excel":
      return excel();
    case "more":
      limit += 12;
      return results();
    case "quick":
    case "random": {
      const a =
        action === "quick" ? S.filter((s) => v === "" || s.id !== id) : pool();
      if (!a.length) throw Error("No matching scenarios.");
      const seen = latest(),
        fresh = a.filter((s) => !seen.has(s.id)),
        choices = fresh.length && !manager ? fresh : a;
      return navigate(
        "practice/" + choices[Math.floor(Math.random() * choices.length)].id,
      );
    }
    case "reset":
      if (
        confirm(
          "End all sessions and issue a new code for " + person(id).name + "?",
        )
      ) {
        const result = await api(action, { id });
        await refresh();
        render();
        codes([{ login: person(id).login, code: result.code }]);
      }
      return;
    case "disable":
      if (
        confirm(
          "Disable " +
            person(id).name +
            " and revoke access? Records will be retained.",
        )
      ) {
        await api(action, { id });
        return saved("Account disabled");
      }
      return;
    case "withdraw":
      if (confirm("Withdraw this resource from staff access?")) {
        await api(action, { id });
        return saved("Resource withdrawn");
      }
      return;
    case "five": {
      const a = [...document.querySelectorAll("[name=scenario]")].filter(
        (el) => !el.parentElement.hidden,
      );
      a.forEach((el, i) => (el.checked = i < 5));
      return selectedCount();
    }
    case "programme": {
      if (
        !confirm(
          "Schedule 20 scenarios for each of " +
            staff().length +
            " active staff?",
        )
      )
        return;
      for (const [i, cat] of [3, 5, 1, 2].entries()) {
        await api("assign", {
          start: shift(d.today, i * 7),
          due: shift(d.today, i * 7 + 6),
          person: 0,
          scenarios: S.filter((s) => s.cat === cat)
            .slice(0, 5)
            .map((s) => s.id),
        });
      }
      return saved("Starter programme scheduled");
    }
    case "host":
      return openRoom(id);
    case "joinRoom":
      return joinRoom(v);
    case "reveal":
      await api("phase", { code: room.code, phase: "revealed" });
      return render();
  }
}
async function handle(button, task) {
  if (button) button.disabled = true;
  try {
    await task();
  } catch (e) {
    toast(e.message, true);
  } finally {
    if (button) button.disabled = false;
  }
}
document.addEventListener("submit", (e) => {
  e.preventDefault();
  handle(e.submitter, () => submit(e.target));
});
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (el) handle(el, () => click(el.dataset.action, el.dataset.value));
});
document.addEventListener("input", ({ target: t }) => {
  if (t.id === "query") {
    query = t.value;
    limit = 12;
    results();
  }
  if (t.id === "find") directory(t.value);
});
document.addEventListener("change", ({ target: t }) => {
  if (t.id === "filter") {
    filter = Number(t.value);
    limit = 12;
    results();
  }
  if (t.id === "period") {
    period = t.value;
    render();
  }
  if (t.id === "taskPerson") taskRows();
  if (t.name === "scenario" && route === "assign") selectedCount();
  if (t.name === "area") {
    if (route === "assign")
      document
        .querySelectorAll("[data-cat]")
        .forEach(
          (el) => (el.hidden = t.value !== "-1" && el.dataset.cat !== t.value),
        );
    else
      $("[name=scenario]").innerHTML = join(
        S.filter((s) => t.value === "-1" || s.cat === Number(t.value)),
        (s) => option(s.id, s.title),
      );
  }
});
async function init() {
  const status = await api("status");
  if (!status.me) return loginView(status.demo);
  await refresh();
  window.onhashchange = () =>
    handle(null, async () => {
      if (!location.hash.startsWith("#practice/")) await refresh();
      render();
    });
  render();
}
init().catch((e) => toast(e.message, true));

// Staff can opt into reminders without disclosing training details to a calendar provider.
function reminders() {
  const dates = unique(
    d.tasks.filter((t) => !t.completed && t.due >= d.today).map((t) => t.due),
  );
  if (!dates.length) return toast("No outstanding dates to add.");
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const events = dates.flatMap((due) => {
    const dt = due.replaceAll("-", "");
    return [
      "BEGIN:VEVENT",
      "UID:practice-" + dt + "-" + d.me.id + "@care4u.local",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + dt,
      "DTEND;VALUE=DATE:" + shift(due, 1).replaceAll("-", ""),
      "SUMMARY:Practice due",
      "DESCRIPTION:Open your learning portal to review outstanding practice.",
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      "DESCRIPTION:Practice due tomorrow",
      "END:VALARM",
      "END:VEVENT",
    ];
  });
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Care Practice Huddle//EN",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  a.download = "practice-reminders.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
