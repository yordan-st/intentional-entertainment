// Background service worker for Intentional Entertainment extension
// Handles storage, alarms, blocking rules, and messaging

import type {
  Config,
  Settings,
  ExtensionState,
  Session,
  FocusMode,
  SessionLogEntry,
  Message,
  MessageResponse,
  StartSessionPayload,
  EndSessionPayload,
  StartFocusPayload,
  QueryStateResponse,
  StartSessionResponse
} from './types.js';

// Default configuration applied on first run
const DEFAULT_CONFIG: Config = {
  // Target sites to block (one per line in UI)
  targetSites: [
    'youtube.com',
    'twitter.com', 
    'x.com',
    'instagram.com',
    'reddit.com'
  ],
  
  // Work schedule (24-hour format)
  workSchedule: {
    enabled: true,
    days: [1, 2, 3, 4, 5], // Mon-Fri (0=Sunday)
    startHour: 9,
    endHour: 17
  },
  
  // Evening entertainment window
  eveningWindow: {
    enabled: true,
    startHour: 18,
    endHour: 23
  },
  
  // Weekly budget in minutes (default 7 hours)
  weeklyBudgetMinutes: 420,
  
  // Week anchor for rollover (ISO week start)
  weekAnchor: 0, // Set on first run
  
  // Current state
  state: {
    weeklyUsedMinutes: 0,
    weeklyRemainingMinutes: 420, // Will be calculated properly
    currentSession: null,
    focusMode: null,
    sessionLogs: [],
    emergencyBypass: { active: false },
    isWorkHours: false,
    isEveningWindow: false
  }
};

// Initialize storage with defaults on first run
async function initializeStorage(): Promise<void> {
  const stored = await chrome.storage.local.get(['config', 'initialized']);
  
  if (!stored.initialized) {
    console.log('[IE] First run - initializing storage with defaults');
    
    const config = { ...DEFAULT_CONFIG };
    // Set week anchor to start of current ISO week
    config.weekAnchor = getWeekStart(new Date()).getTime();
    
    await chrome.storage.local.set({
      config: config,
      initialized: true
    });
    
    console.log('[IE] Storage initialized');
  }
  
  // Check for weekly rollover
  await checkWeeklyRollover();
}

// Get start of ISO week (Monday)
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
  return new Date(d.setDate(diff));
}

// Check if we need to roll over to a new week
async function checkWeeklyRollover(): Promise<void> {
  const { config } = await chrome.storage.local.get(['config']);
  if (!config) return;
  
  const currentWeekStart = getWeekStart(new Date()).getTime();
  
  if (config.weekAnchor < currentWeekStart) {
    console.log('[IE] Rolling over to new week');
    
    config.weekAnchor = currentWeekStart;
    config.state.weeklyUsedMinutes = 0;
    
    await chrome.storage.local.set({ config });
  }
}

// Handle messages from popup/content scripts
chrome.runtime.onMessage.addListener((message: Message, sender, sendResponse) => {
  console.log('[IE] Received message:', message.type);
  
  switch (message.type) {
    case 'QUERY_STATE':
      handleQueryState(sendResponse);
      return true; // Keep channel open for async response
      
    case 'REQUEST_START_SESSION':
      handleStartSession(message.payload as StartSessionPayload, sendResponse);
      return true;
      
    case 'REQUEST_EXTEND_SESSION':
      handleExtendSession(sendResponse);
      return true;
      
    case 'REQUEST_END_SESSION':
      handleEndSession(message.payload as EndSessionPayload, sendResponse);
      return true;
      
    case 'REQUEST_EMERGENCY_BYPASS':
      handleEmergencyBypass(sendResponse);
      return true;
      
    case 'REQUEST_START_FOCUS':
      handleStartFocus(message.payload as StartFocusPayload, sendResponse);
      return true;
      
    default:
      console.warn('[IE] Unknown message type:', message.type);
      sendResponse({ success: false, error: 'Unknown message type' });
  }
});

