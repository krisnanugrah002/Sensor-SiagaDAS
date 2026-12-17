# Product Requirements Document (PRD) — Web Simulator Sensor (SiagaDAS)

| Atribut Dokumen | Keterangan |
| :--- | :--- |
| **Nama Produk** | Web Simulator Sensor SiagaDAS |
| **Repositori Utama** | `https://github.com/krisnanugrah002/Sensor-SiagaDAS.git` |
| **Peran dalam Ekosistem** | Repositori *Upstream* — Pengganti 42 node sensor fisik (curah hujan, tinggi muka air, & baterai) |
| **Tech Stack Utama** | **Frontend:** React JS (Vite) · **Peta:** Leaflet + OpenStreetMap · **Local DB:** IndexedDB (`idb`) · **Komunikasi:** REST API (`fetch` / `axios`) |
| **Target Integrasi** | `POST /api/v1/telemetry` & `POST /api/v1/telemetry/batch` (Backend FastAPI SiagaDAS) |
| **Versi / Konteks** | v1.0 — Proyek Mata Kuliah (Simulasi Perangkat IoT Lapangan) |
| **Dokumen Terkait** | `prd_siagadas.md`, `prd_sirene.md`, `api_contract_siagadas.md`, `database_schema_siagadas.md`, `AGENTS.md` |

## 1. Ringkasan Produk & Latar Belakang

**Web Simulator Sensor** adalah aplikasi web independen yang menggantikan **42 node sensor fisik** yang tersebar di 3 Daerah Aliran Sungai (DAS) dan 18 nagari. Aplikasi ini berperan sebagai pengirim data telemetri utama (*upstream*) ke **SiagaDAS** melalui REST API dengan Bearer token unik per stasiun (`t_device_token`), tanpa akses langsung ke basis data PostgreSQL.

Untuk keperluan demonstrasi, pengujian validasi silang multi-sensor, serta uji ketahanan jaringan *offline-first* (ADR-01), aplikasi ini menyediakan:

1. **Peta Interaktif OpenStreetMap (Leaflet):** Menampilkan sebaran 42 titik pantau (`HULU`, `TENGAH`, `HILIR`) lengkap dengan warna status terbaru dan mode **Offline / Online** masing-masing titik.
2. **Pengiriman Manual & Otomatis:** Mengirim telemetri per titik secara manual maupun berkala (default **10 detik**, dapat diatur ulang oleh penguji).
3. **Skenario Uji & Injeksi Anomali:** Menjalankan preset skenario (misalnya banjir bandang multi-sensor di `DAS 1`, lonjakan palsu 1 sensor saja, *flatline* berulang, baterai lemah) untuk menguji logika deteksi SiagaDAS.
4. **Simulasi Putus Koneksi & `LOCAL_EDGE`:** Saat sebuah titik diubah ke mode **OFFLINE**, data tetap direkam ke antrean lokal **`IndexedDB`** (`buffered = true`). Jika bacaan melewati ambang `AWAS` saat offline, simulator langsung memicu **alarm lokal *edge*** (`local_alarm_triggered = true`), dan seluruh antrean dikirim ulang secara *batch* ketika koneksi kembali **ONLINE**.

## 2. Tujuan & Prinsip Desain Utama

1. **Zero Data Loss saat Offline (NFR-01):** Seluruh rekaman yang dibuat selama simulasi offline wajib tersimpan aman di IndexedDB dan tersinkronisasi 100% via `POST /api/v1/telemetry/batch` saat online kembali (termasuk deduplikasi `UNIQUE (station_code, recorded_at)`).
2. **Kepatuhan Penuh pada Kontrak API:** Seluruh *payload* wajib menggunakan `station_code`, `recorded_at` (ISO 8601 UTC), `rainfall_mm`, `water_level_cm` (bukan meter di *payload*), `battery_pct`, `buffered`, dan `local_alarm_triggered`.
3. **Kemudahan Demo Multi-Sensor:** Penguji dapat memilih beberapa titik sekaligus (misalnya 3 dari 4 sensor di `Nagari 05`) dan menaikkan nilai hujan serta tinggi muka air dalam satu klik untuk membuktikan validasi silang SiagaDAS.

## 3. Arsitektur & Tech Stack

