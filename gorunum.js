// Temalar (Klasik, Kubbe, Gece, Ebru) ve yedek
(() => {
  const ST = window._edepstate;
  const get = (k) => localStorage.getItem(k);
  const KEYS = ["konya_gecmis_v1", SETTINGS_KEY, "konya_fs", "konya_gorunum", "konya_hatim"];

  // --- Yedek: geçmiş, font boyutu, görünüm, hatim de dahil ---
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
    let ek = null;
    try { ek = JSON.parse(raw).ek; } catch (_) {}
    if (!ek) return;
    KEYS.forEach((k) => { if (typeof ek[k] === "string") safeStorageSet(k, ek[k]); });
    setTimeout(() => location.reload(), 800);
  };
  navigator.storage?.persist?.().catch(() => {});

  // --- Görünüm chip grubunu modal'a ekle ---
  const colors = { klasik: "#183729", kubbe: "#0b3d3b", gece: "#000000", ebru: "#f6f0e2" };
  const VALID_LOOKS = ["klasik", "kubbe", "gece", "ebru"];

  const group = document.createElement("div");
  group.className = "setting-group";
  group.innerHTML =
    '<div class="setting-label">Görünüm</div>' +
    '<div class="chip-row two">' +
    [["klasik", "Klasik"], ["kubbe", "Yeşil Kubbe"], ["gece", "Gece Siyahı"], ["ebru", "Ebru"]]
      .map(([v, t]) => `<button class="chip" data-look="${v}" type="button">${t}</button>`).join("") +
    "</div>";

  const modalHead = modalEl.querySelector(".modal-head");
  if (modalHead) modalHead.after(group);

  // --- İlk look yüklemesi (store üzerinden) ---
  const initialLook = VALID_LOOKS.includes(get("konya_gorunum")) ? get("konya_gorunum") : "klasik";
  ST.set("look", initialLook);

  // --- applyTheme override ---
  // Base applyTheme: store.theme = settings-resolved (dark/light/auto sonrası)
  // Bu override: look'a göre efektif temayı zorlar ve store'u senkron tutar.
  const oldTheme = applyTheme;
  applyTheme = () => {
    oldTheme(); // ST.theme = settings-resolved

    const look = ST.get("look") || "klasik";
    const baseTheme = ST.get("theme"); // oldTheme sonrası: 'dark' | 'light'

    // Efektif tema: look = klasik → settings'e bırak; diğerleri → zorla
    const effectiveTheme = look === "klasik"
      ? baseTheme
      : (look === "ebru" ? "light" : "dark");

    // Store'u güncelle → DOM_SYNC otomatik olarak
    // body.dataset.look = look, body.dataset.theme = effectiveTheme
    ST.patch({ look, theme: effectiveTheme });

    // Meta theme-color
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = colors[look] || colors.klasik;

    // Chip active durumu
    group.querySelectorAll(".chip").forEach((c) =>
      c.classList.toggle("active", c.dataset.look === look)
    );
  };

  // --- setLook: chip tıklamaları ---
  function setLook(v) {
    if (!VALID_LOOKS.includes(v)) return;
    if (ST.get("look") === v) return; // idempotent
    safeStorageSet("konya_gorunum", v);
    ST.set("look", v);
    // Edep rengi period aynı kalsa bile palet değişebilir → zorla yeniden hesapla
    if (typeof lastEdepPeriod !== "undefined") lastEdepPeriod = "";
    applyTheme();
    renderTimes(true);
  }

  group.onclick = (e) => {
    const c = e.target.closest(".chip");
    if (c) setLook(c.dataset.look);
  };

  // --- Klasik tema chip'ine tıklayınca look "klasik"e dönsün ---
  // Not: app.js'in themeChips listener'ı da çalışır, sıralama:
  // 1) app.js: settings.theme = yeni değer → applyTheme
  // 2) bu listener: setLook("klasik") → applyTheme (idempotent olduğu için hızlı çıkar)
  const themeChips = document.getElementById("themeChips");
  if (themeChips) {
    themeChips.addEventListener("click", (e) => {
      if (e.target.closest(".chip")) setLook("klasik");
    });
  }

  // --- Bir sahne (bg) seçilince look "klasik"e dönsün ---
  const bgChips = document.getElementById("bgChips");
  if (bgChips) {
    bgChips.addEventListener("click", (e) => {
      if (e.target.closest(".chip")) {
        document.querySelector('.chip[data-look="klasik"]')?.click();
      }
    });
  }
})();
// İlk yüklemede doğru görünüm uygulansın
applyTheme();