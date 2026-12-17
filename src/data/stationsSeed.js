import { buildDefaultDeviceToken } from '../config/env.js';

export const ZONE_DEFAULT_THRESHOLDS = {
  HULU: {
    waspada_rain_mm: 25,
    siaga_rain_mm: 40,
    awas_rain_mm: 55,
    waspada_water_cm: 130,
    siaga_water_cm: 190,
    awas_water_cm: 250,
  },
  TENGAH: {
    waspada_rain_mm: 25,
    siaga_rain_mm: 40,
    awas_rain_mm: 55,
    waspada_water_cm: 150,
    siaga_water_cm: 210,
    awas_water_cm: 280,
  },
  HILIR: {
    waspada_rain_mm: 25,
    siaga_rain_mm: 40,
    awas_rain_mm: 55,
    waspada_water_cm: 170,
    siaga_water_cm: 230,
    awas_water_cm: 300,
  },
};

const RAW_STATIONS = [
  // DAS1 — Batang Arau (14 Sensor)
  { station_code: 'DAS1-T01', das_id: 'DAS1', nagari_id: 'NGR-01', station_name: 'Hulu Indarung Lereng Timur', zone: 'HULU', lat: -0.9525, lng: 100.474 },
  { station_code: 'DAS1-T02', das_id: 'DAS1', nagari_id: 'NGR-01', station_name: 'Aliran Bukit Punggung Lading', zone: 'HULU', lat: -0.9548, lng: 100.4665 },
  { station_code: 'DAS1-T03', das_id: 'DAS1', nagari_id: 'NGR-01', station_name: 'Jembatan Utama Indarung', zone: 'HULU', lat: -0.9562, lng: 100.459 },
  { station_code: 'DAS1-T04', das_id: 'DAS1', nagari_id: 'NGR-02', station_name: 'Percabangan Anak Sungai Banda Buat', zone: 'HULU', lat: -0.9535, lng: 100.443 },
  { station_code: 'DAS1-T05', das_id: 'DAS1', nagari_id: 'NGR-02', station_name: 'Bendung Kecil Banda Buat', zone: 'HULU', lat: -0.955, lng: 100.436 },
  { station_code: 'DAS1-T06', das_id: 'DAS1', nagari_id: 'NGR-02', station_name: 'Simpang Hilir Banda Buat', zone: 'HULU', lat: -0.9578, lng: 100.4275 },
  { station_code: 'DAS1-T07', das_id: 'DAS1', nagari_id: 'NGR-03', station_name: 'Koridor Lubuk Begalung Timur', zone: 'TENGAH', lat: -0.9598, lng: 100.411 },
  { station_code: 'DAS1-T08', das_id: 'DAS1', nagari_id: 'NGR-03', station_name: 'Jembatan Lubuk Begalung Nan XX', zone: 'TENGAH', lat: -0.9615, lng: 100.4015 },
  { station_code: 'DAS1-T09', das_id: 'DAS1', nagari_id: 'NGR-04', station_name: 'Alur Anak Sungai Mata Air', zone: 'TENGAH', lat: -0.9735, lng: 100.382 },
  { station_code: 'DAS1-T10', das_id: 'DAS1', nagari_id: 'NGR-04', station_name: 'Jembatan Akses Mata Air', zone: 'TENGAH', lat: -0.9702, lng: 100.3755 },
  { station_code: 'DAS1-T11', das_id: 'DAS1', nagari_id: 'NGR-05', station_name: 'Muara Sungai Lubuk Tarok (Bukit Lantiak)', zone: 'HILIR', lat: -0.9645, lng: 100.3702 },
  { station_code: 'DAS1-T12', das_id: 'DAS1', nagari_id: 'NGR-05', station_name: 'Tepi Utara Seberang Palinggam', zone: 'HILIR', lat: -0.9632, lng: 100.3655 },
  { station_code: 'DAS1-T13', das_id: 'DAS1', nagari_id: 'NGR-06', station_name: 'Pantauan Sedimentasi Batang Arau', zone: 'HILIR', lat: -0.9638, lng: 100.3608 },
  { station_code: 'DAS1-T14', das_id: 'DAS1', nagari_id: 'NGR-06', station_name: 'Muara Padang / Kota Lama', zone: 'HILIR', lat: -0.9646, lng: 100.3545 },

  // DAS2 — Batang Kuranji (14 Sensor)
  { station_code: 'DAS2-T01', das_id: 'DAS2', nagari_id: 'NGR-07', station_name: 'Hulu Batu Busuk Atas', zone: 'HULU', lat: -0.8965, lng: 100.4685 },
  { station_code: 'DAS2-T02', das_id: 'DAS2', nagari_id: 'NGR-07', station_name: 'Checkdam Batu Busuk', zone: 'HULU', lat: -0.9022, lng: 100.4602 },
  { station_code: 'DAS2-T03', das_id: 'DAS2', nagari_id: 'NGR-07', station_name: 'Jembatan Lambung Bukit', zone: 'HULU', lat: -0.906, lng: 100.451 },
  { station_code: 'DAS2-T04', das_id: 'DAS2', nagari_id: 'NGR-08', station_name: 'Hulu Sungai Limau Manis', zone: 'HULU', lat: -0.9165, lng: 100.464 },
  { station_code: 'DAS2-T05', das_id: 'DAS2', nagari_id: 'NGR-08', station_name: 'Bendung Kampus Limau Manis', zone: 'HULU', lat: -0.9195, lng: 100.4545 },
  { station_code: 'DAS2-T06', das_id: 'DAS2', nagari_id: 'NGR-08', station_name: 'Pertemuan Aliran Pauh', zone: 'HULU', lat: -0.914, lng: 100.442 },
  { station_code: 'DAS2-T07', das_id: 'DAS2', nagari_id: 'NGR-09', station_name: 'Tepian Gunung Sarik Timur', zone: 'TENGAH', lat: -0.8992, lng: 100.422 },
  { station_code: 'DAS2-T08', das_id: 'DAS2', nagari_id: 'NGR-09', station_name: 'Jembatan Gunung Sarik', zone: 'TENGAH', lat: -0.9015, lng: 100.4125 },
  { station_code: 'DAS2-T09', das_id: 'DAS2', nagari_id: 'NGR-10', station_name: 'Pos Pantau Kuranji Tengah', zone: 'TENGAH', lat: -0.911, lng: 100.4025 },
  { station_code: 'DAS2-T10', das_id: 'DAS2', nagari_id: 'NGR-10', station_name: 'Jembatan Utama Kuranji', zone: 'TENGAH', lat: -0.9135, lng: 100.394 },
  { station_code: 'DAS2-T11', das_id: 'DAS2', nagari_id: 'NGR-11', station_name: 'Tanggul Siteba / Surau Gadang', zone: 'HILIR', lat: -0.896, lng: 100.376 },
  { station_code: 'DAS2-T12', das_id: 'DAS2', nagari_id: 'NGR-11', station_name: 'Percabangan Kanal Surau Gadang', zone: 'HILIR', lat: -0.8985, lng: 100.3685 },
  { station_code: 'DAS2-T13', das_id: 'DAS2', nagari_id: 'NGR-12', station_name: 'Jembatan Ulak Karang Timur', zone: 'HILIR', lat: -0.9095, lng: 100.3575 },
  { station_code: 'DAS2-T14', das_id: 'DAS2', nagari_id: 'NGR-12', station_name: 'Muara Ulak Karang Selatan', zone: 'HILIR', lat: -0.912, lng: 100.3502 },

  // DAS3 — Batang Anai (14 Sensor)
  { station_code: 'DAS3-T01', das_id: 'DAS3', nagari_id: 'NGR-13', station_name: 'Hulu Silaiang Bawah Atas', zone: 'HULU', lat: -0.4645, lng: 100.391 },
  { station_code: 'DAS3-T02', das_id: 'DAS3', nagari_id: 'NGR-13', station_name: 'Koridor Gerbang Padang Panjang', zone: 'HULU', lat: -0.4685, lng: 100.386 },
  { station_code: 'DAS3-T03', das_id: 'DAS3', nagari_id: 'NGR-13', station_name: 'Ngarai Masuk Lembah Anai', zone: 'HULU', lat: -0.4765, lng: 100.3705 },
  { station_code: 'DAS3-T04', das_id: 'DAS3', nagari_id: 'NGR-14', station_name: 'Lereng Singgalang Utara', zone: 'HULU', lat: -0.4395, lng: 100.356 },
  { station_code: 'DAS3-T05', das_id: 'DAS3', nagari_id: 'NGR-14', station_name: 'Aliran Anak Sungai Singgalang', zone: 'HULU', lat: -0.451, lng: 100.3515 },
  { station_code: 'DAS3-T06', das_id: 'DAS3', nagari_id: 'NGR-14', station_name: 'Pertemuan Lembah Singgalang', zone: 'HULU', lat: -0.463, lng: 100.348 },
  { station_code: 'DAS3-T07', das_id: 'DAS3', nagari_id: 'NGR-15', station_name: 'Pintu Keluar Lembah Anai (Guguak)', zone: 'TENGAH', lat: -0.491, lng: 100.3385 },
  { station_code: 'DAS3-T08', das_id: 'DAS3', nagari_id: 'NGR-15', station_name: 'Jembatan Lintas Guguak', zone: 'TENGAH', lat: -0.503, lng: 100.3305 },
  { station_code: 'DAS3-T09', das_id: 'DAS3', nagari_id: 'NGR-16', station_name: 'Pos Pantau Kayu Tanam', zone: 'TENGAH', lat: -0.537, lng: 100.317 },
  { station_code: 'DAS3-T10', das_id: 'DAS3', nagari_id: 'NGR-16', station_name: 'Tepian Hilir Kayu Tanam', zone: 'TENGAH', lat: -0.5535, lng: 100.311 },
  { station_code: 'DAS3-T11', das_id: 'DAS3', nagari_id: 'NGR-17', station_name: 'Jembatan Utama Lubuk Alung', zone: 'HILIR', lat: -0.674, lng: 100.289 },
  { station_code: 'DAS3-T12', das_id: 'DAS3', nagari_id: 'NGR-17', station_name: 'Tepian Barat Lubuk Alung', zone: 'HILIR', lat: -0.6925, lng: 100.2845 },
  { station_code: 'DAS3-T13', das_id: 'DAS3', nagari_id: 'NGR-18', station_name: 'Pos Pantau Kasang–Kataping', zone: 'HILIR', lat: -0.774, lng: 100.2785 },
  { station_code: 'DAS3-T14', das_id: 'DAS3', nagari_id: 'NGR-18', station_name: 'Muara Kataping (Pesisir BIM)', zone: 'HILIR', lat: -0.7905, lng: 100.2715 },
];

export function buildInitialStationsSeed() {
  return RAW_STATIONS.map((item) => {
    const thresholdCache = { ...ZONE_DEFAULT_THRESHOLDS[item.zone] };
    return {
      ...item,
      token: buildDefaultDeviceToken(item.station_code),
      is_online: true,
      auto_mode: false,
      interval_seconds: 10,
      last_rainfall_mm: 0,
      last_water_level_cm: 65,
      last_battery_pct: 95,
      local_alarm_active: false,
      flatline_locked: false,
      threshold_cache: thresholdCache,
      last_synced_at: null,
    };
  });
}
