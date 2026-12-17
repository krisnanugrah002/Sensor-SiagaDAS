import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL } from './config/env';
import {
  appendSentLog,
  clearSentLogs,
  enqueueOfflineRecord,
  getLatestSentLogs,
  getOfflineQueueSummary,
  getPendingOfflineRecords,
  initAndSeedSensorDb,
  markOfflineRecordsStatus,
  updateStation,
  updateStationsBulk,
} from './db/sensorDb';
import {
  fetchStationConfig,
  sendSingleTelemetry,
  sendTelemetryBatch,
} from './lib/telemetryApi';
import { DasButtonStrip } from './components/DasButtonStrip';
import { StationTable } from './components/StationTable';
import { SimpleConditionBar } from './components/SimpleConditionBar';
import { ManualSensorControl } from './components/ManualSensorControl';
import { SentLogFeed } from './components/SentLogFeed';
import { PayloadInspectorModal } from './components/PayloadInspectorModal';
import { MAX_SENT_LOGS } from './utils/sentLogUtils';
import { filterStations, isLocalAwasExceeded } from './utils/stationStatus';
import {
  buildAwasReadingsForStation,
  buildFlatlineBurstItems,
  buildLowBatteryReadingsForStation,
  buildNormalReadingsForStation,
  buildSiagaReadingsForStation,
  buildWaspadaReadingsForStation,
  isStationModifiedFromNormal,
  NORMAL_BASELINE_READINGS,
} from './utils/scenarioPresets';

const CONDITION_LABELS = {
  NORMAL: 'Aman (Normal)',
  WASPADA: 'Waspada',
  SIAGA: 'Siaga',
  AWAS: 'Awas (Bahaya)',
  ANOMALY_FLATLINE: 'Anomali (Data Macet)',
  ANOMALY_SPIKE: 'Anomali (Lonjakan)',
  LOW_BATTERY: 'Baterai Lemah (12%)',
};

