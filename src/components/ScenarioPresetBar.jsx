export function ScenarioPresetBar({
  selectedStation,
  runningScenario,
  scenarioResult,
  onTriggerMultiSensorFlood,
  onTriggerSingleSpike,
  onTriggerFlatline,
  onTriggerLowBattery,
  onResetNormal,
}) {
  const isBusy = Boolean(runningScenario);
  const selectedCode = selectedStation?.station_code || '-';

  return (
    <section
      aria-label="Preset Skenario Multi-Sensor dan Injeksi Anomali"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-card text-primary">
              Skenario Uji & Injeksi Anomali
            </h2>
            <span className="px-gutter-sm py-0.5 rounded-sm bg-canvas border border-border font-mono text-mono-code text-primary">
              Target Titik Terpilih: {selectedCode}
            </span>
            {selectedStation?.flatline_locked && (
              <span className="px-gutter-sm py-0.5 rounded-sm bg-siaga text-on-siaga font-label text-label-sm uppercase">
                Flatline Dikunci
              </span>
            )}
          </div>
          <p className="font-body text-body-sm text-muted mt-0.5">
            Uji cepat validasi silang multi-sensor SiagaDAS (DAS1-T01 s.d. DAS1-T03) dan injeksi anomali pada stasiun terpilih.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <button
            type="button"
            onClick={onTriggerMultiSensorFlood}
            disabled={isBusy}
            className="h-9 px-gutter-md rounded-sm bg-awas text-awas-foreground font-label text-label-sm hover:opacity-90 disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              flood
            </span>
            <span>
              {runningScenario === 'multi_flood'
                ? 'Mengirim...'
                : 'Banjir Multi-Sensor DAS 1'}
            </span>
          </button>

          <button
            type="button"
            onClick={onTriggerSingleSpike}
            disabled={isBusy || !selectedStation}
            className="h-9 px-gutter-md rounded-sm bg-siaga text-on-siaga font-label text-label-sm hover:opacity-90 disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              bolt
            </span>
            <span>
              {runningScenario === 'single_spike'
                ? 'Mengirim...'
                : 'Lonjakan Tunggal (Anomali)'}
            </span>
          </button>

          <button
            type="button"
            onClick={onTriggerFlatline}
            disabled={isBusy || !selectedStation}
            className="h-9 px-gutter-md rounded-sm border border-primary bg-surface text-primary font-label text-label-sm hover:bg-canvas disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              trending_flat
            </span>
            <span>
              {runningScenario === 'flatline' ? 'Mengirim 5x...' : 'Flatline'}
            </span>
          </button>

          <button
            type="button"
            onClick={onTriggerLowBattery}
            disabled={isBusy || !selectedStation}
            className="h-9 px-gutter-md rounded-sm bg-waspada text-on-waspada font-label text-label-sm hover:opacity-90 disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              battery_alert
            </span>
            <span>
              {runningScenario === 'low_battery' ? 'Mengirim...' : 'Baterai Lemah'}
            </span>
          </button>

          <button
            type="button"
            onClick={onResetNormal}
            disabled={isBusy}
            className="h-9 px-gutter-md rounded-sm bg-secondary text-on-secondary font-label text-label-sm hover:bg-primary hover:text-on-primary disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              restart_alt
            </span>
            <span>
              {runningScenario === 'reset_normal' ? 'Mereset...' : 'Reset Normal'}
            </span>
          </button>
        </div>
      </div>

      {scenarioResult && (
        <div
          role={scenarioResult.ok ? 'status' : 'alert'}
          className={`px-gutter-md py-gutter-xs rounded-sm border font-body text-body-sm flex flex-wrap items-center justify-between gap-gutter-sm ${
            !scenarioResult.ok
              ? 'border-awas bg-canvas text-awas-ink'
              : 'border-secondary bg-canvas text-primary'
          }`}
        >
          <span>{scenarioResult.message}</span>
          {scenarioResult.detail && (
            <span className="font-mono text-mono-code text-muted tabular-nums">
              {scenarioResult.detail}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
