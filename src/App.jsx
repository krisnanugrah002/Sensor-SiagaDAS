import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { API_BASE_URL } from './config/env';

export default function App() {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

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

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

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
        <section className="bg-surface border border-border rounded-lg p-gutter-base flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-sm bg-canvas border border-border font-mono text-mono-code text-primary">
              SNS-01
            </span>
            <h2 className="mt-gutter-sm font-headline text-headline-card text-primary">
              Fondasi Simulator Sensor Siap
            </h2>
            <p className="mt-gutter-xs font-body text-body-sm text-muted">
              Vite React, Tailwind CSS (flat solid), konfigurasi environment, dan peta Leaflet OpenStreetMap telah terpasang.
            </p>
          </div>

          <span className="px-gutter-sm py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm">
            SIAP · PORT 5174
          </span>
        </section>

        <section className="bg-surface border border-border rounded-lg overflow-hidden">
          <div className="px-gutter-base py-gutter-md border-b border-border flex items-center justify-between">
            <h2 className="font-headline text-headline-card text-primary">
              Pratinjau Peta OpenStreetMap (Wilayah 3 DAS Sumatera Barat)
            </h2>
            <span className="px-gutter-sm py-0.5 bg-canvas border border-border rounded-sm font-label text-label-sm text-primary">
              Leaflet OSM
            </span>
          </div>
          <div
            ref={mapContainerRef}
            className="w-full h-[360px] bg-canvas"
            aria-label="Peta OpenStreetMap Simulator Sensor"
          />
        </section>
      </main>
    </div>
  );
}
