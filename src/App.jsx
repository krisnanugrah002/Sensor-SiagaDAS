import { useEffect, useMemo, useState } from 'react';
import { API_BASE_URL } from './config/env';
import { appendSentLog, initAndSeedSensorDb, updateStation } from './db/sensorDb';
import { fetchStationConfig, sendSingleTelemetry } from './lib/telemetryApi';
import { SimulatorMap } from './components/SimulatorMap';
import { StationFilterBar } from './components/StationFilterBar';
import { StationTable } from './components/StationTable';
import { StationControlPanel } from './components/StationControlPanel';
import { filterStations } from './utils/stationStatus';

export default function App() {
  const [stations, setStations] = useState([]);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState('');

  const [dasFilter, setDasFilter] = useState('ALL');
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedStationCode, setSelectedStationCode] = useState('DAS1-T01');

  useEffect(() => {
    let active = true;
    initAndSeedSensorDb()
      .then((res) => {
        if (!active) return;
        setStations(res.stations);
        setDbReady(true);
      })
      .catch((err) => {
        if (!active) return;
        setDbError(err.message || 'Gagal memuat IndexedDB simulator.');
      });
    return () => {
      active = false;
    };
  }, []);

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

  const handleSendTelemetry = async (station, readings) => {
    try {
      const result = await sendSingleTelemetry(station, readings);
      const updated = await updateStation(station.station_code, {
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
      await appendSentLog({
        station_code: station.station_code,
        endpoint: '/telemetry',
        http_status: result.status,
        request_payload: result.requestPayload,
        response_payload: result.responsePayload,
      });
      return result;
    } catch (err) {
      await appendSentLog({
        station_code: station.station_code,
        endpoint: '/telemetry',
        http_status: err.status || 0,
        request_payload: err.requestPayload || null,
        response_payload: err.responsePayload || { error: { message: err.message } },
      });
      throw err;
    }
  };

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
            />
          </div>

          {/* Right: Selected Station Control Panel */}
          <div className="lg:col-span-4 min-w-0">
            <StationControlPanel
              station={selectedStation}
              onSaveToken={handleSaveToken}
              onSendTelemetry={handleSendTelemetry}
              onSyncConfig={handleSyncConfig}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
