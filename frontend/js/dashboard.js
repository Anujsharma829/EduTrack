document.addEventListener("DOMContentLoaded", async () => {
    requireDemoSession();
    setupMobileMenu();
    setupLogout();
    const today = document.getElementById("todayDate");
    if (today) today.textContent = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date());

    try {
        const students = await apiRequest("/students");
        const list = Array.isArray(students) ? students : [];
        document.getElementById("totalStudents").textContent = list.length;
        document.getElementById("recentCount").textContent = `${list.length} record${list.length === 1 ? "" : "s"}`;
        const tbody = document.getElementById("recentStudents");
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state"><div class="empty-icon">🎓</div><strong>No students added yet</strong>Add your first student from the Students page.</div></td></tr>`;
        } else {
            tbody.innerHTML = list.slice(-5).reverse().map(student => `
                <tr>
                    <td><div class="student-cell"><div class="student-avatar">${getInitials(student.name)}</div><div><div class="student-name">${escapeHTML(student.name || "Unnamed")}</div><div class="student-email">${escapeHTML(student.email || "No email")}</div></div></div></td>
                    <td>${escapeHTML(student.course || "—")}</td>
                    <td>${student.age ?? "—"}</td>
                    <td><span class="pill">Active</span></td>
                </tr>`).join("");
        }
    } catch (error) {
        document.getElementById("totalStudents").textContent = "—";
        document.getElementById("recentStudents").innerHTML = `<tr><td colspan="4"><div class="empty-state"><strong>Could not load student data</strong>${escapeHTML(error.message)}<br>Make sure the backend and MongoDB are running.</div></td></tr>`;
    }
});

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}
