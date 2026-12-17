import { useEffect, useState } from 'react';
import { formatLogTimeWib, getHttpStatusBadgeMeta } from '../utils/sentLogUtils';

function formatPrettyJson(value) {
  if (value === null || value === undefined) {
    return 'null';
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function PayloadInspectorModal({ log, onClose }) {
  const [copiedTarget, setCopiedTarget] = useState('');

  useEffect(() => {
    if (!log) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [log, onClose]);

  useEffect(() => {
    setCopiedTarget('');
  }, [log?.log_id]);

  if (!log) {
    return null;
  }

  const badge = getHttpStatusBadgeMeta(log.http_status);
  const requestText = formatPrettyJson(log.request_payload);
  const responseText = formatPrettyJson(log.response_payload);

  const handleCopy = async (label, text) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedTarget(label);
        window.setTimeout(() => setCopiedTarget(''), 1500);
      }
    } catch {
      setCopiedTarget('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] bg-primary/60 flex items-center justify-center p-gutter-base"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payload-inspector-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] bg-surface border border-border rounded-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="px-gutter-base py-gutter-md bg-primary text-on-primary border-b border-sidebar-divider flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex flex-wrap items-center gap-gutter-sm min-w-0">
            <h3 id="payload-inspector-title" className="font-headline text-headline-card text-on-primary">
              Inspeksi JSON Payload
            </h3>
            <span className="px-gutter-sm py-0.5 rounded-sm bg-sidebar-divider font-mono text-mono-code text-sidebar-text">
              {log.station_code}
            </span>
            <span className="px-gutter-sm py-0.5 rounded-sm bg-sidebar-divider font-mono text-mono-code text-sidebar-text">
              POST {log.endpoint}
            </span>
            <span className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm tabular-nums ${badge.badgeClass}`}>
              HTTP {badge.label}
            </span>
            <span className="font-mono text-mono-code text-sidebar-muted tabular-nums">
              {formatLogTimeWib(log.created_at)}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-gutter-sm rounded-sm bg-sidebar-divider text-on-primary font-label text-label-sm hover:bg-secondary hover:text-on-secondary transition-colors duration-state-change ease-state-change inline-flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              close
            </span>
            <span>Tutup</span>
          </button>
        </div>

        {/* Konten JSON Side-by-Side */}
        <div className="p-gutter-base grid grid-cols-1 md:grid-cols-2 gap-gutter-base overflow-y-auto">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-primary">
                Request Payload
              </span>
              <button
                type="button"
                onClick={() => handleCopy('request', requestText)}
                className="h-7 px-gutter-sm rounded-sm border border-border bg-canvas text-primary font-label text-label-sm hover:bg-surface transition-colors duration-state-change ease-state-change"
              >
                {copiedTarget === 'request' ? 'Tersalin' : 'Salin JSON'}
              </button>
            </div>
            <pre className="p-gutter-sm rounded-sm border border-border bg-canvas font-mono text-mono-code text-primary overflow-x-auto max-h-[55vh] whitespace-pre-wrap break-words">
              {requestText}
            </pre>
          </div>

          <div className="flex flex-col gap-gutter-xs min-w-0">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-primary">
                Response JSON
              </span>
              <button
                type="button"
                onClick={() => handleCopy('response', responseText)}
                className="h-7 px-gutter-sm rounded-sm border border-border bg-canvas text-primary font-label text-label-sm hover:bg-surface transition-colors duration-state-change ease-state-change"
              >
                {copiedTarget === 'response' ? 'Tersalin' : 'Salin JSON'}
              </button>
            </div>
            <pre className="p-gutter-sm rounded-sm border border-border bg-canvas font-mono text-mono-code text-primary overflow-x-auto max-h-[55vh] whitespace-pre-wrap break-words">
              {responseText}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
