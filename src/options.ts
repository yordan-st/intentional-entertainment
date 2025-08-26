// Options page script for Intentional Entertainment extension
// Handles settings management, import/export, and configuration

import type {
  Config,
  Settings,
  ExtensionState,
  SessionLogEntry,
  Message,
  MessageResponse,
  QueryStateResponse
} from './types.js';

// Global state
let currentConfig: Config | null = null;

// Initialize options page
document.addEventListener('DOMContentLoaded', async () => {
  console.log('[IE Options] Initializing');
  
  // Show loading state
  showLoading(true);
  
  await loadConfig();
  populateForm();
  setupEventListeners();
  updateStatus();
  
  // Hide loading state
  showLoading(false);
  
  console.log('[IE Options] Initialized');
});

// Load current configuration
async function loadConfig(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'QUERY_STATE' }) as MessageResponse<QueryStateResponse>;
    
    if (response.success && response.data) {
      // Reconstruct full config from settings and state
      currentConfig = {
        targetSites: response.data.settings.targetSites,
        workSchedule: response.data.settings.workSchedule,
        eveningWindow: response.data.settings.eveningWindow,
        weeklyBudgetMinutes: response.data.settings.weeklyBudgetMinutes,
        weekAnchor: 0, // Will be loaded from storage
        state: {
          weeklyUsedMinutes: response.data.state.weeklyUsedMinutes,
          weeklyRemainingMinutes: response.data.state.weeklyRemainingMinutes,
          currentSession: response.data.state.currentSession,
          focusMode: response.data.state.focusMode,
          sessionLogs: [],
          emergencyBypass: { active: false },
          isWorkHours: response.data.state.isWorkHours,
          isEveningWindow: response.data.state.isEveningWindow
        }
      };
      
      // Load full config from storage to get logs and other data
      const stored = await chrome.storage.local.get(['config']);
      if (stored.config && currentConfig) {
        currentConfig.state.sessionLogs = stored.config.state.sessionLogs || [];
        currentConfig.weekAnchor = stored.config.weekAnchor || 0;
      }
    } else {
      console.error('[IE Options] Failed to load config:', response.error);
      showStatus('Failed to load configuration', 'error');
    }
  } catch (error) {
    console.error('[IE Options] Error loading config:', error);
    showStatus('Error loading configuration', 'error');
  }
}

// Populate form with current settings
function populateForm(): void {
  if (!currentConfig) {
    showStatus('Configuration not loaded', 'error');
    return;
  }
  
  // Target sites
  const targetSitesEl = document.getElementById('targetSites') as HTMLTextAreaElement;
  if (targetSitesEl) {
    targetSitesEl.value = currentConfig.targetSites.join('\n');
  }
  
  // Work schedule
  const workEnabledEl = document.getElementById('workScheduleEnabled') as HTMLInputElement;
  if (workEnabledEl) {
    workEnabledEl.checked = currentConfig.workSchedule.enabled;
  }
  
  const workStartEl = document.getElementById('workStartHour') as HTMLInputElement;
  if (workStartEl) {
    workStartEl.value = currentConfig.workSchedule.startHour.toString();
  }
  
  const workEndEl = document.getElementById('workEndHour') as HTMLInputElement;
  if (workEndEl) {
    workEndEl.value = currentConfig.workSchedule.endHour.toString();
  }
  
  // Work days
  for (let i = 0; i <= 6; i++) {
    const checkbox = document.getElementById(`workDay${i}`) as HTMLInputElement;
    if (checkbox) {
      checkbox.checked = currentConfig.workSchedule.days.includes(i);
    }
  }
  
  // Evening window
  const eveningEnabledEl = document.getElementById('eveningWindowEnabled') as HTMLInputElement;
  if (eveningEnabledEl) {
    eveningEnabledEl.checked = currentConfig.eveningWindow.enabled;
  }
  
  const eveningStartEl = document.getElementById('eveningStartHour') as HTMLInputElement;
  if (eveningStartEl) {
    eveningStartEl.value = currentConfig.eveningWindow.startHour.toString();
  }
  
  const eveningEndEl = document.getElementById('eveningEndHour') as HTMLInputElement;
  if (eveningEndEl) {
    eveningEndEl.value = currentConfig.eveningWindow.endHour.toString();
  }
  
  // Weekly budget
  const weeklyBudgetEl = document.getElementById('weeklyBudget') as HTMLInputElement;
  if (weeklyBudgetEl) {
    weeklyBudgetEl.value = currentConfig.weeklyBudgetMinutes.toString();
  }
  
  // Update form state based on checkboxes
  updateFormState();
}

