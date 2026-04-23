import { uploadChunk, withRetry } from '../lib/api';
import type { Message } from '../lib/messageBus';

let mediaRecorder: MediaRecorder | null = null;
let mediaStream: MediaStream | null = null;
let currentSessionId: string | null = null;
let chunkIndex = 0;
let uploadInterval: ReturnType<typeof setInterval> | null = null;
let pendingChunks: Blob[] = [];

// Listen for messages from service worker
chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
  switch (message.type) {
    case 'START_RECORDING':
      handleStartRecording(message.payload as {
        streamId: string;
        sessionId: string;
        tabId: number;
      })
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ error: (err as Error).message }));
      return true;

    case 'STOP_RECORDING':
      handleStopRecording()
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ error: (err as Error).message }));
      return true;
  }
});

async function handleStartRecording(params: {
  streamId: string;
  sessionId: string;
  tabId: number;
}) {
  const { streamId, sessionId } = params;
  currentSessionId = sessionId;
  chunkIndex = 0;
  pendingChunks = [];

  console.log('[lazymeet:offscreen] Starting recording for session:', sessionId);

  // Get media stream from tab capture
  mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
      },
    } as unknown as MediaTrackConstraints,
    video: false,
  });

  // Create MediaRecorder
  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : 'audio/webm';

  mediaRecorder = new MediaRecorder(mediaStream, {
    mimeType,
    audioBitsPerSecond: 128000,
  });

  // Collect chunks
  mediaRecorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      pendingChunks.push(event.data);
    }
  };

  mediaRecorder.onerror = (event) => {
    console.error('[lazymeet:offscreen] Recorder error:', event);
  };

  mediaRecorder.onstop = () => {
    console.log('[lazymeet:offscreen] Recorder stopped');
    // Flush remaining chunks
    flushChunks();
  };

  // Start recording with 10-second timeslice
  mediaRecorder.start(10000);

  // Set up periodic chunk upload
  uploadInterval = setInterval(() => {
    flushChunks();
  }, 10000);

  console.log('[lazymeet:offscreen] Recording started');
}

async function flushChunks() {
  if (!currentSessionId || pendingChunks.length === 0) return;

  const chunksToUpload = [...pendingChunks];
  pendingChunks = [];

  for (const chunk of chunksToUpload) {
    chunkIndex++;
    const idx = chunkIndex;
    try {
      await withRetry(() => uploadChunk(currentSessionId!, chunk, idx));
      // Notify background of successful upload
      chrome.runtime.sendMessage({ type: 'CHUNK_READY', payload: { chunkIndex: idx } });
      console.log(`[lazymeet:offscreen] Chunk ${idx} uploaded`);
    } catch (err) {
      console.error(`[lazymeet:offscreen] Failed to upload chunk ${idx}:`, err);
    }
  }
}

async function handleStopRecording() {
  console.log('[lazymeet:offscreen] Stopping recording...');

  if (uploadInterval) {
    clearInterval(uploadInterval);
    uploadInterval = null;
  }

  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }

  // Wait a moment for final ondataavailable to fire
  await new Promise((r) => setTimeout(r, 500));

  // Flush any remaining chunks
  await flushChunks();

  // Stop all tracks
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }

  mediaRecorder = null;
  currentSessionId = null;
  chunkIndex = 0;

  console.log('[lazymeet:offscreen] Recording stopped and cleaned up');
}

console.log('[lazymeet:offscreen] Offscreen document loaded');
