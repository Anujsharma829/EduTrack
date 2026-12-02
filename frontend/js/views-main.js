// Dashboard + Students
const PALETTE = ["#315efb", "#13b8a6", "#f59e0b", "#a855f7", "#ef4444", "#64748b"];
function barChart(rows) {
  const max = Math.max(...rows.map((r) => r.amount), 1);
  if (rows.every((r) => !r.amount)) return empty("📊", "No collections yet");
  return `<div class="bars">${rows.map((r) => `<div class="bar-col" title="${esc(r.label)}: ${money(r.amount)}"><span class="bar-val">${r.amount >= 1000 ? Math.round(r.amount / 1000) + "k" : r.amount}</span><div class="bar" style="height:${Math.max((r.amount / max) * 100, 2)}%"></div><span class="bar-lbl">${esc(r.label)}</span></div>`).join("")}</div>`;
}
function donutChart(rows) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (!total) return empty("🎓", "No students yet");
  let acc = 0; const stops = rows.map((r, i) => { const from = (acc / total) * 100; acc += r.value; return `${PALETTE[i % PALETTE.length]} ${from}% ${(acc / total) * 100}%`; }).join(",");
  return `<div class="donut-wrap"><div class="donut" style="background:conic-gradient(${stops})"><div class="donut-hole"><strong>${total}</strong><span>students</span></div></div><div class="legend">${rows.map((r, i) => `<div><i style="background:${PALETTE[i % PALETTE.length]}"></i>${esc(r.label)} <strong>${r.value}</strong></div>`).join("")}</div></div>`;
}

// ---------- Dashboard ----------
App.routes.dashboard = {
  roles: ["admin", "staff", "student"],
  async render(el) { return isStaffLike() ? staffDashboard(el) : studentDashboard(el); }
};

async function staffDashboard(el) {
  const d = await api("/dashboard/stats");
  const f = d.fees, c = d.counts;
  const hr = new Date().getHours(); const greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  el.innerHTML = `
    ${heading(`${greet}, ${esc(App.user.name.split(" ")[0])} 👋`, "Here’s what’s happening at " + esc(App.settings.instituteName) + " today.",
      `<a class="btn btn-light" href="#/fees">Collect fee</a><a class="btn btn-primary" href="#/students">＋ Add student</a>`)}
    <section class="stats-grid">
      <article class="stat-card"><div class="stat-top"><span>Total students</span><span class="stat-icon">♙</span></div><div class="stat-value">${c.students}</div><div class="stat-note">${c.activeStudents} active · ${c.courses} courses</div></article>
      <article class="stat-card"><div class="stat-top"><span>Fees collected</span><span class="stat-icon green">₹</span></div><div class="stat-value">${money(f.collected)}</div><div class="stat-note">${money(f.thisMonth)} this month</div></article>
      <article class="stat-card"><div class="stat-top"><span>Pending dues</span><span class="stat-icon red">!</span></div><div class="stat-value">${money(f.pending)}</div><div class="stat-note">${f.collectionRate}% of ${money(f.expected)} collected</div></article>
      <article class="stat-card"><div class="stat-top"><span>Latest attendance</span><span class="stat-icon orange">◷</span></div><div class="stat-value">${d.attendance ? d.attendance.percent + "%" : "—"}</div><div class="stat-note">${d.attendance ? "on " + fmtDate(d.attendance.date) : "Not marked yet"} · ${c.teachers} teachers</div></article>
    </section>
    <section class="content-grid">
      <article class="panel"><div class="panel-header"><div><h2 class="panel-title">Fee collection</h2><div class="panel-subtitle">Last 6 months</div></div></div><div class="chart-box" id="chMonthly"></div></article>
      <article class="panel"><div class="panel-header"><div><h2 class="panel-title">Students per course</h2><div class="panel-subtitle">Enrolment split</div></div></div><div class="chart-box" id="chCourse"></div></article>
    </section>
    <section class="content-grid even">
      <article class="panel"><div class="panel-header"><div><h2 class="panel-title">Recent payments</h2><div class="panel-subtitle">Latest fee collections</div></div><a class="text-link" href="#/fees">View all →</a></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Receipt</th><th class="right">Amount</th></tr></thead><tbody>
        ${d.recentPayments.map((p) => `<tr><td>${person(p.student?.name || "Deleted", fmtDate(p.paidOn))}</td><td><a class="text-link" href="#" data-action="receipt" data-id="${p._id}">${esc(p.receiptNo)}</a></td><td class="right"><strong>${money(p.amount)}</strong></td></tr>`).join("") || `<tr><td colspan="3">${empty("💳", "No payments yet")}</td></tr>`}
        </tbody></table></div></article>
      <article class="panel"><div class="panel-header"><div><h2 class="panel-title">${isAdmin() ? "Recent activity" : "New students"}</h2><div class="panel-subtitle">${isAdmin() ? "Audit trail of actions" : "Recently admitted"}</div></div></div><div class="panel-body">
        ${isAdmin() ? (d.activity.map((a) => `<div class="list-item"><div><strong>${esc(a.userName)}</strong> ${esc(a.action)} <span class="muted">${esc(a.entity)}</span><div class="person-sub">${esc(a.details || "")}</div></div><span class="muted nowrap">${fmtDate(a.createdAt)}</span></div>`).join("") || empty("📝", "No activity yet"))
          : (d.recentStudents.map((s) => `<div class="list-item">${person(s.name, s.course?.name)}<span class="muted">${fmtDate(s.createdAt)}</span></div>`).join("") || empty("🎓", "No students yet"))}
      </div></article>
    </section>`;
  $id("chMonthly").innerHTML = barChart(d.monthly);
  $id("chCourse").innerHTML = donutChart(d.perCourse);
}

