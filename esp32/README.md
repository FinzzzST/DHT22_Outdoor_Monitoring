# Integrasi ESP32 ke Firebase (DHT22 Monitoring)

## Kontrak data

Dashboard membaca data pada path DHT22_Monitoring/readings/<epoch_ms> dengan field temperature dan humidity. Timestamp menggunakan milidetik Unix dari RTC DS3231.

## Konfigurasi dashboard lokal

1. Salin js/private-config.example.js menjadi js/private-config.js.
2. Isi Firebase Web Config, email admin, dan email viewer di file lokal.
3. Jangan unggah js/private-config.js ke GitHub.

## Konfigurasi firmware ESP32

Isi SSID dan password Wi-Fi pada firmware lokal:
- WIFI_SSID = "NAMA_WIFI_KAMU"
- WIFI_PASS = "PASSWORD_WIFI_KAMU"

Sesuaikan FIREBASE_HOST dengan alamat Realtime Database project.

## Firebase Rules

Sebelum menerbitkan esp32/firebase-rules.json melalui Firebase Console, ganti YOUR_ADMIN_EMAIL dengan email admin Firebase Auth yang benar.

Rules:
- Pengguna yang login dapat membaca data.
- ESP32 tanpa login dapat menambahkan data baru.
- Admin dapat mengubah atau menghapus data.
- Data hanya menerima temperature dan humidity berupa angka.

## Akun Firebase Auth

Buat akun viewer melalui Firebase Console -> Authentication -> Add user.
Isi email admin dan viewer pada js/private-config.js.

Username dashboard tetap:
- dafin: akun admin.
- DaboTeam: akun viewer.

Password akun dimasukkan saat login dan tidak disimpan di source code.

## Wiring

| Komponen | Pin ESP32 |
|---|---|
| DHT22 data | GPIO 4 |
| OLED SDA | GPIO 21 |
| OLED SCL | GPIO 22 |
| DS3231 SDA | GPIO 21 |
| DS3231 SCL | GPIO 22 |
| microSD CS | GPIO 5 |
| microSD SCK | GPIO 18 |
| microSD MISO | GPIO 19 |
| microSD MOSI | GPIO 23 |

OLED (0x3C) dan DS3231 (0x68) berbagi bus I2C.

## Upload

Board: ESP32 Dev Module. Library: DHT sensor library, Adafruit Unified Sensor, RTClib, Adafruit SSD1306, dan Adafruit GFX.

## Catatan keamanan

- setInsecure() melewati verifikasi sertifikat HTTPS; untuk produksi gunakan root CA.
- Rules saat ini mengizinkan perangkat tanpa autentikasi menambahkan data baru. Untuk produksi, gunakan akun Firebase Auth khusus perangkat.
- Firebase Web API Key bukan password. Pemisahan file ini membersihkan repository, tetapi key tetap dapat terlihat oleh browser ketika aplikasi web dijalankan.
