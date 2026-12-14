/* FIREBASE CONFIGURATION */
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
    getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    getDatabase, ref, get, remove
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// Nilai privat disimpan di js/private-config.js (tidak diunggah ke GitHub).
import { firebaseConfig, ADMIN_EMAIL } from "./private-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

function getCurrentUserEmail() {
    return (auth.currentUser?.email || "").toLowerCase();
}
function isAdminUser() {
    return getCurrentUserEmail() === ADMIN_EMAIL.toLowerCase();
}
async function loginUser(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
}
async function logoutUser() {
    return signOut(auth);
}
function observeAuth(callback) {
    return onAuthStateChanged(auth, callback);
}

async function getFirebaseReadings() {
    const readingsRef = ref(database, "DHT22_Monitoring/readings");
    const snapshot = await get(readingsRef);
    if (!snapshot.exists()) return [];
    const data = snapshot.val();
    return Object.entries(data)
        .map(([key, value]) => ({
            key: String(key),
            timestamp: Number(key),
            temperature: Number(value?.temperature),
            humidity: Number(value?.humidity)
        }))
        .filter(item =>
            /^\d+$/.test(item.key) &&
            Number.isFinite(item.timestamp) &&
            Number.isFinite(item.temperature) &&
            Number.isFinite(item.humidity)
        )
        .sort((a, b) => a.timestamp - b.timestamp);
}

async function deleteFirebaseReading(key) {
    const safeKey = String(key);
    if (!/^\d+$/.test(safeKey)) throw new Error("ID data tidak valid.");
    if (!auth.currentUser) throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
    if (!isAdminUser()) throw new Error("Hanya pengembang yang dapat menghapus data.");
    const readingRef = ref(database, `DHT22_Monitoring/readings/${safeKey}`);
    await remove(readingRef);
}

async function deleteAllFirebaseReadings() {
    if (!auth.currentUser) throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
    if (!isAdminUser()) throw new Error("Hanya pengembang yang dapat menghapus data.");
    const readingsRef = ref(database, "DHT22_Monitoring/readings");
    await remove(readingsRef);
}

export {
    app, auth, database, ADMIN_EMAIL, getCurrentUserEmail, isAdminUser,
    loginUser, logoutUser, observeAuth, getFirebaseReadings,
    deleteFirebaseReading, deleteAllFirebaseReadings
};
