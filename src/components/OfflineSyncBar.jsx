export function OfflineSyncBar({
  queueSummary,
  filteredCount,
  isSyncing,
  lastBatchResult,
  syncError,
  onSetFilteredOffline,
  onSetFilteredOnline,
  onSyncAllPending,
}) {
  return (
    <section
      aria-label="Simulasi Offline dan Sinkronisasi Batch"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-card text-primary">
              Simulasi Putus Koneksi & Sinkronisasi Batch
            </h2>
            <span
              className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm tabular-nums ${
                queueSummary.totalPending > 0
                  ? 'bg-siaga text-on-siaga'
                  : 'bg-canvas border border-border text-muted'
              }`}
            >
              Antrean Pending: {queueSummary.totalPending}
            </span>
            <span className="px-gutter-sm py-0.5 rounded-sm bg-canvas border border-border font-label text-label-sm text-secondary-ink tabular-nums">
              Tersinkron: {queueSummary.totalSynced}
            </span>
          </div>
          <p className="font-body text-body-sm text-muted">
            Saat titik offline, data masuk antrean IndexedDB (buffered = true) dan otomatis disinkronkan via POST /telemetry/batch saat kembali online.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
          <button
            type="button"
            onClick={onSetFilteredOffline}
            disabled={filteredCount === 0}
            className="h-9 px-gutter-sm rounded-sm border border-awas bg-surface text-awas-ink font-label text-label-sm hover:bg-canvas disabled:opacity-50 transition-colors duration-state-change ease-state-change"
          >
            Putuskan Terfilter ({filteredCount})
          </button>

          <button
            type="button"
            onClick={onSetFilteredOnline}
            disabled={filteredCount === 0 || isSyncing}
            className="h-9 px-gutter-sm rounded-sm border border-secondary bg-surface text-secondary-ink font-label text-label-sm hover:bg-canvas disabled:opacity-50 transition-colors duration-state-change ease-state-change"
          >
            Aktifkan Terfilter ({filteredCount})
          </button>

          <button
            type="button"
            onClick={onSyncAllPending}
            disabled={isSyncing || queueSummary.totalPending === 0}
            className="h-9 px-gutter-md rounded-sm bg-primary text-on-primary font-label text-label-sm hover:bg-secondary hover:text-on-secondary disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              cloud_upload
            </span>
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Antrean Sekarang'}</span>
          </button>
        </div>
      </div>

      {syncError && (
        <div
          role="alert"
          className="px-gutter-md py-gutter-xs rounded-sm border border-awas bg-canvas text-awas-ink font-body text-body-sm"
        >
          {syncError}
        </div>
      )}

      {lastBatchResult && (
        <div
          role="status"
          className="px-gutter-md py-gutter-xs rounded-sm border border-secondary bg-canvas font-body text-body-sm text-primary flex flex-wrap items-center gap-gutter-base tabular-nums"
        >
          <span className="font-label text-secondary-ink">
            Hasil Sync ({lastBatchResult.scopeLabel}) · {lastBatchResult.sync_status}:
          </span>
          <span>total_records: <strong>{lastBatchResult.total_records}</strong></span>
          <span>inserted_count: <strong>{lastBatchResult.inserted_count}</strong></span>
          <span>duplicate_count: <strong>{lastBatchResult.duplicate_count}</strong></span>
          {lastBatchResult.local_edge_alerts_created?.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-sm bg-awas text-awas-foreground font-label text-label-sm">
              LOCAL_EDGE tercatat: {lastBatchResult.local_edge_alerts_created.length} insiden
            </span>
          )}
        </div>
      )}
    </section>
  );
}