* **Frontend Framework:** React JS + Vite.
* **Styling:** Tailwind CSS (*flat solid*, tanpa gradien/shadow/efek glow/pulse, mengikuti palet `#264653`, `#2A9D8F`, `#E9C46A`, `#F4A261`, `#EE8959`, `#E76F51`).
* **Peta Spasial:** `Leaflet` + `react-leaflet` (tile server OpenStreetMap).
* **Penyimpanan Lokal (`IndexedDB` — `siagadas_sensor_sim`):**
  * Store **`stations`**: daftar 42 konfigurasi titik pantau (`station_code`, `token`, `zone`, `lat`, `lng`, `is_online`, `last_rainfall_mm`, `last_water_level_cm`, `last_battery_pct`, `local_alarm_active`, ambang `AWAS` lokal untuk simulasi *edge*).
  * Store **`offline_queue`**: antrean telemetri tertunda (`station_code`, `recorded_at`, `rainfall_mm`, `water_level_cm`, `battery_pct`, `buffered: true`, `local_alarm_triggered`, `sync_status`).
  * Store **`sent_logs`**: ringkasan 50 riwayat pengiriman terakhir untuk inspeksi langsung di UI (bukan *infinite append*).

## 4. Aktor Pengguna

| Kode | Aktor | Peran pada Web Simulator Sensor |
| :--- | :--- | :--- |
| **A8** | Penguji / Operator Simulator | Memilih titik di peta/tabel, mengatur nilai sensor, menjalankan mode otomatis/skenario, mematikan/menyalakan toggle Online/Offline, dan memicu sinkronisasi *batch*. |
| **A2** | Pengelola Sensor *(Opsional Demo)* | Memvalidasi perilaku *flatline*, baterai rendah, dan pemulihan *offline log* pada dashboard SiagaDAS. |

## 5. Spesifikasi Fitur & Sub-Fitur (SN1 – SN6)

### SN1 — Peta & Daftar 42 Titik Pantau (`Prioritas: Must`)

* **SN1.1 Peta OSM Interaktif:** Menampilkan seluruh 42 titik pantau dengan penanda warna solid berdasarkan status koneksi dan level bacaan terakhir (`NORMAL`, `WASPADA`, `SIAGA`, `AWAS`, `OFFLINE`, `LOCAL_EDGE`).
* **SN1.2 Daftar Stasiun & Filter:** Filter berdasarkan `DAS` (`DAS 1`, `DAS 2`, `DAS 3`), `Zona` (`HULU`, `TENGAH`, `HILIR`), dan status (`ONLINE`/`OFFLINE`).
* **SN1.3 Konfigurasi Token Perangkat:** Menyimpan atau mengedit Bearer token (`t_device_token`) per `station_code` untuk autentikasi API ingest SiagaDAS.

### SN2 — Pengiriman Telemetri Manual & Otomatis (`Prioritas: Must`)

* **SN2.1 Form Kontrol Titik Terpilih:** Input `rainfall_mm` ($\ge 0$), `water_level_cm` ($\ge 0$), dengan toggle tampilan satuan **`cm | m`** di UI (nilai yang dikirim ke backend tetap `water_level_cm`), serta `battery_pct` (`0–100`).
* **SN2.2 Kirim Manual:** Tombol **"Kirim Telemetri Sekarang"** mengirim satu paket ke `POST /api/v1/telemetry` (atau masuk `offline_queue` jika stasiun sedang offline).
* **SN2.3 Mode Otomatis (Interval Dapat Diatur):** Toggle **Auto-Send** dengan interval default **10 detik** (opsi: `5s`, `10s`, `30s`, `60s`) untuk menyimulasikan fluktuasi normal pada titik aktif.

### SN3 — Skenario Multi-Sensor & Injeksi Anomali (`Prioritas: Must`)

* **SN3.1 Preset Skenario Multi-Sensor:** Tombol cepat untuk menaikkan nilai **3–4 sensor sekaligus** di satu nagari/DAS (misalnya `Banjir Bandang DAS 1`, `Waspada Hujan Ringan`, `Normalisasi Semua Titik`).
* **SN3.2 Injeksi Anomali Tunggal:** Menaikkan 1 sensor saja melewati ambang `SIAGA`/`AWAS` untuk membuktikan bahwa validasi silang SiagaDAS menahan alarm massal (`is_anomaly_flag = true`).
* **SN3.3 Injeksi *Flatline*:** Mengunci nilai curah hujan & TMA agar identik berulang pada pengiriman otomatis berturut-turut untuk memicu deteksi `FLATLINE` di SiagaDAS.
* **SN3.4 Injeksi Baterai Lemah:** Menurunkan `battery_pct` ke nilai kritis (misal `12%`).