export default function App() {
  const [stations, setStations] = useState([]);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState('');

  const [dasFilter, setDasFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedStationCode, setSelectedStationCode] = useState('DAS1-T01');
  const [checkedCodes, setCheckedCodes] = useState(() => new Set());

  const [queueSummary, setQueueSummary] = useState({
    pendingByStation: {},
    totalPending: 0,
    totalSynced: 0,
  });
  const [isSyncingBatch, setIsSyncingBatch] = useState(false);
  const [runningAction, setRunningAction] = useState('');
  const [actionFeedback, setActionFeedback] = useState(null);

  const [sentLogs, setSentLogs] = useState([]);
  const [isLogsPaused, setIsLogsPaused] = useState(false);
  const [pausedNewLogsCount, setPausedNewLogsCount] = useState(0);
  const [inspectedLog, setInspectedLog] = useState(null);

  const stationsRef = useRef(stations);
  stationsRef.current = stations;
  const checkedCodesRef = useRef(checkedCodes);
  checkedCodesRef.current = checkedCodes;
  const isLogsPausedRef = useRef(isLogsPaused);
  isLogsPausedRef.current = isLogsPaused;

  const refreshQueueSummary = useCallback(async () => {
    const summary = await getOfflineQueueSummary();
    setQueueSummary(summary);
  }, []);

  const refreshSentLogs = useCallback(async () => {
    const latest = await getLatestSentLogs(MAX_SENT_LOGS);
    setSentLogs(latest);
  }, []);

  const recordSentLog = useCallback(
    async (entry) => {
      await appendSentLog(entry, MAX_SENT_LOGS);
      if (isLogsPausedRef.current) {
        setPausedNewLogsCount((prev) => prev + 1);
      } else {
        await refreshSentLogs();
      }
    },
    [refreshSentLogs]
  );

  const handleToggleLogsPause = useCallback(async () => {
    if (isLogsPausedRef.current) {
      setIsLogsPaused(false);
      setPausedNewLogsCount(0);
      await refreshSentLogs();
    } else {
      setIsLogsPaused(true);
    }
  }, [refreshSentLogs]);

  const handleClearSentLogs = useCallback(async () => {
    await clearSentLogs();
    setSentLogs([]);
    setPausedNewLogsCount(0);
    setInspectedLog(null);
  }, []);

  useEffect(() => {
    let active = true;
    initAndSeedSensorDb()
      .then(async (res) => {
        if (!active) return;
        setStations(res.stations);
        await Promise.all([refreshQueueSummary(), refreshSentLogs()]);
        setDbReady(true);
      })
      .catch((err) => {
        if (!active) return;
        setDbError(err.message || 'Gagal memuat database lokal simulator.');
      });
    return () => {
      active = false;
    };
  }, [refreshQueueSummary, refreshSentLogs]);

  const filteredStations = useMemo(
    () =>
      filterStations(stations, {
        dasFilter,
        zoneFilter: 'ALL',
        statusFilter: 'ALL',
        search,
      }),
    [stations, dasFilter, search]
  );

  const selectedStation = useMemo(
    () =>
      stations.find((s) => s.station_code === selectedStationCode) ||
      filteredStations[0] ||
      null,
    [stations, selectedStationCode, filteredStations]
  );

  const handleSaveToken = async (stationCode, newToken) => {
    const updated = await updateStation(stationCode, { token: newToken });
    if (updated) {
      setStations((prev) =>
        prev.map((s) => (s.station_code === stationCode ? updated : s))
      );
    }
  };

  const bufferReadingLocally = useCallback(
    async (station, readings, reason, options = {}) => {
      const localAlarmTriggered = isLocalAwasExceeded(station, readings);
      const localRecord = await enqueueOfflineRecord({
        station_code: station.station_code,
        recorded_at: options.recordedAt || new Date().toISOString(),
        rainfall_mm: readings.rainfall_mm,
        water_level_cm: readings.water_level_cm,
        battery_pct: readings.battery_pct,
        buffered: true,
        local_alarm_triggered: localAlarmTriggered,
      });

      const updated = await updateStation(station.station_code, {
        ...(options.stationPatch || {}),
        last_rainfall_mm: readings.rainfall_mm,
        last_water_level_cm: readings.water_level_cm,
        last_battery_pct: readings.battery_pct ?? station.last_battery_pct,
        local_alarm_active:
          options.stationPatch?.local_alarm_active !== undefined
            ? options.stationPatch.local_alarm_active
            : station.local_alarm_active || localAlarmTriggered,
      });
      if (updated) {
        setStations((prev) =>
          prev.map((s) => (s.station_code === station.station_code ? updated : s))
        );
      }

      await refreshQueueSummary();
      return { queued: true, reason, localRecord };
    },
    [refreshQueueSummary]
  );

  const handleSendReading = useCallback(
    async (station, readings, options = {}) => {
      if (!station.is_online) {
        return bufferReadingLocally(station, readings, 'OFFLINE_MODE', options);
      }

      try {
        const result = await sendSingleTelemetry(station, readings, {
          recordedAt: options.recordedAt,
        });
        const updated = await updateStation(station.station_code, {
          ...(options.stationPatch || {}),
          last_rainfall_mm: readings.rainfall_mm,
          last_water_level_cm: readings.water_level_cm,
          last_battery_pct: readings.battery_pct ?? station.last_battery_pct,
          last_synced_at: result.responsePayload.ingested_at,
        });
        if (updated) {
          setStations((prev) =>
            prev.map((s) => (s.station_code === station.station_code ? updated : s))
          );
        }
        await recordSentLog({
          station_code: station.station_code,
          endpoint: '/telemetry',
          http_status: result.status,
          request_payload: result.requestPayload,
          response_payload: result.responsePayload,
        });
        return { queued: false, ...result };
      } catch (err) {
        if (err.isNetworkError) {
          return bufferReadingLocally(station, readings, 'NETWORK_ERROR', options);
        }
        if (options.stationPatch) {
          const updatedPatch = await updateStation(station.station_code, options.stationPatch);
          if (updatedPatch) {
            setStations((prev) =>
              prev.map((s) => (s.station_code === station.station_code ? updatedPatch : s))
            );
          }
        }
        await recordSentLog({
          station_code: station.station_code,
          endpoint: '/telemetry',
          http_status: err.status || 0,
          request_payload: err.requestPayload || null,
          response_payload: err.responsePayload || { error: { message: err.message } },
        });
        throw err;
      }
    },
    [bufferReadingLocally, recordSentLog]
  );

  const syncStationQueue = useCallback(
    async (station) => {
      const pending = await getPendingOfflineRecords(station.station_code);
      if (pending.length === 0) {
        if (station.local_alarm_active) {
          const cleared = await updateStation(station.station_code, {
            local_alarm_active: false,
          });
          if (cleared) {
            setStations((prev) =>
              prev.map((s) => (s.station_code === station.station_code ? cleared : s))
            );
          }
        }
        return null;
      }

      const localIds = pending.map((r) => r.local_id);
      try {
        const result = await sendTelemetryBatch(station, pending);
        await markOfflineRecordsStatus(localIds, 'SYNCED');
        const updated = await updateStation(station.station_code, {
          local_alarm_active: false,
          last_synced_at: new Date().toISOString(),
        });
        if (updated) {
          setStations((prev) =>
            prev.map((s) => (s.station_code === station.station_code ? updated : s))
          );
        }
        await recordSentLog({
          station_code: station.station_code,
          endpoint: '/telemetry/batch',
          http_status: result.status,
          request_payload: result.requestPayload,
          response_payload: result.responsePayload,
        });
        await refreshQueueSummary();
        return result.responsePayload;
      } catch (err) {
        await markOfflineRecordsStatus(localIds, 'FAILED', err.message);
        await recordSentLog({
          station_code: station.station_code,
          endpoint: '/telemetry/batch',
          http_status: err.status || 0,
          request_payload: err.requestPayload || null,
          response_payload: err.responsePayload || { error: { message: err.message } },
        });
        await refreshQueueSummary();
        throw err;
      }
    },
    [recordSentLog, refreshQueueSummary]
  );

  const handleSyncConfig = async (station) => {
    const cfg = await fetchStationConfig(station);
    if (cfg.threshold) {
      const updated = await updateStation(station.station_code, {
        threshold_cache: {
          waspada_rain_mm: cfg.threshold.waspada_rain_mm,
          siaga_rain_mm: cfg.threshold.siaga_rain_mm,
          awas_rain_mm: cfg.threshold.awas_rain_mm,
          waspada_water_cm: cfg.threshold.waspada_water_cm,
          siaga_water_cm: cfg.threshold.siaga_water_cm,
          awas_water_cm: cfg.threshold.awas_water_cm,
        },
        last_synced_at: new Date().toISOString(),
      });
      if (updated) {
        setStations((prev) =>
          prev.map((s) => (s.station_code === station.station_code ? updated : s))
        );
      }
    }
    return cfg;
  };

  const handleToggleCheck = (stationCode) => {
    setCheckedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(stationCode)) {
        next.delete(stationCode);
      } else {
        next.add(stationCode);
      }
      return next;
    });
  };

  const handleToggleCheckAllFiltered = (visibleStations) => {
    setCheckedCodes((prev) => {
      const next = new Set(prev);
      const allSelected =
        visibleStations.length > 0 &&
        visibleStations.every((st) => next.has(st.station_code));
      if (allSelected) {
        visibleStations.forEach((st) => next.delete(st.station_code));
      } else {
        visibleStations.forEach((st) => next.add(st.station_code));
      }
      return next;
    });
  };

  const handleClearChecked = () => {
    setCheckedCodes(new Set());
  };

  const getCheckedStations = () =>
    stationsRef.current.filter((st) => checkedCodesRef.current.has(st.station_code));

  const handleTriggerCondition = useCallback(
    async (conditionKey) => {
      const targets = getCheckedStations();
      if (targets.length === 0) {
        setActionFeedback({
          ok: false,
          message: 'Centang minimal 1 sensor pada tabel terlebih dahulu sebelum memilih kondisi.',
        });
        return;
      }

      setRunningAction(conditionKey);
      setActionFeedback(null);

      let sentCount = 0;
      let queuedCount = 0;
      const errors = [];

      for (const st of targets) {
        try {
          if (conditionKey === 'ANOMALY_FLATLINE') {
            const { items } = buildFlatlineBurstItems(st);
            for (const item of items) {
              const res = await handleSendReading(st, item.readings, {
                recordedAt: item.recordedAt,
                stationPatch: { flatline_locked: true },
              });
              if (res.queued) queuedCount += 1;
              else sentCount += 1;
            }
          } else {
            let readings;
            let stationPatch = { flatline_locked: false, local_alarm_active: false };

            if (conditionKey === 'NORMAL') {
              readings = buildNormalReadingsForStation();
            } else if (conditionKey === 'WASPADA') {
              readings = buildWaspadaReadingsForStation(st);
            } else if (conditionKey === 'SIAGA') {
              readings = buildSiagaReadingsForStation(st);
            } else if (conditionKey === 'AWAS' || conditionKey === 'ANOMALY_SPIKE') {
              readings = buildAwasReadingsForStation(st);
              stationPatch = { flatline_locked: false };
            } else if (conditionKey === 'LOW_BATTERY') {
              readings = buildLowBatteryReadingsForStation(st);
              stationPatch = {};
            }

            const res = await handleSendReading(st, readings, { stationPatch });
            if (res.queued) queuedCount += 1;
            else sentCount += 1;
          }
        } catch (err) {
          errors.push(`${st.station_code}: ${err.message}`);
        }
      }

      const label = CONDITION_LABELS[conditionKey] || conditionKey;
      setActionFeedback({
        ok: errors.length === 0,
        message:
          errors.length === 0
            ? `Kondisi "${label}" diterapkan pada ${targets.length} sensor.`
            : `Sebagian pengiriman gagal saat menerapkan "${label}": ${errors.join('; ')}`,
        detail: `Terkirim langsung: ${sentCount} · Antrean offline: ${queuedCount}`,
      });
      setRunningAction('');
    },
    [handleSendReading]
  );

  const handleDisconnectChecked = useCallback(async () => {
    const targets = getCheckedStations();
    if (targets.length === 0) {
      setActionFeedback({
        ok: false,
        message: 'Centang minimal 1 sensor pada tabel untuk memutuskan koneksi.',
      });
      return;
    }

    setRunningAction('DISCONNECT');
    setActionFeedback(null);

    const patches = {};
    for (const st of targets) {
      patches[st.station_code] = { is_online: false };
    }
    const updatedList = await updateStationsBulk(patches);
    const updatedMap = new Map(updatedList.map((st) => [st.station_code, st]));
    setStations((prev) => prev.map((st) => updatedMap.get(st.station_code) || st));

    setActionFeedback({
      ok: true,
      message: `Koneksi diputus untuk ${targets.length} sensor.`,
      detail: 'Data kondisi baru selama terputus akan masuk ke antrean offline hingga diaktifkan kembali.',
    });
    setRunningAction('');
  }, []);

  const handleActivateChecked = useCallback(async () => {
    const targets = getCheckedStations();
    if (targets.length === 0) {
      setActionFeedback({
        ok: false,
        message: 'Centang minimal 1 sensor pada tabel untuk mengaktifkan koneksi.',
      });
      return;
    }

    setRunningAction('ACTIVATE');
    setIsSyncingBatch(true);
    setActionFeedback(null);

    const patches = {};
    for (const st of targets) {
      patches[st.station_code] = { is_online: true };
    }
    const updatedList = await updateStationsBulk(patches);
    const updatedMap = new Map(updatedList.map((st) => [st.station_code, st]));
    setStations((prev) => prev.map((st) => updatedMap.get(st.station_code) || st));

    let syncedStations = 0;
    let totalSyncedRecords = 0;
    const errors = [];

    for (const st of updatedList) {
      try {
        const summary = await syncStationQueue(st);
        if (summary) {
          syncedStations += 1;
          totalSyncedRecords += summary.total_records || 0;
        }
      } catch (err) {
        errors.push(`${st.station_code}: ${err.message}`);
      }
    }

    setActionFeedback({
      ok: errors.length === 0,
      message:
        errors.length === 0
          ? `Koneksi diaktifkan untuk ${targets.length} sensor dan sinkronisasi otomatis selesai.`
          : `Koneksi aktif, namun sebagian sinkronisasi gagal: ${errors.join('; ')}`,
      detail:
        totalSyncedRecords > 0
          ? `${totalSyncedRecords} data antrean dari ${syncedStations} sensor berhasil dikirim ke server`
          : 'Tidak ada data tertunda pada antrean offline',
    });
    setIsSyncingBatch(false);
    setRunningAction('');
  }, [syncStationQueue]);

  const handleResetNormal = useCallback(async () => {
    setRunningAction('RESET');
    setActionFeedback(null);

    const snapshot = stationsRef.current;
    const checked = checkedCodesRef.current;
    const toSyncOnline = snapshot.filter(
      (st) =>
        st.is_online &&
        (isStationModifiedFromNormal(st) || checked.has(st.station_code))
    );

    const patchesByCode = {};
    for (const st of snapshot) {
      patchesByCode[st.station_code] = {
        last_rainfall_mm: NORMAL_BASELINE_READINGS.rainfall_mm,
        last_water_level_cm: NORMAL_BASELINE_READINGS.water_level_cm,
        last_battery_pct: NORMAL_BASELINE_READINGS.battery_pct,
        flatline_locked: false,
        local_alarm_active: false,
      };
    }

    const updatedList = await updateStationsBulk(patchesByCode);
    const updatedMap = new Map(updatedList.map((st) => [st.station_code, st]));
    setStations((prev) => prev.map((st) => updatedMap.get(st.station_code) || st));

    let syncedNormalCount = 0;
    const errors = [];
    for (const st of toSyncOnline) {
      const target = updatedMap.get(st.station_code) || {
        ...st,
        ...patchesByCode[st.station_code],
      };
      try {
        await handleSendReading(target, NORMAL_BASELINE_READINGS, {
          stationPatch: { flatline_locked: false, local_alarm_active: false },
        });
        syncedNormalCount += 1;
      } catch (err) {
        errors.push(`${st.station_code}: ${err.message}`);
      }
    }

    setActionFeedback({
      ok: errors.length === 0,
      message:
        errors.length === 0
          ? `Semua sensor (${snapshot.length} titik) dikembalikan ke kondisi normal.`
          : `Reset lokal selesai, sebagian pengiriman normal gagal: ${errors.join('; ')}`,
      detail: `Data normal dikirim ke server untuk ${syncedNormalCount} sensor online`,
    });
    setRunningAction('');
  }, [handleSendReading]);

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 min-h-16 bg-primary text-on-primary border-b border-sidebar-divider px-gutter-lg flex items-center justify-between gap-gutter-sm shrink-0">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div
            className="w-8 h-8 rounded-sm bg-secondary flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[18px] text-on-secondary">
              sensors
            </span>
          </div>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-card text-on-primary leading-tight truncate">
              Simulator Sensor SiagaDAS
            </h1>
            <p className="font-label text-label-sm text-sidebar-muted truncate">
              Kontrol Kondisi Sensor Lapangan (3 DAS · 18 Nagari)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <span className="h-8 px-gutter-sm bg-sidebar-divider rounded-sm inline-flex items-center gap-1.5 font-mono text-mono-code text-sidebar-text">
            <span
              className={`w-2 h-2 rounded-full inline-block ${
                dbReady ? 'bg-secondary' : 'bg-waspada'
              }`}
            />
            <span>Server: {API_BASE_URL}</span>
          </span>
        </div>
      </header>

      {/* Main Content: Urutan 1 DAS -> 2 Tabel Checklist -> 3 Tombol Kondisi & Koneksi -> 4 Kontrol Manual */}
      <main className="p-page-margin flex-1 flex flex-col gap-gutter-base max-w-[1280px] w-full mx-auto">
        {dbError && (
          <div
            role="alert"
            className="px-gutter-md py-gutter-sm bg-surface border border-awas rounded-sm text-awas-ink font-body text-body-sm"
          >
            {dbError}
          </div>
        )}

        {/* 1. Tombol Pilihan DAS */}
        <DasButtonStrip
          dasFilter={dasFilter}
          onDasChange={setDasFilter}
          search={search}
          onSearchChange={setSearch}
          stations={stations}
          totalFiltered={filteredStations.length}
        />

        {/* 2. Tabel beserta Checklist Sensor */}
        <StationTable
          stations={filteredStations}
          selectedStationCode={selectedStation?.station_code || null}
          onSelectStation={setSelectedStationCode}
          checkedCodes={checkedCodes}
          onToggleCheck={handleToggleCheck}
          onToggleCheckAllFiltered={handleToggleCheckAllFiltered}
          onClearChecked={handleClearChecked}
          pendingByStation={queueSummary.pendingByStation}
        />

        {/* 3. Tombol Kondisi, Putus/Aktifkan Koneksi & Reset */}
        <SimpleConditionBar
          checkedCount={checkedCodes.size}
          totalPendingQueue={queueSummary.totalPending}
          runningAction={runningAction}
          isSyncingBatch={isSyncingBatch}
          actionFeedback={actionFeedback}
          onTriggerCondition={handleTriggerCondition}
          onDisconnectChecked={handleDisconnectChecked}
          onActivateChecked={handleActivateChecked}
          onResetNormal={handleResetNormal}
        />

        {/* 4. Kontrol Manual Kondisi Sensor */}
        <ManualSensorControl
          station={selectedStation}
          stations={stations}
          onSelectStation={setSelectedStationCode}
          onSaveToken={handleSaveToken}
          onSendReading={handleSendReading}
          onSyncConfig={handleSyncConfig}
        />

        {/* Opsional: Riwayat Pengiriman Data dalam Drawer Tertutup */}
        <details className="bg-surface border border-border rounded-lg p-gutter-base">
          <summary className="cursor-pointer font-label text-label-md text-primary select-none">
            Riwayat Pengiriman Data Sensor ({sentLogs.length} catatan terbaru)
          </summary>
          <div className="mt-gutter-md">
            <SentLogFeed
              logs={sentLogs}
              stations={stations}
              isPaused={isLogsPaused}
              pausedNewLogsCount={pausedNewLogsCount}
              onTogglePause={handleToggleLogsPause}
              onClearLogs={handleClearSentLogs}
              onInspectLog={setInspectedLog}
            />
          </div>
        </details>
      </main>

      <PayloadInspectorModal
        log={inspectedLog}
        onClose={() => setInspectedLog(null)}
      />
    </div>
  );
}
