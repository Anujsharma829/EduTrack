document.addEventListener("DOMContentLoaded", async () => {
  const page = document.body.dataset.page;
  const $ = (id) => document.getElementById(id);
  const msg = $("msg"), ok = $("ok"), btn = $("submitBtn");
  const showErr = (t) => { msg.textContent = t; msg.classList.remove("hidden"); ok?.classList.add("hidden"); };
  const busy = (on, label) => { btn.disabled = on; btn.dataset.label ||= btn.textContent; btn.textContent = on ? label : btn.dataset.label; };

  // Already signed in? go straight to the app (except on reset page)
  if (Store.token && (page === "login" || page === "register")) {
    try { await api("/auth/me"); location.replace("app.html"); return; } catch { Store.clear(); }
  }
  // Institute name + whether registration is open
  api("/settings/public").then((s) => {
    if ($("instName")) $("instName").textContent = s.instituteName;
    if (!s.allowRegistration && $("regLine")) $("regLine").classList.add("hidden");
    if (!s.allowRegistration && page === "register") showErr("Registration is currently closed. Please contact the administrator.");
  }).catch(() => {});

  if (new URLSearchParams(location.search).get("expired")) showErr("Your session expired. Please sign in again.");

  if (page === "login") {
    document.querySelectorAll("[data-fill]").forEach((b) => b.addEventListener("click", () => { const [e, p] = b.dataset.fill.split("|"); $("email").value = e; $("password").value = p; }));
    $("loginForm").addEventListener("submit", async (ev) => {
      ev.preventDefault(); msg.classList.add("hidden");
      const email = $("email").value.trim(), password = $("password").value;
      if (!email || !password) return showErr("Please enter both email address and password.");
      busy(true, "Signing in…");
      try {
        const data = await api("/auth/login", { method: "POST", body: { email, password, remember: $("remember").checked } });
        Store.save(data.token, $("remember").checked);
        if (data.user.preferences?.theme) applyTheme(data.user.preferences.theme);
        location.href = "app.html";
      } catch (e) { showErr(e.message); busy(false); }
    });
  }

  if (page === "register") {
    bindStrength($("password"), $("strengthBar"));
    $("registerForm").addEventListener("submit", async (ev) => {
      ev.preventDefault(); msg.classList.add("hidden");
      const body = { name: $("name").value.trim(), email: $("email").value.trim(), phone: $("phone").value.trim(), password: $("password").value };
      if (!body.name || !body.email || !body.password) return showErr("Name, email and password are required.");
      if (body.password !== $("confirm").value) return showErr("Passwords do not match.");
      busy(true, "Creating account…");
      try {
        const data = await api("/auth/register", { method: "POST", body });
        Store.save(data.token, false);
        location.href = "app.html";
      } catch (e) { showErr(e.message); busy(false); }
    });
  }

  if (page === "forgot") {
    $("forgotForm").addEventListener("submit", async (ev) => {
      ev.preventDefault(); msg.classList.add("hidden");
      const email = $("email").value.trim();
      if (!email) return showErr("Please enter your email address.");
      busy(true, "Sending…");
      try {
        const data = await api("/auth/forgot-password", { method: "POST", body: { email } });
        ok.textContent = data.message;
        if (data.devResetLink) { ok.appendChild(document.createElement("br")); const a = document.createElement("a"); a.href = data.devResetLink; a.textContent = "Open reset link →"; ok.appendChild(a); }
        ok.classList.remove("hidden");
      } catch (e) { showErr(e.message); }
      busy(false);
    });
  }

  if (page === "reset") {
    const token = new URLSearchParams(location.search).get("token");
    if (!token) showErr("This reset link is invalid. Please request a new one.");
    bindStrength($("password"), $("strengthBar"));
    $("resetForm").addEventListener("submit", async (ev) => {
      ev.preventDefault(); msg.classList.add("hidden");
      if ($("password").value !== $("confirm").value) return showErr("Passwords do not match.");
      busy(true, "Updating…");
      try {
        const data = await api("/auth/reset-password", { method: "POST", body: { token, password: $("password").value } });
        ok.textContent = data.message + " Redirecting to sign in…"; ok.classList.remove("hidden"); $("resetForm").classList.add("hidden");
        setTimeout(() => (location.href = "index.html"), 1800);
      } catch (e) { showErr(e.message); busy(false); }
    });
  }
});
