import { initializeSidebar } from "./sidebar.js";
import { APIManager } from "./api.js";
import {
    getFirebaseReadings,
    deleteFirebaseReading,
    isAdminUser
} from "./firebase.js";

/* =========================================
   DHT22 DASHBOARD CONTROLLER
========================================= */

let allReadings = [];
let apiTimer = null;
let firebaseTimer = null;

const API_REFRESH_INTERVAL = 30000;
const FIREBASE_REFRESH_INTERVAL = 30000;

const $ = id => document.getElementById(id);

/* TIMESTAMP HELPERS */
function timestampMs(value) {
    if (typeof value === "number" || /^\d+$/.test(String(value))) {
        return Number(value);
    }
    return Date.parse(value);
}

function getWibDateKey(value) {
    const date = new Date(timestampMs(value));
    if (Number.isNaN(date.getTime())) return "";

    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(date);

    const part = type => parts.find(item => item.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
}

function formatWib(value) {
    const date = new Date(timestampMs(value));
    if (Number.isNaN(date.getTime())) return "";

    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
    }).formatToParts(date);

    const part = type => parts.find(item => item.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}:${part("second")}`;
}

/* =========================================
   API MODE (OPTIONAL)
========================================= */
async function loadAPIData() {
    const url = localStorage.getItem("dht22_api_url");

    if (!url) {
        setConnectionStatus("API URL Not Set", false);
        return;
    }

    try {
        allReadings = await APIManager.getReadings(url);
        updateDashboard();
        setConnectionStatus("API Connected", true);
    } catch (error) {
        console.error("API error:", error);
        setConnectionStatus("API Disconnected", false);
    }
}

function startAPI() {
    stopTimers();
    allReadings = [];
    updateDashboard();
    loadAPIData();
    apiTimer = setInterval(loadAPIData, API_REFRESH_INTERVAL);
}

/* =========================================
   FIREBASE MODE (DEFAULT)
========================================= */
async function loadFirebaseData() {
    try {
        const readings = await getFirebaseReadings();
        allReadings = Array.isArray(readings) ? readings : [];
        updateDashboard();
        setConnectionStatus("Firebase Connected", true);
    } catch (error) {
        console.error("Firebase error:", error);
        setConnectionStatus("Firebase Disconnected", false);
    }
}

function startFirebase() {
    stopTimers();
    allReadings = [];
    updateDashboard();
    loadFirebaseData();
    firebaseTimer = setInterval(loadFirebaseData, FIREBASE_REFRESH_INTERVAL);
}

/* =========================================
   TIMER CONTROL
========================================= */
function stopTimers() {
    if (apiTimer !== null) {
        clearInterval(apiTimer);
        apiTimer = null;
    }

    if (firebaseTimer !== null) {
        clearInterval(firebaseTimer);
        firebaseTimer = null;
    }
}

/* =========================================
   CONNECTION STATUS
========================================= */
function setConnectionStatus(message, connected) {
    const text = $("connectionText");
    const badge = $("connectionBadge");

    if (text) text.textContent = message;

    if (badge) {
        badge.dataset.connected = String(Boolean(connected));
        const dot = badge.querySelector(".status-dot");
        if (dot) {
            dot.style.background = connected
                ? "var(--success)"
                : "var(--danger)";
        }
    }
}

/* =========================================
   DATE FILTER (WIB)
========================================= */
function getFilteredReadings() {
    const start = $("startDate")?.value || "";
    const end = $("endDate")?.value || "";

    return allReadings.filter(item => {
        const dateKey = getWibDateKey(item.timestamp);
        if (!dateKey) return false;
        if (start && dateKey < start) return false;
        if (end && dateKey > end) return false;
        return true;
    });
}

/* =========================================
   STATISTICS
========================================= */
function updateStatistics(data) {
    const validData = data
        .filter(item =>
            Number.isFinite(Number(item.temperature)) &&
            Number.isFinite(Number(item.humidity))
        )
        .sort((a, b) => timestampMs(a.timestamp) - timestampMs(b.timestamp));

    if (validData.length === 0) {
        [
            "averageTemp", "averageHumidity",
            "minTemp", "maxTemp", "minHumidity", "maxHumidity"
        ].forEach(id => {
            if ($(id)) $(id).textContent = "--";
        });

        if ($("totalMeasurements")) $("totalMeasurements").textContent = "0";
        if ($("lastTimestamp")) $("lastTimestamp").textContent = "--";
        if ($("currentTemp")) $("currentTemp").textContent = "-- °C";
        if ($("currentHumidity")) $("currentHumidity").textContent = "-- %";
        return;
    }

    const temperatures = validData.map(item => Number(item.temperature));
    const humidities = validData.map(item => Number(item.humidity));
    const average = values => values.reduce((a, b) => a + b, 0) / values.length;
    const latest = validData[validData.length - 1];

    $("currentTemp").textContent = Number(latest.temperature).toFixed(1) + " °C";
    $("currentHumidity").textContent = Number(latest.humidity).toFixed(1) + " %";
    $("averageTemp").textContent = average(temperatures).toFixed(1) + " °C";
    $("averageHumidity").textContent = average(humidities).toFixed(1) + " %";
    $("minTemp").textContent = Math.min(...temperatures).toFixed(1) + " °C";
    $("maxTemp").textContent = Math.max(...temperatures).toFixed(1) + " °C";
    $("minHumidity").textContent = Math.min(...humidities).toFixed(1) + " %";
    $("maxHumidity").textContent = Math.max(...humidities).toFixed(1) + " %";
    $("totalMeasurements").textContent = String(validData.length);
    $("lastTimestamp").textContent = formatWib(latest.timestamp) + " WIB";
}

/* =========================================
   HISTORY TABLE + DELETE
========================================= */
function updateHistory(data) {
    const body = $("historyBody");
    if (!body) return;

    body.innerHTML = "";

    if (data.length === 0) {
        body.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Tidak ada data pengukuran.
                </td>
            </tr>
        `;
        if ($("tableInfo")) $("tableInfo").textContent = "0 data ditampilkan";
        return;
    }

    const displayData = [...data].sort(
        (a, b) => timestampMs(b.timestamp) - timestampMs(a.timestamp)
    );

    displayData.forEach((item, index) => {
        const row = document.createElement("tr");
        const values = [
            data.length - index,
            formatWib(item.timestamp) + " WIB",
            Number(item.temperature).toFixed(1) + " °C",
            Number(item.humidity).toFixed(1) + " %"
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = String(value);
            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");
        const status = document.createElement("span");
        status.className = "status-pill";
        status.textContent = "Recorded";
        statusCell.appendChild(status);
        row.appendChild(statusCell);

        const actionCell = document.createElement("td");
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "btn-secondary";
        deleteButton.textContent = "Hapus";
        const canDelete = isAdminUser();
        deleteButton.disabled =
            $("dataMode")?.value !== "firebase" || !item.key || !canDelete;
        deleteButton.title = !canDelete
            ? "Hanya pengembang yang dapat menghapus data"
            : deleteButton.disabled
                ? "Penghapusan hanya tersedia untuk data Firebase"
                : "Hapus pengukuran ini dari Firebase";
        deleteButton.addEventListener("click", () => handleDeleteReading(item));
        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);

        body.appendChild(row);
    });

    if ($("tableInfo")) {
        $("tableInfo").textContent = data.length + " data ditampilkan";
    }
}

