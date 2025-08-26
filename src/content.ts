// Content script for Intentional Entertainment extension
// Handles overlays, session notifications, and media pausing

import type {
  ExtensionState,
  Session,
  Message,
  MessageResponse,
  QueryStateResponse
} from './types.js';

// Global state
let currentState: ExtensionState | null = null;
let timerBubble: HTMLElement | null = null;
let timerInterval: number | null = null;

// Initialize content script
async function init(): Promise<void> {
  console.log('[IE Content] Initializing on', window.location.hostname);
  
  // Ensure DOM is ready before proceeding
  if (document.readyState === 'loading') {
    await new Promise(resolve => {
      document.addEventListener('DOMContentLoaded', resolve, { once: true });
    });
  }
  
  // Inject CSS after DOM is ready
  injectCSS();
  
  // Get initial state
  await updateState();
  
  // Check if we should show overlays
  checkForOverlays();
  
  // Listen for messages from background
  chrome.runtime.onMessage.addListener(handleMessage);
  
  console.log('[IE Content] Initialized');
}

// Inject CSS styles for overlays
function injectCSS(): void {
  if (document.getElementById('ie-overlay-styles')) {
    return; // Already injected
  }
  
  // Wait for document to be ready
  if (!document.head && !document.documentElement) {
    setTimeout(injectCSS, 10);
    return;
  }
  
  const link = document.createElement('link');
  link.id = 'ie-overlay-styles';
  link.rel = 'stylesheet';
  link.href = chrome.runtime.getURL('overlay.css');
  
  // Insert into head or document element
  const target = document.head || document.documentElement;
  if (target) {
    target.appendChild(link);
  } else {
    console.warn('[IE Content] Could not find target for CSS injection');
  }
}

// Get current state from background
async function updateState(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'QUERY_STATE' }) as MessageResponse<QueryStateResponse>;
    
    if (response.success && response.data) {
      currentState = {
        ...response.data.state,
        sessionLogs: [],
        emergencyBypass: { active: false }
      };
    } else {
      console.error('[IE Content] Failed to get state:', response.error);
    }
  } catch (error) {
    console.error('[IE Content] Error getting state:', error);
  }
}

// Check if we should show overlays based on current state
function checkForOverlays(): void {
  if (!currentState) return;
  
  const currentHost = window.location.hostname.replace(/^www\./, '');
  const isTargetSite = isCurrentSiteTargeted(currentHost);
  
  if (!isTargetSite) {
    console.log('[IE Content] Not a target site, no overlay needed');
    return;
  }
  
  // Show work hours overlay during work hours
  if (currentState.isWorkHours) {
    showWorkHoursOverlay();
    return;
  }
  
  // Show start overlay during evening window if no active session
  if (currentState.isEveningWindow && !currentState.currentSession) {
    showStartOverlay();
    return;
  }
  
  // Show session UI if there's an active session for this site
  if (currentState.currentSession && isSessionForCurrentSite(currentState.currentSession)) {
    showSessionUI(currentState.currentSession);
    return;
  }
  
  // Show focus mode overlay if focus mode is active
  if (currentState.focusMode) {
    showFocusModeOverlay();
    return;
  }
}

// Check if current site is in target sites list
function isCurrentSiteTargeted(hostname: string): boolean {
  // This will be populated by background script state
  // For now, check against common entertainment sites
  const commonSites = ['youtube.com', 'twitter.com', 'x.com', 'instagram.com', 'reddit.com'];
  return commonSites.some(site => hostname.includes(site) || site.includes(hostname));
}

// Check if session is for current site
function isSessionForCurrentSite(session: Session): boolean {
  const currentHost = window.location.hostname.replace(/^www\./, '');
  return currentHost.includes(session.siteHost) || session.siteHost.includes(currentHost);
}

