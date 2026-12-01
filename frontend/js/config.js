// Keep this URL in sync with the port used by your Express server.
const API_BASE_URL = "http://localhost:5000";

function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function getInitials(name = "Student") {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() || "").join("");
}

async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
}

function setupMobileMenu() {
    const button = document.getElementById("mobileMenuButton");
    const sidebar = document.querySelector(".sidebar");
    if (button && sidebar) button.addEventListener("click", () => sidebar.classList.toggle("open"));
}

function setupLogout() {
    document.querySelectorAll("[data-logout]").forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            sessionStorage.removeItem("edutrackDemoSession");
            window.location.href = "index.html";
        });
    });
}

function requireDemoSession() {
    // Demo-only navigation guard. This is NOT secure authentication.
    if (sessionStorage.getItem("edutrackDemoSession") !== "active") {
        window.location.href = "index.html";
    }
}
