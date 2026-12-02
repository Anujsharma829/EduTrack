// Shared helpers used by every page
const Store = {
  get token() { return localStorage.getItem("edutrack_token") || sessionStorage.getItem("edutrack_token"); },
  save(token, remember) {
    localStorage.removeItem("edutrack_token"); sessionStorage.removeItem("edutrack_token");
    (remember ? localStorage : sessionStorage).setItem("edutrack_token", token);
  },
  clear() { localStorage.removeItem("edutrack_token"); sessionStorage.removeItem("edutrack_token"); }
};

async function api(path, { method = "GET", body, raw } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (Store.token) headers.Authorization = `Bearer ${Store.token}`;
  let res;
  try { res = await fetch(`${API_BASE_URL}/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error("Cannot reach the server. Make sure the backend is running."); }
  if (raw) return res;
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && Store.token && !path.startsWith("/auth/login")) {
    Store.clear();
    if (!/index\.html$|\/$/.test(location.pathname)) location.href = "index.html?expired=1";
  }
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));
const initials = (n = "U") => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("");
const fmtDate = (d) => d ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(d)) : "—";
const isoDate = (d = new Date()) => new Date(d).toISOString().slice(0, 10);

function toast(message, type = "") {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = message; t.className = `toast show ${type}`;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = "toast"), 3200);
}

function applyTheme(theme) { document.documentElement.setAttribute("data-theme", theme === "dark" ? "dark" : "light"); try { localStorage.setItem("edutrack_theme", theme); } catch {} }
try { applyTheme(localStorage.getItem("edutrack_theme") || "light"); } catch {}

function passwordStrength(pw) {
  let s = 0;
  if (pw.length >= 8) s++; if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}
function bindStrength(input, bar) {
  if (!input || !bar) return;
  const colors = ["#d94b55", "#d94b55", "#c88716", "#159b72", "#159b72"];
  input.addEventListener("input", () => { const s = input.value ? passwordStrength(input.value) : 0; bar.style.width = `${s * 25}%`; bar.style.background = colors[s]; });
}
// Show/hide password buttons
document.addEventListener("click", (e) => {
  const b = e.target.closest(".pw-toggle"); if (!b) return;
  const input = b.parentElement.querySelector("input");
  input.type = input.type === "password" ? "text" : "password"; b.textContent = input.type === "password" ? "Show" : "Hide";
});
