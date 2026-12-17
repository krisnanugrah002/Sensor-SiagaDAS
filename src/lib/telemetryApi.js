import { API_BASE_URL } from '../config/env.js';

const BATCH_CHUNK_SIZE = 200;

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

async function fetchWithNetworkFlag(url, options) {
  try {
    return await fetch(url, options);
  } catch (networkErr) {
    const err = new Error('Koneksi ke server SiagaDAS terputus.');
    err.isNetworkError = true;
    err.cause = networkErr;
    throw err;
  }
}

export async function sendSingleTelemetry(station, readings, options = {}) {
  const recordedAt = options.recordedAt || new Date().toISOString();
  const requestBody = {
    station_code: station.station_code,
    recorded_at: recordedAt,
    rainfall_mm: readings.rainfall_mm,
    water_level_cm: readings.water_level_cm,
    battery_pct: readings.battery_pct,
    buffered: false,
    local_alarm_triggered: false,
  };

  let response;
  try {
    response = await fetchWithNetworkFlag(`${API_BASE_URL}/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${station.token}`,
      },
      body: JSON.stringify(requestBody),
    });
  } catch (err) {
    err.requestPayload = requestBody;
    throw err;
  }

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

export async function sendTelemetryBatch(station, pendingRecords) {
  const syncBatchIds = [];
  const localEdgeAlertsCreated = [];
  let totalRecords = 0;
  let insertedCount = 0;
  let duplicateCount = 0;
  let lastReceivedAt = null;
  let lastChunkRequest = null;
  let lastChunkResponse = null;

  for (let i = 0; i < pendingRecords.length; i += BATCH_CHUNK_SIZE) {
    const chunk = pendingRecords.slice(i, i + BATCH_CHUNK_SIZE);
    const requestBody = {
      station_code: station.station_code,
      records: chunk.map((item) => ({
        recorded_at: item.recorded_at,
        rainfall_mm: item.rainfall_mm,
        water_level_cm: item.water_level_cm,
        battery_pct: item.battery_pct,
        buffered: true,
        local_alarm_triggered: Boolean(item.local_alarm_triggered),
      })),
    };
    lastChunkRequest = requestBody;

    let response;
    try {
      response = await fetchWithNetworkFlag(`${API_BASE_URL}/telemetry/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${station.token}`,
        },
        body: JSON.stringify(requestBody),
      });
    } catch (err) {
      err.requestPayload = requestBody;
      throw err;
    }

    const payload = await parseJsonSafe(response);
    if (!response.ok) {
      const err = buildApiError(
        response.status,
        payload,
        'Gagal menyinkronkan antrean batch ke server SiagaDAS.'
      );
      err.requestPayload = requestBody;
      throw err;
    }

    lastChunkResponse = payload;
    syncBatchIds.push(payload.sync_batch_id);
    totalRecords += payload.total_records;
    insertedCount += payload.inserted_count;
    duplicateCount += payload.duplicate_count;
    localEdgeAlertsCreated.push(...(payload.local_edge_alerts_created || []));
    lastReceivedAt = payload.received_at;
  }

  return {
    status: 200,
    requestPayload: lastChunkRequest,
    responsePayload: lastChunkResponse,
    summary: {
      station_code: station.station_code,
      sync_batch_ids: syncBatchIds,
      sync_status: lastChunkResponse?.sync_status || 'COMPLETED',
      total_records: totalRecords,
      inserted_count: insertedCount,
      duplicate_count: duplicateCount,
      local_edge_alerts_created: localEdgeAlertsCreated,
      received_at: lastReceivedAt,
    },
  };
}

export async function fetchStationConfig(station) {
  const response = await fetchWithNetworkFlag(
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
