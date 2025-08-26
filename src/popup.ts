// Popup script for Intentional Entertainment extension
// Handles popup UI, session controls, and state display

import { Settings, ExtensionState, MessageResponse, QueryStateResponse, Session, FocusMode } from './types.js';

// Global state
let currentSettings: Settings | null = null;
let currentState: ExtensionState | null = null;

// Initialize popup
document.addEventListener('DOMContentLoaded', async () => {
  console.log('[IE Popup] Initializing');
  
  await loadState();
  updateUI();
  setupEventListeners();
  setupAccessibility();
  
  console.log('[IE Popup] Initialized');
});

// Load current settings and state
async function loadState(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'QUERY_STATE' }) as MessageResponse<QueryStateResponse>;
    
    if (response.success && response.data) {
      currentSettings = response.data.settings;
      currentState = {
        ...response.data.state,
        sessionLogs: [],
        emergencyBypass: { active: false }
      };
    } else {
      console.error('[IE Popup] Failed to load state:', response.error);
      showError('Failed to load extension state');
    }
  } catch (error) {
    console.error('[IE Popup] Error loading state:', error);
    showError('Error loading extension state');
  }
}

// Update UI based on current state
function updateUI(): void {
  // Hide loading and show content
  const loadingEl = document.getElementById('loading');
  const contentEl = document.getElementById('content');
  
  if (loadingEl) loadingEl.style.display = 'none';
  if (contentEl) contentEl.style.display = 'flex';
  
  if (!currentSettings || !currentState) {
    showError('Extension state not loaded');
    return;
  }
  
  updateStatusSection();
  updateSessionSection();
  updateFocusSection();
  updateBudgetSection();
  updateEmergencySection();
}

// Update status section
function updateStatusSection(): void {
  const weeklyUsedEl = document.getElementById('weeklyUsed');
  const weeklyRemainingEl = document.getElementById('weeklyRemaining');
  
  if (!weeklyUsedEl || !weeklyRemainingEl || !currentState) return;
  
  // Format time display
  const formatTime = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };
  
  // Update budget display
  weeklyUsedEl.textContent = formatTime(currentState.weeklyUsedMinutes);
  weeklyRemainingEl.textContent = formatTime(currentState.weeklyRemainingMinutes);
}

// Update session section
function updateSessionSection(): void {
  const activeSessionEl = document.getElementById('activeSession');
  const sessionControlsEl = document.getElementById('sessionControls');
  
  if (!activeSessionEl || !sessionControlsEl || !currentState) return;
  
  if (currentState.currentSession) {
    // Show active session
    activeSessionEl.style.display = 'block';
    sessionControlsEl.style.display = 'none';
    
    const sessionSiteEl = document.getElementById('sessionSite');
    const sessionTimeEl = document.getElementById('sessionTime');
    
    if (sessionSiteEl && sessionTimeEl) {
      const session = currentState.currentSession;
      const elapsed = Math.floor((Date.now() - session.startTime) / (1000 * 60));
      const remaining = Math.max(0, session.plannedMinutes - elapsed);
      
      sessionSiteEl.textContent = session.siteHost;
      sessionTimeEl.textContent = `${remaining} minutes remaining`;
    }
  } else {
    // Show session controls
    activeSessionEl.style.display = 'none';
    sessionControlsEl.style.display = 'block';
  }
}

// Update focus section
function updateFocusSection(): void {
  const focusModeEl = document.getElementById('focusMode');
  const focusControlsEl = document.getElementById('focusControls');
  
  if (!focusModeEl || !focusControlsEl || !currentState) return;
  
  if (currentState.focusMode) {
    // Show focus mode status
    focusModeEl.style.display = 'block';
    focusControlsEl.style.display = 'none';
    
    const focusTimeEl = document.getElementById('focusTime');
    if (focusTimeEl) {
      const remaining = Math.max(0, currentState.focusMode.durationMinutes - 
        Math.floor((Date.now() - currentState.focusMode.startTime) / (1000 * 60)));
      focusTimeEl.textContent = `${remaining} minutes remaining`;
    }
  } else {
    // Show focus controls
    focusModeEl.style.display = 'none';
    focusControlsEl.style.display = 'block';
  }
}

// Update budget section - simplified for existing HTML
function updateBudgetSection(): void {
  // Budget is already handled in updateStatusSection
}

// Update emergency section - simplified for existing HTML  
function updateEmergencySection(): void {
  const bypassControlsEl = document.getElementById('bypassControls');
  if (!bypassControlsEl || !currentState) return;
  
  // Show bypass controls when appropriate
  const showBypass = currentState.isWorkHours || !currentState.isEveningWindow;
  bypassControlsEl.style.display = showBypass ? 'block' : 'none';
}

