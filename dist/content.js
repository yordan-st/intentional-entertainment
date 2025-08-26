var s=null,a=null,d=null;async function p(){console.log("[IE Content] Initializing on",window.location.hostname),document.readyState==="loading"&&await new Promise(e=>{document.addEventListener("DOMContentLoaded",e,{once:!0})}),g(),await y(),w(),chrome.runtime.onMessage.addListener(B),console.log("[IE Content] Initialized")}function g(){if(document.getElementById("ie-overlay-styles"))return;if(!document.head&&!document.documentElement){setTimeout(g,10);return}let e=document.createElement("link");e.id="ie-overlay-styles",e.rel="stylesheet",e.href=chrome.runtime.getURL("overlay.css");let t=document.head||document.documentElement;t?t.appendChild(e):console.warn("[IE Content] Could not find target for CSS injection")}async function y(){try{let e=await chrome.runtime.sendMessage({type:"QUERY_STATE"});e.success&&e.data?s={...e.data.state,sessionLogs:[],emergencyBypass:{active:!1}}:console.error("[IE Content] Failed to get state:",e.error)}catch(e){console.error("[IE Content] Error getting state:",e)}}function w(){if(!s)return;let e=window.location.hostname.replace(/^www\./,"");if(!h(e)){console.log("[IE Content] Not a target site, no overlay needed");return}if(s.isWorkHours){I();return}if(s.isEveningWindow&&!s.currentSession){E();return}if(s.currentSession&&S(s.currentSession)){b(s.currentSession);return}if(s.focusMode){C();return}}function h(e){return["youtube.com","twitter.com","x.com","instagram.com","reddit.com"].some(n=>e.includes(n)||n.includes(e))}function S(e){let t=window.location.hostname.replace(/^www\./,"");return t.includes(e.siteHost)||e.siteHost.includes(t)}function I(){console.log("[IE Content] Showing work hours overlay"),l(),m();let e=document.createElement("div");if(e.id="ie-work-hours-overlay",e.className="ie-overlay ie-work-hours-overlay",e.innerHTML=`
    <div class="ie-modal">
      <div class="ie-modal-content">
        <div class="ie-icon">\u{1F3AF}</div>
        <h2>Focus Time</h2>
        <p>Entertainment sites are blocked during work hours to help you stay focused.</p>
        <p class="ie-subtitle">Come back during your evening window for intentional entertainment.</p>
        <div class="ie-actions">
          <button id="ie-close-tab" class="ie-btn ie-btn-primary">Close Tab</button>
        </div>
      </div>
    </div>
  `,document.body)document.body.appendChild(e);else{console.warn("[IE Content] Document body not ready for overlay");return}let t=document.getElementById("ie-close-tab");t&&t.addEventListener("click",()=>{window.location.href="about:blank"}),e.addEventListener("click",n=>{n.stopPropagation()})}function E(){console.log("[IE Content] Showing start overlay"),l(),m();let e=document.createElement("div");if(e.id="ie-start-overlay",e.className="ie-overlay",e.innerHTML=`
    <div class="ie-modal">
      <div class="ie-modal-content">
        <div class="ie-icon">\u23F0</div>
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
  `,document.body)document.body.appendChild(e);else{console.warn("[IE Content] Document body not ready for overlay");return}T(),D()}function C(){console.log("[IE Content] Showing focus mode overlay"),l(),m();let e=document.createElement("div");e.id="ie-focus-overlay",e.className="ie-overlay ie-focus-overlay";let t=s?.focusMode?Math.max(0,s.focusMode.durationMinutes-Math.floor((Date.now()-s.focusMode.startTime)/(1e3*60))):0;if(e.innerHTML=`
    <div class="ie-modal">
      <div class="ie-modal-content">
        <div class="ie-icon">\u{1F3AF}</div>
        <h2>Focus Mode Active</h2>
        <p>All entertainment sites are blocked during Focus Mode.</p>
        <p class="ie-subtitle">Time remaining: ${t} minutes</p>
        <div class="ie-actions">
          <button id="ie-close-tab" class="ie-btn ie-btn-primary">Close Tab</button>
        </div>
      </div>
    </div>
  `,document.body)document.body.appendChild(e);else{console.warn("[IE Content] Document body not ready for overlay");return}let n=document.getElementById("ie-close-tab");n&&n.addEventListener("click",()=>{window.location.href="about:blank"})}function T(){let e=0,t=document.querySelectorAll(".ie-duration-btn");t.forEach(i=>{i.addEventListener("click",()=>{t.forEach(u=>u.classList.remove("active")),i.classList.add("active"),e=parseInt(i.getAttribute("data-minutes")||"0");let r=document.getElementById("ie-start-session");r&&(r.disabled=!1)})});let n=document.getElementById("ie-start-session");n&&n.addEventListener("click",async()=>{e>0&&await M(e)});let o=document.getElementById("ie-close-tab");o&&o.addEventListener("click",()=>{window.location.href="about:blank"})}async function M(e){try{let t=window.location.hostname.replace(/^www\./,""),n=k(t);if(!n){console.error("[IE Content] Could not determine target site for",t);return}let o=await chrome.runtime.sendMessage({type:"REQUEST_START_SESSION",payload:{siteHost:n,durationMinutes:e}});o.success&&o.data?(console.log("[IE Content] Session started successfully"),o.data.budgetTrimmed&&R(o.data.trimmedFromMinutes,o.data.trimmedToMinutes),l(),b(o.data.session)):(console.error("[IE Content] Failed to start session:",o.error),c(o.error||"Failed to start session"))}catch(t){console.error("[IE Content] Error starting session:",t),c("Error starting session")}}function k(e){let t=["youtube.com","twitter.com","x.com","instagram.com","reddit.com"];for(let n of t)if(e.includes(n)||n.includes(e))return n;return null}function b(e){if(console.log("[IE Content] Showing session UI for",e.siteHost),f(),a=document.createElement("div"),a.id="ie-timer-bubble",a.className="ie-timer-bubble",document.body)document.body.appendChild(a);else{console.warn("[IE Content] Document body not ready for timer bubble");return}v(e),d&&clearInterval(d),d=window.setInterval(()=>{v(e)},1e3)}function v(e){if(!a)return;let t=Math.floor((Date.now()-e.startTime)/(1e3*60)),n=Math.max(0,e.plannedMinutes-t),o=e.extended?" (Extended)":"",i=e.isEmergencyBypass?" (Emergency)":"";a.innerHTML=`
    <div class="ie-timer-content">
      <div class="ie-timer-text">${n}m left${o}${i}</div>
      <div class="ie-timer-actions">
        ${!e.extended&&n>0?'<button id="ie-extend-btn" class="ie-timer-btn">+5m</button>':""}
        <button id="ie-end-btn" class="ie-timer-btn">End</button>
      </div>
    </div>
  `;let r=document.getElementById("ie-extend-btn");r&&r.addEventListener("click",L);let u=document.getElementById("ie-end-btn");u&&u.addEventListener("click",x),n<=0&&console.log("[IE Content] Session time expired")}async function L(){try{let e=await chrome.runtime.sendMessage({type:"REQUEST_EXTEND_SESSION"});e.success&&e.data?console.log("[IE Content] Session extended successfully"):(console.error("[IE Content] Failed to extend session:",e.error),c(e.error||"Failed to extend session"))}catch(e){console.error("[IE Content] Error extending session:",e),c("Error extending session")}}async function x(){try{let e=await chrome.runtime.sendMessage({type:"REQUEST_END_SESSION",payload:{reason:"manual"}});e.success?(console.log("[IE Content] Session ended successfully"),f(),await y(),s?.isEveningWindow&&E()):(console.error("[IE Content] Failed to end session:",e.error),c(e.error||"Failed to end session"))}catch(e){console.error("[IE Content] Error ending session:",e),c("Error ending session")}}function B(e){switch(console.log("[IE Content] Received message:",e.type),e.type){case"SESSION_ENDED":H(e.payload);break;case"SESSION_UPDATED":N(e.payload);break;default:console.log("[IE Content] Unknown message type:",e.type)}}function H(e){console.log("[IE Content] Session ended:",e.reason),f(),m(),F(e.reason)}function N(e){console.log("[IE Content] Session updated"),y().then(()=>{s?.currentSession&&(a?v(s.currentSession):b(s.currentSession))})}function F(e){l();let t="Session Complete",n="Your entertainment session has ended.",o="\u2705";e==="timeout"?(t="Time's Up!",n="Your planned entertainment time has finished.",o="\u23F0"):e==="focus_started"&&(t="Focus Mode Started",n="Your session ended because Focus Mode was activated.",o="\u{1F3AF}");let i=document.createElement("div");if(i.id="ie-end-overlay",i.className="ie-overlay",i.innerHTML=`
    <div class="ie-modal">
      <div class="ie-modal-content">
        <div class="ie-icon">${o}</div>
        <h2>${t}</h2>
        <p>${n}</p>
        <p class="ie-subtitle">Take a moment to reflect on how you spent your time.</p>
        <div class="ie-actions">
          <button id="ie-close-tab" class="ie-btn ie-btn-primary">Close Tab</button>
        </div>
      </div>
    </div>
  `,document.body)document.body.appendChild(i);else{console.warn("[IE Content] Document body not ready for overlay");return}let r=document.getElementById("ie-close-tab");r&&r.addEventListener("click",()=>{window.location.href="about:blank"}),setTimeout(()=>{i.parentNode&&i.remove()},5e3)}function D(){let e=document.getElementById("ie-budget-info");if(!e||!s)return;let t=s.weeklyRemainingMinutes||0,n=Math.floor(t/60),o=t%60,i="";n>0?i=`${n}h ${o}m remaining this week`:i=`${o}m remaining this week`,e.innerHTML=`
    <div class="ie-budget-text">
      <span class="ie-budget-label">Weekly Budget:</span>
      <span class="ie-budget-amount">${i}</span>
    </div>
  `}function R(e,t){let n=document.createElement("div");if(n.className="ie-budget-trimmed-message",n.innerHTML=`
    <div class="ie-message-content">
      <span class="ie-message-icon">\u2139\uFE0F</span>
      <span class="ie-message-text">
        Session trimmed from ${e}m to ${t}m due to weekly budget limit.
      </span>
    </div>
  `,document.body)document.body.appendChild(n);else{console.warn("[IE Content] Document body not ready for message");return}setTimeout(()=>{n.parentNode&&n.remove()},4e3)}function c(e){let t=document.createElement("div");if(t.className="ie-error-message",t.innerHTML=`
    <div class="ie-message-content">
      <span class="ie-message-icon">\u26A0\uFE0F</span>
      <span class="ie-message-text">${e}</span>
    </div>
  `,document.body)document.body.appendChild(t);else{console.warn("[IE Content] Document body not ready for error message");return}setTimeout(()=>{t.parentNode&&t.remove()},4e3)}function l(){document.querySelectorAll(".ie-overlay").forEach(t=>t.remove())}function f(){a&&(a.remove(),a=null),d&&(clearInterval(d),d=null)}function m(){console.log("[IE Content] Pausing media"),document.querySelectorAll("video, audio").forEach(t=>{t.paused||(t.pause(),console.log("[IE Content] Paused",t.tagName.toLowerCase()))}),window.location.hostname.includes("youtube.com")&&O(),(window.location.hostname.includes("twitter.com")||window.location.hostname.includes("x.com"))&&$()}function O(){try{let e=window.ytplayer;if(e&&e.pauseVideo){e.pauseVideo(),console.log("[IE Content] Paused YouTube via API");return}let t=document.querySelector("video");t&&!t.paused&&(t.pause(),console.log("[IE Content] Paused YouTube video element"))}catch(e){console.log("[IE Content] Could not pause YouTube:",e)}}function $(){try{document.querySelectorAll("video").forEach(t=>{t.paused||(t.pause(),console.log("[IE Content] Paused Twitter video"))})}catch(e){console.log("[IE Content] Could not pause Twitter videos:",e)}}p();