// Return current settings and state
async function handleQueryState(sendResponse: (response: MessageResponse<QueryStateResponse>) => void): Promise<void> {
  try {
    await checkWeeklyRollover();
    const { config } = await chrome.storage.local.get(['config']);
    
    sendResponse({
      success: true,
      data: {
        settings: {
          targetSites: config.targetSites,
          workSchedule: config.workSchedule,
          eveningWindow: config.eveningWindow,
          weeklyBudgetMinutes: config.weeklyBudgetMinutes
        },
        state: {
          weeklyUsedMinutes: config.state.weeklyUsedMinutes,
          weeklyRemainingMinutes: config.weeklyBudgetMinutes - config.state.weeklyUsedMinutes,
          currentSession: config.state.currentSession,
          focusMode: config.state.focusMode,
          isWorkHours: isWorkHours(config),
          isEveningWindow: isEveningWindow(config)
        }
      }
    });
  } catch (error) {
    console.error('[IE] Error querying state:', error);
    sendResponse({ success: false, error: (error as Error).message });
  }
}

// Check if current time is within work hours
function isWorkHours(config: Config): boolean {
  if (!config.workSchedule.enabled) return false;
  
  const now = new Date();
  const currentDay = now.getDay();
  const currentHour = now.getHours();
  
  return config.workSchedule.days.includes(currentDay) &&
         currentHour >= config.workSchedule.startHour &&
         currentHour < config.workSchedule.endHour;
}

// Check if current time is within evening window
function isEveningWindow(config: Config): boolean {
  if (!config.eveningWindow.enabled) return true;
  
  const currentHour = new Date().getHours();
  return currentHour >= config.eveningWindow.startHour &&
         currentHour < config.eveningWindow.endHour;
}

// Dynamic blocking rules management
const RULE_ID_BASE = 1000; // Start rule IDs from 1000 to avoid conflicts

// Initialize blocking rules after storage setup
async function initializeBlockingRules(): Promise<void> {
  try {
    const { config } = await chrome.storage.local.get(['config']);
    if (!config) return;
    
    await updateBlockingRules(config);
    console.log('[IE] Blocking rules initialized');
  } catch (error) {
    console.error('[IE] Error initializing blocking rules:', error);
  }
}

// Update blocking rules based on current config and session state
async function updateBlockingRules(config: Config): Promise<void> {
  try {
    // Get existing rules to remove
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const ruleIdsToRemove = existingRules
      .filter(rule => rule.id >= RULE_ID_BASE)
      .map(rule => rule.id);
    
    // Determine which sites should be blocked
    const sitesToBlock = getSitesToBlock(config);
    
    // Don't use declarativeNetRequest blocking - let content script handle overlays
    // This allows the page to load and content script to show appropriate overlays
    const rulesToAdd: chrome.declarativeNetRequest.Rule[] = [];
    
    // Update rules atomically (removing any existing blocking rules)
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIdsToRemove,
      addRules: rulesToAdd
    });
    
    console.log(`[IE] Removed blocking rules - content script will handle overlays`);
    
  } catch (error) {
    console.error('[IE] Error updating blocking rules:', error);
    // Don't throw - continue execution even if blocking fails
  }
}

// Determine which sites should be blocked based on current state
function getSitesToBlock(config: Config): string[] {
  const isWorkTime = isWorkHours(config);
  const isEveningTime = isEveningWindow(config);
  const hasActiveSession = config.state.currentSession !== null;
  const inFocusMode = config.state.focusMode !== null;
  
  // During focus mode, block ALL sites
  if (inFocusMode) {
    return config.targetSites;
  }
  
  // During work hours, block all sites (no sessions allowed)
  if (isWorkTime) {
    return config.targetSites;
  }
  
  // Outside work hours but not in evening window, block all sites
  if (!isEveningTime) {
    return config.targetSites;
  }
  
  // In evening window with active session, allow current session site
  if (hasActiveSession) {
    return config.targetSites.filter(site => site !== config.state.currentSession!.siteHost);
  }
  
  // In evening window without session, block all sites
  return config.targetSites;
}

// Listen for storage changes to update blocking rules
chrome.storage.onChanged.addListener(async (changes, namespace) => {
  if (namespace === 'local' && changes.config) {
    console.log('[IE] Config changed, updating blocking rules');
    await updateBlockingRules(changes.config.newValue);
  }
});

