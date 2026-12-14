import { initializeSidebar } from "./sidebar.js";
import { APIManager } from "./api.js";
import {
    getFirebaseReadings,
    deleteFirebaseReading,
    deleteAllFirebaseReadings,
    isAdminUser
} from "./firebase.js";

/* =========================================
   DHT22 DASHBOARD CONTROLLER
========================================= */

let allReadings = [];
let selectedReadingKeys = new Set();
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

    const canDelete = isAdminUser() && $("dataMode")?.value === "firebase";
    const actionHeader = $("actionHeader");
    const selectionHeader = $("selectionHeader");
    if (actionHeader) actionHeader.hidden = !canDelete;
    if (selectionHeader) selectionHeader.hidden = !canDelete;

    body.innerHTML = "";

    if (data.length === 0) {
        body.innerHTML = `
            <tr>
                <td colspan="${canDelete ? 7 : 5}" class="empty-state">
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
        if (canDelete) {
            const selectionCell = document.createElement("td");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.className = "reading-select-checkbox";
            checkbox.checked = selectedReadingKeys.has(String(item.key));
            checkbox.disabled = !item.key;
            checkbox.setAttribute("aria-label", "Pilih data " + formatWib(item.timestamp));
            checkbox.addEventListener("change", () => {
                if (checkbox.checked) {
                    selectedReadingKeys.add(String(item.key));
                } else {
                    selectedReadingKeys.delete(String(item.key));
                }
                updateSelectionControls();
            });
            selectionCell.appendChild(checkbox);
            row.appendChild(selectionCell);
        }

        const values = [
            data.length - index,
            formatWib(item.timestamp) + " WIB",
            Number(item.temperature).toFixed(1) + " °C",
            Number(item.humidity).toFixed(1) + " %",
            "Recorded"
        ];

        values.forEach((value, valueIndex) => {
            const cell = document.createElement("td");
            if (valueIndex === 4) {
                const status = document.createElement("span");
                status.className = "status-pill";
                status.textContent = value;
                cell.appendChild(status);
            } else {
                cell.textContent = String(value);
            }
            row.appendChild(cell);
        });

        if (canDelete) {
            const actionCell = document.createElement("td");
            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "btn-secondary";
            deleteButton.textContent = "Hapus";
            deleteButton.title = "Hapus pengukuran ini dari Firebase";
            deleteButton.disabled = !item.key;
            deleteButton.addEventListener("click", () => handleDeleteReading(item));
            actionCell.appendChild(deleteButton);
            row.appendChild(actionCell);
        }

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
        selectedReadingKeys.delete(String(item.key));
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

function updateSelectionControls() {
    const canManage = isAdminUser() && $("dataMode")?.value === "firebase";
    const visibleKeys = getFilteredReadings()
        .map(item => String(item.key || ""))
        .filter(Boolean);
    const selectedCount = selectedReadingKeys.size;
    const selectAll = $("selectAllReadings");
    const selectAllLabel = $("selectionControl");
    const selectedCountLabel = $("selectedCount");
    const deleteSelectedButton = $("deleteSelectedReadings");

    if (selectAllLabel) selectAllLabel.hidden = !canManage;
    if (selectedCountLabel) {
        selectedCountLabel.hidden = !canManage;
        selectedCountLabel.textContent = selectedCount + " dipilih";
    }
    if (deleteSelectedButton) {
        deleteSelectedButton.hidden = !canManage || selectedCount === 0;
        deleteSelectedButton.textContent = "Hapus Terpilih (" + selectedCount + ")";
    }
    if (selectAll) {
        const allVisibleSelected = visibleKeys.length > 0 &&
            visibleKeys.every(key => selectedReadingKeys.has(key));
        selectAll.checked = allVisibleSelected;
        selectAll.indeterminate = !allVisibleSelected &&
            visibleKeys.some(key => selectedReadingKeys.has(key));
        selectAll.disabled = !canManage || visibleKeys.length === 0;
    }
}

async function handleDeleteSelectedReadings() {
    if (!isAdminUser()) {
        alert("Hanya pengembang yang dapat menghapus data.");
        return;
    }

    if ($("dataMode")?.value !== "firebase") {
        alert("Penghapusan hanya tersedia pada mode Firebase.");
        return;
    }

    const keys = [...selectedReadingKeys];
    if (keys.length === 0) {
        alert("Pilih minimal satu data yang ingin dihapus.");
        return;
    }

    const confirmed = confirm(
        "Hapus " + keys.length +
        " data terpilih dari Firebase? Data yang dihapus tidak dapat dipulihkan dari dashboard."
    );
    if (!confirmed) return;

    const results = await Promise.allSettled(
        keys.map(key => deleteFirebaseReading(key))
    );
    const deletedKeys = [];
    const failedKeys = [];

    results.forEach((result, index) => {
        if (result.status === "fulfilled") {
            deletedKeys.push(keys[index]);
        } else {
            failedKeys.push(keys[index]);
            console.error("Delete selected reading error (" + keys[index] + "):", result.reason);
        }
    });

    if (deletedKeys.length > 0) {
        const deletedSet = new Set(deletedKeys);
        allReadings = allReadings.filter(item => !deletedSet.has(String(item.key)));
        deletedKeys.forEach(key => selectedReadingKeys.delete(key));
    }

    updateDashboard();

    if (failedKeys.length === 0) {
        alert(deletedKeys.length + " data berhasil dihapus.");
    } else {
        alert(
            deletedKeys.length + " data berhasil dihapus, sedangkan " +
            failedKeys.length + " data gagal dihapus. Periksa Firebase Rules dan koneksi."
        );
    }
}

async function handleDeleteAllReadings() {
    if (!isAdminUser()) {
        alert("Hanya pengembang yang dapat menghapus data.");
        return;
    }

    if ($("dataMode")?.value !== "firebase") {
        alert("Penghapusan hanya tersedia pada mode Firebase.");
        return;
    }

    const count = allReadings.length;
    if (count === 0) {
        alert("Tidak ada data pengukuran untuk dihapus.");
        return;
    }

    const confirmed = confirm(
        "PERINGATAN: Hapus seluruh " + count +
        " data pengukuran dari Firebase? Tindakan ini tidak dapat dibatalkan."
    );
    if (!confirmed) return;

    try {
        await deleteAllFirebaseReadings();
        allReadings = [];
        selectedReadingKeys.clear();
        updateDashboard();
        alert("Seluruh data pengukuran berhasil dihapus dari Firebase.");
    } catch (error) {
        console.error("Delete all readings error:", error);
        if (error?.code === "PERMISSION_DENIED" ||
            error?.code === "database/permission-denied") {
            alert("Tidak memiliki izin menghapus seluruh data. Periksa Firebase Realtime Database Rules.");
        } else {
            alert("Gagal menghapus seluruh data: " + (error.message || "Kesalahan tidak diketahui."));
        }
    }
}

/* =========================================
   UPDATE DASHBOARD
========================================= */
function updateDashboard() {
    const filtered = getFilteredReadings();
    const visibleKeys = new Set(filtered.map(item => String(item.key || "")).filter(Boolean));
    for (const key of selectedReadingKeys) {
        if (!visibleKeys.has(key)) selectedReadingKeys.delete(key);
    }
    const deleteAllButton = $("deleteAllReadings");
    if (deleteAllButton) {
        deleteAllButton.hidden = !(isAdminUser() && $("dataMode")?.value === "firebase");
    }
    updateStatistics(filtered);
    updateHistory(filtered);
    updateSelectionControls();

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

        const anchorReading = allReadings
            .filter(item => Number.isFinite(timestampMs(item.timestamp)))
            .slice()
            .sort((a, b) => timestampMs(a.timestamp) - timestampMs(b.timestamp))[0];

        ChartManager.render(
            chartReadings,
            anchorReading?.timestamp ?? chartReadings[0]?.timestamp ?? null
        );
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
    $("deleteAllReadings")?.addEventListener("click", handleDeleteAllReadings);
    $("deleteSelectedReadings")?.addEventListener("click", handleDeleteSelectedReadings);
    $("selectAllReadings")?.addEventListener("change", event => {
        const visibleKeys = getFilteredReadings()
            .map(item => String(item.key || ""))
            .filter(Boolean);

        if (event.target.checked) {
            visibleKeys.forEach(key => selectedReadingKeys.add(key));
        } else {
            visibleKeys.forEach(key => selectedReadingKeys.delete(key));
        }

        updateDashboard();
    });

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
