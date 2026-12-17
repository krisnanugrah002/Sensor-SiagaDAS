import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { API_BASE_URL } from './config/env';
import { initAndSeedSensorDb, updateStation } from './db/sensorDb';

export default function App() {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerLayerRef = useRef(null);

  const [dbState, setDbState] = useState({
    ready: false,
    error: '',
    dbName: 'siagadas_sensor_sim',
    stores: [],
    stations: [],
    offlineQueueCount: 0,
    sentLogsCount: 0,
  });

  const [editingTokenCode, setEditingTokenCode] = useState(null);
  const [tokenDraft, setTokenDraft] = useState('');

  useEffect(() => {
    let active = true;
    initAndSeedSensorDb()
      .then((res) => {
        if (!active) return;
        setDbState({
          ready: true,
          error: '',
          ...res,
        });
      })
      .catch((err) => {
        if (!active) return;
        setDbState((prev) => ({
          ...prev,
          ready: false,
          error: err.message || 'Gagal membuka IndexedDB.',
        }));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) {
      return;
    }

    const map = L.map(mapContainerRef.current, {
      center: [-0.75, 100.38],
      zoom: 10,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markerLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markerLayerRef.current;
    const map = mapInstanceRef.current;
    if (!layer || !map || dbState.stations.length === 0) {
      return;
    }

    layer.clearLayers();
    const bounds = [];
    dbState.stations.forEach((st) => {
      const latLng = [st.lat, st.lng];
      bounds.push(latLng);
      const marker = L.circleMarker(latLng, {
        radius: 7,
        fillColor: st.is_online ? '#2A9D8F' : '#E76F51',
        color: '#FFFFFF',
        weight: 2,
        opacity: 1,
        fillOpacity: 1,
      });
      marker.bindTooltip(`${st.station_code} · ${st.station_name} (${st.zone})`);
      marker.addTo(layer);
    });
    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [24, 24] });
    }
  }, [dbState.stations]);

  const handleStartEditToken = (station) => {
    setEditingTokenCode(station.station_code);
    setTokenDraft(station.token || '');
  };

  const handleSaveToken = async (stationCode) => {
    const updated = await updateStation(stationCode, { token: tokenDraft.trim() });
    if (updated) {
      setDbState((prev) => ({
        ...prev,
        stations: prev.stations.map((s) =>
          s.station_code === stationCode ? updated : s
        ),
      }));
    }
    setEditingTokenCode(null);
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
            <span className="w-2 h-2 rounded-full bg-secondary inline-block" />
            <span>API: {API_BASE_URL}</span>
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-page-margin flex-1 flex flex-col gap-gutter-base">
        {/* IndexedDB Status Card */}
        <section className="bg-surface border border-border rounded-lg p-gutter-base flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-sm bg-canvas border border-border font-mono text-mono-code text-primary">
              SNS-02 · IndexedDB: {dbState.dbName}
            </span>
            <h2 className="mt-gutter-sm font-headline text-headline-card text-primary">
              {dbState.ready
                ? `${dbState.stations.length} Titik Pantau Siap (Store: ${dbState.stores.join(', ')})`
                : 'Menginisialisasi penyimpanan lokal IndexedDB...'}
            </h2>
            {dbState.error ? (
              <p className="mt-gutter-xs font-body text-body-sm text-awas-ink">
                {dbState.error}
              </p>
            ) : (
              <p className="mt-gutter-xs font-body text-body-sm text-muted">
                Antrean Offline: {dbState.offlineQueueCount} rekaman · Riwayat Terkirim: {dbState.sentLogsCount} log
              </p>
            )}
          </div>

          <span
            className={`px-gutter-sm py-1 rounded-sm font-label text-label-sm ${
              dbState.ready
                ? 'bg-secondary text-on-secondary'
                : 'bg-waspada text-on-waspada'
            }`}
          >
            {dbState.ready ? 'INDEXEDDB AKTIF' : 'MEMUAT'}
          </span>
        </section>

        {/* Map Card */}
        <section className="bg-surface border border-border rounded-lg overflow-hidden">
          <div className="px-gutter-base py-gutter-md border-b border-border flex items-center justify-between">
            <h2 className="font-headline text-headline-card text-primary">
              Peta Sebaran 42 Titik Pantau (OpenStreetMap)
            </h2>
            <span className="px-gutter-sm py-0.5 bg-canvas border border-border rounded-sm font-label text-label-sm text-primary">
              {dbState.stations.length} Titik
            </span>
          </div>
          <div
            ref={mapContainerRef}
            className="w-full h-[320px] bg-canvas"
            aria-label="Peta OpenStreetMap Simulator Sensor"
          />
        </section>

        {/* Station & Editable Token Seed Preview Table */}
        <section className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-card text-primary">
              Daftar 42 Titik Pantau & Token Perangkat
            </h2>
            <p className="font-body text-body-sm text-muted">
              Token perangkat dapat diedit dan tersimpan otomatis di IndexedDB ({dbState.dbName}).
            </p>
          </div>

          <div className="w-full border border-border rounded overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-canvas border-b border-border">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                    Kode
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                    Nama Titik Pantau
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                    Zona
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                    Koordinat
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                    Status
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                    Token Perangkat
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle bg-surface">
                {dbState.stations.map((st) => (
                  <tr key={st.station_code} className="hover:bg-canvas">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-primary whitespace-nowrap">
                      {st.station_code}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface">
                      {st.station_name}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-label text-label-sm text-primary">
                      {st.zone}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-muted whitespace-nowrap">
                      {st.lat.toFixed(4)}, {st.lng.toFixed(4)}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase ${
                          st.is_online
                            ? 'bg-surface border border-secondary text-secondary-ink'
                            : 'bg-surface border border-awas text-awas-ink'
                        }`}
                      >
                        {st.is_online ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      {editingTokenCode === st.station_code ? (
                        <div className="flex items-center gap-gutter-xs">
                          <input
                            type="text"
                            value={tokenDraft}
                            onChange={(e) => setTokenDraft(e.target.value)}
                            className="h-8 px-gutter-sm rounded-sm border border-secondary font-mono text-mono-code text-primary focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveToken(st.station_code)}
                            className="h-8 px-gutter-sm rounded-sm bg-secondary text-on-secondary font-label text-label-sm"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTokenCode(null)}
                            className="h-8 px-gutter-sm rounded-sm border border-border text-primary font-label text-label-sm"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-gutter-sm">
                          <span className="font-mono text-mono-code text-muted">
                            {st.token}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStartEditToken(st)}
                            className="h-7 px-gutter-sm rounded-sm border border-border text-primary font-label text-label-sm hover:bg-canvas"
                          >
                            Ubah
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