async function handleDeleteReading(item) {
    if (!isAdminUser()) {
        alert("Hanya pengembang yang dapat menghapus data.");
        return;
    }

    if (!item.key) {
        alert("ID Firebase untuk data ini tidak tersedia.");
        return;
    }

    const confirmed = confirm(
        "Hapus data pengukuran pada " + formatWib(item.timestamp) +
        " WIB? Data yang dihapus dari Firebase tidak dapat dipulihkan dari dashboard."
    );

    if (!confirmed) return;

    try {
        await deleteFirebaseReading(item.key);
        allReadings = allReadings.filter(reading => reading.key !== item.key);
        updateDashboard();
        alert("Data berhasil dihapus dari Firebase.");
    } catch (error) {
        console.error("Delete reading error:", error);

        if (error?.code === "PERMISSION_DENIED" ||
            error?.code === "database/permission-denied") {
            alert("Tidak memiliki izin menghapus data. Periksa Firebase Realtime Database Rules untuk akun dashboard.");
        } else {
            alert("Gagal menghapus data: " + (error.message || "Kesalahan tidak diketahui."));
        }
    }
}

/* =========================================
   UPDATE DASHBOARD
========================================= */
function updateDashboard() {
    const filtered = getFilteredReadings();
    updateStatistics(filtered);
    updateHistory(filtered);

    if (
        typeof ChartManager !== "undefined" &&
        typeof ChartManager.render === "function"
    ) {
        const chartReadings = filtered
            .filter(item =>
                Number.isFinite(Number(item.temperature)) &&
                Number.isFinite(Number(item.humidity)) &&
                Number.isFinite(timestampMs(item.timestamp))
            )
            .slice()
            .sort((a, b) => timestampMs(a.timestamp) - timestampMs(b.timestamp));

        ChartManager.render(chartReadings);
    }
}

