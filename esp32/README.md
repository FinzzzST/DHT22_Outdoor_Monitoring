# Integrasi ESP32 ke Firebase (DHT22 Monitoring)

Folder ini berisi firmware ESP32 dan aturan database yang **nyambung** dengan
dashboard di root repo ini.

## Kontrak data (jangan diubah)
Dashboard membaca:
```
DHT22_Monitoring/readings/<epoch_ms> = { "temperature": <number>, "humidity": <number> }
```
- `epoch_ms` = waktu dalam **milidetik** (angka digit, 13 digit).
- Dihasilkan dari RTC DS3231 (`unixtime * 1000`).

## Langkah pakai

### 1. Isi konfigurasi di `dht22_firebase/dht22_firebase.ino`
```cpp
const char* WIFI_SSID = "NAMA_WIFI_KAMU";
const char* WIFI_PASS = "PASSWORD_WIFI_KAMU";
const char* FIREBASE_HOST = "dht22-monitoring-5f07c-default-rtdb.asia-southeast1.firebasedatabase.app";
```
`FIREBASE_HOST` diambil dari `databaseURL` di `js/firebase.js` (tanpa `https://`). Firebase Web API Key pada konfigurasi frontend bukan password; pembatasan akses tetap wajib dilakukan melalui Firebase Authentication, Realtime Database Rules, dan pembatasan API key di Google Cloud.

### 2. Pasang Firebase Rules
1. Buka Firebase Console -> Realtime Database -> tab **Rules**.
2. Tempel isi `firebase-rules.json`, lalu **Publish**.

Penjelasan rules:
- `readings .read = auth != null` -> dashboard (setelah login) bisa baca.
- `$reading .write = !data.exists() || (auth != null && auth.uid == 'UID_ADMIN_DI_FIREBASE')`
  - **ESP32** (tanpa login) tetap boleh **menambah** data baru. Ini kompatibel dengan firmware saat ini, tetapi berarti endpoint masih dapat menerima penambahan data dari pihak lain.
  - **Admin/pengembang** dengan UID yang ditetapkan pada Firebase Rules boleh menghapus & mengubah data lama.
  - **Viewer** (login biasa) **TIDAK bisa** hapus/ubah data lama.
- `.validate` -> hanya menerima `temperature` & `humidity` berupa angka.

### 2b. Akun Firebase Auth (admin vs viewer)
- Buat akun admin dan viewer melalui Firebase Console -> Authentication -> Add user.
- Login dashboard menggunakan **email dan password Firebase Auth** masing-masing.
- Hak hapus data ditentukan oleh UID admin pada Firebase Rules dan pemeriksaan antarmuka dashboard. Akun viewer tetap read-only.

### 3. Wiring
| Komponen | Pin ESP32 |
|---|---|
| DHT22 data | GPIO 4 (pull-up 10k ke 3.3V) |
| OLED SDA | GPIO 21 |
| OLED SCL | GPIO 22 |
| DS3231 SDA | GPIO 21 |
| DS3231 SCL | GPIO 22 |
| microSD CS | GPIO 5 |
| microSD SCK | GPIO 18 |
| microSD MISO | GPIO 19 |
| microSD MOSI | GPIO 23 |

OLED (0x3C) & DS3231 (0x68) berbagi bus I2C yang sama.

### 4. Upload
- Board: **ESP32 Dev Module**
- Library: `DHT sensor library` + `Adafruit Unified Sensor`, `RTClib`,
  `Adafruit SSD1306`, `Adafruit GFX`.
- Upload, buka Serial Monitor (115200 baud).

## Tes cepat tanpa ESP32 (PowerShell)
Ganti `<epoch_ms>` dengan angka (mis. `1765450000000`):
```powershell
curl -X PUT "https://dht22-monitoring-5f07c-default-rtdb.asia-southeast1.firebasedatabase.app/DHT22_Monitoring/readings/1765450000000.json" `
  -H "Content-Type: application/json" `
  -d '{\"temperature\":29.5,\"humidity\":65.0}'
```
Kalau berhasil, data langsung muncul di dashboard setelah refresh (<=30 detik).

## Catatan keamanan
- `setInsecure()` pada HTTPS melewati verifikasi sertifikat. Cukup untuk tugas,
  tapi untuk produksi pakai root CA Google.
- Siapa pun yang tahu URL database bisa **menambah** data (tidak bisa hapus/ubah).
  Untuk produksi, buat akun Firebase Auth khusus perangkat dan pakai token.