// Enhanced message handlers with blocking rule updates
async function handleStartSession(payload: StartSessionPayload, sendResponse: (response: MessageResponse<StartSessionResponse>) => void): Promise<void> {
  try {
    const { config } = await chrome.storage.local.get(['config']);
    
    // Check if focus mode is active
    if (config.state.focusMode) {
      sendResponse({ 
        success: false, 
        error: 'focus_active',
        message: 'Cannot start session during Focus Mode'
      });
      return;
    }
    
    // Check if already in session
    if (config.state.currentSession) {
      sendResponse({ 
        success: false, 
        error: 'session_active',
        message: 'A session is already active'
      });
      return;
    }
    
    // Validate payload
    if (!payload || !payload.siteHost || !payload.durationMinutes) {
      sendResponse({ 
        success: false, 
        error: 'invalid_payload',
        message: 'Missing required session parameters'
      });
      return;
    }
    
    // Check if site is in target list
    if (!config.targetSites.includes(payload.siteHost)) {
      sendResponse({ 
        success: false, 
        error: 'site_not_configured',
        message: 'Site is not in target sites list'
      });
      return;
    }
    
    // Check weekly budget enforcement
    const weeklyUsed = config.state.weeklyUsedMinutes;
    const weeklyBudget = config.weeklyBudgetMinutes;
    const weeklyRemaining = weeklyBudget - weeklyUsed;
    
    if (weeklyRemaining <= 0) {
      sendResponse({ 
        success: false, 
        error: 'budget_exceeded',
        message: 'Weekly entertainment budget has been exceeded'
      });
      return;
    }
    
    // Trim session duration if it exceeds remaining budget
    let sessionDuration = payload.durationMinutes;
    if (sessionDuration > weeklyRemaining) {
      sessionDuration = weeklyRemaining;
      console.log(`[IE] Session trimmed from ${payload.durationMinutes}m to ${sessionDuration}m due to budget`);
    }
    
    // Create session with alarm (using trimmed duration)
    config.state.currentSession = {
      siteHost: payload.siteHost,
      startTime: Date.now(),
      plannedMinutes: sessionDuration, // Use trimmed duration
      actualPlannedMinutes: payload.durationMinutes, // Store original request
      extended: false
    };
    
    // Create alarm for session end
    const alarmName = `session_${payload.siteHost}`;
    await chrome.alarms.create(alarmName, {
      delayInMinutes: sessionDuration
    });
    
    await chrome.storage.local.set({ config });
    
    // Update blocking rules to allow this site
    await updateBlockingRules(config);
    
    // Notify all tabs of the same site about the new session
    await notifyTabsSessionUpdate(payload.siteHost, config.state.currentSession);
    
    sendResponse({ 
      success: true, 
      data: { 
        session: config.state.currentSession,
        budgetTrimmed: sessionDuration < payload.durationMinutes,
        trimmedFromMinutes: payload.durationMinutes,
        trimmedToMinutes: sessionDuration
      }
    });
    
    const trimMessage = sessionDuration < payload.durationMinutes ? 
      ` (trimmed from ${payload.durationMinutes}m due to budget)` : '';
    console.log(`[IE] Session started for ${payload.siteHost} (${sessionDuration}m)${trimMessage}`);
    
  } catch (error) {
    console.error('[IE] Error starting session:', error);
    sendResponse({ success: false, error: (error as Error).message });
  }
}