/* =========================================
   CSV EXPORT (WIB)
========================================= */
function exportCSV() {
    const data = getFilteredReadings();

    if (data.length === 0) {
        alert("Tidak ada data untuk diekspor.");
        return;
    }

    const rows = [
        ["Tanggal dan Waktu (WIB)", "Temperature (C)", "Humidity (%)"]
    ];

    data
        .slice()
        .sort((a, b) => timestampMs(a.timestamp) - timestampMs(b.timestamp))
        .forEach(item => {
            rows.push([
                formatWib(item.timestamp),
                Number(item.temperature).toFixed(1),
                Number(item.humidity).toFixed(1)
            ]);
        });

    const csv = rows.map(row =>
        row.map(value =>
            `"${String(value).replace(/"/g, '""')}"`
        ).join(",")
    ).join("\r\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "DHT22_Monitoring_Data_WIB.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* =========================================
   CHART EXPORT: PNG + CSV + XLSX + DESCRIPTION
========================================= */
function exportCsvContent(data, kind) {
    const headers = kind === "temperature"
        ? ["Tanggal dan Waktu (WIB)", "Temperature (°C)"]
        : kind === "humidity"
            ? ["Tanggal dan Waktu (WIB)", "Humidity (% RH)"]
            : ["Tanggal dan Waktu (WIB)", "Temperature (°C)", "Humidity (% RH)"];
    const rows = [headers];
    data.forEach(item => {
        const row = [formatWib(item.timestamp)];
        if (kind !== "humidity") row.push(Number(item.temperature).toFixed(1));
        if (kind !== "temperature") row.push(Number(item.humidity).toFixed(1));
        rows.push(row);
    });
    return "\uFEFF" + rows.map(row => row.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(",")).join("\r\n");
}

function chartDescription(data, kind) {
    const title = { temperature: "Grafik Tren Suhu Udara", humidity: "Grafik Tren Kelembapan Udara", combined: "Grafik Perbandingan Suhu dan Kelembapan" }[kind];
    const lines = [
        title, "DHT22 Outdoor Environment Monitoring", "",
        "Tujuan: menampilkan perubahan parameter lingkungan berdasarkan waktu.",
        "Periode: " + formatWib(data[0].timestamp) + " WIB sampai " + formatWib(data[data.length - 1].timestamp) + " WIB.",
        "Jumlah pengukuran: " + data.length,
        "Zona waktu: Asia/Jakarta (WIB, UTC+7).",
        "Interval label sumbu waktu: 90 menit.",
        "Sumber data: " + ($("dataMode")?.value === "firebase" ? "Firebase Realtime Database" : "API Device"), ""
    ];
    for (const [field,label,unit] of [["temperature","Suhu","°C"],["humidity","Kelembapan","% RH"]]) {
        if ((kind === "temperature" && field === "humidity") || (kind === "humidity" && field === "temperature")) continue;
        const values = data.map(x => Number(x[field]));
        const avg = values.reduce((a,b)=>a+b,0)/values.length;
        lines.push(label + " (" + unit + "): minimum " + Math.min(...values).toFixed(1) + ", maksimum " + Math.max(...values).toFixed(1) + ", rata-rata " + avg.toFixed(1) + ".");
    }
    lines.push("", "CSV berisi data numerik untuk analisis ulang. PNG adalah visualisasi grafik saat diekspor. XLSX berisi data, statistik, dan deskripsi.");
    return lines.join("\r\n");
}

function createChartWorkbook(data, kind, title) {
    if (!window.XLSX) throw new Error("Library XLSX belum termuat.");
    const wb = XLSX.utils.book_new();
    const rows = data.map(item => {
        const row = { "Tanggal dan Waktu (WIB)": formatWib(item.timestamp) };
        if (kind !== "humidity") row["Temperature (°C)"] = Number(item.temperature);
        if (kind !== "temperature") row["Humidity (% RH)"] = Number(item.humidity);
        return row;
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Measurement Data");
    const stats = [["Parameter","Minimum","Maximum","Average","Unit"]];
    for (const [field,label,unit] of [["temperature","Temperature","°C"],["humidity","Humidity","% RH"]]) {
        if ((kind === "temperature" && field === "humidity") || (kind === "humidity" && field === "temperature")) continue;
        const values = data.map(x => Number(x[field]));
        stats.push([label,Math.min(...values),Math.max(...values),values.reduce((a,b)=>a+b,0)/values.length,unit]);
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(stats), "Statistics");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
        ["DHT22 Outdoor Environment Monitoring"],["Export",title],
        ["Start (WIB)",formatWib(data[0].timestamp)],["End (WIB)",formatWib(data[data.length-1].timestamp)],
        ["Total measurements",data.length],["Timezone","Asia/Jakarta (UTC+7)"],
        ["Time-axis label interval","90 minutes"]
    ]), "Description");
    return wb;
}

async function exportChartPackage(kind) {
    const data = getFilteredReadings().filter(item =>
        Number.isFinite(Number(item.temperature)) &&
        Number.isFinite(Number(item.humidity)) &&
        Number.isFinite(timestampMs(item.timestamp))
    ).slice().sort((a,b)=>timestampMs(a.timestamp)-timestampMs(b.timestamp));
    if (!data.length) return alert("Tidak ada data pada periode terpilih untuk diekspor.");
    if (!window.JSZip || !window.XLSX || typeof ChartManager === "undefined") return alert("Komponen ekspor belum termuat. Muat ulang halaman.");
    const image = ChartManager.exportImage(kind);
    if (!image) return alert("Grafik belum tersedia.");
    const cfg = {
        temperature:["Temperature","Outdoor Temperature Trend"],
        humidity:["Humidity","Outdoor Humidity Trend"],
        combined:["Combined","Temperature and Humidity Comparison"]
    }[kind];
    try {
        const zip = new JSZip();
        const name = "DHT22_" + cfg[0] + "_Export";
        zip.file(name + ".png", image.split(",")[1], {base64:true});
        zip.file(name + ".csv", exportCsvContent(data,kind));
        zip.file(name + "_Description.txt", chartDescription(data,kind));
        const workbook = createChartWorkbook(data,kind,cfg[1]);
        zip.file(name + ".xlsx", XLSX.write(workbook,{bookType:"xlsx",type:"array"}));
        const blob = await zip.generateAsync({type:"blob"});
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href=url; link.download=name+".zip";
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1500);
    } catch(error) {
        console.error("Chart export error:",error);
        alert("Ekspor gagal: " + (error.message || "kesalahan tidak diketahui"));
    }
}

