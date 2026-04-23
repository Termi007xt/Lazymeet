/**
 * Content script for Google Meet pages.
 * Extracts optional metadata: meeting title, participant names, captions.
 * This is OPTIONAL enrichment - the core app does not depend on it.
 */

function extractMeetMetadata(): {
  meetingTitle: string | null;
  participants: string[];
  captions: string[];
} {
  let meetingTitle: string | null = null;
  const participants: string[] = [];
  const captions: string[] = [];

  try {
    // Attempt to get meeting title from the page
    // Meet shows the title in data-meeting-title or in the document title
    const titleEl = document.querySelector('[data-meeting-title]');
    if (titleEl) {
      meetingTitle = titleEl.getAttribute('data-meeting-title');
    }
    if (!meetingTitle) {
      const docTitle = document.title;
      if (docTitle && docTitle !== 'Google Meet') {
        meetingTitle = docTitle.replace(' - Google Meet', '').trim() || null;
      }
    }

    // Attempt to get participant names from the roster
    // Meet uses various selectors; these may break across versions
    const nameElements = document.querySelectorAll(
      '[data-participant-id] [data-self-name], [data-participant-id] .ZjFb7c'
    );
    nameElements.forEach((el) => {
      const name = el.textContent?.trim();
      if (name && !participants.includes(name)) {
        participants.push(name);
      }
    });

    // Attempt to get visible captions
    const captionElements = document.querySelectorAll('.a4cQT, [jsname="tgaKEf"]');
    captionElements.forEach((el) => {
      const text = el.textContent?.trim();
      if (text) {
        captions.push(text);
      }
    });
  } catch (err) {
    // DOM extraction failures are non-critical
    console.log('[lazymeet:content] Metadata extraction error (non-critical):', err);
  }

  return { meetingTitle, participants, captions };
}

// Send metadata to service worker periodically
let metadataInterval: ReturnType<typeof setInterval> | null = null;

function startMetadataCollection() {
  // Send initial metadata
  sendMetadata();

  // Update every 30 seconds
  metadataInterval = setInterval(sendMetadata, 30000);
}

function sendMetadata() {
  const metadata = extractMeetMetadata();
  chrome.runtime.sendMessage({
    type: 'MEET_METADATA',
    payload: metadata,
  }).catch(() => {
    // Extension may not be listening - that's fine
  });
}

// Start collecting when the page is ready
if (document.readyState === 'complete') {
  startMetadataCollection();
} else {
  window.addEventListener('load', startMetadataCollection);
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  if (metadataInterval) {
    clearInterval(metadataInterval);
  }
});

console.log('[lazymeet:content] Content script loaded on Google Meet');