// Setup event listeners
function setupEventListeners(): void {
  // Save button
  const saveBtn = document.getElementById('saveBtn');
  if (saveBtn) {
    saveBtn.addEventListener('click', saveSettings);
  }
  
  // Reset button
  const resetBtn = document.getElementById('resetBtn');
  if (resetBtn) {
    resetBtn.addEventListener('click', resetSettings);
  }
  
  // Export button
  const exportBtn = document.getElementById('exportBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportData);
  }
  
  // Import button and file input
  const importBtn = document.getElementById('importBtn');
  const importFileEl = document.getElementById('importFile') as HTMLInputElement;
  if (importBtn && importFileEl) {
    importBtn.addEventListener('click', () => importFileEl.click());
    importFileEl.addEventListener('change', importData);
  }
  
  // Form state updates
  const workEnabledEl = document.getElementById('workScheduleEnabled') as HTMLInputElement;
  if (workEnabledEl) {
    workEnabledEl.addEventListener('change', updateFormState);
  }
  
  const eveningEnabledEl = document.getElementById('eveningWindowEnabled') as HTMLInputElement;
  if (eveningEnabledEl) {
    eveningEnabledEl.addEventListener('change', updateFormState);
  }
  
  // Real-time validation
  const targetSitesEl = document.getElementById('targetSites') as HTMLTextAreaElement;
  if (targetSitesEl) {
    targetSitesEl.addEventListener('input', validateTargetSites);
  }
  
  const weeklyBudgetEl = document.getElementById('weeklyBudget') as HTMLInputElement;
  if (weeklyBudgetEl) {
    weeklyBudgetEl.addEventListener('input', validateBudget);
  }
}

// Update form state based on enabled checkboxes
function updateFormState(): void {
  // Work schedule fields
  const workEnabledEl = document.getElementById('workScheduleEnabled') as HTMLInputElement;
  const workInputs = document.querySelectorAll('#workStartHour, #workEndHour, input[id^="workDay"]');
  workInputs.forEach(input => {
    (input as HTMLInputElement).disabled = !workEnabledEl?.checked;
  });
  
  // Evening window fields
  const eveningEnabledEl = document.getElementById('eveningWindowEnabled') as HTMLInputElement;
  const eveningInputs = document.querySelectorAll('#eveningStartHour, #eveningEndHour');
  eveningInputs.forEach(input => {
    (input as HTMLInputElement).disabled = !eveningEnabledEl?.checked;
  });
}

// Validate target sites input
function validateTargetSites(): void {
  const targetSitesEl = document.getElementById('targetSites') as HTMLTextAreaElement;
  
  if (!targetSitesEl) return;
  
  const sites = targetSitesEl.value
    .split('\n')
    .map(site => site.trim())
    .filter(site => site.length > 0);
  
  let isValid = true;
  
  if (sites.length === 0) {
    isValid = false;
  } else {
    // Validate each site format
    for (const site of sites) {
      if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(site)) {
        isValid = false;
        break;
      }
    }
  }
  
  if (isValid) {
    targetSitesEl.classList.remove('error');
  } else {
    targetSitesEl.classList.add('error');
  }
}

// Validate budget input
function validateBudget(): void {
  const weeklyBudgetEl = document.getElementById('weeklyBudget') as HTMLInputElement;
  
  if (!weeklyBudgetEl) return;
  
  const totalMinutes = parseInt(weeklyBudgetEl.value) || 0;
  
  let isValid = true;
  
  if (totalMinutes <= 0) {
    isValid = false;
  } else if (totalMinutes > 10080) { // 1 week in minutes
    isValid = false;
  }
  
  if (isValid) {
    weeklyBudgetEl.classList.remove('error');
  } else {
    weeklyBudgetEl.classList.add('error');
  }
}

