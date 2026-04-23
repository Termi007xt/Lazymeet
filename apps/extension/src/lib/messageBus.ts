// Message types for communication between extension components
export type MessageType =
  | 'START_CAPTURE'
  | 'STOP_CAPTURE'
  | 'GET_STATUS'
  | 'STATUS_UPDATE'
  | 'CHUNK_READY'
  | 'CAPTURE_STARTED'
  | 'CAPTURE_STOPPED'
  | 'ERROR'
  | 'MEET_METADATA'
  | 'START_RECORDING'
  | 'STOP_RECORDING';

export interface Message {
  type: MessageType;
  payload?: unknown;
}

export interface CaptureStatus {
  isCapturing: boolean;
  sessionId: string | null;
  tabId: number | null;
  chunkCount: number;
  startTime: string | null;
  error: string | null;
}

/**
 * Send a message to the service worker from popup/content script
 */
export function sendToBackground(message: Message): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}

/**
 * Send a message to the offscreen document
 */
export function sendToOffscreen(message: Message): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}
