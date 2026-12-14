/* =====================================
   FIREBASE AUTHENTICATION
===================================== */

import {
    loginUser,
    logoutUser,
    observeAuth
} from "./firebase.js";

import {
    initializeDashboard,
    stopTimers
} from "./dashboard.js";

import { loadSidebar } from "./sidebar.js";

const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginError = document.getElementById("loginError");
const loginButton = document.getElementById("loginButton");

let dashboardInitialized = false;

const sidebarReady = loadSidebar()
    .then(() => true)
    .catch(error => {
        console.error("Sidebar loading error:", error);
        return false;
    });

observeAuth(async user => {
    if (user) {
        document.body.classList.add("authenticated");
        if (loginError) loginError.textContent = "";
        await sidebarReady;

        if (!dashboardInitialized) {
            initializeDashboard();
            dashboardInitialized = true;
        }

        console.log("User authenticated.");
    } else {
        document.body.classList.remove("authenticated");
        stopTimers();
        dashboardInitialized = false;
        loginForm?.reset();
        console.log("User belum login.");
    }
});

loginForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const email = loginEmail?.value.trim();
    const password = loginPassword?.value ?? "";

    if (!email || !password) {
        if (loginError) loginError.textContent = "Masukkan email dan password.";
        return;
    }

    if (loginError) loginError.textContent = "";
    if (loginButton) {
        loginButton.disabled = true;
        loginButton.textContent = "Signing in...";
    }

    try {
        await loginUser(email, password);
        console.log("Login berhasil.");
    } catch (error) {
        console.error("Login error:", error);

        const errorMessages = {
            "auth/invalid-credential": "Email atau password salah.",
            "auth/user-not-found": "Email atau password salah.",
            "auth/wrong-password": "Email atau password salah.",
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