// Save settings
async function saveSettings(): Promise<void> {
  if (!currentConfig) {
    showStatus('Configuration not loaded', 'error');
    return;
  }
  
  try {
    // Validate form first
    validateTargetSites();
    validateBudget();
    
    const hasErrors = document.querySelectorAll('.error').length > 0;
    if (hasErrors) {
      showStatus('Please fix validation errors before saving', 'error');
      return;
    }
    
    // Collect form data
    const targetSitesEl = document.getElementById('targetSites') as HTMLTextAreaElement;
    const targetSites = targetSitesEl.value
      .split('\n')
      .map(site => site.trim())
      .filter(site => site.length > 0);
    
    const workEnabledEl = document.getElementById('workScheduleEnabled') as HTMLInputElement;
    const workStartEl = document.getElementById('workStartHour') as HTMLInputElement;
    const workEndEl = document.getElementById('workEndHour') as HTMLInputElement;
    
    const workDays: number[] = [];
    for (let i = 0; i <= 6; i++) {
      const checkbox = document.getElementById(`workDay${i}`) as HTMLInputElement;
      if (checkbox && checkbox.checked) {
        workDays.push(i);
      }
    }
    
    const eveningEnabledEl = document.getElementById('eveningWindowEnabled') as HTMLInputElement;
    const eveningStartEl = document.getElementById('eveningStartHour') as HTMLInputElement;
    const eveningEndEl = document.getElementById('eveningEndHour') as HTMLInputElement;
    
    const weeklyBudgetEl = document.getElementById('weeklyBudget') as HTMLInputElement;
    
    // Parse inputs
    const workStartHour = parseInt(workStartEl.value) || 9;
    const workEndHour = parseInt(workEndEl.value) || 17;
    const eveningStartHour = parseInt(eveningStartEl.value) || 18;
    const eveningEndHour = parseInt(eveningEndEl.value) || 23;
    
    const totalBudgetMinutes = parseInt(weeklyBudgetEl.value) || 420;
    
    // Update config
    currentConfig.targetSites = targetSites;
    currentConfig.workSchedule = {
      enabled: workEnabledEl.checked,
      days: workDays,
      startHour: workStartHour,
      endHour: workEndHour
    };
    currentConfig.eveningWindow = {
      enabled: eveningEnabledEl.checked,
      startHour: eveningStartHour,
      endHour: eveningEndHour
    };
    currentConfig.weeklyBudgetMinutes = totalBudgetMinutes;
    
    // Save to storage
    await chrome.storage.local.set({ config: currentConfig });
    
    // Send message to background script to update settings
    await chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS', settings: {
      targetSites: currentConfig.targetSites,
      workSchedule: currentConfig.workSchedule,
      eveningWindow: currentConfig.eveningWindow,
      weeklyBudgetMinutes: currentConfig.weeklyBudgetMinutes
    }});
    
    showStatus('Settings saved successfully', 'success');
    console.log('[IE Options] Settings saved');
    
  } catch (error) {
    console.error('[IE Options] Error saving settings:', error);
    showStatus('Error saving settings', 'error');
  }
}

// Reset settings to defaults
async function resetSettings(): Promise<void> {
  if (!confirm('Are you sure you want to reset all settings to defaults? This cannot be undone.')) {
    return;
  }
  
  try {
    // Reset to default config but preserve logs and current session
    const defaultConfig: Config = {
      targetSites: ['youtube.com', 'twitter.com', 'x.com', 'instagram.com', 'reddit.com'],
      workSchedule: {
        enabled: true,
        days: [1, 2, 3, 4, 5], // Mon-Fri
        startHour: 9,
        endHour: 17
      },
      eveningWindow: {
        enabled: true,
        startHour: 18,
        endHour: 23
      },
      weeklyBudgetMinutes: 420, // 7 hours
      weekAnchor: currentConfig?.weekAnchor || Date.now(),
      state: currentConfig?.state || {
        weeklyUsedMinutes: 0,
        weeklyRemainingMinutes: 420,
        currentSession: null,
        focusMode: null,
        sessionLogs: [],
        emergencyBypass: { active: false },
        isWorkHours: false,
        isEveningWindow: false
      }
    };
    
    currentConfig = defaultConfig;
    
    await chrome.storage.local.set({ config: currentConfig });
    
    populateForm();
    showStatus('Settings reset to defaults', 'success');
    console.log('[IE Options] Settings reset');
    
  } catch (error) {
    console.error('[IE Options] Error resetting settings:', error);
    showStatus('Error resetting settings', 'error');
  }
}

