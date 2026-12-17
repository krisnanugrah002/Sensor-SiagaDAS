export const STATUS_META = {
  NORMAL: {
    label: 'NORMAL',
    markerColor: '#2A9D8F',
    badgeClass: 'bg-secondary text-on-secondary',
  },
  WASPADA: {
    label: 'WASPADA',
    markerColor: '#E9C46A',
    badgeClass: 'bg-waspada text-on-waspada',
  },
  SIAGA: {
    label: 'SIAGA',
    markerColor: '#F4A261',
    badgeClass: 'bg-siaga text-on-siaga',
  },
  AWAS: {
    label: 'AWAS',
    markerColor: '#E76F51',
    badgeClass: 'bg-awas text-awas-foreground',
  },
  OFFLINE: {
    label: 'OFFLINE',
    markerColor: '#E76F51',
    badgeClass: 'bg-surface border border-awas text-awas-ink',
  },
  LOCAL_EDGE: {
    label: 'LOCAL_EDGE AKTIF',
    markerColor: '#E76F51',
    badgeClass: 'bg-awas text-awas-foreground',
  },
};

export function isLocalAwasExceeded(station, readings) {
  const t = station?.threshold_cache;
  if (!t || !readings) {
    return false;
  }
  const rain = Number(readings.rainfall_mm ?? 0);
  const water = Number(readings.water_level_cm ?? 0);
  return rain >= Number(t.awas_rain_mm) || water >= Number(t.awas_water_cm);
}

export function evaluateStationVisualStatus(station) {
  if (!station) {
    return 'NORMAL';
  }
  if (!station.is_online) {
    return station.local_alarm_active ? 'LOCAL_EDGE' : 'OFFLINE';
  }

  const t = station.threshold_cache;
  if (!t) {
    return 'NORMAL';
  }

  const rain = Number(station.last_rainfall_mm ?? 0);
  const water = Number(station.last_water_level_cm ?? 0);

  if (rain >= t.awas_rain_mm || water >= t.awas_water_cm) {
    return 'AWAS';
  }
  if (rain >= t.siaga_rain_mm || water >= t.siaga_water_cm) {
    return 'SIAGA';
  }
  if (rain >= t.waspada_rain_mm || water >= t.waspada_water_cm) {
    return 'WASPADA';
  }
  return 'NORMAL';
}

export function filterStations(stations, { dasFilter = 'ALL', zoneFilter = 'ALL', statusFilter = 'ALL', search = '' }) {
  const q = search.trim().toLowerCase();
  return stations.filter((st) => {
    if (dasFilter !== 'ALL' && st.das_id !== dasFilter) {
      return false;
    }
    if (zoneFilter !== 'ALL' && st.zone !== zoneFilter) {
      return false;
    }
    if (statusFilter === 'ONLINE' && !st.is_online) {
      return false;
    }
    if (statusFilter === 'OFFLINE' && st.is_online) {
      return false;
    }
    if (q) {
      const matchesCode = st.station_code.toLowerCase().includes(q);
      const matchesName = st.station_name.toLowerCase().includes(q);
      if (!matchesCode && !matchesName) {
        return false;
      }
    }
    return true;
  });
}
