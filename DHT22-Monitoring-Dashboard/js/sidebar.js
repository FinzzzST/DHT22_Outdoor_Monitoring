
/* =====================================
   DHT22 SIDEBAR & PAGE NAVIGATION
===================================== */

let sidebarLoaded = false;
let sidebarInitialized = false;

/* LOAD SIDEBAR HTML */

async function loadSidebar() {

    if (sidebarLoaded) return;

    const mount = document.getElementById("sidebarMount");

    if (!mount) {
        throw new Error("Sidebar mount tidak ditemukan.");
    }

    const response = await fetch(
        new URL("../components/sidebar.html", import.meta.url)
    );

    if (!response.ok) {
        throw new Error("Gagal memuat sidebar.html");
    }

    mount.innerHTML = await response.text();
    sidebarLoaded = true;
}

/* PAGE CONFIGURATION */

const pageConfig = {
    overview: {
        title: "DHT22 Outdoor Monitoring",
        description: "Ringkasan kondisi suhu dan kelembapan lingkungan luar ruangan."
    },

    charts: {
        title: "Outdoor Monitoring",
        description: "Visualisasi perubahan suhu dan kelembapan udara."
    },

    "history-statistics": {
        title: "Measurement History & Statistics",
        description: "Riwayat dan statistik hasil pengukuran sensor DHT22."
    },

    settings: {
        title: "Settings",
        description: "Konfigurasi sumber data perangkat monitoring."
    },

    about: {
        title: "About DHT22 Outdoor Monitoring",
        description: "Informasi mengenai sistem dan pengembangan proyek."
    }
};

/* PAGE NAVIGATION */

function showPage(pageId, updateAddress = true) {

    const target = document.getElementById(pageId);

    if (!target || !target.classList.contains("page-view")) {
        pageId = "overview";
    }

    document.querySelectorAll(".page-view").forEach(page => {
        page.classList.toggle("active", page.id === pageId);
    });

    document.querySelectorAll(".navigation .nav-item").forEach(link => {
        const linkPage = link.getAttribute("href")?.substring(1);

        link.classList.toggle("active", linkPage === pageId);
    });

    const config = pageConfig[pageId];

    if (config) {

        const title = document.getElementById("pageTitle");
        const description = document.getElementById("pageDescription");
        const breadcrumb = document.getElementById("pageBreadcrumb");

        if (title) title.textContent = config.title;

        if (description) description.textContent = config.description;

        if (breadcrumb) {
            breadcrumb.textContent = "Outdoor Environment / " + config.title;
        }
    }

    if (updateAddress) {
        history.replaceState(null, "", `#${pageId}`);
    }

    // Resize chart setelah halaman grafik ditampilkan.
    if (pageId === "charts" && window.Chart) {

        requestAnimationFrame(() => {

            document.querySelectorAll("#charts canvas").forEach(canvas => {

                const chart = Chart.getChart(canvas);

                if (chart) chart.resize();

            });

        });
    }

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

/* INITIALIZE SIDEBAR */

function initializeSidebar() {

    if (sidebarInitialized) return;

    const toggleButton = document.getElementById("sidebarToggle");
    const overlay = document.getElementById("sidebarOverlay");

    const navLinks = document.querySelectorAll(
        ".navigation .nav-item"
    );

    function isMobile() {
        return window.innerWidth <= 768;
    }

    function updateExpandedState() {

        if (!toggleButton) return;

        const open = isMobile()
            ? document.body.classList.contains("sidebar-open")
            : !document.body.classList.contains("sidebar-collapsed");

        toggleButton.setAttribute("aria-expanded", String(open));
    }

    function closeSidebar() {

        document.body.classList.remove("sidebar-open");

        updateExpandedState();
    }

    function toggleSidebar() {

        if (isMobile()) {
            document.body.classList.toggle("sidebar-open");
        } else {
            document.body.classList.toggle("sidebar-collapsed");
        }

        updateExpandedState();
    }

    toggleButton?.addEventListener("click", toggleSidebar);

    overlay?.addEventListener("click", closeSidebar);

    /* MENU CLICK */

    navLinks.forEach(link => {

        link.addEventListener("click", event => {

            event.preventDefault();

            const pageId = link.getAttribute("href").substring(1);

            showPage(pageId);

            if (isMobile()) {
                closeSidebar();
            }
        });

    });

    /* BROWSER HASH NAVIGATION */

    window.addEventListener("hashchange", () => {

        const pageId = location.hash.substring(1) || "overview";

        showPage(pageId, false);

    });

    /* WINDOW RESIZE */

    window.addEventListener("resize", () => {

        if (isMobile()) {
            document.body.classList.remove("sidebar-collapsed");
        } else {
            document.body.classList.remove("sidebar-open");
        }

        updateExpandedState();
    });

    /* INITIAL PAGE */

    const initialPage = location.hash.substring(1) || "overview";

    showPage(initialPage, false);

    updateExpandedState();

    sidebarInitialized = true;
}

export {
    loadSidebar,
    initializeSidebar,
    showPage
};