// Export configuration and logs
function exportData(): void {
  if (!currentConfig) {
    showStatus('No configuration to export', 'error');
    return;
  }
  
  try {
    const exportData = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      config: currentConfig
    };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `intentional-entertainment-backup-${new Date().toISOString().split('T')[0]}.json`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
    
    showStatus('Configuration exported successfully', 'success');
    console.log('[IE Options] Data exported');
    
  } catch (error) {
    console.error('[IE Options] Error exporting data:', error);
    showStatus('Error exporting data', 'error');
  }
}

// Import configuration and logs
async function importData(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  
  if (!file) return;
  
  try {
    const text = await file.text();
    const importData = JSON.parse(text);
    
    // Validate import data structure
    if (!importData.config || !importData.version) {
      throw new Error('Invalid backup file format');
    }
    
    // Validate required config properties
    const requiredProps = ['targetSites', 'workSchedule', 'eveningWindow', 'weeklyBudgetMinutes'];
    for (const prop of requiredProps) {
      if (!importData.config[prop]) {
        throw new Error(`Missing required property: ${prop}`);
      }
    }
    
    if (!confirm('Are you sure you want to import this configuration? This will overwrite your current settings.')) {
      return;
    }
    
    // Import the configuration
    currentConfig = importData.config;
    
    // Ensure state exists
    if (!currentConfig || !currentConfig.state) {
      if (currentConfig) {
        currentConfig.state = {
          weeklyUsedMinutes: 0,
          weeklyRemainingMinutes: 420,
          currentSession: null,
          focusMode: null,
          sessionLogs: [],
          emergencyBypass: { active: false },
          isWorkHours: false,
          isEveningWindow: false
        };
      }
    }
    
    await chrome.storage.local.set({ config: currentConfig });
    
    populateForm();
    updateStatus();
    showStatus('Configuration imported successfully', 'success');
    console.log('[IE Options] Data imported');
    
  } catch (error) {
    console.error('[IE Options] Error importing data:', error);
    showStatus(`Error importing data: ${(error as Error).message}`, 'error');
  } finally {
    // Clear the file input
    input.value = '';
  }
}

// Clear session logs
async function clearLogs(): Promise<void> {
  if (!currentConfig) {
    showStatus('No configuration loaded', 'error');
    return;
  }
  
  if (!confirm('Are you sure you want to clear all session logs? This cannot be undone.')) {
    return;
  }
  
  try {
    currentConfig.state.sessionLogs = [];
    await chrome.storage.local.set({ config: currentConfig });
    
    updateStatus();
    showStatus('Session logs cleared', 'success');
    console.log('[IE Options] Logs cleared');
    
  } catch (error) {
    console.error('[IE Options] Error clearing logs:', error);
    showStatus('Error clearing logs', 'error');
  }
}

// Reset weekly budget
async function resetBudget(): Promise<void> {
  if (!currentConfig) {
    showStatus('No configuration loaded', 'error');
    return;
  }
  
  if (!confirm('Are you sure you want to reset your weekly budget usage? This will set your used time back to 0.')) {
    return;
  }
  
  try {
    currentConfig.state.weeklyUsedMinutes = 0;
    currentConfig.weekAnchor = new Date().getTime(); // Reset week anchor to now
    
    await chrome.storage.local.set({ config: currentConfig });
    
    updateStatus();
    showStatus('Weekly budget reset', 'success');
    console.log('[IE Options] Budget reset');
    
  } catch (error) {
    console.error('[IE Options] Error resetting budget:', error);
    showStatus('Error resetting budget', 'error');
  }
}

