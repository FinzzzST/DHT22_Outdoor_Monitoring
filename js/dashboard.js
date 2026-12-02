
/* ==============================
   DHT22 DASHBOARD CONTROLLER
================================ */

let allReadings = [];
let simulationTimer = null;
let apiTimer = null;

const SIMULATION_INTERVAL = 5 * 60 * 1000;
const API_REFRESH_INTERVAL = 30 * 1000;

let simulationTime = new Date();

const $ = id => document.getElementById(id);


/* ==============================
   SIMULATION DATA
================================ */

function generateSimulationData() {

    const temp = 28 + Math.random() * 4;
    const humidity = 65 + Math.random() * 20;

    return {
        timestamp: simulationTime.toISOString(),
        temperature: Number(temp.toFixed(1)),
        humidity: Number(humidity.toFixed(1))
    };
}

function startSimulation() {

    stopTimers();

    allReadings = [];

    simulationTime = new Date();

    // Membuat data awal untuk mengisi grafik.
    // Setiap titik mewakili interval 5 menit.
    for (let i = 23; i >= 0; i--) {

        const reading = generateSimulationData();

        reading.timestamp = new Date(
            simulationTime.getTime() - i * 5 * 60 * 1000
        ).toISOString();

        allReadings.push(reading);
    }

    simulationTime = new Date();

    updateDashboard();

    // Simulasi menambahkan satu data setiap 5 detik.
    // Waktu pengukuran maju 5 menit per sampel.
    simulationTimer = setInterval(() => {

        simulationTime = new Date(
            simulationTime.getTime() + 5 * 60 * 1000
        );

        allReadings.push(generateSimulationData());

        updateDashboard();

    }, SIMULATION_INTERVAL);

    setConnectionStatus("Simulation Mode", true);
}


/* ==============================
   API MODE
================================ */

async function loadAPIData() {

    const url = localStorage.getItem("dht22_api_url");

    try {

        const readings = await APIManager.getReadings(url);

        allReadings = readings;

        updateDashboard();

        setConnectionStatus("API Connected", true);

    } catch (error) {

        console.error(error);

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


/* ==============================
   TIMER CONTROL
================================ */

function stopTimers() {

    if (simulationTimer) {
        clearInterval(simulationTimer);
        simulationTimer = null;
    }

    if (apiTimer) {
        clearInterval(apiTimer);
        apiTimer = null;
    }
}


/* ==============================
   CONNECTION STATUS
================================ */

function setConnectionStatus(message, connected) {

    $("connectionText").textContent = message;

    const badge = $("connectionBadge");

    badge.style.color = connected
        ? "var(--green)"
        : "var(--red)";

    badge.style.background = connected
        ? "var(--green-soft)"
        : "rgba(229, 107, 120, 0.12)";
}


/* ==============================
   DATE FILTER
================================ */

function getFilteredReadings() {

    const start = $("startDate").value;
    const end = $("endDate").value;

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


/* ==============================
   STATISTICS
================================ */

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
            $(id).textContent = "--";
        });

        $("totalMeasurements").textContent = "0";
        $("lastTimestamp").textContent = "--";

        $("currentTemp").textContent = "-- °C";
        $("currentHumidity").textContent = "-- %";

        return;
    }

    const temperatures = data.map(item => item.temperature);
    const humidities = data.map(item => item.humidity);

    const average = values =>
        values.reduce((a, b) => a + b, 0) / values.length;

    const latest = data[data.length - 1];

    $("currentTemp").textContent =
        latest.temperature.toFixed(1) + " °C";

    $("currentHumidity").textContent =
        latest.humidity.toFixed(1) + " %";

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

    $("totalMeasurements").textContent = data.length;

    $("lastTimestamp").textContent =
        new Date(latest.timestamp).toLocaleString("id-ID");
}


/* ==============================
   HISTORY TABLE
================================ */

function updateHistory(data) {

    const body = $("historyBody");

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
            item.temperature.toFixed(1) + " °C",
            item.humidity.toFixed(1) + " %",
        ];

        values.forEach(value => {

            const cell = document.createElement("td");

            cell.textContent = value;

            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");

        statusCell.innerHTML =
            '<span class="status-pill">Recorded</span>';

        row.appendChild(statusCell);

        body.appendChild(row);
    });

    $("tableInfo").textContent =
        data.length + " data ditampilkan";
}


/* ==============================
   UPDATE DASHBOARD
================================ */

function updateDashboard() {

    const filtered = getFilteredReadings();

    updateStatistics(filtered);

    updateHistory(filtered);

    ChartManager.render(filtered);
}


/* ==============================
   CSV EXPORT
================================ */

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

    link.click();

    URL.revokeObjectURL(url);
}


/* ==============================
   THEME CONTROL
================================ */

function initializeTheme() {

    const savedTheme = localStorage.getItem("dht22_theme");

    if (savedTheme === "dark") {
        document.body.classList.add("dark");
    }

    updateThemeButton();
}

function updateThemeButton() {

    const isDark = document.body.classList.contains("dark");

    $("themeToggle").textContent = isDark ? "☀" : "☾";
}

function toggleTheme() {

    document.body.classList.toggle("dark");

    const theme = document.body.classList.contains("dark")
        ? "dark"
        : "light";

    localStorage.setItem("dht22_theme", theme);

    updateThemeButton();

    updateDashboard();
}


/* ==============================
   EVENT LISTENERS
================================ */

$("themeToggle").addEventListener("click", toggleTheme);

$("dataMode").addEventListener("change", event => {

    if (event.target.value === "simulation") {
        startSimulation();
    } else {
        startAPI();
    }
});

$("applyFilter").addEventListener("click", updateDashboard);

$("resetFilter").addEventListener("click", () => {

    $("startDate").value = "";
    $("endDate").value = "";

    updateDashboard();
});

$("exportCSV").addEventListener("click", exportCSV);

$("saveApi").addEventListener("click", () => {

    const url = $("apiUrl").value.trim();

    if (!url) {
        alert("Masukkan alamat API terlebih dahulu.");
        return;
    }

    try {
        new URL(url);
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


/* ==============================
   INITIALIZATION
================================ */

function initializeDashboard() {

    initializeTheme();

    $("apiUrl").value =
        localStorage.getItem("dht22_api_url") || "";

    startSimulation();
}

initializeDashboard();
