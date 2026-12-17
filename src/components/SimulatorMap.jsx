import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { evaluateStationVisualStatus, STATUS_META } from '../utils/stationStatus';

export function SimulatorMap({ stations, selectedStationCode, onSelectStation }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    const map = L.map(containerRef.current, {
      center: [-0.75, 100.38],
      zoom: 10,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) {
      return;
    }

    layer.clearLayers();
    if (!stations || stations.length === 0) {
      return;
    }

    const bounds = [];

    stations.forEach((st) => {
      const latLng = [st.lat, st.lng];
      bounds.push(latLng);

      const visualStatus = evaluateStationVisualStatus(st);
      const meta = STATUS_META[visualStatus] || STATUS_META.NORMAL;
      const isSelected = st.station_code === selectedStationCode;

      const marker = L.circleMarker(latLng, {
        radius: isSelected ? 10 : 7,
        fillColor: meta.markerColor,
        color: isSelected ? '#264653' : '#FFFFFF',
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: 1,
      });

      marker.bindTooltip(
        `${st.station_code} · ${st.station_name} (${meta.label})`,
        {
          direction: 'top',
          offset: [0, -6],
        }
      );

      marker.on('click', () => {
        if (onSelectStation) {
          onSelectStation(st.station_code);
        }
      });

      marker.addTo(layer);
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
    }
  }, [stations, selectedStationCode, onSelectStation]);

  return (
    <section className="bg-surface border border-border rounded-lg overflow-hidden flex flex-col">
      <div className="px-gutter-base py-gutter-md border-b border-border flex flex-wrap items-center justify-between gap-gutter-sm">
        <h2 className="font-headline text-headline-card text-primary">
          Peta Sebaran Titik Pantau (OpenStreetMap)
        </h2>
        <span className="px-gutter-sm py-0.5 bg-canvas border border-border rounded-sm font-label text-label-sm text-primary tabular-nums">
          {stations.length} Titik Ditampilkan
        </span>
      </div>

      <div
        ref={containerRef}
        className="w-full h-[360px] bg-canvas"
        aria-label="Peta OpenStreetMap 42 Titik Pantau"
      />

      <div className="px-gutter-base py-gutter-sm border-t border-border bg-surface flex flex-wrap items-center gap-gutter-base">
        <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface">
          <span className="w-2.5 h-2.5 rounded-full bg-secondary inline-block" />
          Normal / Online
        </span>
        <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface">
          <span className="w-2.5 h-2.5 rounded-full bg-waspada inline-block" />
          Waspada
        </span>
        <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface">
          <span className="w-2.5 h-2.5 rounded-full bg-siaga inline-block" />
          Siaga
        </span>
        <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface">
          <span className="w-2.5 h-2.5 rounded-full bg-awas inline-block" />
          Awas / Offline / Local Edge
        </span>
      </div>
    </section>
  );
}
