const DAS_OPTIONS = [
  { value: 'ALL', label: 'Semua DAS' },
  { value: 'DAS1', label: 'DAS 1 · Batang Arau' },
  { value: 'DAS2', label: 'DAS 2 · Batang Kuranji' },
  { value: 'DAS3', label: 'DAS 3 · Batang Anai' },
];

const ZONE_OPTIONS = [
  { value: 'ALL', label: 'Semua Zona' },
  { value: 'HULU', label: 'HULU' },
  { value: 'TENGAH', label: 'TENGAH' },
  { value: 'HILIR', label: 'HILIR' },
];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'ONLINE', label: 'ONLINE' },
  { value: 'OFFLINE', label: 'OFFLINE' },
];

export function StationFilterBar({
  dasFilter,
  zoneFilter,
  statusFilter,
  search,
  onDasChange,
  onZoneChange,
  onStatusChange,
  onSearchChange,
  totalFiltered,
  totalAll,
}) {
  return (
    <section
      aria-label="Filter Titik Pantau"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-card text-primary">
            Filter Stasiun & Wilayah DAS
          </h2>
          <p className="font-body text-body-sm text-muted tabular-nums">
            Menampilkan {totalFiltered} dari {totalAll} titik pantau
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filter DAS">
          {DAS_OPTIONS.map((opt) => {
            const active = dasFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onDasChange(opt.value)}
                className={`h-9 px-gutter-md rounded-sm border font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                  active
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface text-primary border-border hover:bg-canvas'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-zone" className="font-label text-label-sm text-primary">
            Zona Aliran
          </label>
          <select
            id="filter-zone"
            value={zoneFilter}
            onChange={(e) => onZoneChange(e.target.value)}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-body text-body-sm text-primary focus:outline-none focus:border-secondary"
          >
            {ZONE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-status" className="font-label text-label-sm text-primary">
            Status Koneksi
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-body text-body-sm text-primary focus:outline-none focus:border-secondary"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-search" className="font-label text-label-sm text-primary">
            Cari Kode / Nama Titik
          </label>
          <input
            id="filter-search"
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Contoh: DAS1-T01 atau Indarung"
            className="h-9 px-gutter-sm rounded-sm border border-border bg-surface font-body text-body-sm text-primary placeholder:text-muted focus:outline-none focus:border-secondary"
          />
        </div>
      </div>
    </section>
  );
}