// Setup event listeners
function setupEventListeners(): void {
  // Session duration buttons
  document.getElementById('session15')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'START_SESSION', payload: { durationMinutes: 15 } });
  });
  document.getElementById('session30')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'START_SESSION', payload: { durationMinutes: 30 } });
  });
  document.getElementById('session45')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'START_SESSION', payload: { durationMinutes: 45 } });
  });
  document.getElementById('session60')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'START_SESSION', payload: { durationMinutes: 60 } });
  });
  
  // Focus mode buttons
  document.getElementById('focus15')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'START_FOCUS', payload: { durationMinutes: 15 } });
  });
  document.getElementById('focus45')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'START_FOCUS', payload: { durationMinutes: 45 } });
  });
  document.getElementById('focus90')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'START_FOCUS', payload: { durationMinutes: 90 } });
  });
  
  // Session control buttons
  document.getElementById('extendBtn')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'EXTEND_SESSION', payload: {} });
  });
  document.getElementById('endSessionBtn')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'END_SESSION', payload: {} });
  });
  
  // Emergency bypass
  document.getElementById('bypassBtn')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'EMERGENCY_BYPASS', payload: {} });
  });
  
  // Settings link
  document.getElementById('settingsLink')?.addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
}

// Show error message
function showError(message: string): void {
  console.error('[IE Popup] Error:', message);
  // Could add UI error display here
}

// Setup accessibility features
function setupAccessibility(): void {
  // Add ARIA labels and keyboard navigation
  const buttons = document.querySelectorAll('button');
  buttons.forEach(button => {
    if (!button.getAttribute('aria-label') && button.textContent) {
      button.setAttribute('aria-label', button.textContent.trim());
    }
  });
}

// Extend current session
async function extendSession(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'REQUEST_EXTEND_SESSION'
    }) as MessageResponse<{ session: Session }>;
    
    if (response.success) {
      console.log('[IE Popup] Session extended successfully');
      
      // Refresh state and UI
      await loadState();
      updateUI();
    } else {
      console.error('[IE Popup] Failed to extend session:', response.error);
      showError(getErrorMessage(response.error));
    }
  } catch (error) {
    console.error('[IE Popup] Error extending session:', error);
    showError('Error extending session');
  }
}

// End current session
async function endSession(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'REQUEST_END_SESSION',
      payload: { reason: 'manual' }
    }) as MessageResponse;
    
    if (response.success) {
      console.log('[IE Popup] Session ended successfully');
      
      // Refresh state and UI
      await loadState();
      updateUI();
    } else {
      console.error('[IE Popup] Failed to end session:', response.error);
      showError(getErrorMessage(response.error));
    }
  } catch (error) {
    console.error('[IE Popup] Error ending session:', error);
    showError('Error ending session');
  }
}

// Start focus mode
async function startFocus(): Promise<void> {
  const activeBtn = document.querySelector('.focus-duration-btn.active');
  if (!activeBtn) {
    showError('Please select a focus duration');
    return;
  }
  
  const durationMinutes = parseInt(activeBtn.getAttribute('data-minutes') || '0');
  if (durationMinutes <= 0) {
    showError('Invalid duration selected');
    return;
  }
  
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'REQUEST_START_FOCUS',
      payload: {
        durationMinutes: durationMinutes
      }
    }) as MessageResponse<{ focusMode: FocusMode }>;
    
    if (response.success) {
      console.log('[IE Popup] Focus mode started successfully');
      
      // Refresh state and UI
      await loadState();
      updateUI();
    } else {
      console.error('[IE Popup] Failed to start focus mode:', response.error);
      showError(getErrorMessage(response.error));
    }
  } catch (error) {
    console.error('[IE Popup] Error starting focus mode:', error);
    showError('Error starting focus mode');
  }
}

// Emergency bypass
async function emergencyBypass(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'REQUEST_EMERGENCY_BYPASS'
    }) as MessageResponse<{ session: Session; message: string }>;
    
    if (response.success && response.data) {
      console.log('[IE Popup] Emergency bypass activated');
      showMessage(response.data.message);
      
      // Refresh state and UI
      await loadState();
      updateUI();
    } else {
      console.error('[IE Popup] Failed to activate emergency bypass:', response.error);
      showError(getErrorMessage(response.error));
    }
  } catch (error) {
    console.error('[IE Popup] Error activating emergency bypass:', error);
    showError('Error activating emergency bypass');
  }
}

// Get user-friendly error message
function getErrorMessage(error: string | undefined): string {
  if (!error) return 'Unknown error';
  
  switch (error) {
    case 'focus_active':
      return 'Cannot start session during Focus Mode';
    case 'session_active':
      return 'A session is already active';
    case 'budget_exceeded':
      return 'Weekly entertainment budget has been exceeded';
    case 'budget_insufficient':
      return 'Insufficient weekly budget remaining';
    case 'no_active_session':
      return 'No active session found';
    case 'already_extended':
      return 'Session has already been extended';
    case 'site_not_configured':
      return 'Current site is not in target sites list';
    default:
      return error;
  }
}

// Show success message
function showMessage(message: string): void {
  console.log('[IE Popup] Message:', message);
  // Could add UI message display here
}
