import { openDB } from 'idb';
import { buildInitialStationsSeed } from '../data/stationsSeed.js';

export const SENSOR_DB_NAME = 'siagadas_sensor_sim';
export const SENSOR_DB_VERSION = 1;
export const SENSOR_STORES = [
  'stations',
  'offline_queue',
  'sent_logs',
  'scenario_presets',
];

let dbPromise = null;

export function getSensorDb() {
  if (!dbPromise) {
    dbPromise = openDB(SENSOR_DB_NAME, SENSOR_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('stations')) {
          const stationStore = db.createObjectStore('stations', {
            keyPath: 'station_code',
          });
          stationStore.createIndex('by_das', 'das_id');
          stationStore.createIndex('by_zone', 'zone');
        }

        if (!db.objectStoreNames.contains('offline_queue')) {
          const queueStore = db.createObjectStore('offline_queue', {
            keyPath: 'local_id',
            autoIncrement: true,
          });
          queueStore.createIndex('by_station', 'station_code');
          queueStore.createIndex('by_sync_status', 'sync_status');
        }

        if (!db.objectStoreNames.contains('sent_logs')) {
          const logStore = db.createObjectStore('sent_logs', {
            keyPath: 'log_id',
            autoIncrement: true,
          });
          logStore.createIndex('by_station', 'station_code');
          logStore.createIndex('by_created_at', 'created_at');
        }

        if (!db.objectStoreNames.contains('scenario_presets')) {
          db.createObjectStore('scenario_presets', {
            keyPath: 'preset_id',
          });
        }
      },
    });
  }
  return dbPromise;
}

export async function initAndSeedSensorDb() {
  const db = await getSensorDb();
  const seedStations = buildInitialStationsSeed();

  const tx = db.transaction('stations', 'readwrite');
  const store = tx.objectStore('stations');
  for (const station of seedStations) {
    const existing = await store.get(station.station_code);
    if (!existing) {
      await store.put(station);
    }
  }
  await tx.done;

  const allStations = await db.getAll('stations');
  const queueItems = await db.getAll('offline_queue');
  const sentLogs = await db.getAll('sent_logs');

  return {
    dbName: SENSOR_DB_NAME,
    stores: Array.from(db.objectStoreNames),
    stations: allStations.sort((a, b) => a.station_code.localeCompare(b.station_code)),
    offlineQueueCount: queueItems.length,
    sentLogsCount: sentLogs.length,
  };
}

export async function getAllStations() {
  const db = await getSensorDb();
  const list = await db.getAll('stations');
  return list.sort((a, b) => a.station_code.localeCompare(b.station_code));
}

export async function updateStation(stationCode, patch) {
  const db = await getSensorDb();
  const current = await db.get('stations', stationCode);
  if (!current) {
    return null;
  }
  const updated = { ...current, ...patch };
  await db.put('stations', updated);
  return updated;
}

export async function updateStationsBulk(patchesByCode) {
  const entries = Object.entries(patchesByCode || {});
  if (entries.length === 0) {
    return [];
  }
  const db = await getSensorDb();
  const tx = db.transaction('stations', 'readwrite');
  const store = tx.objectStore('stations');
  const updatedList = [];

  for (const [stationCode, patch] of entries) {
    const current = await store.get(stationCode);
    if (current) {
      const updated = { ...current, ...patch };
      await store.put(updated);
      updatedList.push(updated);
    }
  }

  await tx.done;
  return updatedList;
}

export async function resetStationsToSeed() {
  const db = await getSensorDb();
  const seedStations = buildInitialStationsSeed();
  const tx = db.transaction('stations', 'readwrite');
  const store = tx.objectStore('stations');
  for (const station of seedStations) {
    await store.put(station);
  }
  await tx.done;
  return getAllStations();
}

export async function appendSentLog(logEntry, maxEntries = 50) {
  const db = await getSensorDb();
  const entry = {
    ...logEntry,
    created_at: logEntry.created_at || new Date().toISOString(),
  };
  await db.add('sent_logs', entry);

  const allLogs = await db.getAll('sent_logs');
  if (allLogs.length > maxEntries) {
    const sorted = [...allLogs].sort((a, b) => a.log_id - b.log_id);
    const excess = sorted.slice(0, allLogs.length - maxEntries);
    const tx = db.transaction('sent_logs', 'readwrite');
    const store = tx.objectStore('sent_logs');
    for (const oldLog of excess) {
      await store.delete(oldLog.log_id);
    }
    await tx.done;
  }

  return entry;
}

export async function getLatestSentLogs(limit = 50) {
  const db = await getSensorDb();
  const allLogs = await db.getAll('sent_logs');
  return allLogs.sort((a, b) => b.log_id - a.log_id).slice(0, limit);
}

export async function clearSentLogs() {
  const db = await getSensorDb();
  await db.clear('sent_logs');
}

export async function enqueueOfflineRecord({
  station_code,
  recorded_at,
  rainfall_mm,
  water_level_cm,
  battery_pct,
  buffered = true,
  local_alarm_triggered = false,
}) {
  const db = await getSensorDb();
  const record = {
    station_code,
    recorded_at: recorded_at || new Date().toISOString(),
    rainfall_mm,
    water_level_cm,
    battery_pct,
    buffered,
    local_alarm_triggered,
    sync_status: 'PENDING',
  };
  const local_id = await db.add('offline_queue', record);
  return { ...record, local_id };
}

export async function getPendingOfflineRecords(stationCode = null) {
  const db = await getSensorDb();
  const all = stationCode
    ? await db.getAllFromIndex('offline_queue', 'by_station', stationCode)
    : await db.getAll('offline_queue');
  return all
    .filter((item) => item.sync_status === 'PENDING' || item.sync_status === 'FAILED')
    .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());
}

export async function getOfflineQueueSummary() {
  const db = await getSensorDb();
  const all = await db.getAll('offline_queue');
  const pendingByStation = {};
  let totalPending = 0;
  let totalSynced = 0;

  for (const item of all) {
    if (item.sync_status === 'PENDING' || item.sync_status === 'FAILED') {
      totalPending += 1;
      pendingByStation[item.station_code] = (pendingByStation[item.station_code] || 0) + 1;
    } else if (item.sync_status === 'SYNCED') {
      totalSynced += 1;
    }
  }

  return { pendingByStation, totalPending, totalSynced };
}

export async function markOfflineRecordsStatus(localIds, syncStatus) {
  if (!localIds || localIds.length === 0) {
    return;
  }
  const db = await getSensorDb();
  const tx = db.transaction('offline_queue', 'readwrite');
  const store = tx.objectStore('offline_queue');
  for (const localId of localIds) {
    const row = await store.get(localId);
    if (row) {
      await store.put({ ...row, sync_status: syncStatus });
    }
  }
  await tx.done;
}
