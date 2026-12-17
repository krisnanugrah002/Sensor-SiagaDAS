import { useEffect, useRef, useState } from 'react';
import { evaluateStationVisualStatus, STATUS_META } from '../utils/stationStatus';
import {
  convertDisplayToWaterCm,
  convertWaterCmToDisplay,
  validateTelemetryInput,
} from '../utils/telemetryValidation';

export function ManualSensorControl({
  station,
  stations,
  onSelectStation,
  onSaveToken,
  onSendReading,
  onSyncConfig,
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
      <section className="bg-surface border border-border rounded-lg p-gutter-base">
        <h2 className="font-headline text-headline-card text-primary">
          4. Kontrol Manual Kondisi Sensor
        </h2>
        <p className="mt-gutter-sm font-body text-body-sm text-muted">
          Klik salah satu baris sensor pada tabel di atas untuk mengatur nilainya secara manual.
        </p>
      </section>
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
      setTokenNotice('Token perangkat tidak boleh kosong.');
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
      const result = await onSendReading(stationWithCurrentToken, check.payload, {
        stationPatch: { flatline_locked: false, local_alarm_active: false },
      });
      if (result.queued) {
        setSendFeedback({
          ok: true,
          buffered: true,
          isLocalEdge: Boolean(result.localRecord?.local_alarm_triggered),
          message: result.localRecord?.local_alarm_triggered
            ? `Peringatan Darurat Lokal: Ambang batas Awas terlewati saat koneksi terputus. Data disimpan ke antrean offline (#${result.localRecord.local_id}).`
            : `Koneksi sedang terputus — kondisi sensor disimpan ke antrean offline (#${result.localRecord.local_id}) dan akan otomatis terkirim saat koneksi diaktifkan.`,
        });
      } else {
        setSendFeedback({
          ok: true,
          buffered: false,
          message: `Kondisi manual ${station.station_code} berhasil dikirim (Status: ${result.responsePayload.evaluated_level}).`,
        });
      }
    } catch (err) {
      setSendFeedback({
        ok: false,
        message: err.message || 'Gagal mengirim kondisi sensor ke server.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSyncConfigClick = async () => {
    setIsSyncingConfig(true);
    setSendFeedback(null);
    try {
      await onSyncConfig(station);
      setSendFeedback({
        ok: true,
        buffered: false,
        message: `Ambang batas terbaru ${station.station_code} berhasil diambil dari server.`,
      });
    } catch (err) {
      setSendFeedback({
        ok: false,
        message: err.message || 'Gagal mengambil ambang batas dari server.',
      });
    } finally {
      setIsSyncingConfig(false);
    }
  };

  return (
    <section
      aria-label="Kontrol Manual Kondisi Sensor"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-card text-primary">
            4. Kontrol Manual Kondisi Sensor
          </h2>
          <p className="font-body text-body-sm text-muted">
            Atur angka curah hujan, tinggi muka air, dan daya baterai secara manual untuk satu sensor yang dipilih.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <select
            aria-label="Pilih sensor untuk kontrol manual"
            value={station.station_code}
            onChange={(e) => onSelectStation(e.target.value)}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
          >
            {stations.map((st) => (
              <option key={st.station_code} value={st.station_code}>
                {st.station_code} — {st.station_name}
              </option>
            ))}
          </select>

          <span
            className={`px-gutter-sm py-1 rounded-sm font-label text-label-sm uppercase ${
              station.is_online
                ? 'bg-surface border border-secondary text-secondary-ink'
                : 'bg-surface border border-awas text-awas-ink'
            }`}
          >
            {station.is_online ? 'Koneksi Aktif' : 'Koneksi Putus'}
          </span>

          <span
            className={`px-gutter-sm py-1 rounded-sm font-label text-label-sm uppercase ${meta.badgeClass}`}
          >
            {meta.label}
          </span>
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

      <form onSubmit={handleSendSubmit} noValidate className="flex flex-col gap-gutter-md">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-end">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="manual-rainfall" className="font-label text-label-sm text-primary">
              Curah Hujan (mm)
            </label>
            <input
              id="manual-rainfall"
              type="number"
              step="0.1"
              value={rainfallInput}
              onChange={(e) => setRainfallInput(e.target.value)}
              className="h-10 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-xs">
              <label htmlFor="manual-water-level" className="font-label text-label-sm text-primary">
                Tinggi Muka Air ({waterUnit})
              </label>
              <div
                role="group"
                aria-label="Satuan tinggi muka air"
                className="inline-flex border border-border rounded-sm overflow-hidden bg-surface"
              >
                <button
                  type="button"
                  onClick={() => handleUnitChange('cm')}
                  className={`h-6 px-2 font-label text-label-sm transition-colors duration-state-change ease-state-change ${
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
                  className={`h-6 px-2 font-label text-label-sm border-l border-border transition-colors duration-state-change ease-state-change ${
                    waterUnit === 'm'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface text-primary hover:bg-canvas'
                  }`}
                >
                  m
                </button>
              </div>
            </div>
            <input
              id="manual-water-level"
              type="number"
              step={waterUnit === 'm' ? '0.01' : '1'}
              value={waterInput}
              onChange={(e) => setWaterInput(e.target.value)}
              className="h-10 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
            />
            {waterUnit === 'm' && !Number.isNaN(convertDisplayToWaterCm(waterInput, 'm')) && (
              <span className="font-body text-body-sm text-muted tabular-nums">
                Setara {convertDisplayToWaterCm(waterInput, 'm')} cm
              </span>
            )}
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="manual-battery" className="font-label text-label-sm text-primary">
              Daya Baterai (0–100%)
            </label>
            <input
              id="manual-battery"
              type="number"
              step="1"
              value={batteryInput}
              onChange={(e) => setBatteryInput(e.target.value)}
              className="h-10 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          {threshold ? (
            <div className="font-body text-body-sm text-muted tabular-nums">
              Acuan {station.zone}: Hujan Waspada {threshold.waspada_rain_mm} · Siaga{' '}
              {threshold.siaga_rain_mm} · Awas {threshold.awas_rain_mm} mm | Tinggi Air Waspada{' '}
              {threshold.waspada_water_cm} · Siaga {threshold.siaga_water_cm} · Awas{' '}
              {threshold.awas_water_cm} cm
            </div>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={isSending}
            className={`h-10 px-gutter-md rounded-sm font-label text-label-md disabled:opacity-60 transition-colors duration-state-change ease-state-change inline-flex items-center gap-gutter-xs shrink-0 ${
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
                  ? 'Kirim Kondisi Manual'
                  : 'Simpan ke Antrean Offline'}
            </span>
          </button>
        </div>
      </form>

      <details className="pt-gutter-sm border-t border-border-subtle">
        <summary className="cursor-pointer font-label text-label-sm text-muted hover:text-primary select-none">
          Pengaturan Lanjutan Perangkat ({station.station_code})
        </summary>
        <div className="mt-gutter-sm flex flex-col sm:flex-row sm:items-end gap-gutter-sm">
          <form onSubmit={handleTokenSubmit} className="flex-1 flex flex-col sm:flex-row sm:items-end gap-gutter-sm">
            <div className="flex-1 flex flex-col gap-gutter-xs">
              <label htmlFor="device-token-input" className="font-label text-label-sm text-primary">
                Token Perangkat ({station.station_code})
              </label>
              <input
                id="device-token-input"
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Masukkan token perangkat"
                className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-mono text-mono-code text-primary focus:outline-none focus:border-secondary"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-gutter-md rounded-sm bg-primary text-on-primary font-label text-label-sm hover:bg-secondary hover:text-on-secondary transition-colors duration-state-change ease-state-change shrink-0"
            >
              Simpan Token
            </button>
          </form>

          <button
            type="button"
            onClick={handleSyncConfigClick}
            disabled={isSyncingConfig || !station.is_online}
            className="h-9 px-gutter-md rounded-sm border border-border bg-surface text-primary font-label text-label-sm hover:bg-canvas disabled:opacity-50 transition-colors duration-state-change ease-state-change inline-flex items-center justify-center gap-gutter-xs shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              sync
            </span>
            <span>{isSyncingConfig ? 'Memuat...' : 'Ambil Ambang Server'}</span>
          </button>
        </div>
        {tokenNotice && (
          <p className="mt-gutter-xs font-body text-body-sm text-secondary-ink">{tokenNotice}</p>
        )}
      </details>
    </section>
  );
}
