// Courses & fee structure, Teachers, Payments, Attendance

// ---------- Courses & fee structure ----------
App.routes.courses = {
  roles: ["admin", "staff"],
  async render(el) {
    const courses = await getCourses(true);
    el.innerHTML = heading("Courses & Fee structure", "Each course has fee components. A student’s payable amount is the course total minus any discount.", isAdmin() ? `<button class="btn btn-primary" data-action="course-form">＋ Add course</button>` : "") +
      (courses.length ? `<div class="course-grid">${courses.map((c) => `<article class="panel course-card">
        <div style="display:flex;justify-content:space-between;gap:10px"><div><h3>${esc(c.name)}</h3><div class="muted">${esc(c.code)} · ${esc(c.duration || "—")}</div></div>${c.active ? '<span class="pill">Active</span>' : '<span class="pill grey">Inactive</span>'}</div>
        <p class="muted">${esc(c.description || "")}</p>
        ${c.feeComponents.map((f) => `<div class="fee-line"><span>${esc(f.title)}</span><strong>${money(f.amount)}</strong></div>`).join("") || '<div class="muted">No fee components defined.</div>'}
        <div class="fee-total"><span>Total fee</span><span>${money(c.totalFee)}</span></div>
        <div class="muted" style="margin-top:6px">${c.studentCount} enrolled student${c.studentCount === 1 ? "" : "s"}</div>
        ${isAdmin() ? `<div class="row-actions" style="margin-top:14px;justify-content:flex-start"><button class="btn btn-light btn-sm" data-action="course-form" data-id="${c._id}">Edit</button><button class="btn btn-danger btn-sm" data-action="course-delete" data-id="${c._id}" data-name="${esc(c.name)}">Delete</button></div>` : ""}</article>`).join("")}</div>`
        : `<div class="panel">${empty("▤", "No courses yet", isAdmin() ? "<br>Add a course with its fee structure to start admitting students." : "")}</div>`);
  }
};

const feeRowHTML = (t = "", a = "") => `<div class="fee-row"><input class="input" name="ft" placeholder="Fee title (e.g. Tuition)" value="${esc(t)}"><input class="input" name="fa" type="number" min="0" placeholder="Amount" value="${esc(a)}"><button type="button" class="btn btn-danger btn-sm" data-action="fee-row-del" aria-label="Remove">×</button></div>`;
App.actions["fee-row-add"] = () => { $id("feeRows").insertAdjacentHTML("beforeend", feeRowHTML()); updateFeeTotal(); };
App.actions["fee-row-del"] = (d, el) => { el.closest(".fee-row").remove(); updateFeeTotal(); };
function updateFeeTotal() { const t = [...document.querySelectorAll("#feeRows [name=fa]")].reduce((s, i) => s + (Number(i.value) || 0), 0); const out = $id("feeTotal"); if (out) out.textContent = money(t); }
document.addEventListener("input", (e) => { if (e.target.name === "fa") updateFeeTotal(); });

App.actions["course-form"] = async ({ id }) => {
  const c = id ? (await getCourses()).find((x) => x._id === id) : { feeComponents: [{ title: "Tuition fee", amount: "" }] };
  formModal({
    title: id ? "Edit course" : "Add course", size: "wide", submit: "Save course",
    fields: `<div class="grid-2">${fld("Course name *", "name", c.name, { req: 1 })}${fld("Course code *", "code", c.code, { req: 1, ph: "e.g. FSWD" })}</div>
      <div class="grid-2">${fld("Duration", "duration", c.duration, { ph: "e.g. 6 months" })}${sel("Status", "active", [["true", "Active"], ["false", "Inactive"]], String(c.active ?? true))}</div>
      ${area("Description", "description", c.description, { rows: 2 })}
      <label style="font-weight:600;font-size:12.5px;display:block;margin-bottom:8px">Fee structure</label><div id="feeRows">${(c.feeComponents || []).map((f) => feeRowHTML(f.title, f.amount)).join("")}</div>
      <div style="display:flex;justify-content:space-between;align-items:center"><button type="button" class="btn btn-light btn-sm" data-action="fee-row-add">＋ Add fee component</button><strong>Total: <span id="feeTotal">${money((c.feeComponents || []).reduce((s, f) => s + Number(f.amount || 0), 0))}</span></strong></div>`,
    async onSubmit(data, form) {
      const titles = [...form.querySelectorAll("[name=ft]")].map((i) => i.value.trim()), amounts = [...form.querySelectorAll("[name=fa]")].map((i) => i.value);
      const feeComponents = titles.map((title, i) => ({ title, amount: Number(amounts[i] || 0) })).filter((f) => f.title);
      if (!feeComponents.length) throw new Error("Add at least one fee component.");
      await api(id ? `/courses/${id}` : "/courses", { method: id ? "PUT" : "POST", body: { name: data.name, code: data.code, duration: data.duration, description: data.description, active: data.active === "true", feeComponents } });
      closeModal(); toast("Course saved.", "ok"); route();
    }
  });
};
App.actions["course-delete"] = async ({ id, name }) => {
  if (!(await confirmBox(`Delete course “${name}”?`))) return;
  await api(`/courses/${id}`, { method: "DELETE" }); toast("Course deleted.", "ok"); route();
};

