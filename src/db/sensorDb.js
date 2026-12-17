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
