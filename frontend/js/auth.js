document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("loginForm");
    const error = document.getElementById("loginError");
    if (!form) return;

    form.addEventListener("submit", event => {
        event.preventDefault();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        if (!email || !password) {
            error.textContent = "Please enter both email address and password.";
            error.style.display = "block";
            return;
        }
        // Frontend demo flow only; connect this form to a real auth API before production.
        sessionStorage.setItem("edutrackDemoSession", "active");
        window.location.href = "dashboard.html";
    });
});
