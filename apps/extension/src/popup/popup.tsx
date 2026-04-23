import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import type { CaptureStatus } from '../lib/messageBus';

function Popup() {
  const [status, setStatus] = useState<CaptureStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshStatus = async () => {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
      setStatus(response as CaptureStatus);
      setError(null);
    } catch (err) {
      setError('Cannot connect to extension service worker');
    }
  };

  useEffect(() => {
    refreshStatus();
    const interval = setInterval(refreshStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleStart = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = (await chrome.runtime.sendMessage({ type: 'START_CAPTURE' })) as CaptureStatus | { error: string };
      if ('error' in response) {
        setError(response.error);
      } else {
        setStatus(response);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = (await chrome.runtime.sendMessage({ type: 'STOP_CAPTURE' })) as CaptureStatus | { error: string };
      if ('error' in response) {
        setError(response.error);
      } else {
        setStatus(response);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDashboard = () => {
    chrome.tabs.create({ url: 'http://localhost:5173' });
  };

  const isCapturing = status?.isCapturing ?? false;

  return (
    <div style={{ padding: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <div
          style={{
            width: '36px', height: '36px', borderRadius: '10px',
            background: 'linear-gradient(135deg, #667eea, #764ba2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'white', fontWeight: 'bold', fontSize: '14px',
          }}
        >
          LM
        </div>
        <div>
          <div style={{ fontSize: '16px', fontWeight: '700', background: 'linear-gradient(135deg, #667eea, #c084fc)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Lazymeet
          </div>
          <div style={{ fontSize: '10px', color: '#6b7280' }}>Meeting Intelligence</div>
        </div>
      </div>

      {/* Status */}
      <div
        style={{
          padding: '12px', borderRadius: '10px', marginBottom: '12px',
          background: isCapturing ? 'rgba(239, 68, 68, 0.1)' : 'rgba(42, 42, 68, 0.6)',
          border: `1px solid ${isCapturing ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255,255,255,0.06)'}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: isCapturing ? '#ef4444' : '#6b7280',
              animation: isCapturing ? 'pulse 1.5s ease-in-out infinite' : 'none',
            }}
          />
          <span style={{ fontSize: '13px', fontWeight: '600' }}>
            {isCapturing ? 'Recording...' : 'Ready'}
          </span>
        </div>
        {isCapturing && status && (
          <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '6px' }}>
            Chunks: {status.chunkCount} | Started: {status.startTime ? new Date(status.startTime).toLocaleTimeString() : '—'}
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div
          style={{
            padding: '8px 12px', borderRadius: '8px', marginBottom: '12px',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            fontSize: '11px', color: '#fca5a5',
          }}
        >
          {error}
        </div>
      )}

      {/* Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {!isCapturing ? (
          <button
            onClick={handleStart}
            disabled={loading}
            style={{
              padding: '10px', borderRadius: '10px', border: 'none', cursor: loading ? 'wait' : 'pointer',
              background: 'linear-gradient(135deg, #667eea, #764ba2)',
              color: 'white', fontSize: '13px', fontWeight: '600',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Starting...' : 'Start Capture'}
          </button>
        ) : (
          <button
            onClick={handleStop}
            disabled={loading}
            style={{
              padding: '10px', borderRadius: '10px', border: 'none', cursor: loading ? 'wait' : 'pointer',
              background: '#ef4444',
              color: 'white', fontSize: '13px', fontWeight: '600',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Stopping...' : 'Stop Capture'}
          </button>
        )}
        <button
          onClick={handleOpenDashboard}
          style={{
            padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)',
            background: 'transparent', color: '#a5b4fc', fontSize: '12px', fontWeight: '500',
            cursor: 'pointer',
          }}
        >
          Open Dashboard
        </button>
      </div>

      {/* Session Info */}
      {status?.sessionId && !isCapturing && (
        <div style={{ marginTop: '12px', padding: '8px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)', fontSize: '11px', color: '#6ee7b7' }}>
          Last session: {status.sessionId}
        </div>
      )}

      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
        button:hover { filter: brightness(1.1); }
      `}</style>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('popup-root')!).render(
  <React.StrictMode>
    <Popup />
  </React.StrictMode>
);
