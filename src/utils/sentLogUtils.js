export const MAX_SENT_LOGS = 50;

export function getHttpStatusBadgeMeta(httpStatus) {
  const code = Number(httpStatus);
  if (code >= 200 && code < 300) {
    return {
      label: String(code),
      badgeClass: 'bg-secondary text-on-secondary',
    };
  }
  if (code >= 400 && code < 500) {
    return {
      label: String(code),
      badgeClass: 'bg-siaga text-on-siaga',
    };
  }
  return {
    label: code === 0 || Number.isNaN(code) ? 'ERR' : String(code),
    badgeClass: 'bg-awas text-awas-foreground',
  };
}

export function filterSentLogs(logs, { stationFilter = 'ALL', statusFilter = 'ALL' } = {}) {
  return (logs || []).filter((item) => {
    if (stationFilter !== 'ALL' && item.station_code !== stationFilter) {
      return false;
    }

    const code = Number(item.http_status);
    if (statusFilter === '2XX') {
      return code >= 200 && code < 300;
    }
    if (statusFilter === 'ERR') {
      return code === 0 || code >= 400 || Number.isNaN(code);
    }
    if (statusFilter !== 'ALL') {
      return String(item.http_status) === String(statusFilter);
    }
    return true;
  });
}

export function extractDistinctHttpStatuses(logs) {
  const set = new Set();
  for (const item of logs || []) {
    if (item?.http_status !== undefined && item?.http_status !== null) {
      set.add(Number(item.http_status));
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function summarizeSentLog(log) {
  if (!log) {
    return '-';
  }
  const code = Number(log.http_status);
  const res = log.response_payload;
  const req = log.request_payload;

  if (code >= 200 && code < 300 && res) {
    if (log.endpoint === '/telemetry/batch') {
      return `Masuk: ${res.inserted_count ?? 0} · Duplikat: ${res.duplicate_count ?? 0} · Total: ${res.total_records ?? 0}`;
    }
    const levelPart = res.evaluated_level ? `Level: ${res.evaluated_level}` : 'Terkirim';
    const alertPart = res.alert_id
      ? ` · Alert #${res.alert_id}`
      : res.is_anomaly_flag
        ? ' · Anomali ditahan'
        : '';
    const rainPart =
      req && req.rainfall_mm !== undefined ? ` (Hujan ${req.rainfall_mm}mm, TMA ${req.water_level_cm}cm)` : '';
    return `${levelPart}${alertPart}${rainPart}`;
  }

  const errMsg = res?.error?.message || res?.detail;
  if (errMsg) {
    return String(errMsg);
  }
  return `Status HTTP ${log.http_status}`;
}

export function formatLogTimeWib(isoString) {
  if (!isoString) {
    return '-';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return `${new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(date)} WIB`;
}
