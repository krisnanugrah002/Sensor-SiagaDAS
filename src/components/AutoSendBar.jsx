const INTERVAL_OPTIONS = [5, 10, 30, 60];

export function AutoSendBar({
  enabled,
  intervalSec,
  checkedCount,
  warning,
  lastTickSummary,
  onToggle,
  onIntervalChange,
  onClearChecked,
}) {
  return (
    <section
      aria-label="Kontrol Auto-Send Berkala"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-card text-primary">
              Mode Auto-Send (Berkala)
            </h2>
            <span
              className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm uppercase ${
                enabled
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-canvas border border-border text-muted'
              }`}
            >
              {enabled ? 'AKTIF' : 'NONAKTIF'}
            </span>
          </div>
          <p className="font-body text-body-sm text-muted">
            Mengirim fluktuasi normal otomatis hanya untuk titik yang dicentang ({checkedCount} titik dipilih).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          {/* Pilihan Interval */}
          <div
            role="group"
            aria-label="Interval Auto-Send"
            className="inline-flex border border-border rounded-sm overflow-hidden bg-surface"
          >
            {INTERVAL_OPTIONS.map((sec, idx) => {
              const isSelected = intervalSec === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onIntervalChange(sec)}
                  className={`h-9 px-gutter-sm font-mono text-mono-code transition-colors duration-state-change ease-state-change ${
                    idx > 0 ? 'border-l border-border' : ''
                  } ${
                    isSelected
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface text-primary hover:bg-canvas'
                  }`}
                >
                  {sec}s
                </button>
              );
            })}
          </div>

          {checkedCount > 0 && (
            <button
              type="button"
              onClick={onClearChecked}
              className="h-9 px-gutter-sm rounded-sm border border-border bg-surface text-primary font-label text-label-sm hover:bg-canvas transition-colors duration-state-change ease-state-change"
            >
              Bersihkan Centang
            </button>
          )}

          {/* Toggle Auto-Send */}
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={onToggle}
            className={`h-9 px-gutter-md rounded-sm border font-label text-label-md inline-flex items-center gap-gutter-xs transition-colors duration-state-change ease-state-change ${
              enabled
                ? 'bg-awas text-awas-foreground border-awas hover:opacity-90'
                : 'bg-secondary text-on-secondary border-secondary hover:bg-primary hover:text-on-primary hover:border-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {enabled ? 'stop_circle' : 'play_circle'}
            </span>
            <span>{enabled ? 'Hentikan Auto-Send' : 'Mulai Auto-Send'}</span>
          </button>
        </div>
      </div>

      {warning && (
        <div
          role="alert"
          className="px-gutter-md py-gutter-xs rounded-sm border border-awas bg-canvas text-awas-ink font-body text-body-sm"
        >
          {warning}
        </div>
      )}

      {lastTickSummary && (
        <div className="px-gutter-md py-gutter-xs rounded-sm border border-border-subtle bg-canvas font-body text-body-sm text-primary tabular-nums">
          Putaran terakhir {lastTickSummary.timeLabel}: {lastTickSummary.successCount} berhasil
          {lastTickSummary.failCount > 0 ? `, ${lastTickSummary.failCount} gagal` : ''} (dari {lastTickSummary.totalCount} titik)
        </div>
      )}
    </section>
  );
}