// Show work hours overlay (non-dismissible)
function showWorkHoursOverlay(): void {
  console.log('[IE Content] Showing work hours overlay');
  
  // Remove any existing overlays
  removeAllOverlays();
  
  // Pause media immediately
  pauseMedia();
  
  const overlay = document.createElement('div');
  overlay.id = 'ie-work-hours-overlay';
  overlay.className = 'ie-overlay ie-work-hours-overlay';
  
  overlay.innerHTML = `
    <div class="ie-modal">
      <div class="ie-modal-content">
        <div class="ie-icon">🎯</div>
        <h2>Focus Time</h2>
        <p>Entertainment sites are blocked during work hours to help you stay focused.</p>
        <p class="ie-subtitle">Come back during your evening window for intentional entertainment.</p>
        <div class="ie-actions">
          <button id="ie-close-tab" class="ie-btn ie-btn-primary">Close Tab</button>
        </div>
      </div>
    </div>
  `;
  
  // Ensure body exists before appending
  if (document.body) {
    document.body.appendChild(overlay);
  } else {
    console.warn('[IE Content] Document body not ready for overlay');
    return;
  }
  
  // Add event listeners
  const closeBtn = document.getElementById('ie-close-tab');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      // Content scripts can't close windows, navigate away instead
      window.location.href = 'about:blank';
    });
  }
  
  // Make overlay non-dismissible by preventing clicks on backdrop
  overlay.addEventListener('click', (e) => {
    e.stopPropagation();
  });
}

// Show start session overlay
function showStartOverlay(): void {
  console.log('[IE Content] Showing start overlay');
  
  // Remove any existing overlays
  removeAllOverlays();
  
  // Pause media immediately
  pauseMedia();
  
  const overlay = document.createElement('div');
  overlay.id = 'ie-start-overlay';
  overlay.className = 'ie-overlay';
  
  overlay.innerHTML = `
    <div class="ie-modal">
      <div class="ie-modal-content">
        <div class="ie-icon">⏰</div>
        <h2>Ready for Intentional Entertainment?</h2>
        <p>Choose how long you'd like to spend here, then enjoy mindfully.</p>
        
        <div class="ie-duration-options">
          <button class="ie-duration-btn" data-minutes="15">15 min</button>
          <button class="ie-duration-btn" data-minutes="30">30 min</button>
          <button class="ie-duration-btn" data-minutes="45">45 min</button>
          <button class="ie-duration-btn" data-minutes="60">60 min</button>
        </div>
        
        <div class="ie-actions">
          <button id="ie-start-session" class="ie-btn ie-btn-primary" disabled>
            Start Session
          </button>
          <button id="ie-close-tab" class="ie-btn ie-btn-secondary">
            Close Tab
          </button>
        </div>
        
        <div id="ie-budget-info" class="ie-budget-info"></div>
      </div>
    </div>
  `;
  
  // Ensure body exists before appending
  if (document.body) {
    document.body.appendChild(overlay);
  } else {
    console.warn('[IE Content] Document body not ready for overlay');
    return;
  }
  
  // Add event listeners
  setupStartOverlayListeners();
  
  // Update budget info
  updateBudgetInfo();
}

// Show focus mode overlay
function showFocusModeOverlay(): void {
  console.log('[IE Content] Showing focus mode overlay');
  
  // Remove any existing overlays
  removeAllOverlays();
  
  // Pause media immediately
  pauseMedia();
  
  const overlay = document.createElement('div');
  overlay.id = 'ie-focus-overlay';
  overlay.className = 'ie-overlay ie-focus-overlay';
  
  const remainingTime = currentState?.focusMode ? 
    Math.max(0, currentState.focusMode.durationMinutes - 
    Math.floor((Date.now() - currentState.focusMode.startTime) / (1000 * 60))) : 0;
  
  overlay.innerHTML = `
    <div class="ie-modal">
      <div class="ie-modal-content">
        <div class="ie-icon">🎯</div>
        <h2>Focus Mode Active</h2>
        <p>All entertainment sites are blocked during Focus Mode.</p>
        <p class="ie-subtitle">Time remaining: ${remainingTime} minutes</p>
        <div class="ie-actions">
          <button id="ie-close-tab" class="ie-btn ie-btn-primary">Close Tab</button>
        </div>
      </div>
    </div>
  `;
  
  // Ensure body exists before appending
  if (document.body) {
    document.body.appendChild(overlay);
  } else {
    console.warn('[IE Content] Document body not ready for overlay');
    return;
  }
  
  // Add event listeners
  const closeBtn = document.getElementById('ie-close-tab');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      // Content scripts can't close windows, navigate away instead
      window.location.href = 'about:blank';
    });
  }
}

