
/* ==============================
   CHART MANAGER
================================ */

let temperatureChart = null;
let humidityChart = null;

const ChartManager = {

    getThemeColors() {
        const dark = document.body.classList.contains("dark");

        return {
            text: dark ? "#aab5c5" : "#8993a4",
            grid: dark ? "#303b4c" : "#edf0f5",
            temperature: dark ? "#7794ff" : "#4568e8",
            humidity: dark ? "#37c99a" : "#13a77a"
        };
    },

    createChart(canvasId, label, color, readings, field) {

        const canvas = document.getElementById(canvasId);

        const colors = this.getThemeColors();

        const labels = readings.map(item =>
            this.formatTime(item.timestamp)
        );

        const values = readings.map(item => item[field]);

        return new Chart(canvas, {

            type: "line",

            data: {
                labels: labels,

                datasets: [{
                    label: label,
                    data: values,
                    borderColor: color,
                    backgroundColor: color + "20",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.35,
                    pointRadius: readings.length > 100 ? 0 : 3,
                    pointHoverRadius: 5
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                interaction: {
                    intersect: false,
                    mode: "index"
                },

                plugins: {
                    legend: {
                        display: false
                    },

                    tooltip: {
                        backgroundColor: "#202938",
                        padding: 12,
                        callbacks: {
                            title: function(items) {
                                const index = items[0].dataIndex;
                                return readings[index].timestamp;
                            }
                        }
                    }
                },

                scales: {
                    x: {
                        ticks: {
                            color: colors.text,
                            maxTicksLimit: 8,
                            maxRotation: 0
                        },

                        grid: {
                            display: false
                        }
                    },

                    y: {
                        ticks: {
                            color: colors.text
                        },

                        grid: {
                            color: colors.grid
                        }
                    }
                }
            }
        });
    },

    formatTime(timestamp) {

        const date = new Date(timestamp);

        if (Number.isNaN(date.getTime())) {
            return timestamp;
        }

        return date.toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit"
        });
    },

    render(readings) {

        if (temperatureChart) {
            temperatureChart.destroy();
        }

        if (humidityChart) {
            humidityChart.destroy();
        }

        const colors = this.getThemeColors();

        temperatureChart = this.createChart(
            "temperatureChart",
            "Temperature",
            colors.temperature,
            readings,
            "temperature"
        );

        humidityChart = this.createChart(
            "humidityChart",
            "Humidity",
            colors.humidity,
            readings,
            "humidity"
        );
    }
};
