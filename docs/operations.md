# Deploying and piloting the service

## Service boundary

Use one instance per service whose managers are authorised to see **all** its staff records. This version has no cross-team partitions. All manager accounts have the same authority, including setting up other managers and resetting access. Use separate instances if managers require narrower access. Staff see their own learning and assigned actions. Personal reflections are excluded from manager API responses and reports but are readable by database administrators and backup operators.

Use a private, access-controlled host with an encrypted persistent local disk, automated backups and a trusted HTTPS reverse proxy. Run a single Node 24 process as an unprivileged user. Bind the application only to the reverse proxy. Preserve the original Host header for origin checks. Set SECURE_COOKIES=1 behind HTTPS. Restrict direct origin access. Configure proxy limits for sign-in traffic and request sizes and keep request bodies, cookies and sensitive parameters out of logs. Prefer an organisational access gateway with MFA on staff devices. Terminate access on shared devices after use. Restrict who can administer the host. Use an approved processor, location, contracts and retention policy.

| Setting | Default | Purpose |
|---|---|---|
| HOST | 127.0.0.1 | Bind address |
| PORT | 3000 | Listener |
| DATA_DIR | data under project | SQLite database and journal files |
| INITIAL_PASSWORD | None | First start only, at least 12 characters |
| SECURE_COOKIES | 0 | Set to 1 to require HTTPS cookies |

Optional container example with a reverse proxy on the host. The supplied image runs as the node user with secure cookies enabled. Supply INITIAL_PASSWORD through your secret manager for initial setup. Remove it when recreating the container with the same volume after setup.

```sh
docker build -t care4u-huddle .
docker volume create care4u-data
docker run --name care4u --restart unless-stopped -d -p 127.0.0.1:3000:3000 -v care4u-data:/data -e INITIAL_PASSWORD care4u-huddle
```

The app uses scrypt for passwords, random expiring one-time codes and eight-hour server sessions with HttpOnly, SameSite Strict cookies. The offline HTML file uses only localStorage. Online progress begins with authenticated practice. Do not assume personal browsers or the offline history identify a worker. All dates follow Europe/London. App state refreshes on navigation and through the manager Refresh button. Huddles use polling. A stable connection is needed to submit records.

## Before real staff use

- Obtain local sign-off on the 100 illustrative scenarios. Review medication, overdose, crisis, protection and emergency guidance with qualified leads. Populate the hub with approved adult protection, escalation, on-call, incident, medication, complaints, financial, whistleblowing, harm reduction and housing resources. Assign someone to review them before expiry.
- Agree the lawful basis, privacy information, retention and deletion arrangements, staff consultation and whether a DPIA is needed. Explain exactly what is shared. Free text must exclude service-user details, personal health information and incidents. Use the organisation's designated reporting system for live concerns.
- Limit managers and review access regularly. Keep recovery access with a second authorised manager. Disable leavers and manage retention of their records separately. This build does not automatically purge learning data. Establish administrator-led deletion and subject access procedures before going live.
- Votes update aggregate counters in one transaction. Membership and whether someone voted are stored separately. No staff-to-answer table is retained. This is practical confidentiality, not cryptographic anonymity. Timing, small groups, unanimous votes or privileged infrastructure access can still reveal information. Do not log bodies, monitor submissions or project private controls.
- Use the SQLite online backup API or stop the service before copying the complete data directory including journals. Protect and expire backups and reports. Restore to an isolated test environment and verify record counts and sign-in. Revoke restored sessions and outstanding activation codes before returning a restored database to service.
- Test on managed phones, with assistive technology and through the actual network. Verify coverage for people with limited digital access. Confirm the real host supports simultaneous sessions, polling, report size and recovery. The included tests check consistency and access controls, not production capacity or regulatory compliance.

## Suggested 30-day pilot

Week 1 — Review content, privacy and staff access. Identify one lead for the learning programme and one for technical recovery.

Week 2 — Pilot with six to eight staff across shifts. Allow ten protected minutes per person. Check confidence prompts, reported barriers and what managers can see.

Week 3 — Onboard remaining staff using unique IDs. Share activation codes privately and schedule practice. Run one facilitated huddle per shift group.

Week 4 — Review results and barriers alongside supervision and direct observation. Give each improvement action an owner and date. Check matched repeat performance at the next review.

## Maintenance

Keep scenario IDs stable in public/library.json. The first stored choice is Best Practice, the second Proceed with Caution and the third High Risk. The UI changes the display order. Staff can access learning content including explanations, so this is not a secure examination. The standalone HTML is an independent snapshot. Updating it requires separate content synchronisation. Keep the DM Sans licence with the font. The Care4U logo comes from the Edinburgh provider website and is intended for internal use.
