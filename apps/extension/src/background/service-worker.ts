import type { CaptureStatus, Message } from '../lib/messageBus';
import { startSession, stopSession } from '../lib/api';

// ── State ──

let state: CaptureStatus = {
  isCapturing: false,
  sessionId: null,
  tabId: null,
  chunkCount: 0,
  startTime: null,
  error: null,
};

let offscreenCreated = false;

// ── Offscreen Document Management ──

async function ensureOffscreenDocument() {
  if (offscreenCreated) return;

  // Check if already exists
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  });

  if (existingContexts.length > 0) {
    offscreenCreated = true;
    return;
  }

  await chrome.offscreen.createDocument({
    url: 'src/offscreen/offscreen.html',
    reasons: [chrome.offscreen.Reason.USER_MEDIA],
    justification: 'Recording audio from Google Meet tab',
  });
  offscreenCreated = true;
}

// ── Message Handler ──

chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse).catch((err) => {
    console.error('[lazymeet:bg] Error:', err);
    sendResponse({ error: (err as Error).message });
  });
  return true; // async response
});

async function handleMessage(message: Message): Promise<unknown> {
  switch (message.type) {
    case 'START_CAPTURE':
      return handleStartCapture();

    case 'STOP_CAPTURE':
      return handleStopCapture();

    case 'GET_STATUS':
      return state;

    case 'CHUNK_READY':
      if (state.isCapturing) {
        state.chunkCount++;
      }
      return { chunkCount: state.chunkCount };

    case 'MEET_METADATA':
      // Store metadata from content script (optional enrichment)
      console.log('[lazymeet:bg] Meet metadata received:', message.payload);
      return { received: true };

    default:
      return { error: `Unknown message type: ${message.type}` };
  }
}

// ── Capture Logic ──

async function handleStartCapture(): Promise<CaptureStatus> {
  if (state.isCapturing) {
    return state;
  }

  try {
    // Get active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url) {
      throw new Error('No active tab found');
    }

    if (!tab.url.includes('meet.google.com')) {
      throw new Error('Active tab is not a Google Meet page');
    }

    // Get tab audio stream ID via tabCapture
    const streamId = await (chrome.tabCapture as any).getMediaStreamId({
      targetTabId: tab.id,
    });

    // Start session on backend
    const sessionTitle = `Google Meet - ${new Date().toLocaleString()}`;
    const { sessionId } = await startSession({
      title: sessionTitle,
      meetingUrl: tab.url,
    });

    // Ensure offscreen document is ready
    await ensureOffscreenDocument();

    // Tell offscreen to start recording
    await chrome.runtime.sendMessage({
      type: 'START_RECORDING',
      payload: {
        streamId,
        sessionId,
        tabId: tab.id,
      },
    });

    state = {
      isCapturing: true,
      sessionId,
      tabId: tab.id,
      chunkCount: 0,
      startTime: new Date().toISOString(),
      error: null,
    };

    // Monitor tab for closure
    chrome.tabs.onRemoved.addListener(function onTabRemoved(tabId) {
      if (tabId === state.tabId && state.isCapturing) {
        console.log('[lazymeet:bg] Meet tab closed, stopping capture');
        handleStopCapture();
        chrome.tabs.onRemoved.removeListener(onTabRemoved);
      }
    });

    return state;
  } catch (err: unknown) {
    const error = err as Error;
    state.error = error.message;
    console.error('[lazymeet:bg] Start capture failed:', error.message);
    throw error;
  }
}

async function handleStopCapture(): Promise<CaptureStatus> {
  if (!state.isCapturing || !state.sessionId) {
    return state;
  }

  try {
    // Tell offscreen to stop recording
    await chrome.runtime.sendMessage({
      type: 'STOP_RECORDING',
      payload: { sessionId: state.sessionId },
    });

    // Tell backend to stop and process
    await stopSession(state.sessionId);

    state = {
      isCapturing: false,
      sessionId: state.sessionId,
      tabId: null,
      chunkCount: state.chunkCount,
      startTime: state.startTime,
      error: null,
    };

    return state;
  } catch (err: unknown) {
    const error = err as Error;
    state.error = error.message;
    console.error('[lazymeet:bg] Stop capture failed:', error.message);
    throw error;
  }
}

console.log('[lazymeet:bg] Service worker loaded');
