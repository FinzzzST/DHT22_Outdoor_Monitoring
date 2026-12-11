/* =====================================================================
   DHT22 OUTDOOR MONITORING - ESP32 -> Firebase Realtime Database
   ---------------------------------------------------------------------
   Komponen : ESP32, DHT22, microSD, RTC DS3231, OLED SSD1306
   Fungsi   : baca suhu/kelembapan -> tampil di OLED -> log ke microSD
              -> kirim ke Firebase RTDB (REST API) untuk dashboard.

   Format data yang ditulis (HARUS sama dengan dashboard):
     DHT22_Monitoring/readings/<epoch_ms> = { temperature, humidity }

   Board    : ESP32 Dev Module
   Library  : DHT sensor library (Adafruit) + Adafruit Unified Sensor
              RTClib (Adafruit)
              Adafruit SSD1306 + Adafruit GFX
              SD, SPI, Wire, WiFi, HTTPClient, WiFiClientSecure (bawaan)
   ===================================================================== */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>
#include <RTClib.h>
#include <SD.h>
#include <SPI.h>
#include <time.h>

/* ============================ KONFIGURASI ============================ */

// --- 1. GANTI dengan WiFi kamu ---
const char* WIFI_SSID = "NAMA_WIFI_KAMU";
const char* WIFI_PASS = "PASSWORD_WIFI_KAMU";

// --- 2. URL Firebase Realtime Database (TANPA https:// dan TANPA / di akhir) ---
//     Ambil dari firebase.js: databaseURL
const char* FIREBASE_HOST =
    "dht22-monitoring-5f07c-default-rtdb.asia-southeast1.firebasedatabase.app";

// --- 3. Path database (harus sama dengan dashboard) ---
const char* DB_PATH = "/DHT22_Monitoring/readings";

// --- 4. Interval kirim data (milidetik). Dashboard refresh tiap 30 detik ---
const unsigned long UPLOAD_INTERVAL_MS = 15000;

// --- 5. Pin ---
#define DHTPIN      4
#define DHTTYPE     DHT22
#define I2C_SDA     21
#define I2C_SCL     22
#define SD_CS       5
#define SD_SCK      18
#define SD_MISO     19
#define SD_MOSI     23
#define SCREEN_W    128
#define SCREEN_H    64
#define OLED_ADDR   0x3C

/* ============================ OBJEK GLOBAL ============================ */

Adafruit_SSD1306 display(SCREEN_W, SCREEN_H, &Wire, -1);
DHT dht(DHTPIN, DHTTYPE);
RTC_DS3231 rtc;

bool sdReady = false;
bool rtcReady = false;
bool oledReady = false;

unsigned long lastUpload = 0;
unsigned long lastRead = 0;
String lastStatus = "Booting...";

/* ============================ OLED HELPER ============================ */

void showStatus(const String& line1,
                const String& line2 = "",
                const String& line3 = "",
                const String& line4 = "",
                const String& line5 = "") {
    if (!oledReady) return;

    display.clearDisplay();
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(0, 0);
    display.println("DHT22 Monitoring");
    display.drawLine(0, 10, SCREEN_W, 10, SSD1306_WHITE);

    display.setCursor(0, 15);  display.println(line1);
    display.setCursor(0, 27);  display.println(line2);
    display.setCursor(0, 39);  display.println(line3);
    display.setCursor(0, 51);  display.println(line4);
    display.setCursor(0, 63);  display.println(line5);

    display.display();
}

/* ============================ WIFI ============================ */

void connectWiFi() {
    if (WiFi.status() == WL_CONNECTED) return;

    Serial.printf("[WiFi] Menghubungkan ke %s", WIFI_SSID);
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASS);

    unsigned long start = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
        delay(500);
        Serial.print(".");
    }
    Serial.println();

    if (WiFi.status() == WL_CONNECTED) {
        Serial.print("[WiFi] Terhubung. IP: ");
        Serial.println(WiFi.localIP());
    } else {
        Serial.println("[WiFi] GAGAL terhubung.");
    }
}

/* ============================ NTP -> RTC ============================ */

// Sinkronkan jam RTC DS3231 dari internet (sekali saat boot).
void syncRtcFromNtp() {
    if (WiFi.status() != WL_CONNECTED) return;

    Serial.println("[NTP] Sinkronisasi waktu...");
    configTime(0, 0, "pool.ntp.org", "time.nist.gov");  // 0,0 = UTC

    time_t nowEpoch = 0;
    for (int i = 0; i < 20; i++) {
        time(&nowEpoch);
        if (nowEpoch > 1700000000) break;  // > Nov 2023, berarti valid
        delay(500);
    }

    if (nowEpoch > 1700000000) {
        rtc.adjust(DateTime((uint32_t)nowEpoch));
        Serial.print("[NTP] RTC diset ke: ");
        Serial.println(rtc.now().timestamp());
    } else {
        Serial.println("[NTP] Gagal ambil waktu, pakai jam RTC yang ada.");
    }
}

/* ============================ SENSOR ============================ */

bool readSensor(float& temperature, float& humidity) {
    humidity = dht.readHumidity();
    temperature = dht.readTemperature();

    if (isnan(temperature) || isnan(humidity)) {
        Serial.println("[DHT22] Gagal baca sensor.");
        return false;
    }
    return true;
}

/* ============================ microSD LOG ============================ */