async function handleExtendSession(sendResponse: (response: MessageResponse<{ session: Session }>) => void): Promise<void> {
  try {
    const { config } = await chrome.storage.local.get(['config']);
    
    if (!config.state.currentSession) {
      sendResponse({ 
        success: false, 
        error: 'no_active_session',
        message: 'No active session to extend'
      });
      return;
    }
    
    if (config.state.currentSession.extended) {
      sendResponse({ 
        success: false, 
        error: 'already_extended',
        message: 'Session has already been extended'
      });
      return;
    }
    
    // Check if extension would exceed weekly budget
    const weeklyUsed = config.state.weeklyUsedMinutes;
    const weeklyBudget = config.weeklyBudgetMinutes;
    const weeklyRemaining = weeklyBudget - weeklyUsed;
    
    if (weeklyRemaining < 5) {
      sendResponse({ 
        success: false, 
        error: 'budget_insufficient',
        message: 'Insufficient weekly budget remaining for extension'
      });
      return;
    }
    
    // Mark as extended and update alarm
    config.state.currentSession.extended = true;
    
    // Clear existing alarm and create new one with +5 minutes
    const alarmName = `session_${config.state.currentSession.siteHost}`;
    await chrome.alarms.clear(alarmName);
    await chrome.alarms.create(alarmName, {
      delayInMinutes: 5 // Extension is always 5 minutes
    });
    
    await chrome.storage.local.set({ config });
    
    // Notify all tabs of the same site about the session extension
    await notifyTabsSessionUpdate(config.state.currentSession.siteHost, config.state.currentSession);
    
    sendResponse({ 
      success: true, 
      data: { session: config.state.currentSession }
    });
    
    console.log(`[IE] Session extended for ${config.state.currentSession.siteHost} (+5 minutes)`);
    
  } catch (error) {
    console.error('[IE] Error extending session:', error);
    sendResponse({ success: false, error: (error as Error).message });
  }
}

// Handle manual session end
async function handleEndSession(payload: EndSessionPayload | undefined, sendResponse: (response: MessageResponse) => void): Promise<void> {
  try {
    const { config } = await chrome.storage.local.get(['config']);
    
    if (!config.state.currentSession) {
      sendResponse({ 
        success: false, 
        error: 'no_active_session',
        message: 'No active session to end'
      });
      return;
    }
    
    const reason = payload?.reason || 'manual';
    await endSession(config.state.currentSession.siteHost, reason);
    
    sendResponse({ success: true });
    
  } catch (error) {
    console.error('[IE] Error ending session:', error);
    sendResponse({ success: false, error: (error as Error).message });
  }
}

// Handle emergency bypass (Issue #9)
async function handleEmergencyBypass(sendResponse: (response: MessageResponse<{ session: Session; message: string }>) => void): Promise<void> {
  try {
    const config = await getConfig();
    
    // Check if already in bypass mode
    if (config.state.emergencyBypass && config.state.emergencyBypass.active) {
      sendResponse({ success: false, error: 'Emergency bypass already active' });
      return;
    }
    
    // Get current tab to determine site
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs.length) {
      sendResponse({ success: false, error: 'No active tab found' });
      return;
    }
    
    const currentTab = tabs[0];
    const currentHost = new URL(currentTab.url!).hostname.replace(/^www\./, '');
    
    // Check if it's a target site (using same logic as content script)
    const targetSite = config.targetSites.find(site => 
      currentHost.includes(site) || site.includes(currentHost)
    );
    
    if (!targetSite) {
      sendResponse({ success: false, error: 'Emergency bypass only available for entertainment sites' });
      return;
    }
    
    // Create 10-minute bypass session
    const bypassSession: Session = {
      siteHost: targetSite, // Use the matched target site
      startTime: Date.now(),
      plannedMinutes: 10, // 10 minutes
      extended: false,
      isEmergencyBypass: true
    };
    
    // Set emergency bypass state
    config.state.emergencyBypass = {
      active: true,
      siteHost: targetSite, // Use the matched target site
      startTime: new Date().toISOString(),
      endTime: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    };
    
    // Set as current session for blocking purposes
    config.state.currentSession = bypassSession;
    
    // Log bypass usage
    const logEntry: SessionLogEntry = {
      timestamp: new Date().toISOString(),
      siteHost: targetSite, // Use the matched target site
      plannedMinutes: 10,
      actualMinutes: 0, // Will be updated when it ends
      extended: false,
      endedReason: 'bypass_started',
      isEmergencyBypass: true
    };
    
    config.state.sessionLogs.push(logEntry);
    
    // Save config
    await chrome.storage.local.set({ config });
    
    // Set alarm for bypass end
    await chrome.alarms.create('bypass_timeout', { delayInMinutes: 10 });
    
    // Update blocking rules to allow the site
    await updateBlockingRules(config);
    
    console.log(`[IE] Emergency bypass activated for ${targetSite} (10 minutes)`);
    sendResponse({ 
      success: true, 
      data: { 
        session: bypassSession,
        message: 'Emergency bypass activated for 10 minutes'
      }
    });
    
  } catch (error) {
    console.error('[IE] Error activating emergency bypass:', error);
    sendResponse({ success: false, error: (error as Error).message });
  }
}

