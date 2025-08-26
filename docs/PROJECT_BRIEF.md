# Project Brief — Intentional Entertainment (Personal)

## Objective
Build a personal Chrome/Edge (Manifest V3) extension that **hard-blocks entertainment during work** and enables **time-boxed, intentional sessions** later in the day.

## Must-Haves
- Hard block default for configured sites (YouTube, X/Twitter, Instagram web, Reddit, etc.).
- Start session (15/30/45/60 min) → floating timer → end overlay with **one** +5 min extension.
- **Focus Mode** (15/45/90 min): no overrides allowed.
- **Weekly budget** (default 420 min) with weekly rollover.
- **Local-only** storage. No network calls/telemetry. Import/export JSON.
- Calm, positive UX; no guilt prompts.

## Non-Goals (MVP)
- No accounts/sync/cloud. No mobile app. No education content.

## Definition of Done
All acceptance criteria in `/issues/*.md` pass, manual test checklist passes, code is commented and stable.

## Constraints
- Manifest V3, `chrome.storage.local`, `chrome.alarms`, `chrome.declarativeNetRequest`.
- Prefer hard blocking and simple flows over fancy UI.
