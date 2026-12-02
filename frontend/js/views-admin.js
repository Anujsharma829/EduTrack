// Users & roles, Database viewer, Profile, Settings

// ---------- Users ----------
const US = { q: "", role: "" };
App.routes.users = {
  roles: ["admin"],
  async render(el) {
    el.innerHTML = heading("Users & Roles", "Control who can sign in and what they can do.", `<button class="btn btn-primary" data-action="user-form">＋ Add user</button>`) +
      `<section class="panel"><div class="notice"><strong>Admin</strong>: full access · <strong>Staff</strong>: students, fees, attendance · <strong>Student</strong>: own profile, fees and attendance only. New self-registrations become Students.</div>
      <div class="toolbar"><input class="input grow" id="uQ" placeholder="Search name or email…" value="${esc(US.q)}"><select class="input" id="uRole">${[["", "All roles"], ["admin", "Admin"], ["staff", "Staff"], ["student", "Student"]].map(([v, l]) => `<option value="${v}" ${US.role === v ? "selected" : ""}>${l}</option>`).join("")}</select></div><div id="uTable">${loading()}</div></section>`;
    $id("uQ").addEventListener("input", debounce((e) => { US.q = e.target.value; loadUsers(); }));
    $id("uRole").addEventListener("change", (e) => { US.role = e.target.value; loadUsers(); });
    await loadUsers();
  }
};
async function loadUsers() {
  const p = new URLSearchParams(); US.q && p.set("q", US.q); US.role && p.set("role", US.role);
  const list = await api(`/users?${p}`); App.userList = list;
  $id("uTable").innerHTML = list.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Last login</th><th>Joined</th><th></th></tr></thead><tbody>
    ${list.map((u) => { const me = u._id === App.user._id; return `<tr><td>${person(u.name + (me ? " (you)" : ""), u.email)}</td><td><span class="pill ${u.role === "admin" ? "blue" : u.role === "staff" ? "amber" : "grey"}">${u.role}</span></td><td>${u.active ? '<span class="pill">Active</span>' : '<span class="pill red">Disabled</span>'}</td><td>${u.lastLogin ? fmtDate(u.lastLogin) : "Never"}</td><td>${fmtDate(u.createdAt)}</td>
    <td><div class="row-actions"><button class="btn btn-light btn-sm" data-action="user-form" data-id="${u._id}">Edit</button>${me ? "" : `<button class="btn btn-danger btn-sm" data-action="user-delete" data-id="${u._id}" data-name="${esc(u.name)}">Delete</button>`}</div></td></tr>`; }).join("")}</tbody></table></div>` : empty("☺", "No users found");
}
App.actions["user-form"] = ({ id }) => {
  const u = id ? App.userList.find((x) => x._id === id) : {};
  formModal({
    title: id ? "Edit user" : "Add user", submit: "Save",
    fields: `<div class="grid-2">${fld("Full name *", "name", u.name, { req: 1 })}${id ? fld("Email", "email", u.email, { attrs: "disabled" }) : fld("Email *", "email", "", { type: "email", req: 1 })}</div>
      <div class="grid-2">${sel("Role", "role", [["admin", "Admin"], ["staff", "Staff"], ["student", "Student"]], u.role || "staff")}${sel("Account", "active", [["true", "Active"], ["false", "Disabled"]], String(u.active ?? true))}</div>
      ${fld(id ? "Set new password (optional)" : "Password *", id ? "newPassword" : "password", "", { type: "password", req: !id, hint: "Min 8 characters, with a letter and a number", attrs: 'autocomplete="new-password"' })}`,
    async onSubmit(d) {
      if (id) await api(`/users/${id}`, { method: "PUT", body: { name: d.name, role: d.role, active: d.active === "true", newPassword: d.newPassword || undefined } });
      else await api("/users", { method: "POST", body: { name: d.name, email: d.email, role: d.role, password: d.password } });
      closeModal(); toast("User saved.", "ok"); loadUsers();
    }
  });
};
App.actions["user-delete"] = async ({ id, name }) => {
  if (!(await confirmBox(`Delete user ${name}?`))) return;
  await api(`/users/${id}`, { method: "DELETE" }); toast("User deleted.", "ok"); loadUsers();
};

// ---------- Database ----------
const DB = { name: "", page: 1, pages: 1 };
App.routes.database = {
  roles: ["admin"],
  async render(el) {
    const o = await api("/database/overview");
    el.innerHTML = heading("Database", "See exactly where your data is stored.", `<button class="btn btn-primary" data-action="db-backup">⬇ Download backup (JSON)</button>`) + `
    <section class="stats-grid">
      <article class="stat-card"><div class="stat-top"><span>Database</span><span class="stat-icon">⛁</span></div><div class="stat-value" style="font-size:22px">${esc(o.database)}</div><div class="stat-note">MongoDB (Mongoose ${esc(o.mongooseVersion)})</div></article>
      <article class="stat-card"><div class="stat-top"><span>Server</span><span class="stat-icon teal">☁</span></div><div class="stat-value" style="font-size:22px">${esc(o.host)}</div><div class="stat-note">Connection string in <code>backend/.env</code></div></article>
      <article class="stat-card"><div class="stat-top"><span>Status</span><span class="stat-icon green">●</span></div><div class="stat-value" style="font-size:22px;text-transform:capitalize">${esc(o.state)}</div><div class="stat-note">Live connection</div></article>
      <article class="stat-card"><div class="stat-top"><span>Total documents</span><span class="stat-icon orange">≣</span></div><div class="stat-value">${o.totalDocuments}</div><div class="stat-note">${o.collections.length} collections</div></article>
    </section>
    <section class="panel"><div class="panel-header"><div><h2 class="panel-title">Collections</h2><div class="panel-subtitle">Click “Browse” to view stored documents. Password hashes are never shown.</div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Collection</th><th>Documents</th><th>Fields</th><th></th></tr></thead><tbody>
      ${o.collections.map((c) => `<tr><td><strong>${esc(c.name)}</strong><div class="person-sub">model ${esc(c.model)}</div></td><td>${c.count}</td><td><div class="chips">${c.fields.filter((f) => !f.startsWith("_")).slice(0, 9).map((f) => `<span class="chip">${esc(f)}</span>`).join("")}</div></td><td class="right"><button class="btn btn-light btn-sm" data-action="db-browse" data-name="${c.name}">Browse</button></td></tr>`).join("")}</tbody></table></div></section>
    <section class="panel mt hidden" id="dbViewer"></section>`;
  }
};
async function loadCollection() {
  const box = $id("dbViewer"); box.classList.remove("hidden");
  const r = await api(`/database/collections/${DB.name}?page=${DB.page}&limit=5`); DB.pages = r.pages;
  box.innerHTML = `<div class="panel-header"><div><h2 class="panel-title">${esc(r.name)}</h2><div class="panel-subtitle">${r.total} document${r.total === 1 ? "" : "s"} · newest first</div></div></div>
    <pre class="json-box">${esc(JSON.stringify(r.docs, null, 2))}</pre>
    <div class="pager"><span>Page ${r.page} of ${r.pages}</span><div><button class="btn btn-light btn-sm" data-action="db-page" data-dir="-1" ${r.page <= 1 ? "disabled" : ""}>← Prev</button><button class="btn btn-light btn-sm" data-action="db-page" data-dir="1" ${r.page >= r.pages ? "disabled" : ""}>Next →</button></div></div>`;
}
App.actions["db-browse"] = async ({ name }) => { DB.name = name; DB.page = 1; await loadCollection(); $id("dbViewer").scrollIntoView({ behavior: "smooth", block: "start" }); };
App.actions["db-page"] = ({ dir }) => { DB.page = Math.min(Math.max(DB.page + Number(dir), 1), DB.pages); return loadCollection(); };
App.actions["db-backup"] = async () => {
  const res = await api("/database/backup", { raw: true });
  if (!res.ok) throw new Error("Backup failed.");
  const a = document.createElement("a"); a.href = URL.createObjectURL(await res.blob()); a.download = `edutrack-backup-${isoDate()}.json`; a.click(); URL.revokeObjectURL(a.href);
  toast("Backup downloaded.", "ok");
};

// ---------- Profile ----------
App.routes.profile = {
  roles: ["admin", "staff", "student"],
  async render(el) {
    const u = App.user;
    el.innerHTML = heading("My profile", "Your personal information and account details.") + `
    <section class="content-grid" style="grid-template-columns:1fr 1.5fr">
      <article class="panel"><div class="panel-body" style="text-align:center;padding-top:28px"><div class="avatar lg" style="margin:auto">${esc(initials(u.name))}</div><h2 style="margin-top:14px">${esc(u.name)}</h2><div class="muted">${esc(u.email)}</div><div style="margin-top:10px"><span class="pill blue">${roleLabel(u.role)}</span></div></div>
        <dl class="kv" style="margin-top:18px"><dt>Phone</dt><dd>${esc(u.phone || "—")}</dd><dt>Member since</dt><dd>${fmtDate(u.createdAt)}</dd><dt>Last sign-in</dt><dd>${u.lastLogin ? fmtDate(u.lastLogin) : "—"}</dd><dt>About</dt><dd>${esc(u.bio || "—")}</dd></dl></article>
      <article class="panel"><div class="panel-header"><h2 class="panel-title">Edit profile</h2></div><div class="panel-body">
        <form id="profileForm"><div class="form-error hidden" id="pErr"></div>
          ${fld("Full name", "name", u.name, { req: 1 })}${fld("Email", "email", u.email, { attrs: "disabled", hint: "Email cannot be changed. Contact the administrator if needed." })}${fld("Phone", "phone", u.phone)}${area("About", "bio", u.bio, { attrs: 'maxlength="300"' })}
          <button class="btn btn-primary" type="submit">Save changes</button></form></div></article>
    </section>`;
    $id("profileForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target;
      try { const r = await api("/auth/me", { method: "PUT", body: { name: f.name.value.trim(), phone: f.phone.value.trim(), bio: f.bio.value.trim() } }); App.user = r.user; refreshUserUI(); toast("Profile updated.", "ok"); route(); }
      catch (ex) { $id("pErr").textContent = ex.message; $id("pErr").classList.remove("hidden"); }
    });
  }
};

// ---------- Settings ----------
const SET = { tab: "preferences" };
App.routes.settings = {
  roles: ["admin", "staff", "student"],
  async render(el) {
    const tabs = [["preferences", "Preferences"], ["security", "Security"], ...(isAdmin() ? [["institute", "Institute"]] : [])];
    if (!tabs.find(([t]) => t === SET.tab)) SET.tab = "preferences";
    el.innerHTML = heading("Settings", "Customise EduTrack and manage your account security.") +
      `<section class="panel"><div class="tabs">${tabs.map(([t, l]) => `<button class="tab ${SET.tab === t ? "active" : ""}" data-action="set-tab" data-tab="${t}">${l}</button>`).join("")}</div><div class="panel-body" id="setBody" style="max-width:640px"></div></section>`;
    renderSettingsTab();
  }
};
App.actions["set-tab"] = ({ tab }) => { SET.tab = tab; document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tab)); renderSettingsTab(); };

function renderSettingsTab() {
  const box = $id("setBody"), u = App.user, s = App.settings;
  if (SET.tab === "preferences") {
    box.innerHTML = `<form id="prefForm"><div class="form-error hidden" id="sErr"></div>${sel("Theme", "theme", [["light", "Light"], ["dark", "Dark"]], u.preferences?.theme || "light")}${sel("Rows per page (tables)", "rowsPerPage", [5, 10, 20, 50].map((n) => [n, n]), u.preferences?.rowsPerPage || 10)}<button class="btn btn-primary" type="submit">Save preferences</button></form>`;
    $id("prefForm").elements.theme.addEventListener("change", (e) => applyTheme(e.target.value));
    $id("prefForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target;
      try { const r = await api("/auth/me", { method: "PUT", body: { preferences: { theme: f.theme.value, rowsPerPage: Number(f.rowsPerPage.value) } } }); App.user = r.user; applyTheme(r.user.preferences.theme); toast("Preferences saved.", "ok"); }
      catch (ex) { $id("sErr").textContent = ex.message; $id("sErr").classList.remove("hidden"); }
    });
  } else if (SET.tab === "security") {
    box.innerHTML = `<form id="pwForm"><div class="form-error hidden" id="sErr"></div>
      ${fld("Current password", "currentPassword", "", { type: "password", req: 1, attrs: 'autocomplete="current-password"' })}${fld("New password", "newPassword", "", { type: "password", req: 1, attrs: 'autocomplete="new-password"', hint: "At least 8 characters, with a letter and a number." })}${fld("Confirm new password", "confirm", "", { type: "password", req: 1, attrs: 'autocomplete="new-password"' })}
      <button class="btn btn-primary" type="submit">Change password</button></form>
      <hr style="border:0;border-top:1px solid var(--line);margin:26px 0"><h3>Session</h3><p class="muted">Sign out of this device.</p><button class="btn btn-light" data-action="logout">Sign out</button>`;
    $id("pwForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target, err = $id("sErr"); err.classList.add("hidden");
      if (f.newPassword.value !== f.confirm.value) { err.textContent = "New passwords do not match."; err.classList.remove("hidden"); return; }
      try { const r = await api("/auth/change-password", { method: "PUT", body: { currentPassword: f.currentPassword.value, newPassword: f.newPassword.value } }); Store.save(r.token, !!localStorage.getItem("edutrack_token")); f.reset(); toast("Password changed.", "ok"); }
      catch (ex) { err.textContent = ex.message; err.classList.remove("hidden"); }
    });
  } else {
    box.innerHTML = `<form id="instForm"><div class="form-error hidden" id="sErr"></div>${fld("Institute name", "instituteName", s.instituteName, { req: 1 })}${fld("Address", "address", s.address)}<div class="grid-2">${fld("Contact email", "email", s.email)}${fld("Contact phone", "phone", s.phone)}</div>
      <div class="grid-2">${fld("Currency symbol", "currency", s.currency, { attrs: 'maxlength="4"' })}${fld("Academic year", "academicYear", s.academicYear)}</div>
      <label class="check" style="margin-bottom:16px"><input type="checkbox" name="allowRegistration" ${s.allowRegistration ? "checked" : ""}> Allow new people to register (as students)</label>
      <button class="btn btn-primary" type="submit">Save institute settings</button></form>`;
    $id("instForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target;
      try { App.settings = await api("/settings", { method: "PUT", body: { instituteName: f.instituteName.value, address: f.address.value, email: f.email.value, phone: f.phone.value, currency: f.currency.value || "₹", academicYear: f.academicYear.value, allowRegistration: f.allowRegistration.checked } }); refreshUserUI(); toast("Institute settings saved.", "ok"); }
      catch (ex) { $id("sErr").textContent = ex.message; $id("sErr").classList.remove("hidden"); }
    });
  }
}
