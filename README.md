# Intentional Entertainment (Personal)

A Chrome/Edge Manifest V3 extension that hard-blocks entertainment sites during work hours and enables time-boxed, intentional sessions for mindful entertainment consumption.

## Features

- **Hard blocking** of configured entertainment sites during work hours
- **Time-boxed sessions** (15/30/45/60 minutes) with optional +5 minute extension
- **Focus Mode** for distraction-free work periods
- **Weekly budget** tracking with rollover
- **Local-only storage** - no telemetry or network calls
- **Privacy-first** design with JSON import/export

## Installation

1. Clone or download this repository
2. Open Chrome/Edge and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. The extension icon should appear in your toolbar

## Manual Test Checklist

### Core Functionality
- [ ] **Extension Installation**: Load unpacked extension without errors in `chrome://extensions/`
- [ ] **Popup Interface**: Extension icon opens popup with current state display
- [ ] **Options Access**: Right-click extension icon → Options opens settings page
- [ ] **Content Script Loading**: Console shows content script loaded on target sites

### Blocking System
- [ ] **Default Blocking**: Target sites blocked when no active session
- [ ] **Work Hours Blocking**: All sites blocked during configured work hours
- [ ] **Evening Window**: Sessions only allowed during evening hours (if enabled)
- [ ] **Session Allowlisting**: Active session site becomes accessible
- [ ] **Focus Mode Blocking**: ALL sites blocked during Focus Mode (no overrides)

### Session Management
- [ ] **Session Start**: 15/30/45/60 minute sessions start with popup buttons
- [ ] **Session Extension**: +5 minute extension works once per session
- [ ] **Session End**: Manual end via popup and automatic timeout both work
- [ ] **Multi-tab Sync**: Multiple tabs of same site share session timer
- [ ] **Media Pause**: Videos pause automatically when session ends

### Focus Mode
- [ ] **Focus Start**: 15/45/90 minute Focus Mode starts from popup
- [ ] **Focus Blocking**: All entertainment sites blocked during Focus Mode
- [ ] **Focus Display**: Popup shows remaining focus time
- [ ] **Focus End**: Automatic end after timeout with normal blocking resumed

### Budget System
- [ ] **Budget Display**: Weekly used/remaining minutes shown in popup
- [ ] **Budget Enforcement**: Sessions blocked when weekly budget exceeded
- [ ] **Budget Trimming**: Long sessions trimmed to fit remaining budget
- [ ] **Extension Blocking**: +5min extension blocked if insufficient budget
- [ ] **Weekly Rollover**: Budget resets weekly (test by changing system date)

### Settings & Persistence
- [ ] **Site Configuration**: Add/remove target sites in options page
- [ ] **Schedule Settings**: Work hours and evening window configuration
- [ ] **Budget Settings**: Weekly budget adjustment (0-10080 minutes)
- [ ] **JSON Export**: Settings export downloads valid JSON file
- [ ] **JSON Import**: Settings import from exported file works correctly
- [ ] **Persistence**: All settings survive browser restart

### Accessibility & Polish
- [ ] **Keyboard Navigation**: Tab navigation works in popup and options
- [ ] **ESC Key**: Closes popup when pressed
- [ ] **Screen Reader**: ARIA labels present on interactive elements
- [ ] **Color Coding**: Budget display uses green/yellow/red appropriately
- [ ] **Positive Messaging**: No guilt-inducing language in UI
- [ ] **Error Handling**: Graceful error messages for all failure cases

### Edge Cases
- [ ] **No Target Sites**: Extension handles empty site list gracefully
- [ ] **Invalid Settings**: Malformed JSON import shows clear error
- [ ] **Clock Changes**: Weekly rollover works with system time changes
- [ ] **Rapid Clicks**: UI doesn't break with rapid button clicking
- [ ] **Network Issues**: Extension works offline (no network dependencies)

## Development

This extension uses:
- **Manifest V3** service worker architecture
- **chrome.storage.local** for settings persistence
- **chrome.alarms** for session timers
- **chrome.declarativeNetRequest** for site blocking
- **Content scripts** for overlay UI injection

## Known Limitations

- **Issue #6 (Content Overlay UI)**: Full overlay with timer display not yet implemented
- **Issue #9 (Incognito & Emergency Bypass)**: Emergency bypass functionality placeholder only
- **Site Detection**: May require manual refresh after changing target sites
- **Subdomain Variations**: Some subdomain combinations may need explicit configuration

## Privacy

All data stays local on your device. No analytics, telemetry, or network requests are made.

## Architecture Notes

**Manifest V3 Considerations:**
- Service worker may go dormant; alarms ensure session timeouts work reliably
- declarativeNetRequest used for blocking (no webRequest API in MV3)
- Content scripts inject at document_start for immediate blocking feedback
- All storage operations use chrome.storage.local for persistence

**Error Handling:**
- Blocking rule failures logged but don't break core functionality
- Tab messaging failures ignored (content script may not be loaded)
- Storage errors display user-friendly messages in options page
