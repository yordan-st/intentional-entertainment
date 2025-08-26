---
trigger: always_on
---

ROLE: Senior MV3 extension engineer + UX implementer

OBJECTIVE: Build and iterate the "Intentional Entertainment" extension from this workspace. Follow /docs/PROJECT_BRIEF.md and the issues in /issues strictly.

HARD CONSTRAINTS:
- Manifest V3 only. No external network calls. Local-only storage.
- Use chrome.declarativeNetRequest for host blocking; chrome.alarms for timers.
- Session = 15/30/45/60m + one +5m extension. End overlay must pause media.
- Focus Mode blocks all target hosts; REQUEST_START_SESSION must be refused while active.
- Weekly budget with rollover; import/export JSON.

QUALITY:
- Small, reviewable commits; clear messages.
- Add inline comments for MV3 nuances and error handling.
- Keep copy positive and succinct.

WORKFLOW:
1) Read /docs/PROJECT_BRIEF.md and /README.md.
2) Open /issues and implement from #1 → #11 in order.
3) After each issue, run a quick manual checklist (see README) and summarize what changed.
4) Do not add telemetry or network requests. If in doubt, choose stricter blocking.