// Update status display
function updateStatus(): void {
  if (!currentConfig) return;
  
  // Update statistics
  const totalSessionsEl = document.getElementById('total-sessions');
  const totalTimeEl = document.getElementById('total-time');
  const weeklyUsedEl = document.getElementById('weekly-used');
  const weeklyRemainingEl = document.getElementById('weekly-remaining');
  
  if (totalSessionsEl) {
    totalSessionsEl.textContent = currentConfig.state.sessionLogs.length.toString();
  }
  
  if (totalTimeEl) {
    const totalMinutes = currentConfig.state.sessionLogs.reduce((sum, log) => sum + log.actualMinutes, 0);
    totalTimeEl.textContent = formatTime(totalMinutes);
  }
  
  if (weeklyUsedEl) {
    weeklyUsedEl.textContent = formatTime(currentConfig.state.weeklyUsedMinutes);
  }
  
  if (weeklyRemainingEl) {
    const remaining = Math.max(0, currentConfig.weeklyBudgetMinutes - currentConfig.state.weeklyUsedMinutes);
    weeklyRemainingEl.textContent = formatTime(remaining);
  }
  
  // Update recent sessions
  updateRecentSessions();
}

// Update recent sessions display
function updateRecentSessions(): void {
  const recentSessionsEl = document.getElementById('recent-sessions');
  if (!recentSessionsEl || !currentConfig) return;
  
  const recentLogs = currentConfig.state.sessionLogs
    .slice(-10) // Last 10 sessions
    .reverse(); // Most recent first
  
  if (recentLogs.length === 0) {
    recentSessionsEl.innerHTML = '<p class="no-data">No recent sessions</p>';
    return;
  }
  
  const sessionsHTML = recentLogs.map(log => {
    const logDate = log.date || log.timestamp || new Date().toISOString();
    const date = new Date(logDate).toLocaleDateString();
    const time = new Date(logDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const duration = `${log.actualMinutes}m`;
    const planned = log.plannedMinutes !== log.actualMinutes ? ` (planned ${log.plannedMinutes}m)` : '';
    const extended = log.extended ? ' 🔄' : '';
    const bypass = log.isEmergencyBypass ? ' 🚨' : '';
    
    return `
      <div class="session-log">
        <div class="session-site">${log.siteHost}${extended}${bypass}</div>
        <div class="session-time">${date} ${time}</div>
        <div class="session-duration">${duration}${planned}</div>
        <div class="session-reason">${getEndReasonText(log.endedReason)}</div>
      </div>
    `;
  }).join('');
  
  recentSessionsEl.innerHTML = sessionsHTML;
}

// Get user-friendly text for end reason
function getEndReasonText(reason: SessionLogEntry['endedReason']): string {
  switch (reason) {
    case 'manual': return 'Ended manually';
    case 'timeout': return 'Time expired';
    case 'focus_started': return 'Focus mode started';
    case 'bypass_started': return 'Bypass started';
    case 'bypass_timeout': return 'Bypass expired';
    default: return reason;
  }
}

// Format time in hours and minutes
function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m`;
}

// Show/hide loading state
function showLoading(show: boolean): void {
  const loadingEl = document.getElementById('loading');
  const currentStatusEl = document.getElementById('currentStatus');
  
  if (loadingEl) {
    loadingEl.style.display = show ? 'flex' : 'none';
  }
  
  if (currentStatusEl && show) {
    currentStatusEl.textContent = 'Loading...';
  }
}

// Show status message
function showStatus(message: string, type: 'success' | 'error' | 'info' = 'info'): void {
  const statusEl = document.getElementById('statusMessage');
  if (!statusEl) return;
  
  statusEl.textContent = message;
  statusEl.className = `status-message ${type}`;
  statusEl.style.display = 'block';
  
  // Auto-hide after 5 seconds
  setTimeout(() => {
    statusEl.style.display = 'none';
  }, 5000);
}