// Setup event listeners for start overlay
function setupStartOverlayListeners(): void {
  let selectedDuration = 0;
  
  // Duration selection
  const durationBtns = document.querySelectorAll('.ie-duration-btn');
  durationBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      // Remove active class from all buttons
      durationBtns.forEach(b => b.classList.remove('active'));
      
      // Add active class to clicked button
      btn.classList.add('active');
      
      // Store selected duration
      selectedDuration = parseInt(btn.getAttribute('data-minutes') || '0');
      
      // Enable start button
      const startBtn = document.getElementById('ie-start-session') as HTMLButtonElement;
      if (startBtn) {
        startBtn.disabled = false;
      }
    });
  });
  
  // Start session
  const startBtn = document.getElementById('ie-start-session');
  if (startBtn) {
    startBtn.addEventListener('click', async () => {
      if (selectedDuration > 0) {
        await startSession(selectedDuration);
      }
    });
  }
  
  // Close tab
  const closeBtn = document.getElementById('ie-close-tab');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      // Content scripts can't close windows, navigate away instead
      window.location.href = 'about:blank';
    });
  }
}

// Start a session
async function startSession(durationMinutes: number): Promise<void> {
  try {
    const currentHost = window.location.hostname.replace(/^www\./, '');
    
    // Find matching target site
    const targetSite = findTargetSiteForHost(currentHost);
    if (!targetSite) {
      console.error('[IE Content] Could not determine target site for', currentHost);
      return;
    }
    
    const response = await chrome.runtime.sendMessage({
      type: 'REQUEST_START_SESSION',
      payload: {
        siteHost: targetSite,
        durationMinutes: durationMinutes
      }
    }) as MessageResponse<{ session: Session; budgetTrimmed?: boolean; trimmedFromMinutes?: number; trimmedToMinutes?: number }>;
    
    if (response.success && response.data) {
      console.log('[IE Content] Session started successfully');
      
      // Show budget trimming message if applicable
      if (response.data.budgetTrimmed) {
        showBudgetTrimmedMessage(response.data.trimmedFromMinutes!, response.data.trimmedToMinutes!);
      }
      
      // Remove overlay and show session UI
      removeAllOverlays();
      showSessionUI(response.data.session);
      
    } else {
      console.error('[IE Content] Failed to start session:', response.error);
      showErrorMessage(response.error || 'Failed to start session');
    }
  } catch (error) {
    console.error('[IE Content] Error starting session:', error);
    showErrorMessage('Error starting session');
  }
}

// Find target site that matches current hostname
function findTargetSiteForHost(hostname: string): string | null {
  const commonSites = ['youtube.com', 'twitter.com', 'x.com', 'instagram.com', 'reddit.com'];
  
  for (const site of commonSites) {
    if (hostname.includes(site) || site.includes(hostname)) {
      return site;
    }
  }
  
  return null;
}

// Show session UI (timer bubble)
function showSessionUI(session: Session): void {
  console.log('[IE Content] Showing session UI for', session.siteHost);
  
  // Remove any existing timer bubble
  removeTimerBubble();
  
  // Create timer bubble
  timerBubble = document.createElement('div');
  timerBubble.id = 'ie-timer-bubble';
  timerBubble.className = 'ie-timer-bubble';
  
  // Ensure body exists before appending
  if (document.body) {
    document.body.appendChild(timerBubble);
  } else {
    console.warn('[IE Content] Document body not ready for timer bubble');
    return;
  }
  
  // Start timer updates
  updateTimerBubble(session);
  
  // Update every second
  if (timerInterval) {
    clearInterval(timerInterval);
  }
  
  timerInterval = window.setInterval(() => {
    updateTimerBubble(session);
  }, 1000);
}

// Update timer bubble content
function updateTimerBubble(session: Session): void {
  if (!timerBubble) return;
  
  const elapsed = Math.floor((Date.now() - session.startTime) / (1000 * 60));
  const remaining = Math.max(0, session.plannedMinutes - elapsed);
  
  const extendedText = session.extended ? ' (Extended)' : '';
  const bypassText = session.isEmergencyBypass ? ' (Emergency)' : '';
  
  timerBubble.innerHTML = `
    <div class="ie-timer-content">
      <div class="ie-timer-text">${remaining}m left${extendedText}${bypassText}</div>
      <div class="ie-timer-actions">
        ${!session.extended && remaining > 0 ? 
          '<button id="ie-extend-btn" class="ie-timer-btn">+5m</button>' : ''}
        <button id="ie-end-btn" class="ie-timer-btn">End</button>
      </div>
    </div>
  `;
  
  // Add event listeners
  const extendBtn = document.getElementById('ie-extend-btn');
  if (extendBtn) {
    extendBtn.addEventListener('click', extendSession);
  }
  
  const endBtn = document.getElementById('ie-end-btn');
  if (endBtn) {
    endBtn.addEventListener('click', endSession);
  }
  
  // If time is up, end session
  if (remaining <= 0) {
    console.log('[IE Content] Session time expired');
    // Session will be ended by background script alarm
  }
}

