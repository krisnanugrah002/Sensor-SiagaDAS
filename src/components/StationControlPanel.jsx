import { useEffect, useRef, useState } from 'react';
import { evaluateStationVisualStatus, STATUS_META } from '../utils/stationStatus';
import {
  convertDisplayToWaterCm,
  convertWaterCmToDisplay,
  validateTelemetryInput,
} from '../utils/telemetryValidation';

export function StationControlPanel({
  station,
  pendingQueueCount = 0,
  onSaveToken,
  onSendTelemetry,
  onSyncConfig,
  onToggleOnline,
  onSyncStationQueue,
}) {
  const [tokenInput, setTokenInput] = useState('');
  const [tokenNotice, setTokenNotice] = useState('');

  const [waterUnit, setWaterUnit] = useState('cm');
  const waterUnitRef = useRef(waterUnit);
  waterUnitRef.current = waterUnit;
  const [rainfallInput, setRainfallInput] = useState('0');
  const [waterInput, setWaterInput] = useState('65');
  const [batteryInput, setBatteryInput] = useState('95');

  const [validationErrors, setValidationErrors] = useState([]);
  const [sendFeedback, setSendFeedback] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [isSyncingConfig, setIsSyncingConfig] = useState(false);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);

  useEffect(() => {
    if (!station) {
      return;
    }
    setTokenInput(station.token || '');
    setTokenNotice('');
    setValidationErrors([]);
    setSendFeedback(null);
  }, [station?.station_code]);

  useEffect(() => {
    if (!station) {
      return;
    }
    setRainfallInput(String(station.last_rainfall_mm ?? 0));
    setWaterInput(
      convertWaterCmToDisplay(station.last_water_level_cm ?? 65, waterUnitRef.current)
    );
    setBatteryInput(String(station.last_battery_pct ?? 95));
  }, [
    station?.station_code,
    station?.last_rainfall_mm,
    station?.last_water_level_cm,
    station?.last_battery_pct,
  ]);

  if (!station) {
    return (
      <aside className="bg-surface border border-border rounded-lg p-gutter-base">
        <h2 className="font-headline text-headline-card text-primary">
          Panel Kontrol Stasiun
        </h2>
        <p className="mt-gutter-sm font-body text-body-sm text-muted">
          Pilih salah satu titik pantau pada peta atau tabel untuk mengirim telemetri dan mengelola token perangkat.
        </p>
      </aside>
    );
  }

  const visualStatus = evaluateStationVisualStatus(station);
  const meta = STATUS_META[visualStatus] || STATUS_META.NORMAL;
  const threshold = station.threshold_cache;

  const handleUnitChange = (nextUnit) => {
    if (nextUnit === waterUnit) {
      return;
    }
    const currentCm = convertDisplayToWaterCm(waterInput, waterUnit);
    if (!Number.isNaN(currentCm)) {
      setWaterInput(convertWaterCmToDisplay(currentCm, nextUnit));
    }
    setWaterUnit(nextUnit);
  };

  const handleTokenSubmit = async (e) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) {
      setTokenNotice('Token tidak boleh kosong.');
      return;
    }
    await onSaveToken(station.station_code, cleaned);
    setTokenNotice('Token perangkat tersimpan.');
  };

  const handleSendSubmit = async (e) => {
    e.preventDefault();
    setValidationErrors([]);
    setSendFeedback(null);

    const waterCm = convertDisplayToWaterCm(waterInput, waterUnit);
    const check = validateTelemetryInput({
      rainfall_mm: rainfallInput,
      water_level_cm: waterCm,
      battery_pct: batteryInput,
      token: tokenInput.trim(),
    });

    if (!check.valid) {
      setValidationErrors(check.errors);
      return;
    }

    setIsSending(true);
    try {
      const stationWithCurrentToken =
        tokenInput.trim() !== station.token
          ? { ...station, token: tokenInput.trim() }
          : station;
      if (tokenInput.trim() !== station.token) {
        await onSaveToken(station.station_code, tokenInput.trim());
      }
      const result = await onSendTelemetry(stationWithCurrentToken, check.payload);
      if (result.queued) {
        setSendFeedback({
          ok: true,
          buffered: true,
          isLocalEdge: Boolean(result.localRecord?.local_alarm_triggered),
          message: result.localRecord?.local_alarm_triggered
            ? `LOCAL_EDGE AKTIF — Ambang AWAS terlampaui saat offline; direkam ke offline_queue (#${result.localRecord.local_id}, local_alarm_triggered = true).`
            : result.reason === 'NETWORK_ERROR'
              ? `Jaringan ke server putus — disimpan ke offline_queue (#${result.localRecord.local_id}, buffered = true).`
              : `Mode OFFLINE — disimpan ke offline_queue (#${result.localRecord.local_id}, buffered = true).`,
        });
      } else {
        setSendFeedback({
          ok: true,
          message: `Terkirim (ID #${result.responsePayload.telemetry_id}) · Level: ${result.responsePayload.evaluated_level}`,
        });
      }
    } catch (err) {
      setSendFeedback({
        ok: false,
        message: err.message || 'Gagal mengirim telemetri.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSyncConfigClick = async () => {
    setSendFeedback(null);
    setIsSyncingConfig(true);
    try {
      const cfg = await onSyncConfig(station);
      setSendFeedback({
        ok: true,
        message: `Konfigurasi & ambang versi #${cfg.threshold?.version_no ?? '-'} tersinkron dari server.`,
      });
    } catch (err) {
      setSendFeedback({
        ok: false,
        message: err.message || 'Gagal menyinkronkan konfigurasi server.',
      });
    } finally {
      setIsSyncingConfig(false);
    }
  };

  const handleSyncStationQueueClick = async () => {
    setSendFeedback(null);
    setIsSyncingQueue(true);
    try {
      const summary = await onSyncStationQueue(station);
      if (summary) {
        setSendFeedback({
          ok: true,
          message: `Sync batch selesai: ${summary.inserted_count} masuk, ${summary.duplicate_count} duplikat (total ${summary.total_records}).`,
        });
      }
    } catch (err) {
      setSendFeedback({
        ok: false,
        message: err.message || 'Gagal menyinkronkan antrean batch stasiun.',
      });
    } finally {
      setIsSyncingQueue(false);
    }
  };

  return (
    <aside
      aria-label="Panel Kontrol Stasiun Terpilih"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-base"
    >
      {/* Header Stasiun Aktif */}
      <div className="pb-gutter-md border-b border-border flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-gutter-xs flex-wrap">
            <span className="px-gutter-sm py-0.5 bg-canvas border border-border rounded-sm font-mono text-mono-code text-primary">
              {station.station_code}
            </span>
            <span className="px-gutter-sm py-0.5 bg-canvas border border-border rounded-sm font-label text-label-sm text-primary">
              {station.zone}
            </span>
            {station.flatline_locked && (
              <span className="px-gutter-sm py-0.5 bg-siaga text-on-siaga rounded-sm font-label text-label-sm uppercase">
                FLATLINE DIKUNCI
              </span>
            )}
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

      {/* Toggle Mode Online / Offline + Info Antrean Stasiun (SN4.1) */}
      <div className="p-gutter-sm bg-canvas border border-border-subtle rounded-sm flex flex-col gap-gutter-sm">
        {station.local_alarm_active && (
          <div
            role="status"
            className="px-gutter-sm py-gutter-xs rounded-sm bg-awas text-awas-foreground font-label text-label-sm flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              warning
            </span>
            <span>LOCAL_EDGE AKTIF · Ambang AWAS lokal terpicu saat offline</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <div className="font-label text-label-sm text-primary">
              Koneksi Node Sensor
            </div>
            <div className="font-body text-body-sm text-muted tabular-nums">
              Antrean offline stasiun: <strong>{pendingQueueCount}</strong>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={station.is_online}
            onClick={() => onToggleOnline(station.station_code, !station.is_online)}
            className={`h-8 px-gutter-md rounded-sm font-label text-label-sm transition-colors duration-state-change ease-state-change ${
              station.is_online
                ? 'bg-secondary text-on-secondary hover:bg-primary hover:text-on-primary'
                : 'bg-awas text-awas-foreground hover:opacity-90'
            }`}
          >
            {station.is_online ? 'ONLINE (Putuskan)' : 'OFFLINE (Hubungkan)'}
          </button>
        </div>

        {pendingQueueCount > 0 && station.is_online && (
          <button
            type="button"
            onClick={handleSyncStationQueueClick}
            disabled={isSyncingQueue}
            className="h-8 px-gutter-sm rounded-sm bg-primary text-on-primary font-label text-label-sm hover:bg-secondary hover:text-on-secondary disabled:opacity-60 transition-colors duration-state-change ease-state-change"
          >
            {isSyncingQueue
              ? 'Menyinkronkan...'
              : `Sinkronkan ${pendingQueueCount} Antrean Stasiun Ini`}
          </button>
        )}
      </div>

      {/* Form Input & Pengiriman Telemetri Tunggal (SN2.1 & SN2.2) */}
      <form onSubmit={handleSendSubmit} noValidate className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h3 className="font-label text-label-lg text-primary">
            {station.is_online ? 'Kontrol Telemetri Tunggal' : 'Rekam ke Antrean Offline'}
          </h3>

          {/* Toggle Satuan cm | m */}
          <div
            role="group"
            aria-label="Satuan tinggi muka air"
            className="inline-flex border border-border rounded-sm overflow-hidden bg-surface"
          >
            <button
              type="button"
              onClick={() => handleUnitChange('cm')}
              className={`h-7 px-gutter-sm font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                waterUnit === 'cm'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface text-primary hover:bg-canvas'
              }`}
            >
              cm
            </button>
            <button
              type="button"
              onClick={() => handleUnitChange('m')}
              className={`h-7 px-gutter-sm font-label text-label-sm border-l border-border transition-colors duration-state-change ease-state-change ${
                waterUnit === 'm'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface text-primary hover:bg-canvas'
              }`}
            >
              m
            </button>
          </div>
        </div>

        {validationErrors.length > 0 && (
          <div
            role="alert"
            className="p-gutter-sm rounded-sm border border-awas bg-canvas text-awas-ink font-body text-body-sm flex flex-col gap-0.5"
          >
            {validationErrors.map((msg) => (
              <div key={msg}>• {msg}</div>
            ))}
          </div>
        )}

        {sendFeedback && (
          <div
            role="status"
            className={`p-gutter-sm rounded-sm border font-body text-body-sm ${
              !sendFeedback.ok
                ? 'border-awas bg-canvas text-awas-ink'
                : sendFeedback.isLocalEdge
                  ? 'border-awas bg-awas text-awas-foreground font-label'
                  : sendFeedback.buffered
                    ? 'border-siaga bg-canvas text-siaga-ink'
                    : 'border-secondary bg-canvas text-secondary-ink'
            }`}
          >
            {sendFeedback.message}
          </div>
        )}

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="input-rainfall" className="font-label text-label-sm text-primary">
            Curah Hujan (mm)
          </label>
          <input
            id="input-rainfall"
            type="number"
            step="0.1"
            value={rainfallInput}
            onChange={(e) => setRainfallInput(e.target.value)}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="input-water-level" className="font-label text-label-sm text-primary">
            Tinggi Muka Air ({waterUnit})
          </label>
          <input
            id="input-water-level"
            type="number"
            step={waterUnit === 'm' ? '0.01' : '1'}
            value={waterInput}
            onChange={(e) => setWaterInput(e.target.value)}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
          />
          {waterUnit === 'm' && !Number.isNaN(convertDisplayToWaterCm(waterInput, 'm')) && (
            <span className="font-body text-body-sm text-muted tabular-nums">
              Nilai dikirim ke server: {convertDisplayToWaterCm(waterInput, 'm')} cm
            </span>
          )}
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="input-battery" className="font-label text-label-sm text-primary">
            Baterai (0–100%)
          </label>
          <input
            id="input-battery"
            type="number"
            step="1"
            value={batteryInput}
            onChange={(e) => setBatteryInput(e.target.value)}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
          />
        </div>

        <button
          type="submit"
          disabled={isSending}
          className={`mt-gutter-xs h-10 px-gutter-base rounded-sm font-label text-label-md disabled:opacity-60 transition-colors duration-state-change ease-state-change inline-flex items-center justify-center gap-gutter-xs ${
            station.is_online
              ? 'bg-secondary text-on-secondary hover:bg-primary hover:text-on-primary'
              : 'bg-siaga text-on-siaga hover:opacity-90'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {station.is_online ? 'send' : 'save'}
          </span>
          <span>
            {isSending
              ? 'Memproses...'
              : station.is_online
                ? 'Kirim Telemetri Sekarang'
                : 'Simpan ke Antrean Offline'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleSyncConfigClick}
          disabled={isSyncingConfig || !station.is_online}
          className="h-9 px-gutter-md rounded-sm border border-border bg-surface text-primary font-label text-label-sm hover:bg-canvas disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center justify-center gap-gutter-xs"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            sync
          </span>
          <span>{isSyncingConfig ? 'Menyinkronkan...' : 'Sinkronkan Ambang Server'}</span>
        </button>
      </form>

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
            {tokenNotice}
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
