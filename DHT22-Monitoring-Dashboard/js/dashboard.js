import { initializeSidebar } from "./sidebar.js";
import { getFirebaseReadings } from "./firebase.js";

/* =========================================
   DHT22 DASHBOARD CONTROLLER
========================================= */

let allReadings = [];

let simulationTimer = null;
let apiTimer = null;
let firebaseTimer = null;

const SIMULATION_INTERVAL = 5 * 60 * 1000;
const API_REFRESH_INTERVAL = 30 * 1000;
const FIREBASE_REFRESH_INTERVAL = 30 * 1000;

let simulationTime = new Date();

const $ = id => document.getElementById(id);


/* =========================================
   SIMULATION DATA
========================================= */

function generateSimulationData() {

    const temperature = 28 + Math.random() * 4;
    const humidity = 65 + Math.random() * 20;

    return {
        timestamp: simulationTime.toISOString(),
        temperature: Number(temperature.toFixed(1)),
        humidity: Number(humidity.toFixed(1))
    };
}


function startSimulation() {

    stopTimers();

    allReadings = [];
    simulationTime = new Date();

    // Membuat 24 data awal dengan interval 5 menit.
    for (let i = 23; i >= 0; i--) {

        const reading = generateSimulationData();

        reading.timestamp = new Date(
            simulationTime.getTime() - i * 5 * 60 * 1000
        ).toISOString();

        allReadings.push(reading);
    }

    simulationTime = new Date();

    updateDashboard();

    // Menambahkan satu data setiap 5 menit.
    simulationTimer = setInterval(() => {

        simulationTime = new Date(
            simulationTime.getTime() + 5 * 60 * 1000
        );

        allReadings.push(generateSimulationData());

        updateDashboard();

    }, SIMULATION_INTERVAL);

    setConnectionStatus("Simulation Mode", true);
}


/* =========================================
   API MODE
========================================= */

