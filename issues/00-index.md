# Issues index

# Intentional Entertainment — Issues Backlog (MVP)

This backlog covers the MVP of a Chrome/Edge Manifest V3 extension that hard‑blocks entertainment during work and enables time‑boxed, intentional sessions in the evening. Local-only, privacy-first, positive tone.

---

## #1 — Scaffold MV3 extension (manifest, folders, README)

**Description**  
Initialize the Chrome MV3 extension scaffold with manifest, background service worker, content script, popup, options, and README.

**Acceptance Criteria**
- [ ] `manifest.json` with required permissions and host access
- [ ] Background service worker registered (type: module)
- [ ] Content script injected on target sites
- [ ] Popup and Options pages open
- [ ] README with install instructions

---

## #2 — Implement local storage schema and helpers

**Description**  
Create storage structure for settings/state/logs and helper functions to read/write with sane defaults and weekly rollover.

**Acceptance Criteria**
- [ ] Defaults applied on first run
- [ ] Week anchor initialized and rolls over weekly
- [ ] `QUERY_STATE` message returns current settings + state
- [ ] JSON export/import works from Options

---

## #3 — Options page for sites, schedules, weekly budget

**Description**  
Build UI to edit target sites, work schedule, evening window, weekly budget.

**Acceptance Criteria**
- [ ] Sites editable (one per line) and persisted
- [ ] Work days/hours configurable and persisted
- [ ] Evening window configurable and persisted
- [ ] Weekly budget minutes persisted
- [ ] Export/Import JSON

---

## #4 — Dynamic blocking rules via Declarative Net Request
**Description**  
Apply per-host blocking rules by default; allow-list sites with an active session.

**Acceptance Criteria**
- [ ] All configured sites blocked by default during work or when no active session
- [ ] Starting a session removes block for that site until end
- [ ] Re-apply blocks when session ends
- [ ] Graceful handling of `updateDynamicRules` failures (log warnings)

---

## #5 — Session management: start, extend once, end (alarms)

**Description**  
Implement session lifecycle with alarms. Track planned and actual minutes, allow single +5 minute extension.

**Acceptance Criteria**
- [ ] `REQUEST_START_SESSION` creates session and alarm
- [ ] `REQUEST_EXTEND_SESSION` adds +5 minutes once
- [ ] `SESSION_ENDED` message sent to tabs on end
- [ ] Logs updated with planned vs actual and reason
- [ ] Weekly budget incremented by actual minutes

---

## #6 — Content overlay UI: start prompt, timer bubble, end-of-session modal

**Description**  
Inject an accessible overlay to select duration, display countdown, and handle end-of-session with optional 5-minute extension.

**Acceptance Criteria**
- [ ] Start overlay blocks page interactions until session begins
- [ ] Timer bubble shows MM:SS countdown
- [ ] End overlay pauses media and offers +5 minutes once or wrap
- [ ] Works on YouTube, Twitter/X, Instagram web, Reddit

---

## #7 — Focus Mode (no overrides) with popup controls

**Description**  
Add Focus Mode that blocks all sites for a chosen duration (15/45/90m) from the popup and refuses session starts while active.

**Acceptance Criteria**
- [ ] Popup buttons start Focus Mode with an alarm
- [ ] During Focus Mode, `REQUEST_START_SESSION` returns `focus_active`
- [ ] On Focus end, blocks recomputed and user can start sessions again
---

## #8 — Weekly budget tracking and enforcement

**Description**  
Track weekly used minutes, enforce remaining budget limits when starting sessions, and roll over weekly.

**Acceptance Criteria**
- [ ] Starting a session larger than remaining budget trims or blocks with clear message
- [ ] Weekly used minutes increment on session end by actual minutes
- [ ] Week rollover resets used minutes once per week
- [ ] Popup displays remaining minutes

---

## #9 — Incognito support and emergency 10‑minute bypass

**Description**  
Enable incognito (with user opt-in). Provide a deliberate 10-minute bypass action from popup, logged as bypass.

**Acceptance Criteria**
- [ ] Extension functions in incognito when allowed
- [ ] Bypass grants 10 minutes for current site and logs `endedReason=bypass`
- [ ] UI clearly marks bypass as intentional and temporary

---

## #10 — Multi-tab handling per site

**Description**  
Sessions should apply per domain; opening multiple tabs shares the same remaining time and end together.

**Acceptance Criteria**
- [ ] Opening a second tab shows the same remaining countdown
- [ ] When session ends, all tabs for that site receive `SESSION_ENDED`
- [ ] No duplicate sessions created for the same site

---

## #11 — Polish: microcopy, styles, accessibility, README test plan

**Description**  
Refine copy to be positive and choice-centric; ensure overlay is accessible (focus trap, keyboard). Expand README with a manual test checklist.

**Acceptance Criteria**
- [ ] Copy matches coaching tone (no guilt)
- [ ] Overlay focus trap and ESC/Enter affordances
- [ ] README includes test plan and known limitations
- [ ] Basic dark theme retained

---
