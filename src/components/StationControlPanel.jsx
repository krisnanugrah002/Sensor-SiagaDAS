import { useEffect, useState } from 'react';
import { evaluateStationVisualStatus, STATUS_META } from '../utils/stationStatus';

export function StationControlPanel({ station, onSaveToken }) {
  const [tokenInput, setTokenInput] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setTokenInput(station?.token || '');
    setSavedNotice('');
  }, [station?.station_code, station?.token]);

  if (!station) {
    return (
      <aside className="bg-surface border border-border rounded-lg p-gutter-base">
        <h2 className="font-headline text-headline-card text-primary">
          Panel Kontrol Stasiun
        </h2>
        <p className="mt-gutter-sm font-body text-body-sm text-muted">
          Pilih salah satu titik pantau pada peta atau tabel untuk melihat konfigurasi dan token perangkat.
        </p>
      </aside>
    );
  }

  const visualStatus = evaluateStationVisualStatus(station);
  const meta = STATUS_META[visualStatus] || STATUS_META.NORMAL;
  const threshold = station.threshold_cache;

  const handleTokenSubmit = async (e) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) {
      return;
    }
    await onSaveToken(station.station_code, cleaned);
    setSavedNotice('Token perangkat tersimpan di IndexedDB.');
  };

  return (
    <aside
      aria-label="Panel Kontrol Stasiun Terpilih"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-base"
    >
      {/* Header Stasiun Aktif */}
      <div className="pb-gutter-md border-b border-border flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-gutter-xs">
            <span className="px-gutter-sm py-0.5 bg-canvas border border-border rounded-sm font-mono text-mono-code text-primary">
              {station.station_code}
            </span>
            <span className="px-gutter-sm py-0.5 bg-canvas border border-border rounded-sm font-label text-label-sm text-primary">
              {station.zone}
            </span>
          </div>
          <h2 className="mt-gutter-sm font-headline text-headline-card text-primary">
            {station.station_name}
          </h2>
          <p className="font-body text-body-sm text-muted">
            {station.das_id} · {station.nagari_id} · ({station.lat.toFixed(4)}, {station.lng.toFixed(4)})
          </p>
        </div>

        <span
          className={`inline-flex items-center px-gutter-sm py-1 rounded-sm font-label text-label-sm uppercase shrink-0 ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      {/* Ringkasan Bacaan Terakhir */}
      <div className="grid grid-cols-3 gap-gutter-sm">
        <div className="p-gutter-sm bg-canvas border border-border-subtle rounded-sm">
          <div className="font-label text-label-sm text-muted">Tinggi Air</div>
          <div className="mt-0.5 font-mono text-mono-code text-primary tabular-nums">
            {station.last_water_level_cm} cm
          </div>
        </div>
        <div className="p-gutter-sm bg-canvas border border-border-subtle rounded-sm">
          <div className="font-label text-label-sm text-muted">Curah Hujan</div>
          <div className="mt-0.5 font-mono text-mono-code text-primary tabular-nums">
            {station.last_rainfall_mm} mm
          </div>
        </div>
        <div className="p-gutter-sm bg-canvas border border-border-subtle rounded-sm">
          <div className="font-label text-label-sm text-muted">Baterai</div>
          <div className="mt-0.5 font-mono text-mono-code text-primary tabular-nums">
            {station.last_battery_pct}%
          </div>
        </div>
      </div>

      {/* Ambang Batas Lokal */}
      {threshold && (
        <div className="p-gutter-sm bg-canvas border border-border-subtle rounded-sm flex flex-col gap-gutter-xs">
          <div className="font-label text-label-sm text-primary">
            Ambang Batas Zona {station.zone} (Cache Lokal)
          </div>
          <div className="font-body text-body-sm text-muted tabular-nums">
            Hujan: Waspada {threshold.waspada_rain_mm} · Siaga {threshold.siaga_rain_mm} · Awas {threshold.awas_rain_mm} mm
          </div>
          <div className="font-body text-body-sm text-muted tabular-nums">
            TMA: Waspada {threshold.waspada_water_cm} · Siaga {threshold.siaga_water_cm} · Awas {threshold.awas_water_cm} cm
          </div>
        </div>
      )}

      {/* Konfigurasi Bearer Token Perangkat (SN1.3) */}
      <form onSubmit={handleTokenSubmit} className="pt-gutter-sm border-t border-border flex flex-col gap-gutter-sm">
        <label htmlFor="device-token-input" className="font-label text-label-md text-primary">
          Token Perangkat (Bearer t_device_token)
        </label>
        <input
          id="device-token-input"
          type="text"
          value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
          placeholder="Masukkan token perangkat"
          className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
        />
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-secondary-ink">
            {savedNotice}
          </span>
          <button
            type="submit"
            className="h-9 px-gutter-md rounded-sm bg-primary text-on-primary font-label text-label-sm hover:bg-secondary hover:text-on-secondary transition-colors duration-state-change ease-state-change shrink-0"
          >
            Simpan Token
          </button>
        </div>
      </form>
    </aside>
  );
}
