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
import { AutoSendBar } from './components/AutoSendBar';
import { OfflineSyncBar } from './components/OfflineSyncBar';
import { PayloadInspectorModal } from './components/PayloadInspectorModal';
import { ScenarioPresetBar } from './components/ScenarioPresetBar';
import { SentLogFeed } from './components/SentLogFeed';
import { SimulatorMap } from './components/SimulatorMap';
import { StationFilterBar } from './components/StationFilterBar';
import { StationTable } from './components/StationTable';
import { StationControlPanel } from './components/StationControlPanel';
import { MAX_SENT_LOGS } from './utils/sentLogUtils';
import { filterStations, isLocalAwasExceeded } from './utils/stationStatus';
import { computeFluctuatedReadings } from './utils/telemetryValidation';
import {
  buildAwasReadingsForStation,
  buildFlatlineBurstItems,
  buildLowBatteryReadingsForStation,
  isStationModifiedFromNormal,
  MULTI_SENSOR_DAS1_CODES,
  NORMAL_BASELINE_READINGS,
} from './utils/scenarioPresets';

function formatWibClock(date) {
  return `${new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(date)} WIB`;
}

export default function App() {
  const [stations, setStations] = useState([]);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState('');

  const [dasFilter, setDasFilter] = useState('ALL');
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedStationCode, setSelectedStationCode] = useState('DAS1-T01');

  const [checkedCodes, setCheckedCodes] = useState(() => new Set());
  const [autoSendEnabled, setAutoSendEnabled] = useState(false);
  const [autoSendIntervalSec, setAutoSendIntervalSec] = useState(10);
  const [autoSendWarning, setAutoSendWarning] = useState('');
  const [lastTickSummary, setLastTickSummary] = useState(null);

  const [queueSummary, setQueueSummary] = useState({
    pendingByStation: {},
    totalPending: 0,
    totalSynced: 0,
  });
  const [isSyncingBatch, setIsSyncingBatch] = useState(false);
  const [lastBatchResult, setLastBatchResult] = useState(null);
  const [syncError, setSyncError] = useState('');

  const [runningScenario, setRunningScenario] = useState('');
  const [scenarioResult, setScenarioResult] = useState(null);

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
        setDbError(err.message || 'Gagal memuat IndexedDB simulator.');
      });
    return () => {
      active = false;
    };
  }, [refreshQueueSummary, refreshSentLogs]);

  const filteredStations = useMemo(
    () =>
      filterStations(stations, {
        dasFilter,
        zoneFilter,
        statusFilter,
        search,
      }),
    [stations, dasFilter, zoneFilter, statusFilter, search]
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
        local_alarm_active: station.local_alarm_active || localAlarmTriggered,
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

  const handleSendTelemetry = useCallback(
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
      const pendingRecords = await getPendingOfflineRecords(station.station_code);
      if (pendingRecords.length === 0) {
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

      const localIds = pendingRecords.map((item) => item.local_id);
      try {
        const result = await sendTelemetryBatch(station, pendingRecords);
        await markOfflineRecordsStatus(localIds, 'SYNCED');
        const updated = await updateStation(station.station_code, {
          last_synced_at: result.summary.received_at,
          local_alarm_active: false,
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
        setLastBatchResult({
          scopeLabel: station.station_code,
          ...result.summary,
        });
        return result.summary;
      } catch (err) {
        await markOfflineRecordsStatus(localIds, 'FAILED');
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

  const handleToggleStationOnline = useCallback(
    async (stationCode, nextOnline) => {
      setSyncError('');
      const updated = await updateStation(stationCode, { is_online: nextOnline });
      if (!updated) {
        return;
      }
      setStations((prev) =>
        prev.map((s) => (s.station_code === stationCode ? updated : s))
      );

      if (nextOnline) {
        setIsSyncingBatch(true);
        try {
          await syncStationQueue(updated);
        } catch (err) {
          setSyncError(err.message || `Gagal sinkronisasi batch untuk ${stationCode}.`);
        } finally {
          setIsSyncingBatch(false);
        }
      }
    },
    [syncStationQueue]
  );

  const syncOnlineStations = useCallback(
    async (targetStations, scopeLabel) => {
      setSyncError('');
      setIsSyncingBatch(true);
      let totalRecords = 0;
      let insertedCount = 0;
      let duplicateCount = 0;
      const localEdgeAlertsCreated = [];
      let syncedAny = false;
      let lastSyncStatus = 'COMPLETED';

      try {
        for (const st of targetStations) {
          if (!st.is_online) continue;
          const summary = await syncStationQueue(st);
          if (summary) {
            syncedAny = true;
            totalRecords += summary.total_records;
            insertedCount += summary.inserted_count;
            duplicateCount += summary.duplicate_count;
            localEdgeAlertsCreated.push(...(summary.local_edge_alerts_created || []));
            lastSyncStatus = summary.sync_status;
          }
        }
        if (syncedAny) {
          setLastBatchResult({
            scopeLabel,
            sync_status: lastSyncStatus,
            total_records: totalRecords,
            inserted_count: insertedCount,
            duplicate_count: duplicateCount,
            local_edge_alerts_created: localEdgeAlertsCreated,
          });
        }
      } catch (err) {
        setSyncError(err.message || 'Gagal menyinkronkan antrean batch.');
      } finally {
        setIsSyncingBatch(false);
      }
    },
    [syncStationQueue]
  );

  const handleBulkOnlineToggle = useCallback(
    async (targetStations, nextOnline) => {
      setSyncError('');
      const updatedMap = new Map();
      for (const st of targetStations) {
        const updated = await updateStation(st.station_code, { is_online: nextOnline });
        if (updated) {
          updatedMap.set(st.station_code, updated);
        }
      }

      setStations((prev) =>
        prev.map((s) => updatedMap.get(s.station_code) || s)
      );

      if (nextOnline) {
        const updatedList = Array.from(updatedMap.values());
        await syncOnlineStations(updatedList, `${updatedList.length} titik terfilter`);
      }
    },
    [syncOnlineStations]
  );

  const handleSyncAllPending = useCallback(async () => {
    await syncOnlineStations(stationsRef.current, 'Semua Titik Online');
  }, [syncOnlineStations]);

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
    setAutoSendWarning('');
    setCheckedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(stationCode)) {
        next.delete(stationCode);
      } else {
        next.add(stationCode);
      }
      if (next.size === 0) {
        setAutoSendEnabled(false);
      }
      return next;
    });
  };

  const handleToggleCheckAllFiltered = (visibleStations) => {
    setAutoSendWarning('');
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
      if (next.size === 0) {
        setAutoSendEnabled(false);
      }
      return next;
    });
  };

  const handleClearChecked = () => {
    setCheckedCodes(new Set());
    setAutoSendEnabled(false);
  };

  const handleToggleAutoSend = () => {
    if (!autoSendEnabled) {
      if (checkedCodes.size === 0) {
        setAutoSendWarning('Centang minimal 1 titik pantau pada tabel sebelum mengaktifkan Auto-Send.');
        return;
      }
      setAutoSendWarning('');
      setAutoSendEnabled(true);
    } else {
      setAutoSendEnabled(false);
    }
  };

  const handleTriggerMultiSensorFlood = useCallback(async () => {
    setRunningScenario('multi_flood');
    setScenarioResult(null);
    const targets = stationsRef.current.filter((st) =>
      MULTI_SENSOR_DAS1_CODES.includes(st.station_code)
    );
    let sentCount = 0;
    let queuedCount = 0;
    const alertIds = new Set();
    const errors = [];

    for (const st of targets) {
      const readings = buildAwasReadingsForStation(st);
      try {
        const res = await handleSendTelemetry(st, readings, {
          stationPatch: { flatline_locked: false },
        });
        if (res.queued) {
          queuedCount += 1;
        } else {
          sentCount += 1;
          if (res.responsePayload?.alert_id) {
            alertIds.add(res.responsePayload.alert_id);
          }
        }
      } catch (err) {
        errors.push(`${st.station_code}: ${err.message}`);
      }
    }

    const alertSummary =
      alertIds.size > 0
        ? `Alert validasi dipicu: #${Array.from(alertIds).join(', #')}`
        : queuedCount > 0
          ? 'Tersimpan di offline_queue (menunggu online/sync).'
          : 'Tidak ada alert_id yang dikembalikan.';

    setScenarioResult({
      ok: errors.length === 0,
      message:
        errors.length === 0
          ? `Banjir Multi-Sensor DAS 1 selesai (${targets.map((t) => t.station_code).join(', ')}).`
          : `Banjir Multi-Sensor DAS 1 sebagian gagal: ${errors.join('; ')}`,
      detail: `Terkirim: ${sentCount} · Offline: ${queuedCount} · ${alertSummary}`,
    });
    setRunningScenario('');
  }, [handleSendTelemetry]);

  const handleTriggerSingleSpike = useCallback(async () => {
    if (!selectedStation) return;
    setRunningScenario('single_spike');
    setScenarioResult(null);
    const readings = buildAwasReadingsForStation(selectedStation);

    try {
      const res = await handleSendTelemetry(selectedStation, readings, {
        stationPatch: { flatline_locked: false },
      });
      if (res.queued) {
        setScenarioResult({
          ok: true,
          message: `Lonjakan Tunggal (Anomali) ${selectedStation.station_code} direkam ke offline_queue.`,
          detail: `rainfall=${readings.rainfall_mm}mm, water=${readings.water_level_cm}cm`,
        });
      } else {
        const p = res.responsePayload;
        setScenarioResult({
          ok: true,
          message: `Lonjakan Tunggal ${selectedStation.station_code} terkirim (Level: ${p.evaluated_level}).`,
          detail: `is_anomaly_flag=${String(p.is_anomaly_flag)} · alert_id=${p.alert_id ?? 'null'}`,
        });
      }
    } catch (err) {
      setScenarioResult({
        ok: false,
        message: `Gagal menjalankan Lonjakan Tunggal untuk ${selectedStation.station_code}: ${err.message}`,
      });
    } finally {
      setRunningScenario('');
    }
  }, [handleSendTelemetry, selectedStation]);

  const handleTriggerFlatline = useCallback(async () => {
    if (!selectedStation) return;
    setRunningScenario('flatline');
    setScenarioResult(null);

    const { readings, items } = buildFlatlineBurstItems(selectedStation);
    let sentCount = 0;
    let queuedCount = 0;
    const errors = [];

    for (const item of items) {
      try {
        const res = await handleSendTelemetry(selectedStation, item.readings, {
          recordedAt: item.recordedAt,
          stationPatch: { flatline_locked: true },
        });
        if (res.queued) {
          queuedCount += 1;
        } else {
          sentCount += 1;
        }
      } catch (err) {
        errors.push(err.message);
      }
    }

    setScenarioResult({
      ok: errors.length === 0,
      message:
        errors.length === 0
          ? `Injeksi Flatline ${selectedStation.station_code}: ${items.length} bacaan identik berjarak 10 detik diproses & fluktuasi Auto-Send dikunci.`
          : `Injeksi Flatline ${selectedStation.station_code} gagal sebagian: ${errors[0]}`,
      detail: `rainfall=${readings.rainfall_mm}mm, water=${readings.water_level_cm}cm · Terkirim=${sentCount}, Offline=${queuedCount}`,
    });
    setRunningScenario('');
  }, [handleSendTelemetry, selectedStation]);

  const handleTriggerLowBattery = useCallback(async () => {
    if (!selectedStation) return;
    setRunningScenario('low_battery');
    setScenarioResult(null);
    const readings = buildLowBatteryReadingsForStation(selectedStation);

    try {
      const res = await handleSendTelemetry(selectedStation, readings);
      setScenarioResult({
        ok: true,
        message: res.queued
          ? `Baterai Lemah (${readings.battery_pct}%) ${selectedStation.station_code} disimpan ke offline_queue.`
          : `Baterai Lemah (${readings.battery_pct}%) ${selectedStation.station_code} berhasil dikirim ke SiagaDAS.`,
        detail: `battery_pct=${readings.battery_pct}%`,
      });
    } catch (err) {
      setScenarioResult({
        ok: false,
        message: `Gagal mengirim Baterai Lemah untuk ${selectedStation.station_code}: ${err.message}`,
      });
    } finally {
      setRunningScenario('');
    }
  }, [handleSendTelemetry, selectedStation]);

  const handleResetNormal = useCallback(async () => {
    setRunningScenario('reset_normal');
    setScenarioResult(null);

    const snapshot = stationsRef.current;
    const toSyncOnline = snapshot.filter(
      (st) => st.is_online && isStationModifiedFromNormal(st)
    );

    const patchesByCode = {};
    for (const st of snapshot) {
      patchesByCode[st.station_code] = {
        last_rainfall_mm: NORMAL_BASELINE_READINGS.rainfall_mm,
        last_water_level_cm: NORMAL_BASELINE_READINGS.water_level_cm,
        last_battery_pct: NORMAL_BASELINE_READINGS.battery_pct,
        flatline_locked: false,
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
        await handleSendTelemetry(target, NORMAL_BASELINE_READINGS);
        syncedNormalCount += 1;
      } catch (err) {
        errors.push(`${st.station_code}: ${err.message}`);
      }
    }

    setScenarioResult({
      ok: errors.length === 0,
      message:
        errors.length === 0
          ? `Reset Normal selesai untuk ${snapshot.length} titik pantau (kunci Flatline dibuka).`
          : `Reset Normal lokal selesai, sebagian pengiriman normal gagal: ${errors.join('; ')}`,
      detail: `Sync normal ke server: ${syncedNormalCount}/${toSyncOnline.length} titik online yang berubah`,
    });
    setRunningScenario('');
  }, [handleSendTelemetry]);

  useEffect(() => {
    if (!autoSendEnabled) {
      return undefined;
    }

    let cancelled = false;
    const executeTick = async () => {
      const activeCodes = checkedCodesRef.current;
      const targets = stationsRef.current.filter((st) => activeCodes.has(st.station_code));
      if (targets.length === 0) {
        if (!cancelled) {
          setAutoSendEnabled(false);
        }
        return;
      }

      const results = await Promise.allSettled(
        targets.map((st) => handleSendTelemetry(st, computeFluctuatedReadings(st)))
      );

      if (cancelled) {
        return;
      }

      const successCount = results.filter((r) => r.status === 'fulfilled').length;
      const failCount = results.length - successCount;
      setLastTickSummary({
        timeLabel: formatWibClock(new Date()),
        successCount,
        failCount,
        totalCount: results.length,
      });
    };

    const timerId = window.setInterval(executeTick, autoSendIntervalSec * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timerId);
    };
  }, [autoSendEnabled, autoSendIntervalSec, handleSendTelemetry]);

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Top Navbar (64px, solid #264653) */}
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
              Web Simulator Sensor SiagaDAS
            </h1>
            <p className="font-label text-label-sm text-sidebar-muted truncate">
              Simulasi 42 Node Edge (3 DAS · 18 Nagari)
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
            <span>API: {API_BASE_URL}</span>
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-page-margin flex-1 flex flex-col gap-gutter-base">
        {dbError && (
          <div
            role="alert"
            className="px-gutter-md py-gutter-sm bg-surface border border-awas rounded-sm text-awas-ink font-body text-body-sm"
          >
            {dbError}
          </div>
        )}

        <StationFilterBar
          dasFilter={dasFilter}
          zoneFilter={zoneFilter}
          statusFilter={statusFilter}
          search={search}
          onDasChange={setDasFilter}
          onZoneChange={setZoneFilter}
          onStatusChange={setStatusFilter}
          onSearchChange={setSearch}
          totalFiltered={filteredStations.length}
          totalAll={stations.length}
        />

        <OfflineSyncBar
          queueSummary={queueSummary}
          filteredCount={filteredStations.length}
          isSyncing={isSyncingBatch}
          lastBatchResult={lastBatchResult}
          syncError={syncError}
          onSetFilteredOffline={() => handleBulkOnlineToggle(filteredStations, false)}
          onSetFilteredOnline={() => handleBulkOnlineToggle(filteredStations, true)}
          onSyncAllPending={handleSyncAllPending}
        />

        <AutoSendBar
          enabled={autoSendEnabled}
          intervalSec={autoSendIntervalSec}
          checkedCount={checkedCodes.size}
          warning={autoSendWarning}
          lastTickSummary={lastTickSummary}
          onToggle={handleToggleAutoSend}
          onIntervalChange={setAutoSendIntervalSec}
          onClearChecked={handleClearChecked}
        />

        <ScenarioPresetBar
          selectedStation={selectedStation}
          runningScenario={runningScenario}
          scenarioResult={scenarioResult}
          onTriggerMultiSensorFlood={handleTriggerMultiSensorFlood}
          onTriggerSingleSpike={handleTriggerSingleSpike}
          onTriggerFlatline={handleTriggerFlatline}
          onTriggerLowBattery={handleTriggerLowBattery}
          onResetNormal={handleResetNormal}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-base items-start">
          {/* Left / Main: Map + Table */}
          <div className="lg:col-span-8 flex flex-col gap-gutter-base min-w-0">
            <SimulatorMap
              stations={filteredStations}
              selectedStationCode={selectedStation?.station_code || null}
              onSelectStation={setSelectedStationCode}
            />

            <StationTable
              stations={filteredStations}
              selectedStationCode={selectedStation?.station_code || null}
              onSelectStation={setSelectedStationCode}
              checkedCodes={checkedCodes}
              onToggleCheck={handleToggleCheck}
              onToggleCheckAllFiltered={handleToggleCheckAllFiltered}
              pendingByStation={queueSummary.pendingByStation}
              onToggleOnline={handleToggleStationOnline}
            />
          </div>

          {/* Right: Selected Station Control Panel */}
          <div className="lg:col-span-4 min-w-0">
            <StationControlPanel
              station={selectedStation}
              pendingQueueCount={
                selectedStation
                  ? queueSummary.pendingByStation[selectedStation.station_code] || 0
                  : 0
              }
              onSaveToken={handleSaveToken}
              onSendTelemetry={handleSendTelemetry}
              onSyncConfig={handleSyncConfig}
              onToggleOnline={handleToggleStationOnline}
              onSyncStationQueue={syncStationQueue}
            />
          </div>
        </div>

        <SentLogFeed
          logs={sentLogs}
          stations={stations}
          isPaused={isLogsPaused}
          pausedNewLogsCount={pausedNewLogsCount}
          onTogglePause={handleToggleLogsPause}
          onClearLogs={handleClearSentLogs}
          onInspectLog={setInspectedLog}
        />
      </main>

      <PayloadInspectorModal
        log={inspectedLog}
        onClose={() => setInspectedLog(null)}
      />
    </div>
  );
}