async function studentDashboard(el) {
  const d = await api("/dashboard/me");
  if (!d.student) { el.innerHTML = heading(`Welcome, ${esc(App.user.name.split(" ")[0])} 👋`) + `<div class="panel">${empty("🎓", "No student record linked yet", `<br>Your account (${esc(App.user.email)}) is not linked to a student record. Please ask the office to add a student with this email address.`)}</div>`; return; }
  el.innerHTML = heading(`Welcome, ${esc(App.user.name.split(" ")[0])} 👋`, "Your course, fees and attendance at a glance.") + studentProfileHTML(d, false);
}

// Shared by student detail (staff) and student dashboard (self)
function studentProfileHTML(d, canPay) {
  const s = d.student, f = d.fees, pct = f.payable ? Math.min(100, Math.round((f.paid / f.payable) * 100)) : 0;
  return `
  <section class="stats-grid">
    <article class="stat-card"><div class="stat-top"><span>Total payable</span><span class="stat-icon">▤</span></div><div class="stat-value">${money(f.payable)}</div><div class="stat-note">Course fee ${money(f.total)}${f.discount ? " − discount " + money(f.discount) : ""}</div></article>
    <article class="stat-card"><div class="stat-top"><span>Paid</span><span class="stat-icon green">✓</span></div><div class="stat-value">${money(f.paid)}</div><div class="stat-note">${pct}% of payable</div></article>
    <article class="stat-card"><div class="stat-top"><span>Due</span><span class="stat-icon red">!</span></div><div class="stat-value">${money(f.due)}</div><div class="stat-note">${feePill(f.status)}</div></article>
    <article class="stat-card"><div class="stat-top"><span>Attendance</span><span class="stat-icon orange">◷</span></div><div class="stat-value">${d.attendance.percent ?? "—"}${d.attendance.percent != null ? "%" : ""}</div><div class="stat-note">${d.attendance.total ? d.attendance.present + " of " + d.attendance.total + " classes" : "No classes marked yet"}</div></article>
  </section>
  <section class="content-grid">
    <article class="panel"><div class="panel-header"><div><h2 class="panel-title">Payment history</h2><div class="panel-subtitle">${d.payments.length} payment${d.payments.length === 1 ? "" : "s"}</div></div>${canPay && f.due > 0 ? `<button class="btn btn-primary btn-sm" data-action="pay" data-student="${s._id}">＋ Collect fee</button>` : ""}</div>
      <div style="padding:0 20px 16px"><div class="progress"><i style="width:${pct}%"></i></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Receipt</th><th>Date</th><th>Mode</th><th class="right">Amount</th><th></th></tr></thead><tbody>
      ${d.payments.map((p) => `<tr><td>${esc(p.receiptNo)}</td><td>${fmtDate(p.paidOn)}</td><td style="text-transform:uppercase">${esc(p.mode)}</td><td class="right"><strong>${money(p.amount)}</strong></td><td class="right"><button class="btn btn-light btn-sm" data-action="receipt" data-id="${p._id}">Receipt</button></td></tr>`).join("") || `<tr><td colspan="5">${empty("💳", "No payments yet")}</td></tr>`}
      </tbody></table></div></article>
    <article class="panel"><div class="panel-header"><h2 class="panel-title">Student details</h2>${statusPill(s.status)}</div>
      <dl class="kv"><dt>Name</dt><dd>${esc(s.name)}</dd><dt>Roll no.</dt><dd>${esc(s.rollNo)}</dd><dt>Course</dt><dd>${esc(s.course?.name || "—")}</dd><dt>Email</dt><dd>${esc(s.email)}</dd><dt>Phone</dt><dd>${esc(s.phone || "—")}</dd><dt>Age / Gender</dt><dd>${s.age ?? "—"} · ${esc(s.gender || "—")}</dd><dt>Guardian</dt><dd>${esc(s.guardianName || "—")}</dd><dt>Address</dt><dd>${esc(s.address || "—")}</dd><dt>Admitted on</dt><dd>${fmtDate(s.admissionDate)}</dd></dl>
    </article>
  </section>`;
}

