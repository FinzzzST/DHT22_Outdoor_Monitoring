/* ==============================
   FIREBASE CONFIGURATION
================================ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
    getAuth,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    getDatabase,
    ref,
    get,
    remove
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

/* FIREBASE PROJECT CONFIG */
const firebaseConfig = {
    apiKey: "AIzaSyAcskz51pzP7lVYCWUHnDXojeHIFHdbfac",
    authDomain: "dht22-monitoring-5f07c.firebaseapp.com",
    databaseURL: "https://dht22-monitoring-5f07c-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "dht22-monitoring-5f07c",
    storageBucket: "dht22-monitoring-5f07c.firebasestorage.app",
    messagingSenderId: "590376122883",
    appId: "1:590376122883:web:d3440a21280612f95aec36",
    measurementId: "G-FQYQSHXGB2"
};

/* INITIALIZE FIREBASE */
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

/* ADMIN (PENGEMBANG) */
// Hanya akun dengan email ini yang boleh menghapus data (lihat Firebase Rules).
const ADMIN_EMAIL = "muhammaddhafintaufiqurahman@gmail.com";

function getCurrentUserEmail() {
    return (auth.currentUser?.email || "").toLowerCase();
}

function isAdminUser() {
    return getCurrentUserEmail() === ADMIN_EMAIL.toLowerCase();
}

/* AUTHENTICATION */
async function loginUser(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
}

async function logoutUser() {
    return signOut(auth);
}

function observeAuth(callback) {
    return onAuthStateChanged(auth, callback);
}

/* READ MEASUREMENTS */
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

/* DELETE ONE MEASUREMENT */
async function deleteFirebaseReading(key) {
    const safeKey = String(key);

    if (!/^\d+$/.test(safeKey)) {
        throw new Error("ID data tidak valid.");
    }

    if (!auth.currentUser) {
        throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
    }

    if (!isAdminUser()) {
        throw new Error("Hanya pengembang yang dapat menghapus data.");
    }

    const readingRef = ref(
        database,
        `DHT22_Monitoring/readings/${safeKey}`
    );

    await remove(readingRef);
}

/* DELETE ALL MEASUREMENTS */
async function deleteAllFirebaseReadings() {
    if (!auth.currentUser) {
        throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
    }

    if (!isAdminUser()) {
        throw new Error("Hanya pengembang yang dapat menghapus data.");
    }

    const readingsRef = ref(database, "DHT22_Monitoring/readings");
    await remove(readingsRef);
}

/* EXPORT FIREBASE SERVICES */
export {
    app,
    auth,
    database,
    ADMIN_EMAIL,
    getCurrentUserEmail,
    isAdminUser,
    loginUser,
    logoutUser,
    observeAuth,
    getFirebaseReadings,
    deleteFirebaseReading,
    deleteAllFirebaseReadings
};
