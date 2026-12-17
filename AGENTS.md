# Aturan Kerja AI Agent — Repositori Sensor-SiagaDAS

> **WAJIB DIBACA DAN DIPATUHI.** Mengacu pada aturan induk di `SiagaDAS/agent-information-context/aturan_kerja_agent_siagadas.md`.

1. **Wajib `git pull` Sebelum Mulai Issue:**
   * Sebelum memulai pekerjaan pada *issue* apa pun, jalankan `git pull origin main` pada `Sensor-SiagaDAS` (dan `SiagaDAS` jika menguji integrasi backend) untuk mengambil *update* terbaru antar laptop.
2. **Dilarang Berasumsi & Wajib Konfirmasi:**
   * Seluruh logika, payload API (`recorded_at`, `station_code`, `rainfall_mm`, `water_level_cm`, `battery_pct`, `buffered`, `local_alarm_triggered`), dan batas validasi mengikuti `product_requirements_document_prd_web_simulator_sensor.md` serta `kontrak_integrasi_api_websocket_siagadas.md`.
   * Jika ada ambiguitas, berhenti dan konfirmasi ke pengguna sebelum menulis kode.
3. **Kepatuhan Desain UI (`#264653`, `#2A9D8F`, `#E9C46A`, `#F4A261`, `#EE8959`, `#E76F51`):**
   * Gunakan gaya *flat solid* tanpa gradien, *drop shadow*, *glassmorphism*, emoji, maupun animasi berkedip/glow, dengan seluruh label antarmuka berbahasa Indonesia.
4. **Verifikasi, Commit & Push:**
   * Verifikasi seluruh *Acceptance Criteria* dan pastikan `npm run build` sukses tanpa error.
   * Jangan pernah meng-commit `.env` atau *secret*.
   * Setelah terverifikasi, langsung `git add`, `git commit`, dan `git push` dengan format pesan `feat(SNS-XX): ...`.