// Notify all tabs that session has ended
async function notifyTabsSessionEnded(siteHost: string, reason: string): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({});
    
    for (const tab of tabs) {
      if (tab.url && isTabForSite(tab.url, siteHost)) {
        try {
          await chrome.tabs.sendMessage(tab.id!, {
            type: 'SESSION_ENDED',
            payload: { siteHost, reason }
          });
        } catch (error) {
          // Tab might not have content script loaded, ignore
          console.log(`[IE] Could not notify tab ${tab.id}: ${(error as Error).message}`);
        }
      }
    }
  } catch (error) {
    console.error('[IE] Error notifying tabs:', error);
  }
}

// Check if a tab URL belongs to a specific site
function isTabForSite(tabUrl: string, siteHost: string): boolean {
  try {
    const url = new URL(tabUrl);
    const hostname = url.hostname.replace(/^www\./, '');
    return hostname.includes(siteHost) || siteHost.includes(hostname);
  } catch (error) {
    return false;
  }
}

// Notify all tabs of session updates (for multi-tab sync)
async function notifyTabsSessionUpdate(siteHost: string, sessionData: Session): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({});
    
    for (const tab of tabs) {
      if (tab.url && isTabForSite(tab.url, siteHost)) {
        try {
          await chrome.tabs.sendMessage(tab.id!, {
            type: 'SESSION_UPDATED',
            payload: { siteHost, session: sessionData }
          });
        } catch (error) {
          // Tab might not have content script loaded, ignore
          console.log(`[IE] Could not notify tab ${tab.id}: ${(error as Error).message}`);
        }
      }
    }
  } catch (error) {
    console.error('[IE] Error notifying tabs of session update:', error);
  }
}

// Handle alarm events
chrome.alarms.onAlarm.addListener(async (alarm) => {
  console.log('[IE] Alarm triggered:', alarm.name);
  
  if (alarm.name.startsWith('session_')) {
    const siteHost = alarm.name.replace('session_', '');
    await endSession(siteHost, 'timeout');
  } else if (alarm.name.startsWith('focus_')) {
    await endFocusMode();
  } else if (alarm.name === 'bypass_timeout') {
    await endEmergencyBypass();
  }
});

// Handle focus mode start
async function handleStartFocus(payload: StartFocusPayload, sendResponse: (response: MessageResponse<{ focusMode: FocusMode }>) => void): Promise<void> {
  try {
    const { config } = await chrome.storage.local.get(['config']);
    
    // Check if focus mode is already active
    if (config.state.focusMode) {
      sendResponse({ 
        success: false, 
        error: 'focus_active',
        message: 'Focus mode is already active'
      });
      return;
    }
    
    // End any active session first
    if (config.state.currentSession) {
      await endSession(config.state.currentSession.siteHost, 'focus_started');
    }
    
    // Validate payload
    if (!payload || !payload.durationMinutes) {
      sendResponse({ 
        success: false, 
        error: 'invalid_payload',
        message: 'Missing focus duration'
      });
      return;
    }
    
    // Create focus mode state
    config.state.focusMode = {
      startTime: Date.now(),
      durationMinutes: payload.durationMinutes
    };
    
    // Create alarm for focus mode end
    const alarmName = `focus_${Date.now()}`;
    await chrome.alarms.create(alarmName, {
      delayInMinutes: payload.durationMinutes
    });
    
    await chrome.storage.local.set({ config });
    
    // Update blocking rules to block ALL sites
    await updateBlockingRules(config);
    
    sendResponse({ 
      success: true, 
      data: { focusMode: config.state.focusMode }
    });
    
    console.log(`[IE] Focus mode started for ${payload.durationMinutes} minutes`);
    
  } catch (error) {
    console.error('[IE] Error starting focus mode:', error);
    sendResponse({ success: false, error: (error as Error).message });
  }
}