// ---------- Students ----------
const SS = { page: 1, pages: 1, total: 0, q: "", course: "", status: "", sort: "newest" };

App.routes.students = {
  roles: ["admin", "staff"],
  async render(el, params) {
    if (params[0]) return studentDetail(el, params[0]);
    const courses = await getCourses(true);
    el.innerHTML = `${heading("Students", "Manage admissions, profiles and fee status.", `<button class="btn btn-light" data-action="export-students">⬇ Export CSV</button><button class="btn btn-primary" data-action="student-form">＋ Add student</button>`)}
      <section class="panel"><div class="panel-header"><div><h2 class="panel-title">All students</h2><div class="panel-subtitle" id="stCount"></div></div></div>
        <div class="toolbar"><input class="input grow" id="stQ" placeholder="Search name, email, roll no, phone…" value="${esc(SS.q)}">
          <select class="input" id="stCourse"><option value="">All courses</option>${courses.map((c) => `<option value="${c._id}" ${SS.course === c._id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
          <select class="input" id="stStatus">${[["", "Any status"], ["active", "Active"], ["inactive", "Inactive"], ["alumni", "Alumni"]].map(([v, l]) => `<option value="${v}" ${SS.status === v ? "selected" : ""}>${l}</option>`).join("")}</select>
          <select class="input" id="stSort">${[["newest", "Newest first"], ["oldest", "Oldest first"], ["name", "Name A–Z"]].map(([v, l]) => `<option value="${v}" ${SS.sort === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div id="stTable">${loading()}</div></section>`;
    const reload = () => { SS.page = 1; loadStudents(); };
    $id("stQ").addEventListener("input", debounce((e) => { SS.q = e.target.value; reload(); }));
    $id("stCourse").addEventListener("change", (e) => { SS.course = e.target.value; reload(); });
    $id("stStatus").addEventListener("change", (e) => { SS.status = e.target.value; reload(); });
    $id("stSort").addEventListener("change", (e) => { SS.sort = e.target.value; reload(); });
    await loadStudents();
  }
};

function studentQuery(page, limit) {
  const p = new URLSearchParams({ page, limit, sort: SS.sort });
  if (SS.q) p.set("q", SS.q); if (SS.course) p.set("course", SS.course); if (SS.status) p.set("status", SS.status);
  return p.toString();
}
async function loadStudents() {
  const box = $id("stTable"); if (!box) return;
  try {
    const r = await api(`/students?${studentQuery(SS.page, App.user.preferences?.rowsPerPage || 10)}`);
    Object.assign(SS, { page: r.page, pages: r.pages, total: r.total });
    $id("stCount").textContent = `${r.total} student${r.total === 1 ? "" : "s"} found`;
    box.innerHTML = r.data.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Course</th><th>Fee status</th><th class="right">Due</th><th>Status</th><th></th></tr></thead><tbody>
      ${r.data.map((s) => `<tr><td><a href="#/students/${s._id}">${person(s.name, `${s.rollNo} · ${s.email}`)}</a></td><td>${esc(s.course?.name || "—")}</td><td>${feePill(s.fees.status)}</td><td class="right">${s.fees.due ? money(s.fees.due) : "—"}</td><td>${statusPill(s.status)}</td>
      <td><div class="row-actions"><a class="btn btn-light btn-sm" href="#/students/${s._id}">View</a><button class="btn btn-light btn-sm" data-action="student-form" data-id="${s._id}">Edit</button>${isAdmin() ? `<button class="btn btn-danger btn-sm" data-action="student-delete" data-id="${s._id}" data-name="${esc(s.name)}">Delete</button>` : ""}</div></td></tr>`).join("")}</tbody></table></div>${pagerHTML(SS)}`
      : empty("🗂️", SS.q || SS.course || SS.status ? "No matching students" : "No students yet", SS.q || SS.course || SS.status ? "<br>Try another search or filter." : "<br>Click “Add student” to create the first record.");
  } catch (e) { box.innerHTML = empty("⚠️", "Unable to load students", `<br>${esc(e.message)}`); }
}

async function studentDetail(el, id) {
  const d = await api(`/students/${id}`);
  el.innerHTML = heading(`<a class="muted" href="#/students">Students</a> / ${esc(d.student.name)}`, `${esc(d.student.rollNo)} · ${esc(d.student.course?.name || "")}`,
    `<button class="btn btn-light" data-action="student-form" data-id="${id}" data-return="detail">Edit</button>${d.fees.due > 0 ? `<button class="btn btn-primary" data-action="pay" data-student="${id}">Collect fee</button>` : ""}`) + studentProfileHTML(d, true);
}

App.actions.page = ({ dir }) => { SS.page = Math.min(Math.max(SS.page + Number(dir), 1), SS.pages); return loadStudents(); };

App.actions["student-form"] = async ({ id, return: ret }) => {
  const courses = await getCourses();
  if (!courses.length) { toast("Add a course first (Courses & Fees).", "error"); return; }
  let s = {};
  if (id) s = (await api(`/students/${id}`)).student;
  formModal({
    title: id ? "Edit student" : "Add new student", size: "wide", submit: id ? "Save changes" : "Add student",
    fields: `<div class="grid-2">${fld("Full name *", "name", s.name, { req: 1 })}${fld("Email *", "email", s.email, { type: "email", req: 1 })}</div>
      <div class="grid-3">${fld("Phone", "phone", s.phone)}${fld("Age", "age", s.age ?? "", { type: "number", attrs: 'min="3" max="100"' })}${sel("Gender", "gender", [["male", "Male"], ["female", "Female"], ["other", "Other"]], s.gender || "", { blank: "Select" })}</div>
      <div class="grid-2">${sel("Course *", "course", courses.map((c) => [c._id, `${c.name} (${money(c.totalFee)})`]), s.course?._id || s.course?.id || "", { req: 1, blank: "Select course" })}${fld("Fee discount", "discount", s.discount || 0, { type: "number", attrs: 'min="0"', hint: "Scholarship / concession in " + (App.settings.currency || "₹") })}</div>
      <div class="grid-3">${fld("Guardian name", "guardianName", s.guardianName)}${sel("Status", "status", [["active", "Active"], ["inactive", "Inactive"], ["alumni", "Alumni"]], s.status || "active")}${fld("Admission date", "admissionDate", isoDate(s.admissionDate || new Date()), { type: "date" })}</div>
      ${fld("Address", "address", s.address)}`,
    async onSubmit(data) {
      if (data.age === "") delete data.age;
      data.discount = Number(data.discount || 0);
      await api(id ? `/students/${id}` : "/students", { method: id ? "PUT" : "POST", body: data });
      closeModal(); toast(id ? "Student updated." : "Student added.", "ok");
      App.courses = null; route();
    }
  });
};

App.actions["student-delete"] = async ({ id, name }) => {
  if (!(await confirmBox(`Delete ${name}? This cannot be undone.`))) return;
  await api(`/students/${id}`, { method: "DELETE" }); toast("Student deleted.", "ok"); loadStudents();
};

App.actions["export-students"] = async () => {
  const rows = [["Roll No", "Name", "Email", "Phone", "Course", "Age", "Status", "Payable", "Paid", "Due"]];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const r = await api(`/students?${studentQuery(page, 100)}`); pages = r.pages;
    r.data.forEach((s) => rows.push([s.rollNo, s.name, s.email, s.phone, s.course?.name, s.age, s.status, s.fees.payable, s.fees.paid, s.fees.due]));
  }
  if (rows.length === 1) return toast("There are no student records to export.", "error");
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" })); a.download = "edutrack-students.csv"; a.click(); URL.revokeObjectURL(a.href);
};
