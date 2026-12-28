# care4u-practice-huddle

Care4U 24/7 · Edinburgh

A two-minute reflective practice tool for Care at Home and Housing Support. This repository contains a single-service staff portal, manager dashboard and live team huddles, plus the [original standalone version](public/offline.html). The original file runs independently and never uploads its device history. The portals need a central server.

![Manager dashboard with fictional data](docs/manager.png)

## Try it with fictional records

Use Node.js 24 LTS. No packages, API keys, third-party fonts or external services are required.

```sh
npm test
npm run demo
```

Open http://127.0.0.1:3000 and choose a portal. Use a separate private browser window to try the other role. The local demo includes 42 fictional staff in memory and resets on restart. Demo sign-in intentionally bypasses credentials. Do not expose it on a network or enter real information. See the [phone layout](docs/staff.png).

## Run a new private instance

The server uses Node's built-in SQLite module. Start with a separate data folder and an initial manager password. From Bash in the project directory, use a password manager to generate a unique long passphrase and enter it at the prompt.

```bash
read -rs -p 'Initial manager password: ' INITIAL_PASSWORD
export INITIAL_PASSWORD
npm start
```

Open the local address and sign in with staff ID `manager`. The password is used only for an empty database. Stop with Ctrl+C and run `unset INITIAL_PASSWORD` in that shell before restarting with `npm start`. A fresh database with no initial password refuses to start. Never commit secrets. Create a second authorised manager for recovery and invite named managers before rollout.

For staff devices, follow [deployment and privacy notes](docs/operations.md). GitHub hosts the source. GitHub Pages cannot run the service. There is no automatic publishing, email delivery, Microsoft 365 integration or external tracking.

## Run a shift

1. **Staff** — Add one or more people using one line per person such as `ED014, Sam B`. Staff IDs are case insensitive. Hand out activation codes individually and securely within 48 hours. The new-code control revokes prior sessions and replaces the password with a fresh single-use setup code. Disable removes access and preserves history.
2. **Assignments** — Choose a person or all current staff, a date range, and scenarios. Alternatively schedule 20 scenarios over four weeks. The starter sequence covers adult protection, medicines, harm reduction and boundaries. Add separate assignments for later starters. Repeating the same schedule on the same start date ignores duplicates. A submitted attempt on or after the start completes outstanding assignments for that scenario, even after the due date. Late work keeps its completion date.
3. **My practice** — Open an assigned task or browse 100 scenarios. Select a response and confidence before feedback. Report barriers and optionally record a reflection. A staff member can amend these entries in the learning log. Recommendations prioritise unsettled choices after 14 days and fresh practice in related categories. The home screen flags outstanding work. Optional calendar downloads group assignments by due date with an alert one day before. Imported events are snapshots and depend on calendar settings.
4. **Overview** — Select a month, last 30 days or all time. Check first-attempt sample sizes, review confident High Risk responses and investigate barriers. Compare each person's two recent 14-day windows. Agree a development action, owner and review date, then record an observation or follow-up outcome. A manager's own scenario previews do not generate staff scores.
5. **Team huddle** — Select a scenario and project only the open huddle. Participants sign in individually and enter the six-digit code. The view polls every three seconds. Close voting before the reveal. The app stores totals and a separate attendance and voted flag, without an individual answer field in the register. Breakdowns require at least three votes. Avoid verbal identification or asking people to explain their own votes. Stop projecting before opening the register, adding offline attendees, reviewing actions or returning to the dashboard. Record an agreed summary and assign actions.
6. **Practice hub** — Publish verified service guidance with a version, category, optional HTTPS link and review date. The same exact title and category supersede a version. Overdue resources are withheld from staff. Use all areas for on-call details and shared procedures. No Care4U internal policies or phone lists are supplied.
7. **Reports** — Use Print / Save PDF or open the exported seven-sheet Excel XML workbook in desktop Excel. It is SpreadsheetML 2003, with text stored as strings. Treat both as confidential. Monthly reports reflect current completion and review status for records starting in that month. Save a controlled copy at month end if an immutable snapshot is required.

Practice is educational. Never use an answer as a finding of unsafe practice or a substitute for observed competence. No public rankings. These examples need local management and clinical review against current Scottish guidance before use.
