/* ==============================
   API DATA MANAGER
   Loaded as an ES module by dashboard.js
================================ */

export const APIManager = {
    async getReadings(url) {
        if (!url) throw new Error("API endpoint belum diatur.");

        const response = await fetch(url, {
            method: "GET",
            headers: { Accept: "application/json" },
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("HTTP Error: " + response.status);
        }

        const result = await response.json();
        const readings = Array.isArray(result) ? result : result.data;

        if (!Array.isArray(readings)) {
            throw new Error("Format data API tidak valid.");
        }

        return readings
            .map(item => ({
                timestamp: item.timestamp,
                temperature: Number(item.temperature),
                humidity: Number(item.humidity)
            }))
            .filter(item =>
                item.timestamp !== undefined &&
                Number.isFinite(Number(item.temperature)) &&
                Number.isFinite(Number(item.humidity)) &&
                Number.isFinite(
                    typeof item.timestamp === "number" ||
                    /^\d+$/.test(String(item.timestamp))
                        ? Number(item.timestamp)
                        : Date.parse(item.timestamp)
                )
            )
            .sort((a, b) =>
                getTimestampMs(a.timestamp) - getTimestampMs(b.timestamp)
            );
    }
};

function getTimestampMs(timestamp) {
    if (typeof timestamp === "number" || /^\d+$/.test(String(timestamp))) {
        return Number(timestamp);
    }
    return Date.parse(timestamp);
}