// ---------- Teachers ----------
const TS = { q: "" };
App.routes.teachers = {
  roles: ["admin", "staff"],
  async render(el) {
    el.innerHTML = heading("Teachers", "Faculty and instructors.", isAdmin() ? `<button class="btn btn-primary" data-action="teacher-form">＋ Add teacher</button>` : "") +
      `<section class="panel"><div class="toolbar" style="padding-top:18px"><input class="input grow" id="tQ" placeholder="Search name, email, department…" value="${esc(TS.q)}"></div><div id="tTable">${loading()}</div></section>`;
    $id("tQ").addEventListener("input", debounce((e) => { TS.q = e.target.value; loadTeachers(); }));
    await loadTeachers();
  }
};
async function loadTeachers() {
  const list = await api(`/teachers?q=${encodeURIComponent(TS.q)}`); App.teachers = list;
  $id("tTable").innerHTML = list.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Teacher</th><th>Department</th><th>Designation</th><th>Phone</th><th>Status</th>${isAdmin() ? "<th></th>" : ""}</tr></thead><tbody>
    ${list.map((t) => `<tr><td>${person(t.name, t.email)}</td><td>${esc(t.department || "—")}</td><td>${esc(t.designation || "—")}</td><td>${esc(t.phone || "—")}</td><td>${statusPill(t.status)}</td>
    ${isAdmin() ? `<td><div class="row-actions"><button class="btn btn-light btn-sm" data-action="teacher-form" data-id="${t._id}">Edit</button><button class="btn btn-danger btn-sm" data-action="teacher-delete" data-id="${t._id}" data-name="${esc(t.name)}">Delete</button></div></td>` : ""}</tr>`).join("")}</tbody></table></div>` : empty("♧", "No teachers found");
}
App.actions["teacher-form"] = ({ id }) => {
  const t = id ? App.teachers.find((x) => x._id === id) : {};
  formModal({
    title: id ? "Edit teacher" : "Add teacher", submit: "Save",
    fields: `<div class="grid-2">${fld("Full name *", "name", t.name, { req: 1 })}${fld("Email *", "email", t.email, { type: "email", req: 1 })}</div>
      <div class="grid-2">${fld("Phone", "phone", t.phone)}${fld("Joined on", "joinedOn", isoDate(t.joinedOn || new Date()), { type: "date" })}</div>
      <div class="grid-3">${fld("Department", "department", t.department)}${fld("Designation", "designation", t.designation)}${sel("Status", "status", [["active", "Active"], ["on-leave", "On leave"], ["inactive", "Inactive"]], t.status || "active")}</div>`,
    async onSubmit(data) { await api(id ? `/teachers/${id}` : "/teachers", { method: id ? "PUT" : "POST", body: data }); closeModal(); toast("Teacher saved.", "ok"); loadTeachers(); }
  });
};
App.actions["teacher-delete"] = async ({ id, name }) => {
  if (!(await confirmBox(`Delete teacher ${name}?`))) return;
  await api(`/teachers/${id}`, { method: "DELETE" }); toast("Teacher deleted.", "ok"); loadTeachers();
};

// ---------- Payments ----------
const PS = { tab: "payments", page: 1, pages: 1, total: 0, q: "", mode: "", from: "", to: "" };
App.routes.fees = {
  roles: ["admin", "staff"],
  async render(el) {
    el.innerHTML = heading("Fees & Payments", "Collect fees, track dues and print receipts.", `<button class="btn btn-primary" data-action="pay">＋ Collect fee</button>`) +
      `<section class="panel"><div class="tabs"><button class="tab ${PS.tab === "payments" ? "active" : ""}" data-action="fee-tab" data-tab="payments">Payment history</button><button class="tab ${PS.tab === "dues" ? "active" : ""}" data-action="fee-tab" data-tab="dues">Pending dues</button></div><div id="feeBody">${loading()}</div></section>`;
    await loadFeeTab();
  }
};
App.actions["fee-tab"] = ({ tab }) => { PS.tab = tab; PS.page = 1; document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tab)); return loadFeeTab(); };
App.actions["fee-page"] = ({ dir }) => { PS.page = Math.min(Math.max(PS.page + Number(dir), 1), PS.pages); return loadFeeTab(true); };

async function loadFeeTab(keepToolbar) {
  const box = $id("feeBody");
  if (PS.tab === "dues") {
    const r = await api("/payments/dues");
    box.innerHTML = `<div class="notice">Total pending: <strong>${money(r.totalDue)}</strong> across ${r.data.length} student${r.data.length === 1 ? "" : "s"}.</div>` + (r.data.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Course</th><th>Phone</th><th class="right">Payable</th><th class="right">Paid</th><th class="right">Due</th><th></th></tr></thead><tbody>
      ${r.data.map((s) => `<tr><td>${person(s.name, s.rollNo)}</td><td>${esc(s.course || "—")}</td><td>${esc(s.phone || "—")}</td><td class="right">${money(s.fees.payable)}</td><td class="right">${money(s.fees.paid)}</td><td class="right"><strong style="color:var(--red)">${money(s.fees.due)}</strong></td><td class="right"><button class="btn btn-primary btn-sm" data-action="pay" data-student="${s._id}">Collect</button></td></tr>`).join("")}</tbody></table></div>` : empty("🎉", "No pending dues", "<br>All active students are fully paid."));
    return;
  }
  if (!keepToolbar || !$id("pQ")) {
    box.innerHTML = `<div class="toolbar"><input class="input grow" id="pQ" placeholder="Search receipt no, student name or roll no…" value="${esc(PS.q)}">
      <select class="input" id="pMode"><option value="">All modes</option>${["cash", "upi", "card", "bank", "cheque"].map((m) => `<option value="${m}" ${PS.mode === m ? "selected" : ""}>${m.toUpperCase()}</option>`).join("")}</select>
      <input class="input" type="date" id="pFrom" value="${PS.from}" title="From date"><input class="input" type="date" id="pTo" value="${PS.to}" title="To date"></div><div id="pTable"></div>`;
    const re = () => { PS.page = 1; loadFeeTab(true); };
    $id("pQ").addEventListener("input", debounce((e) => { PS.q = e.target.value; re(); }));
    $id("pMode").addEventListener("change", (e) => { PS.mode = e.target.value; re(); });
    $id("pFrom").addEventListener("change", (e) => { PS.from = e.target.value; re(); });
    $id("pTo").addEventListener("change", (e) => { PS.to = e.target.value; re(); });
  }
  const p = new URLSearchParams({ page: PS.page, limit: 10 }); ["q", "mode", "from", "to"].forEach((k) => PS[k] && p.set(k, PS[k]));
  const r = await api(`/payments?${p}`); Object.assign(PS, { page: r.page, pages: r.pages, total: r.total });
  $id("pTable").innerHTML = r.data.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Receipt</th><th>Student</th><th>Date</th><th>Mode</th><th>Collected by</th><th class="right">Amount</th><th></th></tr></thead><tbody>
    ${r.data.map((x) => `<tr><td><strong>${esc(x.receiptNo)}</strong></td><td>${person(x.student?.name || "Deleted student", x.student?.rollNo)}</td><td>${fmtDate(x.paidOn)}</td><td>${esc(x.mode).toUpperCase()}</td><td>${esc(x.collectedBy?.name || "—")}</td><td class="right"><strong>${money(x.amount)}</strong></td>
    <td><div class="row-actions"><button class="btn btn-light btn-sm" data-action="receipt" data-id="${x._id}">Receipt</button>${isAdmin() ? `<button class="btn btn-danger btn-sm" data-action="payment-void" data-id="${x._id}" data-no="${esc(x.receiptNo)}">Void</button>` : ""}</div></td></tr>`).join("")}</tbody></table></div>
    <div class="pager"><span>Total in this view: <strong>${money(r.totalAmount)}</strong> · page ${r.page} of ${r.pages}</span><div><button class="btn btn-light btn-sm" data-action="fee-page" data-dir="-1" ${r.page <= 1 ? "disabled" : ""}>← Prev</button><button class="btn btn-light btn-sm" data-action="fee-page" data-dir="1" ${r.page >= r.pages ? "disabled" : ""}>Next →</button></div></div>`
    : empty("💳", "No payments found", "<br>Try changing the filters or collect a new fee.");
}

App.actions["payment-void"] = async ({ id, no }) => {
  if (!(await confirmBox(`Void receipt ${no}? The amount will be added back to the student’s dues.`, "Void payment"))) return;
  await api(`/payments/${id}`, { method: "DELETE" }); toast("Payment removed.", "ok"); route();
};

App.actions.pay = async ({ student }) => {
  const list = await api("/students/options/list");
  const owing = list.filter((s) => s.fees.due > 0 || s._id === student);
  if (!owing.length) return toast("No student has pending fees.", "ok");
  const cur = owing.find((s) => s._id === student) || owing[0];
  const form = formModal({
    title: "Collect fee", submit: "Record payment",
    fields: `${sel("Student *", "student", owing.map((s) => [s._id, `${s.name} · ${s.rollNo} · due ${money(s.fees.due)}`]), cur._id, { req: 1 })}
      <div class="notice" id="dueInfo" style="margin:0 0 15px"></div>
      <div class="grid-2">${fld("Amount *", "amount", cur.fees.due, { type: "number", req: 1, attrs: 'min="1"' })}${sel("Payment mode", "mode", [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"], ["bank", "Bank transfer"], ["cheque", "Cheque"]], "upi")}</div>
      <div class="grid-2">${fld("Date", "paidOn", isoDate(), { type: "date", attrs: `max="${isoDate()}"` })}${fld("Note", "note", "", { ph: "Optional (e.g. 2nd instalment)" })}</div>`,
    async onSubmit(data) {
      data.amount = Number(data.amount);
      const p = await api("/payments", { method: "POST", body: data });
      closeModal(); toast("Payment recorded.", "ok"); showReceipt(p._id); if (location.hash.startsWith("#/students/") || location.hash === "#/fees" || location.hash === "#/dashboard") route();
    }
  });
  const upd = () => { const s = owing.find((x) => x._id === form.student.value); $id("dueInfo").innerHTML = `${esc(s.course || "")} — payable ${money(s.fees.payable)}, paid ${money(s.fees.paid)}, <strong>due ${money(s.fees.due)}</strong>`; form.amount.value = s.fees.due; form.amount.max = s.fees.due; };
  form.student.addEventListener("change", upd); upd();
};

// ---------- Receipt ----------
async function showReceipt(id) {
  const p = await api(`/payments/${id}`);
  const s = App.settings;
  openModal({ title: "Fee receipt", size: "sm", body: `<div class="modal-body"><div class="print-area"><div class="receipt"><h3>${esc(s.instituteName)}</h3><div class="sub">${esc(s.address || "")}${s.phone ? " · " + esc(s.phone) : ""}<br><strong>Fee receipt</strong></div>
    <div class="rl"><span>Receipt no.</span><strong>${esc(p.receiptNo)}</strong></div><div class="rl"><span>Date</span><strong>${fmtDate(p.paidOn)}</strong></div>
    <div class="rl"><span>Student</span><strong>${esc(p.student?.name || "—")}</strong></div><div class="rl"><span>Roll no.</span><strong>${esc(p.student?.rollNo || "—")}</strong></div>
    <div class="rl"><span>Course</span><strong>${esc(p.student?.course?.name || "—")}</strong></div><div class="rl"><span>Mode</span><strong>${esc(p.mode).toUpperCase()}</strong></div>
    ${p.note ? `<div class="rl"><span>Note</span><strong>${esc(p.note)}</strong></div>` : ""}<div class="big">${money(p.amount)}</div><div class="sub" style="margin:0">Collected by ${esc(p.collectedBy?.name || "—")}</div></div></div></div>
    <div class="modal-foot"><button class="btn btn-light" data-action="close-modal">Close</button><button class="btn btn-primary" data-action="print">🖨 Print</button></div>` });
}
App.actions.receipt = ({ id }) => showReceipt(id);
App.actions.print = () => window.print();

// ---------- Attendance ----------
const AS = { tab: "mark", course: "", date: isoDate() };
App.routes.attendance = {
  roles: ["admin", "staff"],
  async render(el) {
    const courses = (await getCourses(true)).filter((c) => c.active);
    if (!courses.length) { el.innerHTML = heading("Attendance") + `<div class="panel">${empty("◷", "No courses yet", "<br>Create a course first.")}</div>`; return; }
    if (!courses.find((c) => c._id === AS.course)) AS.course = courses[0]._id;
    el.innerHTML = heading("Attendance", "Mark daily attendance per course and review percentages.") +
      `<section class="panel"><div class="tabs"><button class="tab ${AS.tab === "mark" ? "active" : ""}" data-action="att-tab" data-tab="mark">Mark attendance</button><button class="tab ${AS.tab === "summary" ? "active" : ""}" data-action="att-tab" data-tab="summary">Summary</button></div>
      <div class="toolbar"><select class="input grow" id="aCourse">${courses.map((c) => `<option value="${c._id}" ${AS.course === c._id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select><input class="input" type="date" id="aDate" value="${AS.date}" max="${isoDate()}"></div><div id="attBody">${loading()}</div></section>`;
    $id("aCourse").addEventListener("change", (e) => { AS.course = e.target.value; loadAtt(); });
    $id("aDate").addEventListener("change", (e) => { AS.date = e.target.value; loadAtt(); });
    await loadAtt();
  }
};
App.actions["att-tab"] = ({ tab }) => { AS.tab = tab; document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tab)); $id("aDate").classList.toggle("hidden", tab === "summary"); return loadAtt(); };
async function loadAtt() {
  const box = $id("attBody"); if (!box) return;
  $id("aDate").classList.toggle("hidden", AS.tab === "summary");
  if (AS.tab === "summary") {
    const r = await api(`/attendance/summary?course=${AS.course}`);
    box.innerHTML = r.data.length ? `<div class="notice">${r.days} class day${r.days === 1 ? "" : "s"} recorded for this course.</div><div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th class="right">Present</th><th class="right">Late</th><th class="right">Absent</th><th style="width:30%">Attendance</th></tr></thead><tbody>
      ${r.data.map((s) => `<tr><td>${person(s.name, s.rollNo)}</td><td class="right">${s.present}</td><td class="right">${s.late}</td><td class="right">${s.absent}</td><td>${s.percent == null ? '<span class="muted">—</span>' : `<div style="display:flex;gap:10px;align-items:center"><div class="progress" style="flex:1"><i style="width:${s.percent}%"></i></div><strong>${s.percent}%</strong></div>`}</td></tr>`).join("")}</tbody></table></div>` : empty("◷", "No active students in this course");
    return;
  }
  if (!AS.date) return;
  const r = await api(`/attendance?course=${AS.course}&date=${AS.date}`);
  if (!r.students.length) { box.innerHTML = empty("🎓", "No active students in this course"); return; }
  box.innerHTML = `<div class="notice">${r.marked ? "Attendance was already marked for this date — you can edit and save again." : "Attendance not marked yet for this date."}</div>
    <form id="attForm">${r.students.map((s) => `<div class="att-row">${person(s.name, s.rollNo)}<div class="seg">${["present", "late", "absent"].map((st) => `<label><input type="radio" name="s_${s._id}" value="${st}" ${(s.status || "present") === st ? "checked" : ""}><span>${st[0].toUpperCase() + st.slice(1)}</span></label>`).join("")}</div></div>`).join("")}
    <div class="pager"><button type="button" class="btn btn-light btn-sm" data-action="att-all">Mark all present</button><button class="btn btn-primary" type="submit">Save attendance</button></div></form>`;
  $id("attForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const records = r.students.map((s) => ({ student: s._id, status: e.target.elements[`s_${s._id}`].value }));
    try { await api("/attendance", { method: "POST", body: { course: AS.course, date: AS.date, records } }); toast("Attendance saved.", "ok"); } catch (ex) { toast(ex.message, "error"); }
  });
}
App.actions["att-all"] = () => document.querySelectorAll('#attForm input[value=present]').forEach((i) => (i.checked = true));
