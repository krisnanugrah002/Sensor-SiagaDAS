const DAS_BUTTONS = [
  { value: 'ALL', label: 'Semua DAS' },
  { value: 'DAS1', label: 'DAS 1 · Batang Arau' },
  { value: 'DAS2', label: 'DAS 2 · Batang Kuranji' },
  { value: 'DAS3', label: 'DAS 3 · Batang Anai' },
];

export function DasButtonStrip({
  dasFilter,
  onDasChange,
  search,
  onSearchChange,
  stations,
  totalFiltered,
}) {
  const countByDas = (dasValue) => {
    if (dasValue === 'ALL') {
      return stations.length;
    }
    return stations.filter((st) => st.das_id === dasValue).length;
  };

  return (
    <section
      aria-label="Pilihan Wilayah DAS"
      className="bg-surface border border-border rounded-lg p-gutter-base flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-card text-primary">
            1. Pilih Wilayah DAS
          </h2>
          <p className="font-body text-body-sm text-muted">
            Menampilkan {totalFiltered} dari {stations.length} sensor terdaftar
          </p>
        </div>

        <div className="w-full sm:w-64">
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari kode atau nama sensor..."
            aria-label="Cari kode atau nama sensor"
            className="w-full h-9 px-gutter-sm rounded-sm border border-border bg-surface font-body text-body-sm text-primary focus:outline-none focus:border-secondary"
          />
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-gutter-sm"
        role="group"
        aria-label="Tombol Pilih DAS"
      >
        {DAS_BUTTONS.map((opt) => {
          const active = dasFilter === opt.value;
          const count = countByDas(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onDasChange(opt.value)}
              aria-pressed={active}
              className={`h-10 px-gutter-md rounded-sm border font-label text-label-md transition-colors duration-state-change ease-state-change inline-flex items-center gap-gutter-xs ${
                active
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface text-primary border-border hover:bg-canvas'
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-sm font-mono text-mono-code tabular-nums ${
                  active ? 'bg-secondary text-on-secondary' : 'bg-canvas text-muted'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
