import { API_BASE_URL } from '../config/env.js';

async function parseJsonSafe(response) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function buildApiError(status, payload, fallbackMessage) {
  const message =
    payload?.error?.message ||
    payload?.detail ||
    fallbackMessage ||
    `Permintaan gagal dengan status HTTP ${status}.`;
  const err = new Error(message);
  err.status = status;
  err.code = payload?.error?.code || `HTTP_${status}`;
  err.responsePayload = payload;
  return err;
}

export async function sendSingleTelemetry(station, readings) {
  const requestBody = {
    station_code: station.station_code,
    recorded_at: new Date().toISOString(),
    rainfall_mm: readings.rainfall_mm,
    water_level_cm: readings.water_level_cm,
    battery_pct: readings.battery_pct,
    buffered: false,
    local_alarm_triggered: false,
  };

  const response = await fetch(`${API_BASE_URL}/telemetry`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${station.token}`,
    },
    body: JSON.stringify(requestBody),
  });

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    const err = buildApiError(
      response.status,
      payload,
      'Gagal mengirim telemetri ke server SiagaDAS.'
    );
    err.requestPayload = requestBody;
    throw err;
  }

  return {
    status: response.status,
    requestPayload: requestBody,
    responsePayload: payload,
  };
}

export async function fetchStationConfig(station) {
  const response = await fetch(
    `${API_BASE_URL}/sensors/${encodeURIComponent(station.station_code)}/config`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${station.token}`,
      },
    }
  );

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    throw buildApiError(
      response.status,
      payload,
      'Gagal mengambil konfigurasi stasiun dari server SiagaDAS.'
    );
  }

  return payload;
}
