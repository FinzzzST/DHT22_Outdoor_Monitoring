# DHT22 Outdoor Monitoring Dashboard

Dashboard pemantauan suhu dan kelembapan luar ruangan menggunakan ESP32,
DHT22, RTC DS3231, OLED, microSD, dan Firebase Realtime Database.

## Konfigurasi lokal

1. Salin js/private-config.example.js menjadi js/private-config.js.
2. Isi Firebase Web Config, email admin, dan email viewer di file lokal.
3. Jangan commit atau unggah js/private-config.js; file tersebut sudah masuk
   ke .gitignore.

File contoh berisi placeholder dan perlu diisi sebelum dashboard dijalankan.
