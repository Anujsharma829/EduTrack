let allStudents = [];
let editingStudentId = null;

document.addEventListener("DOMContentLoaded", async () => {
    requireDemoSession();
    setupMobileMenu();
    setupLogout();
    document.getElementById("studentForm").addEventListener("submit", saveStudent);
    document.getElementById("searchInput").addEventListener("input", renderStudents);
    document.getElementById("courseFilter").addEventListener("change", renderStudents);
    document.getElementById("addStudentButton").addEventListener("click", openAddModal);
    document.getElementById("closeModal").addEventListener("click", closeModal);
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("modalBackdrop").addEventListener("click", event => { if (event.target.id === "modalBackdrop") closeModal(); });
    document.getElementById("exportButton").addEventListener("click", exportCSV);
    await loadStudents();
});

async function loadStudents() {
    const tbody = document.getElementById("studentsTableBody");
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">Loading student records...</div></td></tr>`;
    try {
        const data = await apiRequest("/students");
        allStudents = Array.isArray(data) ? data : [];
        renderStudents();
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><strong>Unable to load students</strong>${escapeHTML(error.message)}<br>Start your Express server on port 5000 and check MongoDB.</div></td></tr>`;
        showToast("Backend connection failed. Check the server.");
    }
}

function renderStudents() {
    const query = document.getElementById("searchInput").value.trim().toLowerCase();
    const course = document.getElementById("courseFilter").value;
    const filtered = allStudents.filter(student => {
        const matchesQuery = [student.name, student.email, student.course].some(value => String(value || "").toLowerCase().includes(query));
        return matchesQuery && (!course || student.course === course);
    });
    const tbody = document.getElementById("studentsTableBody");
    document.getElementById("studentCountLabel").textContent = `${filtered.length} student${filtered.length === 1 ? "" : "s"}`;
    document.getElementById("footerCount").textContent = `${allStudents.length} total`;
    const courses = [...new Set(allStudents.map(student => student.course).filter(Boolean))].sort();
    const select = document.getElementById("courseFilter");
    const current = select.value;
    select.innerHTML = `<option value="">All courses</option>` + courses.map(item => `<option value="${escapeHTML(item)}">${escapeHTML(item)}</option>`).join("");
    select.value = courses.includes(current) ? current : "";

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="empty-icon">🗂️</div><strong>${allStudents.length ? "No matching students" : "Your student list is empty"}</strong>${allStudents.length ? "Try another search or course filter." : "Click Add Student to create your first record."}</div></td></tr>`;
        return;
    }
    tbody.innerHTML = filtered.map(student => `
        <tr>
            <td><div class="student-cell"><div class="student-avatar">${getInitials(student.name)}</div><div><div class="student-name">${escapeHTML(student.name || "Unnamed")}</div><div class="student-email">${escapeHTML(student.email || "No email")}</div></div></div></td>
            <td>${escapeHTML(student.course || "—")}</td>
            <td>${student.age ?? "—"}</td>
            <td><span class="pill">Active</span></td>
            <td><div class="table-actions"><button class="btn btn-light action-btn" onclick="editStudent('${student._id}')" aria-label="Edit student">Edit</button><button class="btn btn-danger action-btn" onclick="deleteStudent('${student._id}')" aria-label="Delete student">Delete</button></div></td>
        </tr>`).join("");
}

function openAddModal() {
    editingStudentId = null;
    document.getElementById("modalTitle").textContent = "Add new student";
    document.getElementById("studentForm").reset();
    document.getElementById("modalBackdrop").classList.add("show");
    document.getElementById("studentName").focus();
}

function editStudent(id) {
    const student = allStudents.find(item => item._id === id);
    if (!student) return;
    editingStudentId = id;
    document.getElementById("modalTitle").textContent = "Edit student";
    document.getElementById("studentName").value = student.name || "";
    document.getElementById("studentEmail").value = student.email || "";
    document.getElementById("studentCourse").value = student.course || "";
    document.getElementById("studentAge").value = student.age ?? "";
    document.getElementById("modalBackdrop").classList.add("show");
}

function closeModal() { document.getElementById("modalBackdrop").classList.remove("show"); }

async function saveStudent(event) {
    event.preventDefault();
    const student = {
        name: document.getElementById("studentName").value.trim(),
        email: document.getElementById("studentEmail").value.trim(),
        course: document.getElementById("studentCourse").value.trim(),
        age: Number(document.getElementById("studentAge").value)
    };
    if (!student.name || !student.email || !student.course || !student.age) {
        showToast("Please complete all student details.");
        return;
    }
    try {
        if (editingStudentId) {
            await apiRequest(`/students/${editingStudentId}`, { method: "PUT", body: JSON.stringify(student) });
            showToast("Student updated successfully.");
        } else {
            await apiRequest("/students", { method: "POST", body: JSON.stringify(student) });
            showToast("Student added successfully.");
        }
        closeModal();
        await loadStudents();
    } catch (error) {
        showToast(editingStudentId ? "Update API is not ready yet. Add PUT /students/:id in backend." : `Could not save student: ${error.message}`);
    }
}

async function deleteStudent(id) {
    if (!window.confirm("Are you sure you want to delete this student?")) return;
    try {
        await apiRequest(`/students/${id}`, { method: "DELETE" });
        showToast("Student deleted successfully.");
        await loadStudents();
    } catch (error) {
        showToast("Delete API is not ready yet. Add DELETE /students/:id in backend.");
    }
}

function exportCSV() {
    if (!allStudents.length) { showToast("There are no student records to export."); return; }
    const rows = [["Name", "Email", "Course", "Age"], ...allStudents.map(s => [s.name, s.email, s.course, s.age])];
    const csv = rows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a"); link.href = url; link.download = "edutrack-students.csv"; link.click(); URL.revokeObjectURL(url);
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}
