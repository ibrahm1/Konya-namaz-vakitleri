// Temalar (Klasik, Kubbe, Gece, Ebru) ve yedek
(() => {
  const get = (k) => localStorage.getItem(k);
  const KEYS = ["konya_gecmis_v1", SETTINGS_KEY, "konya_fs", "konya_gorunum", "konya_hatim"];

  // Yedek: geçmiş ve ayarlar da dahil
  const oldBuild = buildBackupPayload;
  buildBackupPayload = () => {
    const o = JSON.parse(oldBuild());
    o.ek = {};
    KEYS.forEach((k) => { const v = get(k); if (v != null) o.ek[k] = v; });
    return JSON.stringify(o);
  };
  const oldApply = applyBackupPayload;
  applyBackupPayload = (raw) => {
    oldApply(raw);
    const ek = JSON.parse(raw).ek;
    if (!ek) return;
    KEYS.forEach((k) => { if (typeof ek[k] === "string") safeStorageSet(k, ek[k]); });
    setTimeout(() => location.reload(), 800);
  };
  // Kalıcı depolama izni
  navigator.storage?.persist?.().catch(() => {});

  // Görünümler
  let look = get("konya_gorunum") || "klasik";
  const colors = { klasik: "#183729", kubbe: "#0b3d3b", gece: "#000000", ebru: "#f6f0e2" };
  const group = document.createElement("div");
  group.className = "setting-group";
  group.innerHTML = '<div class="setting-label">Görünüm</div><div class="chip-row two">' + [["klasik", "Klasik"], ["kubbe", "Yeşil Kubbe"], ["gece", "Gece Siyahı"], ["ebru", "Ebru"]].map(([v, t]) => `<button class="chip" data-look="${v}" type="button">${t}</button>`).join("") + "</div>";
  modalEl.querySelector(".modal-head").after(group);
  const oldTheme = applyTheme;
  applyTheme = () => {
    oldTheme();
    document.body.dataset.look = look;
    if (look !== "klasik") document.body.dataset.theme = look === "ebru" ? "light" : "dark";
    document.querySelector('meta[name="theme-color"]').content = colors[look];
    group.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.dataset.look === look));
  };
  function setLook(v) { look = v; safeStorageSet("konya_gorunum", v); lastEdepPeriod = ""; applyTheme(); renderTimes(true); }
  group.onclick = (e) => { const c = e.target.closest(".chip"); if (c) setLook(c.dataset.look); };
  document.getElementById("themeChips").addEventListener("click", (e) => { if (e.target.closest(".chip")) setLook("klasik"); });

})();

// Bir sahne seçilince görünüm Klasik'e döner, yoksa seçim örtülü kalır
document.getElementById("bgChips").addEventListener("click", (e) => {
  if (e.target.closest(".chip")) document.querySelector('.chip[data-look="klasik"]')?.click();
});