async function loadAPIData() {

    const url = localStorage.getItem("dht22_api_url");

    if (!url) {
        setConnectionStatus("API URL Not Set", false);
        return;
    }

    try {

        const readings = await APIManager.getReadings(url);

        allReadings = Array.isArray(readings)
            ? readings
            : [];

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

    apiTimer = setInterval(() => {
        loadAPIData();
    }, API_REFRESH_INTERVAL);
}


/* =========================================
   FIREBASE MODE
========================================= */

async function loadFirebaseData() {

    try {

        const readings = await getFirebaseReadings();

        allReadings = Array.isArray(readings)
            ? readings
            : [];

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

    firebaseTimer = setInterval(() => {
        loadFirebaseData();
    }, FIREBASE_REFRESH_INTERVAL);
}


/* =========================================
   TIMER CONTROL
========================================= */

function stopTimers() {

    if (simulationTimer !== null) {
        clearInterval(simulationTimer);
        simulationTimer = null;
    }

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

    if (text) {
        text.textContent = message;
    }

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
   DATE FILTER
========================================= */

function getFilteredReadings() {

    const start = $("startDate")?.value || "";
    const end = $("endDate")?.value || "";

    return allReadings.filter(item => {

        const date = new Date(item.timestamp);

        if (Number.isNaN(date.getTime())) {
            return false;
        }

        const localDate = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        if (start && localDate < start) {
            return false;
        }

        if (end && localDate > end) {
            return false;
        }

        return true;
    });
}


/* =========================================
   STATISTICS
========================================= */

function updateStatistics(data) {

    if (data.length === 0) {

        [
            "averageTemp",
            "averageHumidity",
            "minTemp",
            "maxTemp",
            "minHumidity",
            "maxHumidity"
        ].forEach(id => {

            if ($(id)) {
                $(id).textContent = "--";
            }

        });

        if ($("totalMeasurements")) {
            $("totalMeasurements").textContent = "0";
        }

        if ($("lastTimestamp")) {
            $("lastTimestamp").textContent = "--";
        }

        if ($("currentTemp")) {
            $("currentTemp").textContent = "-- °C";
        }

        if ($("currentHumidity")) {
            $("currentHumidity").textContent = "-- %";
        }

        return;
    }

    const validData = data.filter(item =>
        Number.isFinite(Number(item.temperature)) &&
        Number.isFinite(Number(item.humidity))
    );

    if (validData.length === 0) {
        return;
    }

    const temperatures = validData.map(item =>
        Number(item.temperature)
    );

    const humidities = validData.map(item =>
        Number(item.humidity)
    );

    const average = values =>
        values.reduce((a, b) => a + b, 0) / values.length;

    const latest = validData[validData.length - 1];

    $("currentTemp").textContent =
        Number(latest.temperature).toFixed(1) + " °C";

    $("currentHumidity").textContent =
        Number(latest.humidity).toFixed(1) + " %";

    $("averageTemp").textContent =
        average(temperatures).toFixed(1) + " °C";

    $("averageHumidity").textContent =
        average(humidities).toFixed(1) + " %";

    $("minTemp").textContent =
        Math.min(...temperatures).toFixed(1) + " °C";

    $("maxTemp").textContent =
        Math.max(...temperatures).toFixed(1) + " °C";

    $("minHumidity").textContent =
        Math.min(...humidities).toFixed(1) + " %";

    $("maxHumidity").textContent =
        Math.max(...humidities).toFixed(1) + " %";

    $("totalMeasurements").textContent =
        validData.length;

    $("lastTimestamp").textContent =
        new Date(latest.timestamp).toLocaleString("id-ID");
}


/* =========================================
   HISTORY TABLE
========================================= */

function updateHistory(data) {

    const body = $("historyBody");

    if (!body) {
        return;
    }

    body.innerHTML = "";

    if (data.length === 0) {

        body.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state">
                    Tidak ada data pengukuran.
                </td>
            </tr>
        `;

        $("tableInfo").textContent = "0 data ditampilkan";

        return;
    }

    const displayData = [...data].reverse();

    displayData.forEach((item, index) => {

        const date = new Date(item.timestamp);

        const row = document.createElement("tr");

        const values = [
            data.length - index,
            date.toLocaleString("id-ID"),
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

        body.appendChild(row);
    });

    $("tableInfo").textContent =
        data.length + " data ditampilkan";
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
        ChartManager.render(filtered);
    }
}


/* =========================================
   CSV EXPORT
========================================= */

function exportCSV() {

    const data = getFilteredReadings();

    if (data.length === 0) {

        alert("Tidak ada data untuk diekspor.");

        return;
    }

    const rows = [
        ["Timestamp", "Temperature (C)", "Humidity (%)"]
    ];

    data.forEach(item => {

        rows.push([
            item.timestamp,
            item.temperature,
            item.humidity
        ]);

    });

    const csv = rows.map(row =>

        row.map(value =>
            `"${String(value).replace(/"/g, '""')}"`
        ).join(",")

    ).join("\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "DHT22_Monitoring_Data.csv";

    document.body.appendChild(link);

    link.click();

    link.remove();

    URL.revokeObjectURL(url);
}


/* =========================================
   THEME CONTROL
   Menggunakan satu class: dark-mode
========================================= */

function initializeTheme() {

    const savedTheme = localStorage.getItem("dht22_theme");

    document.body.classList.toggle(
        "dark-mode",
        savedTheme === "dark"
    );

    updateThemeButton();
}


function updateThemeButton() {

    const button = $("themeToggle");

    if (!button) {
        return;
    }

    const isDark =
        document.body.classList.contains("dark-mode");

    button.textContent = isDark ? "☀" : "☾";

    button.setAttribute(
        "aria-label",
        isDark
            ? "Aktifkan tema terang"
            : "Aktifkan tema gelap"
    );
}


function toggleTheme() {

    document.body.classList.toggle("dark-mode");

    const theme = document.body.classList.contains("dark-mode")
        ? "dark"
        : "light";

    localStorage.setItem("dht22_theme", theme);

    updateThemeButton();
}

/* =========================================
   EVENT LISTENERS
========================================= */

function initializeEventListeners() {

    $("themeToggle")?.addEventListener(
        "click",
        toggleTheme
    );

    $("dataMode")?.addEventListener("change", event => {

        const mode = event.target.value;

        if (mode === "simulation") {

            startSimulation();

        } else if (mode === "api") {

            startAPI();

        } else if (mode === "firebase") {

            startFirebase();
        }

    });

    $("applyFilter")?.addEventListener(
        "click",
        updateDashboard
    );

    $("resetFilter")?.addEventListener("click", () => {

        $("startDate").value = "";
        $("endDate").value = "";

        updateDashboard();

    });

    $("exportCSV")?.addEventListener(
        "click",
        exportCSV
    );

    $("saveApi")?.addEventListener("click", () => {

        const url = $("apiUrl").value.trim();

        if (!url) {

            alert("Masukkan alamat API terlebih dahulu.");

            return;
        }

        try {

            const parsed = new URL(url);

            if (
                parsed.protocol !== "http:" &&
                parsed.protocol !== "https:"
            ) {
                throw new Error("Protokol URL tidak valid.");
            }

        } catch {

            alert("Format URL API tidak valid.");

            return;
        }

        localStorage.setItem("dht22_api_url", url);

        alert("Konfigurasi API berhasil disimpan.");

        if ($("dataMode").value === "api") {
            startAPI();
        }

    });
}


/* =========================================
   INITIALIZATION
========================================= */

function initializeDashboard() {

    initializeTheme();

    initializeSidebar();

    initializeEventListeners();

    $("apiUrl").value =
        localStorage.getItem("dht22_api_url") || "";

    startSimulation();
}


export {
    initializeDashboard,
    stopTimers
};