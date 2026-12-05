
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

import {
    loadSidebar
} from "./sidebar.js";


/* =====================================
   LOGIN CONFIGURATION
===================================== */

// Username khusus kelompok
const GROUP_USERNAME = "DaboTeam";

// Ganti dengan EMAIL FIREBASE LAMA yang masih digunakan
const FIREBASE_LOGIN_EMAIL = "muhammaddhafintaufiqurahman@gmail.com";


/* =====================================
   ELEMENTS
===================================== */

const loginForm = document.getElementById("loginForm");
const loginUsername = document.getElementById("loginUsername");
const loginPassword = document.getElementById("loginPassword");
const loginError = document.getElementById("loginError");
const loginButton = document.getElementById("loginButton");

let dashboardInitialized = false;


/* =====================================
   LOAD SIDEBAR
===================================== */

const sidebarReady = loadSidebar()
    .then(() => true)
    .catch(error => {
        console.error("Sidebar loading error:", error);
        return false;
    });


/* =====================================
   AUTH STATE
===================================== */

observeAuth(async (user) => {

    if (user) {

        document.body.classList.add("authenticated");

        if (loginError) {
            loginError.textContent = "";
        }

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


/* =====================================
   LOGIN WITH USERNAME
===================================== */

if (loginForm) {

    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const username = loginUsername?.value.trim();
        const password = loginPassword?.value;

        // Validasi input
        if (!username || !password) {

            loginError.textContent =
                "Masukkan username dan password.";

            return;
        }

        // Validasi username kelompok
        if (username !== GROUP_USERNAME) {

            loginError.textContent =
                "Username atau password salah.";

            return;
        }

        loginError.textContent = "";

        if (loginButton) {
            loginButton.disabled = true;
            loginButton.textContent = "Signing in...";
        }

        try {

            // Firebase tetap menggunakan email internal
            await loginUser(
                FIREBASE_LOGIN_EMAIL,
                password
            );

            console.log("Login berhasil.");

        } catch (error) {

            console.error("Login error:", error);

            const errorMessages = {

                "auth/invalid-credential":
                    "Username atau password salah.",

                "auth/user-not-found":
                    "Username atau password salah.",

                "auth/wrong-password":
                    "Username atau password salah.",

                "auth/too-many-requests":
                    "Terlalu banyak percobaan. Coba lagi nanti.",

                "auth/network-request-failed":
                    "Koneksi internet bermasalah.",

                "auth/operation-not-allowed":
                    "Metode login Firebase belum diaktifkan.",

                "auth/invalid-api-key":
                    "Konfigurasi Firebase API Key tidak valid."

            };

            loginError.textContent =
                errorMessages[error.code] ||
                "Login gagal. Silakan coba kembali.";

        } finally {

            if (loginButton) {
                loginButton.disabled = false;
                loginButton.textContent = "Sign In";
            }

        }

    });

}


/* =====================================
   LOGOUT
===================================== */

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