void logToSd(uint64_t epochMs, float temperature, float humidity) {
    if (!sdReady) return;

    File file = SD.open("/dht22_log.csv", FILE_APPEND);
    if (!file) {
        Serial.println("[SD] Gagal buka file log.");
        return;
    }

    if (file.size() == 0) {
        file.println("timestamp_ms,temperature,humidity");
    }
    file.printf("%llu,%.2f,%.2f\n",
                (unsigned long long)epochMs, temperature, humidity);
    file.close();
}

/* ============================ FIREBASE UPLOAD ============================ */

// Kirim ke Firebase RTDB via REST API:
// PUT https://<host>/DHT22_Monitoring/readings/<epoch_ms>.json
bool sendToFirebase(uint64_t epochMs, float temperature, float humidity) {
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[Firebase] WiFi tidak terhubung.");
        return false;
    }

    char keyBuf[24];
    snprintf(keyBuf, sizeof(keyBuf), "%llu", (unsigned long long)epochMs);

    char payload[96];
    snprintf(payload, sizeof(payload),
             "{\"temperature\":%.2f,\"humidity\":%.2f}",
             temperature, humidity);

    String url = String("https://") + FIREBASE_HOST + DB_PATH + "/" + keyBuf + ".json";

    WiFiClientSecure client;
    client.setInsecure();  // lewati verifikasi sertifikat (cukup untuk project kuliah)

    HTTPClient http;
    http.setTimeout(10000);
    if (!http.begin(client, url)) {
        Serial.println("[Firebase] http.begin gagal.");
        return false;
    }
    http.addHeader("Content-Type", "application/json");

    Serial.print("[Firebase] PUT -> ");
    Serial.println(url);
    Serial.print("[Firebase] Body: ");
    Serial.println(payload);

    int httpCode = http.PUT(String(payload));
    bool ok = (httpCode == HTTP_CODE_OK || httpCode == 200);

    if (ok) {
        Serial.printf("[Firebase] OK (%d)\n", httpCode);
    } else {
        Serial.printf("[Firebase] GAGAL (%d): %s\n",
                      httpCode, http.getString().c_str());
    }

    http.end();
    return ok;
}

/* ============================ SETUP ============================ */

void setup() {
    Serial.begin(115200);
    delay(300);
    Serial.println("\n=== DHT22 Firebase Monitoring ===");

    // I2C (OLED + DS3231 berbagi bus yang sama)
    Wire.begin(I2C_SDA, I2C_SCL);

    // OLED
    oledReady = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
    if (!oledReady) Serial.println("[OLED] Tidak terdeteksi.");
    showStatus("Menyiapkan...");

    // DHT22
    dht.begin();

    // RTC DS3231
    if (!rtc.begin()) {
        Serial.println("[RTC] DS3231 tidak terdeteksi.");
    } else {
        rtcReady = true;
        if (rtc.lostPower()) {
            Serial.println("[RTC] Lost power, perlu set waktu.");
        }
    }

    // microSD
    SPI.begin(SD_SCK, SD_MISO, SD_MOSI, SD_CS);
    sdReady = SD.begin(SD_CS, SPI);
    if (!sdReady) Serial.println("[SD] Kartu tidak terdeteksi.");
    else Serial.println("[SD] Siap.");

    // WiFi + NTP -> RTC
    connectWiFi();
    if (rtcReady) syncRtcFromNtp();

    showStatus("Sistem siap",
               WiFi.status() == WL_CONNECTED ? "WiFi: OK" : "WiFi: OFF",
               rtcReady ? "RTC: OK" : "RTC: OFF",
               sdReady ? "SD: OK" : "SD: OFF");
    delay(1000);
}

/* ============================ LOOP ============================ */

void loop() {
    // Pastikan WiFi tetap nyambung
    if (WiFi.status() != WL_CONNECTED) {
        connectWiFi();
    }

    unsigned long nowMs = millis();
    if (nowMs - lastRead < 2000) return;  // baca sensor tiap 2 detik
    lastRead = nowMs;

    float temperature, humidity;
    if (!readSensor(temperature, humidity)) {
        showStatus("Sensor error", "Cek kabel DHT22");
        return;
    }

    // Waktu dari RTC (epoch ms)
    uint64_t epochMs = 0;
    if (rtcReady) {
        epochMs = (uint64_t)rtc.now().unixtime() * 1000ULL;
    } else {
        // fallback: pakai waktu NTP sistem kalau RTC tidak ada
        time_t t = time(nullptr);
        epochMs = (uint64_t)t * 1000ULL;
    }

    // Tampilkan di OLED
    String timeStr = "";
    if (rtcReady) {
        DateTime n = rtc.now();
        char buf[20];
        snprintf(buf, sizeof(buf), "%02d/%02d %02d:%02d:%02d",
                 n.day(), n.month(), n.hour(), n.minute(), n.second());
        timeStr = buf;
    }
    showStatus(String("Suhu : ") + String(temperature, 1) + " C",
               String("Lembab: ") + String(humidity, 1) + " %",
               timeStr,
               lastStatus);

    // Log ke SD tiap kali baca
    logToSd(epochMs, temperature, humidity);

    // Kirim ke Firebase tiap UPLOAD_INTERVAL_MS
    if (millis() - lastUpload >= UPLOAD_INTERVAL_MS) {
        lastUpload = millis();
        bool ok = sendToFirebase(epochMs, temperature, humidity);
        lastStatus = ok ? "FB: terkirim" : "FB: gagal";
    }
}
