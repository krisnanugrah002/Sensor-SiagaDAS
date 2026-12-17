import { useMemo, useState } from 'react';
import {
  extractDistinctHttpStatuses,
  filterSentLogs,
  formatLogTimeWib,
  getHttpStatusBadgeMeta,
  MAX_SENT_LOGS,
  summarizeSentLog,
} from '../utils/sentLogUtils';

export function SentLogFeed({
  logs,
  stations,
  isPaused,
  pausedNewLogsCount,
  onTogglePause,
  onClearLogs,
  onInspectLog,
}) {
  const [stationFilter, setStationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const stationCodes = useMemo(
    () => (stations || []).map((st) => st.station_code).sort((a, b) => a.localeCompare(b)),
    [stations]
  );

  const distinctStatuses = useMemo(() => extractDistinctHttpStatuses(logs), [logs]);

  const visibleLogs = useMemo(
    () => filterSentLogs(logs, { stationFilter, statusFilter }),
    [logs, stationFilter, statusFilter]
  );

  return (
    <section
      aria-label="Live Feed Log Pengiriman"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-card text-primary">
              Live Feed Log Pengiriman
            </h2>
            <span className="px-gutter-sm py-0.5 rounded-sm bg-canvas border border-border font-label text-label-sm text-primary tabular-nums">
              {logs.length}/{MAX_SENT_LOGS} Log Terbaru
            </span>
            {isPaused ? (
              <span className="px-gutter-sm py-0.5 rounded-sm bg-waspada text-on-waspada font-label text-label-sm uppercase tabular-nums">
                DIJEDA{pausedNewLogsCount > 0 ? ` (+${pausedNewLogsCount} baru)` : ''}
              </span>
            ) : (
              <span className="px-gutter-sm py-0.5 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                LIVE
              </span>
            )}
          </div>
          <p className="font-body text-body-sm text-muted mt-0.5">
            Menampilkan maksimal 50 riwayat permintaan HTTP terakhir ke backend SiagaDAS. Klik baris log untuk inspeksi JSON request dan response.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
          <select
            aria-label="Filter kode stasiun log"
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
          >
            <option value="ALL">Semua Stasiun</option>
            {stationCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status HTTP log"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-body text-body-sm text-primary focus:outline-none focus:border-secondary"
          >
            <option value="ALL">Semua Status HTTP</option>
            <option value="2XX">Sukses (2xx)</option>
            <option value="ERR">Error (4xx/5xx/0)</option>
            {distinctStatuses.map((code) => (
              <option key={code} value={String(code)}>
                HTTP {code === 0 ? '0 (Jaringan)' : code}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={isPaused}
            onClick={onTogglePause}
            className={`h-9 px-gutter-md rounded-sm font-label text-label-sm transition-colors duration-state-change ease-state-change inline-flex items-center gap-1.5 ${
              isPaused
                ? 'bg-secondary text-on-secondary hover:bg-primary hover:text-on-primary'
                : 'bg-waspada text-on-waspada hover:opacity-90'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {isPaused ? 'play_arrow' : 'pause'}
            </span>
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            disabled={logs.length === 0}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface text-awas-ink font-label text-label-sm hover:bg-canvas disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              delete_sweep
            </span>
            <span>Bersihkan Log</span>
          </button>
        </div>
      </div>

      <div className="w-full border border-border rounded overflow-x-auto max-h-[340px] overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-canvas border-b border-border sticky top-0 z-10">
            <tr>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary whitespace-nowrap">
                Waktu (WIB)
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary whitespace-nowrap">
                Stasiun
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary whitespace-nowrap">
                Endpoint
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary whitespace-nowrap">
                HTTP
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Ringkasan
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary text-right whitespace-nowrap">
                Payload
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border-subtle bg-surface">
            {visibleLogs.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-muted"
                >
                  {logs.length === 0
                    ? 'Belum ada riwayat pengiriman HTTP ke server SiagaDAS.'
                    : 'Tidak ada log yang sesuai dengan filter stasiun atau status HTTP.'}
                </td>
              </tr>
            ) : (
              visibleLogs.map((log) => {
                const badge = getHttpStatusBadgeMeta(log.http_status);
                return (
                  <tr
                    key={log.log_id}
                    onClick={() => onInspectLog(log)}
                    className="cursor-pointer hover:bg-canvas transition-colors duration-state-change ease-state-change"
                  >
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-muted whitespace-nowrap tabular-nums">
                      {formatLogTimeWib(log.created_at)}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-primary whitespace-nowrap">
                      {log.station_code}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-primary whitespace-nowrap">
                      POST {log.endpoint}
                    </td>
                    <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-sm font-label text-label-sm tabular-nums ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface">
                      {summarizeSentLog(log)}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectLog(log);
                        }}
                        className="h-7 px-gutter-sm rounded-sm border border-border bg-surface text-primary font-label text-label-sm hover:bg-primary hover:text-on-primary hover:border-primary transition-colors duration-state-change ease-state-change"
                      >
                        Inspeksi JSON
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
