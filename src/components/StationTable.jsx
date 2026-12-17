import { evaluateStationVisualStatus, STATUS_META } from '../utils/stationStatus';

export function StationTable({
  stations,
  selectedStationCode,
  onSelectStation,
  checkedCodes,
  onToggleCheck,
  onToggleCheckAllFiltered,
  pendingByStation,
  onToggleOnline,
}) {
  const allFilteredChecked =
    stations.length > 0 && stations.every((st) => checkedCodes.has(st.station_code));

  return (
    <section
      aria-label="Daftar Stasiun Sensor"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-card text-primary">
            Daftar Titik Pantau
          </h2>
          <p className="font-body text-body-sm text-muted">
            Klik baris untuk memilih, centang untuk Auto-Send, dan klik badge ONLINE/OFFLINE untuk simulasi putus koneksi.
          </p>
        </div>
        <span className="px-gutter-sm py-0.5 bg-canvas border border-border rounded-sm font-label text-label-sm text-primary tabular-nums">
          {checkedCodes.size} Dicentang
        </span>
      </div>

      <div className="w-full border border-border rounded overflow-x-auto max-h-[380px] overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-canvas border-b border-border sticky top-0 z-10">
            <tr>
              <th className="px-gutter-sm py-gutter-sm w-10 text-center">
                <input
                  type="checkbox"
                  checked={allFilteredChecked}
                  onChange={() => onToggleCheckAllFiltered(stations)}
                  aria-label="Pilih semua titik yang terfilter"
                  className="w-4 h-4 rounded-sm border-border text-primary focus:ring-0"
                />
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Kode
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Nama Titik
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                DAS
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Zona
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Koneksi
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Level
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border-subtle bg-surface">
            {stations.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-muted"
                >
                  Tidak ada stasiun yang sesuai filter.
                </td>
              </tr>
            ) : (
              stations.map((st) => {
                const isSelected = st.station_code === selectedStationCode;
                const isChecked = checkedCodes.has(st.station_code);
                const pendingCount = pendingByStation?.[st.station_code] || 0;
                const visualStatus = evaluateStationVisualStatus(st);
                const meta = STATUS_META[visualStatus] || STATUS_META.NORMAL;

                return (
                  <tr
                    key={st.station_code}
                    onClick={() => onSelectStation(st.station_code)}
                    className={`cursor-pointer transition-colors duration-state-change ease-state-change ${
                      isSelected ? 'bg-canvas' : 'hover:bg-canvas'
                    }`}
                  >
                    <td
                      className="px-gutter-sm py-gutter-sm text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleCheck(st.station_code)}
                        aria-label={`Pilih ${st.station_code} untuk Auto-Send`}
                        className="w-4 h-4 rounded-sm border-border text-primary focus:ring-0"
                      />
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-primary whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {isSelected && (
                          <span
                            className="w-2 h-2 rounded-full bg-secondary inline-block"
                            aria-label="Terpilih"
                          />
                        )}
                        <span>{st.station_code}</span>
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface">
                      <div className="flex items-center gap-gutter-xs flex-wrap">
                        <span>{st.station_name}</span>
                        {pendingCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-siaga text-on-siaga font-label text-label-sm tabular-nums">
                            Antrean: {pendingCount}
                          </span>
                        )}
                        {st.flatline_locked && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-canvas border border-primary text-primary font-label text-label-sm uppercase">
                            Flatline
                          </span>
                        )}
                        {st.last_battery_pct !== null &&
                          st.last_battery_pct !== undefined &&
                          Number(st.last_battery_pct) <= 20 && (
                            <span className="px-1.5 py-0.5 rounded-sm bg-waspada text-on-waspada font-label text-label-sm tabular-nums">
                              Baterai {st.last_battery_pct}%
                            </span>
                          )}
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-muted">
                      {st.das_id}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-label text-label-sm text-primary">
                      {st.zone}
                    </td>
                    <td
                      className="px-gutter-md py-gutter-sm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleOnline(st.station_code, !st.is_online)}
                        title="Klik untuk ubah mode Online/Offline titik ini"
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase transition-colors duration-state-change ease-state-change ${
                          st.is_online
                            ? 'bg-surface border border-secondary text-secondary-ink hover:bg-canvas'
                            : 'bg-surface border border-awas text-awas-ink hover:bg-canvas'
                        }`}
                      >
                        {st.is_online ? 'ONLINE' : 'OFFLINE'}
                      </button>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
