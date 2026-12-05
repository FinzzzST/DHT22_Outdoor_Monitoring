
/* ==============================
   API DATA MANAGER
================================ */

const APIManager = {

    async getReadings(url) {

        if (!url) {
            throw new Error("API endpoint belum diatur.");
        }

        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            },
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("HTTP Error: " + response.status);
        }

        const result = await response.json();

        // Mendukung format array langsung
        // maupun object dengan properti data.
        const readings = Array.isArray(result)
            ? result
            : result.data;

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
                item.timestamp &&
                Number.isFinite(item.temperature) &&
                Number.isFinite(item.humidity) &&
                !Number.isNaN(Date.parse(item.timestamp))
            )
            .sort((a, b) =>
                Date.parse(a.timestamp) - Date.parse(b.timestamp)
            );
    }

};