// End session with logging and cleanup
async function endSession(siteHost: string, reason: string = 'manual'): Promise<void> {
  try {
    const { config } = await chrome.storage.local.get(['config']);
    
    if (!config.state.currentSession) {
      console.warn('[IE] No active session to end');
      return;
    }
    
    const session = config.state.currentSession;
    const actualMinutes = Math.round((Date.now() - session.startTime) / (1000 * 60));
    
    // Log session completion
    const logEntry: SessionLogEntry = {
      date: new Date().toISOString(),
      siteHost: session.siteHost,
      plannedMinutes: session.plannedMinutes,
      actualMinutes: actualMinutes,
      extended: session.extended,
      endedReason: reason as SessionLogEntry['endedReason'],
      isEmergencyBypass: session.isEmergencyBypass || false
    };
    
    config.state.sessionLogs.push(logEntry);
    
    // Update weekly used minutes with actual time
    config.state.weeklyUsedMinutes += actualMinutes;
    
    // Clear current session
    config.state.currentSession = null;
    
    // Clear emergency bypass if active
    if (config.state.emergencyBypass && config.state.emergencyBypass.active) {
      config.state.emergencyBypass = { active: false };
    }
    
    // Clear session alarm
    const alarmName = `session_${siteHost}`;
    await chrome.alarms.clear(alarmName);
    
    await chrome.storage.local.set({ config });
    
    // Update blocking rules to block the site again
    await updateBlockingRules(config);
    
    // Notify all tabs that session ended
    await notifyTabsSessionEnded(siteHost, reason);
    
    console.log(`[IE] Session ended for ${siteHost}: ${reason} (${actualMinutes}m actual)`);
    
  } catch (error) {
    console.error('[IE] Error ending session:', error);
  }
}

// End emergency bypass
async function endEmergencyBypass(): Promise<void> {
  try {
    const { config } = await chrome.storage.local.get(['config']);
    
    if (!config.state.emergencyBypass || !config.state.emergencyBypass.active) {
      console.warn('[IE] No active emergency bypass to end');
      return;
    }
    
    const bypassHost = config.state.emergencyBypass.siteHost;
    
    // End the bypass session
    if (config.state.currentSession && config.state.currentSession.isEmergencyBypass) {
      await endSession(bypassHost!, 'bypass_timeout');
    } else {
      // Clear bypass state if no session
      config.state.emergencyBypass = { active: false };
      await chrome.storage.local.set({ config });
      await updateBlockingRules(config);
    }
    
    console.log(`[IE] Emergency bypass ended for ${bypassHost}`);
    
  } catch (error) {
    console.error('[IE] Error ending emergency bypass:', error);
  }
}

// End focus mode
async function endFocusMode(): Promise<void> {
  try {
    const { config } = await chrome.storage.local.get(['config']);
    
    if (!config.state.focusMode) {
      console.warn('[IE] No active focus mode to end');
      return;
    }
    
    const focusMode = config.state.focusMode;
    const actualMinutes = Math.round((Date.now() - focusMode.startTime) / (1000 * 60));
    
    // Clear focus mode state
    config.state.focusMode = null;
    
    // Clear any remaining focus alarms
    const alarms = await chrome.alarms.getAll();
    for (const alarm of alarms) {
      if (alarm.name.startsWith('focus_')) {
        await chrome.alarms.clear(alarm.name);
      }
    }
    
    await chrome.storage.local.set({ config });
    
    // Update blocking rules to normal state
    await updateBlockingRules(config);
    
    console.log(`[IE] Focus mode ended: ${actualMinutes}m completed`);
    
  } catch (error) {
    console.error('[IE] Error ending focus mode:', error);
  }
}

// Helper function to get config (used by emergency bypass)
async function getConfig(): Promise<Config> {
  const { config } = await chrome.storage.local.get(['config']);
  return config;
}

// Initialize on startup
chrome.runtime.onStartup.addListener(async () => {
  await initializeStorage();
  await initializeBlockingRules();
});

chrome.runtime.onInstalled.addListener(async () => {
  await initializeStorage();
  await initializeBlockingRules();
});

// MV3 service worker - no exports needed
