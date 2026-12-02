// Core: app state, UI helpers, modal, router
const App = { user: null, settings: null, routes: {}, actions: {}, charts: [], courses: null };

const money = (n) => `${App.settings?.currency || "₹"}${Number(n || 0).toLocaleString("en-IN")}`;
const isStaffLike = () => ["admin", "staff"].includes(App.user?.role);
const isAdmin = () => App.user?.role === "admin";
const $id = (id) => document.getElementById(id);

// ---------- small HTML builders ----------
const fld = (label, name, v = "", o = {}) => `<div class="field"><label for="f_${name}">${label}</label><input id="f_${name}" name="${name}" type="${o.type || "text"}" value="${esc(v)}" ${o.req ? "required" : ""} ${o.attrs || ""} placeholder="${esc(o.ph || "")}">${o.hint ? `<small>${o.hint}</small>` : ""}</div>`;
const sel = (label, name, options, v = "", o = {}) => `<div class="field"><label for="f_${name}">${label}</label><select id="f_${name}" name="${name}" ${o.req ? "required" : ""}>${o.blank ? `<option value="">${o.blank}</option>` : ""}${options.map(([val, text]) => `<option value="${esc(val)}" ${String(val) === String(v) ? "selected" : ""}>${esc(text)}</option>`).join("")}</select></div>`;
const area = (label, name, v = "", o = {}) => `<div class="field"><label for="f_${name}">${label}</label><textarea id="f_${name}" name="${name}" rows="${o.rows || 3}" ${o.attrs || ""}>${esc(v)}</textarea></div>`;
const heading = (title, sub = "", actions = "") => `<div class="page-heading"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div><div class="actions">${actions}</div></div>`;
const loading = (t = "Loading…") => `<div class="loading"><div class="spinner"></div>${t}</div>`;
const empty = (icon, title, text = "") => `<div class="empty-state"><div class="empty-icon">${icon}</div><strong>${title}</strong>${text}</div>`;
const person = (name, sub) => `<div class="person"><div class="avatar">${esc(initials(name))}</div><div><div class="person-name">${esc(name)}</div><div class="person-sub">${esc(sub || "")}</div></div></div>`;
const feePill = (s) => ({ paid: '<span class="pill">Paid</span>', partial: '<span class="pill amber">Partial</span>', unpaid: '<span class="pill red">Unpaid</span>', "n/a": '<span class="pill grey">—</span>' }[s] || "");
const statusPill = (s) => `<span class="pill ${s === "active" ? "" : s === "alumni" ? "blue" : s === "on-leave" ? "amber" : "grey"}">${esc(s)}</span>`;
const pagerHTML = (st) => `<div class="pager"><span>Showing page ${st.page} of ${st.pages} · ${st.total} record${st.total === 1 ? "" : "s"}</span><div><button class="btn btn-light btn-sm" data-action="page" data-dir="-1" ${st.page <= 1 ? "disabled" : ""}>← Prev</button><button class="btn btn-light btn-sm" data-action="page" data-dir="1" ${st.page >= st.pages ? "disabled" : ""}>Next →</button></div></div>`;
const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const roleLabel = (r) => ({ admin: "Administrator", staff: "Staff", student: "Student" }[r] || r);

async function getCourses(force) {
  if (!App.courses || force) App.courses = isStaffLike() ? await api("/courses") : [];
  return App.courses;
}

// ---------- modal ----------
function closeModal() { $id("modalRoot").innerHTML = ""; }
function openModal({ title, body, size = "" }) {
  $id("modalRoot").innerHTML = `<div class="modal-backdrop" data-action="modal-backdrop"><div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h3>${esc(title)}</h3><button class="modal-x" data-action="close-modal" aria-label="Close">×</button></div>${body}</div></div>`;
  const first = $id("modalRoot").querySelector("input:not([type=hidden]):not([disabled]),select");
  if (first) setTimeout(() => first.focus(), 30);
}
// Modal with a form. onSubmit receives plain object of values.
function formModal({ title, fields, submit = "Save", size = "", onSubmit }) {
  openModal({ title, size, body: `<form id="mForm" novalidate><div class="modal-body"><div class="form-error hidden" id="mErr" role="alert"></div>${fields}</div><div class="modal-foot"><button type="button" class="btn btn-light" data-action="close-modal">Cancel</button><button type="submit" class="btn btn-primary">${submit}</button></div></form>` });
  const form = $id("mForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("[type=submit]"); const err = $id("mErr");
    err.classList.add("hidden"); btn.disabled = true;
    try {
      const data = Object.fromEntries(new FormData(form).entries());
      form.querySelectorAll("input[type=checkbox]").forEach((c) => (data[c.name] = c.checked));
      await onSubmit(data, form);
    } catch (ex) { err.textContent = ex.message; err.classList.remove("hidden"); btn.disabled = false; }
  });
  return form;
}
function confirmBox(message, okLabel = "Delete") {
  return new Promise((resolve) => {
    openModal({ title: "Please confirm", size: "sm", body: `<div class="modal-body"><p style="margin:0">${esc(message)}</p></div><div class="modal-foot"><button class="btn btn-light" data-action="confirm-no">Cancel</button><button class="btn btn-danger" data-action="confirm-yes">${okLabel}</button></div>` });
    App._confirm = resolve;
  });
}

