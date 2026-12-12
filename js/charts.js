/* =========================================
   DHT22 CHART MANAGER
   Individual trends + dual-axis comparison
========================================= */

let temperatureChart = null;
let humidityChart = null;
let combinedChart = null;

const ChartManager = {
    getThemeColors() {
        const dark = document.body.classList.contains("dark-mode");

        return {
            text: dark ? "#a4b5ae" : "#788780",
            grid: dark ? "#2b4149" : "#e3ebe6",
            temperature: dark ? "#f0a36b" : "#d9783e",
            humidity: dark ? "#55b9d5" : "#2787a5"
        };
    },

    toDate(value) {
        if (typeof value === "number" || /^\d+$/.test(String(value))) {
            return new Date(Number(value));
        }
        return new Date(value);
    },

    formatTime(value, includeDate = false) {
        const date = this.toDate(value);
        if (Number.isNaN(date.getTime())) return String(value ?? "");

        return new Intl.DateTimeFormat("id-ID", {
            timeZone: "Asia/Jakarta",
            ...(includeDate ? { day: "2-digit", month: "2-digit" } : {}),
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23"
        }).format(date);
    },

    getOrderedReadings(readings) {
        return [...(Array.isArray(readings) ? readings : [])]
            .filter(item =>
                item &&
                Number.isFinite(Number(item.temperature)) &&
                Number.isFinite(Number(item.humidity)) &&
                !Number.isNaN(this.toDate(item.timestamp).getTime())
            )
            .sort((a, b) => this.toDate(a.timestamp) - this.toDate(b.timestamp));
    },

    buildTimeLabels(readings, anchorTimestamp) {
        if (!readings.length) return [];

        const intervalMs = 60 * 60 * 1000;
        const labels = [];
        const firstDataMs = this.toDate(readings[0].timestamp).getTime();
        const anchorMs = this.toDate(anchorTimestamp ?? readings[0].timestamp).getTime();

        if (!Number.isFinite(anchorMs)) return readings.map(() => "");

        // Anchor seluruh label ke pengukuran pertama yang tersimpan,
        // bukan ke titik pertama setelah filter tanggal diterapkan.
        let nextLabelAt = anchorMs;
        while (nextLabelAt < firstDataMs) {
            nextLabelAt += intervalMs;
        }

        readings.forEach(item => {
            const currentMs = this.toDate(item.timestamp).getTime();

            if (currentMs >= nextLabelAt) {
                labels.push(this.formatTime(item.timestamp));
                while (nextLabelAt <= currentMs) {
                    nextLabelAt += intervalMs;
                }
            } else {
                labels.push("");
            }
        });

        return labels;
    },

    baseOptions(colors, readings, anchorTimestamp, showLegend = false) {
        const timeLabels = this.buildTimeLabels(readings, anchorTimestamp);

        return {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                intersect: false,
                mode: "index"
            },
            plugins: {
                legend: {
                    display: showLegend,
                    position: "top",
                    labels: {
                        color: colors.text,
                        usePointStyle: true,
                        boxWidth: 8,
                        padding: 18
                    }
                },
                tooltip: {
                    backgroundColor: "#202938",
                    titleColor: "#ffffff",
                    bodyColor: "#ffffff",
                    padding: 12,
                    callbacks: {
                        title: items => {
                            const item = readings[items[0]?.dataIndex];
                            return item ? this.formatTime(item.timestamp, true) + " WIB" : "";
                        },
                        label: context => {
                            const unit = context.dataset.yAxisID === "y1" ? " % RH" : " °C";
                            return context.dataset.label + ": " + Number(context.parsed.y).toFixed(1) + unit;
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: colors.text,
                        autoSkip: false,
                        minRotation: 35,
                        maxRotation: 45,
                        align: "inner",
                        padding: 8,
                        callback: function(value) {
                            const labelIndex = Number(value);
                            return Number.isInteger(labelIndex)
                                ? (timeLabels[labelIndex] || "")
                                : "";
                        }
                    },
                    grid: { display: false }
                }
            }
        };
    },

    createSingleChart(canvasId, label, color, readings, field, unit, anchorTimestamp) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return null;

        const colors = this.getThemeColors();
        const options = this.baseOptions(colors, readings, anchorTimestamp, false);
        options.plugins.tooltip.callbacks.label = context =>
            label + ": " + Number(context.parsed.y).toFixed(1) + unit;
        options.scales.y = {
            title: {
                display: true,
                text: unit.trim(),
                color: colors.text
            },
            ticks: { color: colors.text },
            grid: { color: colors.grid }
        };

        return new Chart(canvas, {
            type: "line",
            data: {
                labels: this.buildTimeLabels(readings, anchorTimestamp),
                datasets: [{
                    label,
                    data: readings.map(item => Number(item[field])),
                    borderColor: color,
                    backgroundColor: color + "20",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.3,
                    pointRadius: readings.length > 100 ? 0 : 3,
                    pointHoverRadius: 5
                }]
            },
            options
        });
    },

    createCombinedChart(readings, anchorTimestamp) {
        const canvas = document.getElementById("combinedChart");
        if (!canvas) return null;

        const colors = this.getThemeColors();
        const options = this.baseOptions(colors, readings, anchorTimestamp, true);

        options.scales.y = {
            type: "linear",
            position: "left",
            title: {
                display: true,
                text: "Suhu (°C)",
                color: colors.temperature
            },
            ticks: { color: colors.temperature },
            grid: { color: colors.grid }
        };

        options.scales.y1 = {
            type: "linear",
            position: "right",
            min: 0,
            max: 100,
            title: {
                display: true,
                text: "Kelembapan (% RH)",
                color: colors.humidity
            },
            ticks: { color: colors.humidity },
            grid: { drawOnChartArea: false }
        };

        return new Chart(canvas, {
            type: "line",
            data: {
                labels: this.buildTimeLabels(readings, anchorTimestamp),
                datasets: [
                    {
                        label: "Suhu",
                        data: readings.map(item => Number(item.temperature)),
                        yAxisID: "y",
                        borderColor: colors.temperature,
                        backgroundColor: colors.temperature + "18",
                        borderWidth: 2.5,
                        tension: 0.3,
                        fill: false,
                        pointRadius: readings.length > 100 ? 0 : 3,
                        pointHoverRadius: 5
                    },
                    {
                        label: "Kelembapan",
                        data: readings.map(item => Number(item.humidity)),
                        yAxisID: "y1",
                        borderColor: colors.humidity,
                        backgroundColor: colors.humidity + "18",
                        borderWidth: 2.5,
                        tension: 0.3,
                        fill: false,
                        pointRadius: readings.length > 100 ? 0 : 3,
                        pointHoverRadius: 5
                    }
                ]
            },
            options
        });
    },

    destroyCharts() {
        [temperatureChart, humidityChart, combinedChart].forEach(chart => {
            if (chart) chart.destroy();
        });
        temperatureChart = null;
        humidityChart = null;
        combinedChart = null;
    },

    render(rawReadings, anchorTimestamp = null) {
        this.destroyCharts();

        const readings = this.getOrderedReadings(rawReadings);
        const colors = this.getThemeColors();
        const anchor = anchorTimestamp ?? readings[0]?.timestamp ?? null;

        temperatureChart = this.createSingleChart(
            "temperatureChart", "Temperature",
            colors.temperature, readings, "temperature", " °C", anchor
        );

        humidityChart = this.createSingleChart(
            "humidityChart", "Humidity",
            colors.humidity, readings, "humidity", " % RH", anchor
        );

        combinedChart = this.createCombinedChart(readings, anchor);
    }
};
