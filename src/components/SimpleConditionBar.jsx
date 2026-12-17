export function SimpleConditionBar({
  checkedCount,
  totalPendingQueue,
  runningAction,
  isSyncingBatch,
  actionFeedback,
  onTriggerCondition,
  onDisconnectChecked,
  onActivateChecked,
  onResetNormal,
}) {
  const busy = Boolean(runningAction) || isSyncingBatch;

  return (
    <section
      aria-label="Tombol Kondisi dan Koneksi Sensor"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-card text-primary">
            3. Ubah Kondisi &amp; Koneksi Sensor
          </h2>
          <p className="font-body text-body-sm text-muted">
            Klik salah satu tombol di bawah untuk langsung mengubah dan mengirim data sensor yang dicentang (tidak perlu menekan tombol kirim lagi).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <span
            className={`px-gutter-sm py-1 rounded-sm border font-label text-label-sm tabular-nums ${
              checkedCount > 0
                ? 'bg-secondary text-on-secondary border-secondary'
                : 'bg-canvas text-muted border-border'
            }`}
          >
            {checkedCount > 0
              ? `Target: ${checkedCount} sensor dicentang`
              : 'Belum ada sensor dicentang'}
          </span>
          {totalPendingQueue > 0 && (
            <span className="px-gutter-sm py-1 rounded-sm bg-siaga text-on-siaga font-label text-label-sm tabular-nums">
              {totalPendingQueue} Data Menunggu Sinkronisasi
            </span>
          )}
        </div>
      </div>

      {/* Baris Tombol Kondisi & Koneksi */}
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {/* Status Ketinggian Air & Cuaca */}
          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerCondition('NORMAL')}
            className="h-10 px-gutter-md rounded-sm bg-secondary text-on-secondary font-label text-label-md hover:opacity-90 disabled:opacity-60 transition-opacity duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            <span>{runningAction === 'NORMAL' ? 'Mengirim...' : 'Aman (Normal)'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerCondition('WASPADA')}
            className="h-10 px-gutter-md rounded-sm bg-waspada text-on-waspada font-label text-label-md hover:opacity-90 disabled:opacity-60 transition-opacity duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              info
            </span>
            <span>{runningAction === 'WASPADA' ? 'Mengirim...' : 'Waspada'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerCondition('SIAGA')}
            className="h-10 px-gutter-md rounded-sm bg-siaga text-on-siaga font-label text-label-md hover:opacity-90 disabled:opacity-60 transition-opacity duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              warning
            </span>
            <span>{runningAction === 'SIAGA' ? 'Mengirim...' : 'Siaga'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerCondition('AWAS')}
            className="h-10 px-gutter-md rounded-sm bg-awas text-awas-foreground font-label text-label-md hover:opacity-90 disabled:opacity-60 transition-opacity duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              flood
            </span>
            <span>{runningAction === 'AWAS' ? 'Mengirim...' : 'Awas (Bahaya)'}</span>
          </button>

          <span className="hidden sm:inline-block h-6 w-px bg-border mx-1" aria-hidden="true" />

          {/* Kondisi Khusus: Anomali & Baterai Lemah */}
          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerCondition('ANOMALY_FLATLINE')}
            className="h-10 px-gutter-md rounded-sm border border-primary bg-surface text-primary font-label text-label-md hover:bg-canvas disabled:opacity-60 transition-colors duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              horizontal_rule
            </span>
            <span>
              {runningAction === 'ANOMALY_FLATLINE' ? 'Memproses...' : 'Anomali (Data Macet)'}
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerCondition('ANOMALY_SPIKE')}
            className="h-10 px-gutter-md rounded-sm border border-awas bg-surface text-awas-ink font-label text-label-md hover:bg-canvas disabled:opacity-60 transition-colors duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              bolt
            </span>
            <span>
              {runningAction === 'ANOMALY_SPIKE' ? 'Mengirim...' : 'Anomali (Lonjakan)'}
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerCondition('LOW_BATTERY')}
            className="h-10 px-gutter-md rounded-sm border border-waspada bg-surface text-primary font-label text-label-md hover:bg-canvas disabled:opacity-60 transition-colors duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              battery_1_bar
            </span>
            <span>{runningAction === 'LOW_BATTERY' ? 'Mengirim...' : 'Baterai Lemah (12%)'}</span>
          </button>
        </div>

        {/* Simulasi Putus/Aktifkan Koneksi & Reset Normal */}
        <div className="pt-gutter-sm border-t border-border-subtle flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              disabled={busy}
              onClick={onDisconnectChecked}
              className="h-10 px-gutter-md rounded-sm border border-awas bg-surface text-awas-ink font-label text-label-md hover:bg-canvas disabled:opacity-60 transition-colors duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                wifi_off
              </span>
              <span>{runningAction === 'DISCONNECT' ? 'Memutuskan...' : 'Putuskan Koneksi'}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={onActivateChecked}
              className="h-10 px-gutter-md rounded-sm bg-primary text-on-primary font-label text-label-md hover:bg-secondary hover:text-on-secondary disabled:opacity-60 transition-colors duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                wifi
              </span>
              <span>
                {runningAction === 'ACTIVATE' || isSyncingBatch
                  ? 'Mengaktifkan & Sinkron...'
                  : 'Aktifkan Koneksi (Sinkron Otomatis)'}
              </span>
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onResetNormal}
            className="h-10 px-gutter-md rounded-sm border border-border bg-canvas text-primary font-label text-label-md hover:bg-primary hover:text-on-primary disabled:opacity-60 transition-colors duration-state-change ease-state-change inline-flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              restart_alt
            </span>
            <span>{runningAction === 'RESET' ? 'Mereset...' : 'Reset Semua ke Normal & Kirim'}</span>
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div
          role="status"
          className={`p-gutter-sm rounded-sm border font-body text-body-sm flex flex-wrap items-center justify-between gap-gutter-sm ${
            actionFeedback.ok
              ? 'border-secondary bg-canvas text-primary'
              : 'border-awas bg-canvas text-awas-ink'
          }`}
        >
          <span className="font-label">{actionFeedback.message}</span>
          {actionFeedback.detail && (
            <span className="font-mono text-mono-code text-muted">{actionFeedback.detail}</span>
          )}
        </div>
      )}
    </section>
  );
}
