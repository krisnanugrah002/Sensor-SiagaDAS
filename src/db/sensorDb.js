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