// Extend current session
async function extendSession(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'REQUEST_EXTEND_SESSION'
    }) as MessageResponse<{ session: Session }>;
    
    if (response.success && response.data) {
      console.log('[IE Content] Session extended successfully');
      // Timer will update automatically
    } else {
      console.error('[IE Content] Failed to extend session:', response.error);
      showErrorMessage(response.error || 'Failed to extend session');
    }
  } catch (error) {
    console.error('[IE Content] Error extending session:', error);
    showErrorMessage('Error extending session');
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
      console.log('[IE Content] Session ended successfully');
      removeTimerBubble();
      
      // Show start overlay again if in evening window
      await updateState();
      if (currentState?.isEveningWindow) {
        showStartOverlay();
      }
    } else {
      console.error('[IE Content] Failed to end session:', response.error);
      showErrorMessage(response.error || 'Failed to end session');
    }
  } catch (error) {
    console.error('[IE Content] Error ending session:', error);
    showErrorMessage('Error ending session');
  }
}

// Handle messages from background script
function handleMessage(message: Message): void {
  console.log('[IE Content] Received message:', message.type);
  
  switch (message.type) {
    case 'SESSION_ENDED':
      handleSessionEnded(message.payload);
      break;
      
    case 'SESSION_UPDATED':
      handleSessionUpdated(message.payload);
      break;
      
    default:
      console.log('[IE Content] Unknown message type:', message.type);
  }
}

// Handle session ended notification
function handleSessionEnded(payload: any): void {
  console.log('[IE Content] Session ended:', payload.reason);
  
  // Remove timer bubble
  removeTimerBubble();
  
  // Pause media
  pauseMedia();
  
  // Show end overlay with reason
  showSessionEndOverlay(payload.reason);
}

// Handle session updated notification (for multi-tab sync)
function handleSessionUpdated(payload: any): void {
  console.log('[IE Content] Session updated');
  
  // Update current state
  updateState().then(() => {
    if (currentState?.currentSession) {
      // Update timer bubble if it exists
      if (timerBubble) {
        updateTimerBubble(currentState.currentSession);
      } else {
        // Show session UI if not already shown
        showSessionUI(currentState.currentSession);
      }
    }
  });
}

// Show session end overlay
function showSessionEndOverlay(reason: string): void {
  // Remove any existing overlays
  removeAllOverlays();
  
  let title = 'Session Complete';
  let message = 'Your entertainment session has ended.';
  let icon = '✅';
  
  if (reason === 'timeout') {
    title = 'Time\'s Up!';
    message = 'Your planned entertainment time has finished.';
    icon = '⏰';
  } else if (reason === 'focus_started') {
    title = 'Focus Mode Started';
    message = 'Your session ended because Focus Mode was activated.';
    icon = '🎯';
  }
  
  const overlay = document.createElement('div');
  overlay.id = 'ie-end-overlay';
  overlay.className = 'ie-overlay';
  
  overlay.innerHTML = `
    <div class="ie-modal">
      <div class="ie-modal-content">
        <div class="ie-icon">${icon}</div>
        <h2>${title}</h2>
        <p>${message}</p>
        <p class="ie-subtitle">Take a moment to reflect on how you spent your time.</p>
        <div class="ie-actions">
          <button id="ie-close-tab" class="ie-btn ie-btn-primary">Close Tab</button>
        </div>
      </div>
    </div>
  `;
  
  // Ensure body exists before appending
  if (document.body) {
    document.body.appendChild(overlay);
  } else {
    console.warn('[IE Content] Document body not ready for overlay');
    return;
  }
  
  // Add event listeners
  const closeBtn = document.getElementById('ie-close-tab');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      // Content scripts can't close windows, navigate away instead
      window.location.href = 'about:blank';
    });
  }
  
  // Auto-remove after 5 seconds
  setTimeout(() => {
    if (overlay.parentNode) {
      overlay.remove();
    }
  }, 5000);
}

