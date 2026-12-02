(async function boot() {
  if (!Store.token) { location.replace("index.html"); return; }
  try {
    const [me, settings] = await Promise.all([api("/auth/me"), api("/settings")]);
    App.user = me.user; App.settings = settings;
    applyTheme(App.user.preferences?.theme);
  } catch (e) { Store.clear(); location.replace("index.html?expired=1"); return; }
  refreshUserUI();
  $id("boot").classList.add("hidden"); $id("shell").classList.remove("hidden");
  $id("menuBtn").addEventListener("click", () => { $id("sidebar").classList.toggle("open"); $id("sbBackdrop").classList.toggle("show"); });
  $id("sbBackdrop").addEventListener("click", () => { $id("sidebar").classList.remove("open"); $id("sbBackdrop").classList.remove("show"); });
  $id("userChip").addEventListener("click", (e) => { e.stopPropagation(); $id("userDrop").classList.toggle("hidden"); });
  document.addEventListener("click", () => $id("userDrop").classList.add("hidden"));
  if (!location.hash) location.hash = "#/dashboard"; else route();
})();