/* =========================================
   THEME CONTROL
========================================= */
function initializeTheme() {
    const savedTheme = localStorage.getItem("dht22_theme");
    document.body.classList.toggle("dark-mode", savedTheme === "dark");
    updateThemeButton();
}

function updateThemeButton() {
    const button = $("themeToggle");
    if (!button) return;

    const isDark = document.body.classList.contains("dark-mode");
    button.textContent = isDark ? "☀" : "☾";
    button.setAttribute(
        "aria-label",
        isDark ? "Aktifkan tema terang" : "Aktifkan tema gelap"
    );
}

function toggleTheme() {
    document.body.classList.toggle("dark-mode");
    const theme = document.body.classList.contains("dark-mode") ? "dark" : "light";
    localStorage.setItem("dht22_theme", theme);
    updateThemeButton();

    if (allReadings.length) updateDashboard();
}

/* =========================================
   EVENT LISTENERS
========================================= */
function initializeEventListeners() {
    $("themeToggle")?.addEventListener("click", toggleTheme);

    $("dataMode")?.addEventListener("change", event => {
        if (event.target.value === "api") {
            startAPI();
        } else {
            startFirebase();
        }
    });

    $("applyFilter")?.addEventListener("click", updateDashboard);

    $("resetFilter")?.addEventListener("click", () => {
        if ($("startDate")) $("startDate").value = "";
        if ($("endDate")) $("endDate").value = "";
        updateDashboard();
    });

    $("exportCSV")?.addEventListener("click", exportCSV);
    $("exportTemperature")?.addEventListener("click", () => exportChartPackage("temperature"));
    $("exportHumidity")?.addEventListener("click", () => exportChartPackage("humidity"));
    $("exportCombined")?.addEventListener("click", () => exportChartPackage("combined"));

    $("saveApi")?.addEventListener("click", () => {
        const url = $("apiUrl")?.value.trim() || "";

        if (!url) {
            alert("Masukkan alamat API terlebih dahulu.");
            return;
        }

        try {
            const parsed = new URL(url);
            if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
                throw new Error("Protokol URL tidak valid.");
            }
        } catch {
            alert("Format URL API tidak valid.");
            return;
        }

        localStorage.setItem("dht22_api_url", url);
        alert("Konfigurasi API berhasil disimpan.");

        if ($("dataMode")?.value === "api") startAPI();
    });
}

/* =========================================
   INITIALIZATION
========================================= */
function initializeDashboard() {
    initializeTheme();
    initializeSidebar();
    initializeEventListeners();

    if ($("apiUrl")) {
        $("apiUrl").value = localStorage.getItem("dht22_api_url") || "";
    }

    if ($("dataMode")) $("dataMode").value = "firebase";
    startFirebase();
}

export {
    initializeDashboard,
    stopTimers
};
