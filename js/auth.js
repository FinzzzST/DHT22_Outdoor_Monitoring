/* =====================================
   FIREBASE AUTHENTICATION
===================================== */

import {
    loginUser,
    logoutUser,
    observeAuth,
    ADMIN_EMAIL
} from "./firebase.js";

import {
    initializeDashboard,
    stopTimers
} from "./dashboard.js";

import { loadSidebar } from "./sidebar.js";

/* LOGIN CONFIGURATION
   Map "username dashboard" -> akun Firebase (email + peran).
   - GANTI email viewer di bawah dengan akun tim yang kamu buat di Firebase Auth.
   - Username "dafin" memakai akun ADMIN (email pribadi kamu) -> bisa hapus data.
*/
const VIEWER_EMAIL = "user45@gmail.com";

const ACCOUNT_MAP = {
    DaboTeam: { email: VIEWER_EMAIL, role: "viewer" },
    dafin: { email: ADMIN_EMAIL, role: "admin" }
};

/* ELEMENTS */
const loginForm = document.getElementById("loginForm");
const loginUsername = document.getElementById("loginUsername");
const loginPassword = document.getElementById("loginPassword");
const loginError = document.getElementById("loginError");
const loginButton = document.getElementById("loginButton");

let dashboardInitialized = false;

/* LOAD SIDEBAR ONCE */
const sidebarReady = loadSidebar()
    .then(() => true)
    .catch(error => {
        console.error("Sidebar loading error:", error);
        return false;
    });

/* AUTH STATE */
observeAuth(async user => {
    if (user) {
        document.body.classList.add("authenticated");

        if (loginError) loginError.textContent = "";

        await sidebarReady;

        if (!dashboardInitialized) {
            initializeDashboard();
            dashboardInitialized = true;
        }

        console.log("User authenticated:", user.email);
    } else {
        document.body.classList.remove("authenticated");
        stopTimers();
        dashboardInitialized = false;
        loginForm?.reset();
        console.log("User belum login.");
    }
});

/* LOGIN */
loginForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const username = loginUsername?.value.trim();
    const password = loginPassword?.value ?? "";

    if (!username || !password) {
        if (loginError) loginError.textContent = "Masukkan username dan password.";
        return;
    }

    const account = Object.entries(ACCOUNT_MAP).find(
        ([name]) => name.toLowerCase() === username.toLowerCase()
    )?.[1];

    if (!account) {
        if (loginError) loginError.textContent = "Username atau password salah.";
        return;
    }

    if (loginError) loginError.textContent = "";

    if (loginButton) {
        loginButton.disabled = true;
        loginButton.textContent = "Signing in...";
    }

    try {
        await loginUser(account.email, password);
        console.log("Login berhasil.");
    } catch (error) {
        console.error("Login error:", error);

        const errorMessages = {
            "auth/invalid-credential": "Username atau password salah.",
            "auth/user-not-found": "Username atau password salah.",
            "auth/wrong-password": "Username atau password salah.",
            "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi nanti.",
            "auth/network-request-failed": "Koneksi internet bermasalah.",
            "auth/operation-not-allowed": "Metode login Firebase belum diaktifkan.",
            "auth/invalid-api-key": "Konfigurasi Firebase API Key tidak valid.",
            "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "API Key Firebase tidak valid. Periksa konfigurasi Firebase."
        };

        if (loginError) {
            loginError.textContent =
                errorMessages[error.code] ||
                "Login gagal. Periksa konfigurasi dan koneksi Firebase.";
        }
    } finally {
        if (loginButton) {
            loginButton.disabled = false;
            loginButton.textContent = "Sign In";
        }
    }
});

/* LOGOUT */
sidebarReady.then(() => {
    const logoutButton = document.getElementById("logoutButton");

    logoutButton?.addEventListener("click", async () => {
        try {
            await logoutUser();
            console.log("Logout berhasil.");
        } catch (error) {
            console.error("Logout error:", error);
            alert("Gagal logout. Silakan coba kembali.");
        }
    });
});
