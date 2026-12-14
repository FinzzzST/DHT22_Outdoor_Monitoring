/*
  TEMPLATE KONFIGURASI PRIVAT
  Salin file ini menjadi private-config.js, lalu isi nilai aslinya.
  Jangan unggah private-config.js ke GitHub.
*/
export const firebaseConfig = {
    apiKey: "YOUR_FIREBASE_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    databaseURL: "https://YOUR_DATABASE_URL",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_STORAGE_BUCKET",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_FIREBASE_APP_ID",
    measurementId: "YOUR_MEASUREMENT_ID"
};

export const ADMIN_EMAIL = "YOUR_ADMIN_EMAIL";

export const ACCOUNT_MAP = {
    DaboTeam: { email: "YOUR_VIEWER_EMAIL", role: "viewer" },
    dafin: { email: ADMIN_EMAIL, role: "admin" }
};