// ---------- actions (event delegation; no inline handlers) ----------
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]"); if (!el) return;
  const name = el.dataset.action;
  if (name === "modal-backdrop") { if (e.target === el) closeModal(); return; }
  if (name === "close-modal") return closeModal();
  if (name === "confirm-yes" || name === "confirm-no") { closeModal(); App._confirm?.(name === "confirm-yes"); return; }
  if (name === "logout") { Store.clear(); location.href = "index.html"; return; }
  const fn = App.actions[name]; if (fn) { e.preventDefault(); Promise.resolve(fn(el.dataset, el)).catch((ex) => toast(ex.message, "error")); }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

// ---------- navigation / router ----------
const NAV = [
  { id: "dashboard", icon: "▦", label: "Dashboard", roles: ["admin", "staff"] },
  { id: "dashboard", icon: "▦", label: "My Dashboard", roles: ["student"] },
  { id: "students", icon: "♙", label: "Students", roles: ["admin", "staff"] },
  { id: "teachers", icon: "♧", label: "Teachers", roles: ["admin", "staff"] },
  { id: "courses", icon: "▤", label: "Courses & Fees", roles: ["admin", "staff"] },
  { id: "fees", icon: "₹", label: "Payments", roles: ["admin", "staff"] },
  { id: "attendance", icon: "◷", label: "Attendance", roles: ["admin", "staff"] },
  { group: "Administration", roles: ["admin"] },
  { id: "users", icon: "☺", label: "Users & Roles", roles: ["admin"] },
  { id: "database", icon: "⛁", label: "Database", roles: ["admin"] },
  { group: "Account", roles: ["admin", "staff", "student"] },
  { id: "profile", icon: "◉", label: "My Profile", roles: ["admin", "staff", "student"] },
  { id: "settings", icon: "⚙", label: "Settings", roles: ["admin", "staff", "student"] }
];
function renderNav(active) {
  $id("nav").innerHTML = NAV.filter((n) => n.roles.includes(App.user.role)).map((n) =>
    n.group ? `<div class="nav-label">${n.group}</div>` : `<a class="nav-link ${n.id === active ? "active" : ""}" href="#/${n.id}"><span class="nav-icon">${n.icon}</span>${n.label}</a>`).join("");
}
const TITLES = { dashboard: "Dashboard", students: "Students", teachers: "Teachers", courses: "Courses & Fees", fees: "Payments", attendance: "Attendance", users: "Users & Roles", database: "Database", profile: "My Profile", settings: "Settings" };

async function route() {
  if (!App.user) return;
  App.charts.forEach((c) => c.destroy()); App.charts = [];
  const [name = "dashboard", ...params] = (location.hash.replace(/^#\/?/, "") || "dashboard").split("/");
  const def = App.routes[name];
  const view = $id("view");
  $id("sidebar").classList.remove("open"); $id("sbBackdrop").classList.remove("show");
  if (!def) { view.innerHTML = empty("🧭", "Page not found", `<br><a class="text-link" href="#/dashboard">Go to dashboard</a>`); return; }
  if (!def.roles.includes(App.user.role)) { view.innerHTML = empty("🔒", "Access denied", "<br>Your role does not have permission to open this page."); renderNav(""); return; }
  renderNav(name); $id("crumb").textContent = TITLES[name] || name;
  document.title = `${TITLES[name] || "EduTrack"} | EduTrack`;
  view.innerHTML = loading();
  try { await def.render(view, params); }
  catch (e) { view.innerHTML = empty("⚠️", "Something went wrong", `${esc(e.message)}`); }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

function refreshUserUI() {
  const u = App.user;
  $id("tbAvatar").textContent = initials(u.name); $id("tbName").textContent = u.name; $id("tbRole").textContent = roleLabel(u.role);
  $id("sbName").textContent = App.settings?.instituteName || "EduTrack"; $id("sbRole").textContent = `Signed in as ${roleLabel(u.role)}`;
  $id("instShort").textContent = roleLabel(u.role);
}