### SN4 — Simulasi Offline, Buffer Lokal & Sinkronisasi Batch (`Prioritas: Must`)

* **SN4.1 Toggle Online/Offline per Titik & Global:** Penguji dapat memutus koneksi 1 titik tertentu maupun seluruh titik dalam satu DAS.
* **SN4.2 Antrean Lokal (`offline_queue`):** Saat `is_online = false`, setiap pengiriman manual maupun otomatis disimpan di IndexedDB dengan `buffered = true` tanpa gagal diam-diam.
* **SN4.3 Sinkronisasi Batch Otomatis & Manual:** Saat titik kembali `ONLINE`, aplikasi mengirim seluruh antrean titik tersebut ke `POST /api/v1/telemetry/batch` (maksimal chunk yang aman per request). Tersedia juga tombol **"Sinkronkan Antrean Sekarang"**.
* **SN4.4 Tampilan Hasil Sinkronisasi:** Menampilkan ringkasan `total_records`, `inserted_count`, dan `duplicate_count` yang dikembalikan server.

### SN5 — Pemicuan Alarm Lokal *Edge* (`LOCAL_EDGE`) (`Prioritas: Must`)

* **SN5.1 Deteksi Ambang Lokal saat Offline:** Jika titik sedang `OFFLINE` dan nilai hujan/TMA yang direkam melewati ambang `AWAS` lokal, simulator menandai `local_alarm_triggered = true` pada record di `offline_queue`.
* **SN5.2 Indikator Visual `LOCAL_EDGE`:** *Tile*/marker titik di peta menampilkan badge solid `#E76F51` **`LOCAL_EDGE AKTIF`** (tanpa efek berkedip/glow) hingga koneksi kembali online dan data tersinkronisasi ke SiagaDAS.

### SN6 — Log Pengiriman Terbatas & Inspeksi Payload (`Prioritas: Should`)

* **SN6.1 Live Feed Terbatas:** Menampilkan maksimal **20–50 log pengiriman terakhir** (bukan *append* tanpa batas) dengan filter `station_code`, status HTTP, dan tombol **Pause/Resume**.
* **SN6.2 Inspeksi JSON Payload:** Klik salah satu log untuk melihat *request payload* dan *response JSON* persis yang ditukar dengan backend FastAPI.

## 6. Kepatuhan Kontrak API

Mengacu penuh pada `api_contract_siagadas.md`:

* `POST /api/v1/telemetry` — Pengiriman tunggal dengan Header `Authorization: Bearer <device_token>`.
* `POST /api/v1/telemetry/batch` — Sinkronisasi antrean *buffered* dengan Header `Authorization: Bearer <device_token>`.
* Format `recorded_at` wajib **ISO 8601 UTC** (contoh: `2026-12-17T07:30:00Z`).
* Nilai tinggi muka air di payload API wajib dalam **`water_level_cm`** (integer/float $\ge 0$).

## 7. Kebutuhan Nonfungsional (NFR)

1. **Performa Browser:** UI tetap ringan walau 42 titik aktif di mode otomatis (log di layar dibatasi maksimal 50 baris terbaru).
2. **Ketahanan Refresh:** State `is_online`, token perangkat, dan seluruh isi `offline_queue` bertahan setelah halaman di-*refresh* melalui IndexedDB.
3. **Kejelasan Status:** Setiap error HTTP (`401`, `400`, `429`, `500`) ditampilkan secara jelas dengan pesan dari `error.message` backend.

## 8. Batasan & Di Luar Lingkup

1. Tidak menggunakan perangkat keras IoT fisik (ESP32, sensor ultrasonik, *tipping bucket*, aki, panel surya).
2. Tidak memiliki backend maupun database server sendiri.
3. Tidak mengelola autentikasi pengguna RBAC maupun pemetaan jalur evakuasi warga.

## 9. Panduan Referensi UI (`ui-reference/`)

Sebelum membangun atau mengubah antarmuka, AI Agent **wajib memeriksa folder `ui-reference/`** pada repositori ini dan mematuhi standar visual berikut:

* **Palet Warna Flat Solid:** `#264653` (header/sidebar/teks utama), `#2A9D8F` (`ONLINE`/`NORMAL`/tombol kirim), `#E9C46A` (`WASPADA`, teks `#264653`), `#F4A261` (`SIAGA`/`BUFFERED`, teks `#264653`), `#EE8959` (aksen sekunder), `#E76F51` (`AWAS`/`OFFLINE`/`LOCAL_EDGE`, teks `#FFFFFF`).
* **Netral:** Kanvas `#F4F6F7`, kartu `#FFFFFF`, border `1px solid #D8DFE2`.
* **Larangan:** Tanpa gradien, *drop shadow*, *glassmorphism*, emoji, maupun animasi berkedip/bercahaya.
* **Bahasa UI:** Seluruh label, tombol, dan status wajib menggunakan **Bahasa Indonesia**.

## 10. Backlog Tugas Agent (Format Issue S/M & Acceptance Criteria)

> **Aturan Pengerjaan:** Patuhi seluruh aturan pada `AGENTS.md` — dilarang berasumsi, patuh pada kontrak `api_contract_siagadas.md`, cek `ui-reference/`, verifikasi seluruh *Acceptance Criteria*, lalu langsung *commit* dan *push* ke GitHub.

| ID | Judul Issue | Ukuran | Acceptance Criteria |
| :--- | :--- | :---: | :--- |
| **SNS-01** | Setup Vite React, Tailwind, Leaflet & Env Config | **S** | • Proyek berjalan lancar dengan `.env.example` (`VITE_API_BASE_URL`).<br>• Build produksi (`npm run build`) sukses tanpa error. |
| **SNS-02** | Setup IndexedDB (`siagadas_sensor_sim`) & Seed 42 Titik | **S** | • Store `stations`, `offline_queue`, dan `sent_logs` terbentuk otomatis.<br>• 42 titik pantau awal (`DAS1-T01` s.d. `DAS3-T14`) terisi dengan koordinat valid, `is_online = true`, dan token placeholder yang dapat diedit. |
| **SNS-03** | Peta Interaktif OSM & Daftar Filter Stasiun | **M** | • Peta Leaflet menampilkan 42 marker dengan warna *flat solid* sesuai status.<br>• Filter `DAS`, `Zona`, dan `Online/Offline` berfungsi.<br>• Klik marker atau baris tabel memilih stasiun aktif di panel kontrol. |
| **SNS-04** | Panel Kontrol Telemetri & Pengiriman Tunggal | **M** | • Mendukung input `rainfall_mm`, `water_level_cm` (toggle tampilan `cm`/`m`), dan `battery_pct`.<br>• Validasi sisi klien menolak nilai negatif dan baterai di luar `0–100`.<br>• Mengirim `POST /api/v1/telemetry` dengan Bearer token stasiun terpilih. |
| **SNS-05** | Mode Auto-Send (Default 10 Detik) | **S** | • Toggle Auto-Send dengan pilihan interval `5s`, `10s`, `30s`, `60s`.<br>• Mengirim telemetri otomatis hanya untuk titik yang dicentang/dipilih dan otomatis berhenti saat toggle dimatikan. |
| **SNS-06** | Toggle Offline, `offline_queue` & Sync Batch | **M** | • Saat `is_online = false`, data masuk ke `offline_queue` dengan `buffered = true` dan tetap bertahan setelah *refresh*.<br>• Saat kembali `is_online = true`, antrean dikirim ke `POST /api/v1/telemetry/batch` dan menampilkan `inserted_count` / `duplicate_count`. |
| **SNS-07** | Deteksi & Indikator `LOCAL_EDGE` saat Offline | **S** | • Jika titik offline dan bacaan melewati ambang `AWAS` lokal, record diberi `local_alarm_triggered = true`.<br>• Marker & panel menampilkan badge `#E76F51` `LOCAL_EDGE AKTIF`. |
| **SNS-08** | Preset Skenario Multi-Sensor & Injeksi Anomali | **M** | • Tersedia tombol preset: `Banjir Multi-Sensor DAS 1`, `Lonjakan Tunggal (Anomali)`, `Flatline`, `Baterai Lemah`, dan `Reset Normal`.<br>• Pengiriman batch multi-sensor berhasil memicu antrean validasi di SiagaDAS. |
| **SNS-09** | Live Feed Log Terbatas (Maks 50 Baris) & Inspector JSON | **S** | • Tabel riwayat menampilkan maksimal 50 log terbaru (tanpa *append* tak terbatas).<br>• Tombol `Pause/Resume` dan modal inspeksi JSON request/response berfungsi. |