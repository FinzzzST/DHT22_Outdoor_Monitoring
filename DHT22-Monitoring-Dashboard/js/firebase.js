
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
    get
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


/* AUTHENTICATION FUNCTIONS */

async function loginUser(email, password) {
    return await signInWithEmailAndPassword(
        auth,
        email,
        password
    );
}

async function logoutUser() {
    return await signOut(auth);
}

function observeAuth(callback) {
    return onAuthStateChanged(auth, callback);
}


/* REALTIME DATABASE FUNCTION */

async function getFirebaseReadings() {

    const readingsRef = ref(
        database,
        "DHT22_Monitoring/readings"
    );

    const snapshot = await get(readingsRef);

    if (!snapshot.exists()) {
        return [];
    }

    const data = snapshot.val();

    return Object.entries(data)
        .map(([key, value]) => ({
            timestamp: Number(key),
            temperature: Number(value.temperature),
            humidity: Number(value.humidity)
        }))
        .filter(item =>
            Number.isFinite(item.timestamp) &&
            Number.isFinite(item.temperature) &&
            Number.isFinite(item.humidity)
        )
        .sort((a, b) => a.timestamp - b.timestamp);
}


/* EXPORT FIREBASE SERVICES */

export {
    app,
    auth,
    database,
    loginUser,
    logoutUser,
    observeAuth,
    getFirebaseReadings
};