// Update budget info in start overlay
function updateBudgetInfo(): void {
  const budgetInfo = document.getElementById('ie-budget-info');
  if (!budgetInfo || !currentState) return;
  
  const remaining = currentState.weeklyRemainingMinutes || 0;
  const hours = Math.floor(remaining / 60);
  const minutes = remaining % 60;
  
  let budgetText = '';
  if (hours > 0) {
    budgetText = `${hours}h ${minutes}m remaining this week`;
  } else {
    budgetText = `${minutes}m remaining this week`;
  }
  
  budgetInfo.innerHTML = `
    <div class="ie-budget-text">
      <span class="ie-budget-label">Weekly Budget:</span>
      <span class="ie-budget-amount">${budgetText}</span>
    </div>
  `;
}

// Show budget trimmed message
function showBudgetTrimmedMessage(fromMinutes: number, toMinutes: number): void {
  const message = document.createElement('div');
  message.className = 'ie-budget-trimmed-message';
  message.innerHTML = `
    <div class="ie-message-content">
      <span class="ie-message-icon">ℹ️</span>
      <span class="ie-message-text">
        Session trimmed from ${fromMinutes}m to ${toMinutes}m due to weekly budget limit.
      </span>
    </div>
  `;
  
  // Ensure body exists before appending
  if (document.body) {
    document.body.appendChild(message);
  } else {
    console.warn('[IE Content] Document body not ready for message');
    return;
  }
  
  // Auto-remove after 4 seconds
  setTimeout(() => {
    if (message.parentNode) {
      message.remove();
    }
  }, 4000);
}

// Show error message
function showErrorMessage(error: string): void {
  const message = document.createElement('div');
  message.className = 'ie-error-message';
  message.innerHTML = `
    <div class="ie-message-content">
      <span class="ie-message-icon">⚠️</span>
      <span class="ie-message-text">${error}</span>
    </div>
  `;
  
  // Ensure body exists before appending
  if (document.body) {
    document.body.appendChild(message);
  } else {
    console.warn('[IE Content] Document body not ready for error message');
    return;
  }
  
  // Auto-remove after 4 seconds
  setTimeout(() => {
    if (message.parentNode) {
      message.remove();
    }
  }, 4000);
}

// Remove all overlays
function removeAllOverlays(): void {
  const overlays = document.querySelectorAll('.ie-overlay');
  overlays.forEach(overlay => overlay.remove());
}

// Remove timer bubble
function removeTimerBubble(): void {
  if (timerBubble) {
    timerBubble.remove();
    timerBubble = null;
  }
  
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

// Pause media on the page
function pauseMedia(): void {
  console.log('[IE Content] Pausing media');
  
  // Pause HTML5 video and audio elements
  const mediaElements = document.querySelectorAll('video, audio') as NodeListOf<HTMLMediaElement>;
  mediaElements.forEach(element => {
    if (!element.paused) {
      element.pause();
      console.log('[IE Content] Paused', element.tagName.toLowerCase());
    }
  });
  
  // YouTube specific
  if (window.location.hostname.includes('youtube.com')) {
    pauseYouTube();
  }
  
  // Twitter/X specific
  if (window.location.hostname.includes('twitter.com') || window.location.hostname.includes('x.com')) {
    pauseTwitter();
  }
}

// Pause YouTube videos
function pauseYouTube(): void {
  try {
    // Try YouTube's player API
    const player = (window as any).ytplayer;
    if (player && player.pauseVideo) {
      player.pauseVideo();
      console.log('[IE Content] Paused YouTube via API');
      return;
    }
    
    // Fallback: simulate spacebar press
    const video = document.querySelector('video');
    if (video && !video.paused) {
      video.pause();
      console.log('[IE Content] Paused YouTube video element');
    }
  } catch (error) {
    console.log('[IE Content] Could not pause YouTube:', error);
  }
}

// Pause Twitter videos
function pauseTwitter(): void {
  try {
    const videos = document.querySelectorAll('video') as NodeListOf<HTMLVideoElement>;
    videos.forEach(video => {
      if (!video.paused) {
        video.pause();
        console.log('[IE Content] Paused Twitter video');
      }
    });
  } catch (error) {
    console.log('[IE Content] Could not pause Twitter videos:', error);
  }
}

// Initialize when script loads
init();
