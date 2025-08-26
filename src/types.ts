// Type definitions for Intentional Entertainment extension

export interface WorkSchedule {
  enabled: boolean;
  days: number[]; // 0=Sunday, 1=Monday, etc.
  startHour: number; // 24-hour format
  endHour: number; // 24-hour format
}

export interface EveningWindow {
  enabled: boolean;
  startHour: number; // 24-hour format
  endHour: number; // 24-hour format
}

export interface Settings {
  targetSites: string[];
  workSchedule: WorkSchedule;
  eveningWindow: EveningWindow;
  weeklyBudgetMinutes: number;
}

export interface Session {
  siteHost: string;
  startTime: number; // timestamp
  plannedMinutes: number;
  actualPlannedMinutes?: number; // original request before budget trimming
  extended: boolean;
  isEmergencyBypass?: boolean;
}

export interface FocusMode {
  startTime: number; // timestamp
  durationMinutes: number;
}

export interface EmergencyBypass {
  active: boolean;
  siteHost?: string;
  startTime?: string; // ISO string
  endTime?: string; // ISO string
}

export interface SessionLogEntry {
  date?: string; // ISO string
  timestamp?: string; // ISO string
  siteHost: string;
  plannedMinutes: number;
  actualMinutes: number;
  extended: boolean;
  endedReason: 'timeout' | 'manual' | 'focus_started' | 'bypass_started' | 'bypass_timeout';
  isEmergencyBypass?: boolean;
}

export interface ExtensionState {
  weeklyUsedMinutes: number;
  weeklyRemainingMinutes: number;
  currentSession: Session | null;
  focusMode: FocusMode | null;
  sessionLogs: SessionLogEntry[];
  emergencyBypass: EmergencyBypass;
  isWorkHours: boolean;
  isEveningWindow: boolean;
}

export interface Config {
  targetSites: string[];
  workSchedule: WorkSchedule;
  eveningWindow: EveningWindow;
  weeklyBudgetMinutes: number;
  weekAnchor: number; // timestamp
  state: ExtensionState;
}

export interface QueryStateResponse {
  settings: Settings;
  state: {
    weeklyUsedMinutes: number;
    weeklyRemainingMinutes: number;
    currentSession: Session | null;
    focusMode: FocusMode | null;
    isWorkHours: boolean;
    isEveningWindow: boolean;
  };
}

// Message types
export interface StartSessionPayload {
  siteHost: string;
  durationMinutes: number;
}

export interface EndSessionPayload {
  reason?: 'manual' | 'timeout' | 'focus_started';
}

export interface StartFocusPayload {
  durationMinutes: number;
}

export interface SessionEndedPayload {
  siteHost: string;
  reason: string;
}

export interface SessionUpdatedPayload {
  siteHost: string;
  session: Session;
}

// Message contracts
export type MessageType = 
  | 'QUERY_STATE'
  | 'REQUEST_START_SESSION'
  | 'REQUEST_EXTEND_SESSION'
  | 'REQUEST_END_SESSION'
  | 'REQUEST_EMERGENCY_BYPASS'
  | 'REQUEST_START_FOCUS'
  | 'SESSION_ENDED'
  | 'SESSION_UPDATED'
  | 'SHOW_START_OVERLAY'
  | 'HIDE_OVERLAY';

export interface Message<T = any> {
  type: MessageType;
  payload?: T;
}

export interface MessageResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Specific message response types
export interface StartSessionResponse {
  session: Session;
  budgetTrimmed?: boolean;
  trimmedFromMinutes?: number;
  trimmedToMinutes?: number;
}

export interface QueryStateMessage extends Message {
  type: 'QUERY_STATE';
}

export interface StartSessionMessage extends Message<StartSessionPayload> {
  type: 'REQUEST_START_SESSION';
  payload: StartSessionPayload;
}

export interface ExtendSessionMessage extends Message {
  type: 'REQUEST_EXTEND_SESSION';
}

export interface EndSessionMessage extends Message<EndSessionPayload> {
  type: 'REQUEST_END_SESSION';
  payload?: EndSessionPayload;
}

export interface EmergencyBypassMessage extends Message {
  type: 'REQUEST_EMERGENCY_BYPASS';
}

export interface StartFocusMessage extends Message<StartFocusPayload> {
  type: 'REQUEST_START_FOCUS';
  payload: StartFocusPayload;
}

export interface SessionEndedMessage extends Message<SessionEndedPayload> {
  type: 'SESSION_ENDED';
  payload: SessionEndedPayload;
}

export interface SessionUpdatedMessage extends Message<SessionUpdatedPayload> {
  type: 'SESSION_UPDATED';
  payload: SessionUpdatedPayload;
}
