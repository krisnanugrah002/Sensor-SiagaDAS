import { evaluateStationVisualStatus, STATUS_META } from '../utils/stationStatus';

export function StationTable({
  stations,
  selectedStationCode,
  onSelectStation,
  checkedCodes,
  onToggleCheck,
  onToggleCheckAllFiltered,
  onClearChecked,
  pendingByStation,
}) {
  const allFilteredChecked =
    stations.length > 0 && stations.every((st) => checkedCodes.has(st.station_code));

  return (
    <section
      aria-label="Daftar Sensor"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-card text-primary">
            2. Pilih Sensor yang Akan Dijalankan
          </h2>
          <p className="font-body text-body-sm text-muted">
            Centang sensor pada tabel untuk memicu kondisi atau putus/aktifkan koneksi secara langsung. Klik baris sensor jika ingin mengatur nilainya secara manual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <span className="px-gutter-sm py-1 bg-canvas border border-border rounded-sm font-label text-label-sm text-primary tabular-nums">
            {checkedCodes.size} Sensor Dicentang
          </span>
          {checkedCodes.size > 0 && (
            <button
              type="button"
              onClick={onClearChecked}
              className="h-7 px-gutter-sm rounded-sm border border-border bg-surface font-label text-label-sm text-muted hover:text-primary hover:bg-canvas transition-colors duration-state-change ease-state-change"
            >
              Kosongkan Pilihan
            </button>
          )}
        </div>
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
                  aria-label="Pilih semua sensor yang tampil"
                  className="w-4 h-4 rounded-sm border-border text-primary focus:ring-0 cursor-pointer"
                />
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Kode
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Nama Sensor
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                DAS / Zona
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary text-right">
                Hujan
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary text-right">
                Tinggi Air
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary text-right">
                Baterai
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Koneksi
              </th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-primary">
                Kondisi
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border-subtle bg-surface">
            {stations.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-muted"
                >
                  Tidak ada sensor pada wilayah DAS atau pencarian ini.
                </td>
              </tr>
            ) : (
              stations.map((st) => {
                const isSelected = st.station_code === selectedStationCode;
                const isChecked = checkedCodes.has(st.station_code);
                const pendingCount = pendingByStation?.[st.station_code] || 0;
                const visualStatus = evaluateStationVisualStatus(st);
                const meta = STATUS_META[visualStatus] || STATUS_META.NORMAL;
                const rainVal = Number(st.last_rainfall_mm ?? 0);
                const waterVal = Number(st.last_water_level_cm ?? 65);
                const battVal =
                  st.last_battery_pct !== null && st.last_battery_pct !== undefined
                    ? Number(st.last_battery_pct)
                    : 95;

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
                        aria-label={`Pilih ${st.station_code}`}
                        className="w-4 h-4 rounded-sm border-border text-primary focus:ring-0 cursor-pointer"
                      />
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-primary whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {isSelected && (
                          <span
                            className="w-2 h-2 rounded-full bg-secondary inline-block"
                            title="Sedang dipilih untuk kontrol manual"
                            aria-label="Dipilih untuk kontrol manual"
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
                            Antrean Sync: {pendingCount}
                          </span>
                        )}
                        {st.flatline_locked && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-canvas border border-primary text-primary font-label text-label-sm uppercase">
                            Data Macet
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-muted whitespace-nowrap">
                      {st.das_id} · {st.zone}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-primary text-right tabular-nums whitespace-nowrap">
                      {rainVal} mm
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-primary text-right tabular-nums whitespace-nowrap">
                      {waterVal} cm
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-code text-right tabular-nums whitespace-nowrap">
                      <span className={battVal <= 20 ? 'text-awas-ink font-label' : 'text-primary'}>
                        {battVal}%
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase ${
                          st.is_online
                            ? 'bg-surface border border-secondary text-secondary-ink'
                            : 'bg-surface border border-awas text-awas-ink'
                        }`}
                      >
                        {st.is_online ? 'AKTIF' : 'PUTUS'}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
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
