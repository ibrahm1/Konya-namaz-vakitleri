// Ana kod: vakitler, ayarlar, tesbih, ders, kaza, cüz
// ============================================================
// _edepstate — Merkezi Uygulama Deposu (v3)
// ============================================================
window._edepstate = (function () {
  const state = {
    page: 1,
    theme: "dark",
    bg: "emerald",
    tint: "emerald",
    ramadan: false,
    greeting: true,
    look: "klasik",
    fs: "",
    period: "",
    settings: null,
    tasbih: null,
    tracker: null,
    kaza: null,
    cuz: null,
    cuzNote: "",
    currentData: null,
    cacheMap: null,
  };

  const DOM_SYNC = {
    page:     (v) => { if (document.body) document.body.dataset.page = String(v); },
    theme:    (v) => { if (document.body) document.body.dataset.theme = v; },
    bg:       (v) => { if (document.body) document.body.dataset.bg = v; },
    tint:     (v) => { if (document.body) document.body.dataset.tint = v; },
    ramadan:  (v) => { if (document.body) document.body.dataset.ramadan = v ? "on" : "off"; },
    greeting: (v) => { if (document.body) document.body.dataset.greeting = v ? "on" : "off"; },
    look:     (v) => {
      if (!document.body) return;
      if (v && v !== "klasik") document.body.dataset.look = v;
      else if (v === "klasik") document.body.dataset.look = "klasik";
      else delete document.body.dataset.look;
    },
    fs:       (v) => {
      if (!document.body) return;
      if (v) document.body.dataset.fs = v;
      else delete document.body.dataset.fs;
    },
    period:   (v) => {
      if (!document.body) return;
      if (v) document.body.dataset.period = v;
      else delete document.body.dataset.period;
    },
  };

  const CLASS_KEYS = new Set(["ozel-gun", "duyuru-var", "arus", "zikirde"]);
  const listeners = new Map();

  return {
    get(key) {
      if (key === undefined) return { ...state };
      return state[key];
    },
    set(key, value) {
      const prev = state[key];
      if (prev === value) return value;
      state[key] = value;
      const sync = DOM_SYNC[key];
      if (sync) sync(value);
      const subs = listeners.get(key);
      if (subs) subs.forEach((fn) => { try { fn(value, prev); } catch (e) { console.error("[_edepstate]", key, e); } });
      return value;
    },
    patch(patch) {
      for (const k in patch) {
        if (Object.prototype.hasOwnProperty.call(patch, k)) this.set(k, patch[k]);
      }
    },
    subscribe(key, fn) {
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(fn);
      return () => { const s = listeners.get(key); if (s) s.delete(fn); };
    },
    setClass(name, on) {
      if (!CLASS_KEYS.has(name)) {
        console.warn("[_edepstate] Bilinmeyen class:", name);
        return;
      }
      if (!document.body) return;
      document.body.classList.toggle(name, Boolean(on));
    },
    hasClass(name) {
      return document.body ? document.body.classList.contains(name) : false;
    },
    snapshot() { return JSON.parse(JSON.stringify(state)); },
    hydrate(data) {
      if (!data || typeof data !== "object") return;
      for (const k in data) {
        if (!Object.prototype.hasOwnProperty.call(data, k)) continue;
        if (!(k in state)) continue;
        if (DOM_SYNC[k]) this.set(k, data[k]);
        else state[k] = data[k];
      }
    },
    keys() { return Object.keys(state); },
    dump() { console.log(JSON.parse(JSON.stringify(this.snapshot()))); return this; },
  };
})();

// ============================================================
// PERFORMANS + GÖRÜNÜM DÜZELTMELERİ (JS enjeksiyonu)
// ============================================================
(function injectPerfAndViewFixes() {
  if (document.getElementById("edep-perf-fixes")) return;
  const style = document.createElement("style");
  style.id = "edep-perf-fixes";
  style.textContent = `
    /* 1) Kenardaki yeşil tonlama katmanını kaldır */
    html body .bg-tint { display: none !important; }

    /* 2) Aurora taşmasını engelle (kenar yeşil parlaması) */
    html body #bgLayer { overflow: hidden !important; }
    html body[data-look="klasik"] #bgLayer::before { inset: 0 !important; }

    /* 3) Backdrop blur sadece gerektiğinde (high perf + blur açık) */
    html body .card,
    html body .header {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    html body[data-perf="low"] .card,
    html body[data-perf="low"] .header,
    html body[data-perf="mid"] .card,
    html body[data-perf="mid"] .header {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    html body[data-glass-blur="on"][data-perf="high"] .card,
    html body[data-glass-blur="on"][data-perf="high"] .header {
      backdrop-filter: blur(var(--glass-blur, 0px)) !important;
      -webkit-backdrop-filter: blur(var(--glass-blur, 0px)) !important;
    }

    /* 4) Sayfa geçişlerinde ghosting/kırılmayı önle */
    html body .page-panel {
      contain: layout paint style !important;
      transform: none !important;
    }
    html body .pager {
      contain: layout paint style !important;
      scroll-snap-type: x mandatory;
      overflow-x: auto;
      overscroll-behavior-x: contain;
    }
    html body .pager > .page-panel {
      scroll-snap-align: start;
      scroll-snap-stop: always;
    }

    /* 5) Ebru görünümünde arka katmanı şeffaf yap, desen #bgVeil'den gelsin */
    html body[data-look="ebru"] #bgLayer {
      background: transparent !important;
      filter: none !important;
    }
  `;
  document.head.appendChild(style);
})();

// ============================================================
// PERFORMANS TESPİTİ — Cihaz + yenileme hızı
// ============================================================
(function setupPerfDetection() {
  const memory = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  const perf = (memory <= 2 || cores <= 2) ? "low"
             : (memory >= 6 && cores >= 6) ? "high"
             : "mid";
  document.body.dataset.perf = perf;

  let lastTs = 0, count = 0, stableRounds = 0;
  function measure(ts) {
    if (document.hidden) { lastTs = 0; count = 0; requestAnimationFrame(measure); return; }
    if (!lastTs) { lastTs = ts; requestAnimationFrame(measure); return; }
    count++;
    const elapsed = ts - lastTs;
    if (elapsed >= 1000) {
      const hz = Math.round(count * 1000 / elapsed);
      if (++stableRounds >= 2) {
        const tier = hz >= 120 ? "high" : hz >= 75 ? "mid" : "low";
        if (document.body.dataset.hz !== tier) {
          document.body.dataset.hz = tier;
          document.documentElement.style.setProperty("--refresh-hz", String(hz));
        }
      }
      count = 0;
      lastTs = ts;
    }
    requestAnimationFrame(measure);
  }
  requestAnimationFrame(measure);
})();

// ---------- Sabitler ----------
    const APP_VERSION = "v1.9-pwa";
    const ALADHAN_METHOD = 13;
    const IMSAK_API_CORRECTION_MIN = 10;
    const AUTO_SYNC_INTERVAL_MS = 60 * 60 * 1000;
    const LEGACY_CACHE_KEY = "konya_vakitler_cache_v1";
    const CACHE_MAP_KEY = "konya_vakitler_cache_v2";
    const SETTINGS_KEY = "konya_vakitler_settings_v12";
    const CUSTOM_BG_KEY = "konya_custom_bg_v1";
    const TASBIH_KEY = "konya_tasbih_v1";
    const TRACKER_KEY = "konya_ders_takip_v1";
    const KAZA_KEY = "konya_kaza_namazi_v1";
    const CUZ_KEY = "konya_cuz_takip_v1";
    const CUZ_NOTE_KEY = "konya_cuz_note_v1";
    const BACKUP_MAX_BYTES = 256 * 1024;

    const ORDER = ["İmsak", "Güneş", "Öğle", "İkindi", "Akşam", "Yatsı"];
    const KAZA_PRAYERS = ["Sabah", "Öğle", "İkindi", "Akşam", "Yatsı", "Vitir"];
    const CITIES = { Konya: "Konya", Ankara: "Ankara", Istanbul: "İstanbul", Izmir: "İzmir", Bursa: "Bursa", Antalya: "Antalya" };
    const HIJRI_MONTHS_TR = {
      "Muharram": "Muharrem", "Safar": "Safer", "Rabi' al-awwal": "Rebiülevvel", "Rabi' al-thani": "Rebiülahir",
      "Jumada al-awwal": "Cemaziyelevvel", "Jumada al-thani": "Cemaziyelahir", "Rajab": "Recep", "Sha'ban": "Şaban",
      "Ramadan": "Ramazan", "Shawwal": "Şevval", "Dhu al-Qi'dah": "Zilkade", "Dhu al-Hijjah": "Zilhicce"
    };
    const FALLBACK_TODAY = {
      date: "Son senkron bekleniyor",
      times: { İmsak: "06:26", Güneş: "07:54", Öğle: "12:52", İkindi: "15:20", Akşam: "17:40", Yatsı: "19:02" },
      tomorrow: { İmsak: "06:27", Güneş: "07:54" }, updatedAt: "", lastSyncDate: ""
    };
    const DEFAULT_SETTINGS = { city: "Konya", theme: "dark", bg: "emerald", tint: "emerald", glass: 36, blur: 0, veil: 18, adhanSec: 180, ramadan: false, greeting: true, quoteMode: "mixed" };
    const SCENE_STYLES = {
      emerald: "radial-gradient(circle at 22% 18%, rgba(52,211,153,0.34), transparent 52%), radial-gradient(circle at 82% 72%, rgba(16,185,129,0.22), transparent 58%), linear-gradient(165deg, #163328 0%, #0d1f18 52%, #070e0b 100%)",
      navy: "radial-gradient(circle at 76% 18%, rgba(251,191,36,0.22), transparent 44%), radial-gradient(circle at 25% 68%, rgba(59,130,246,0.24), transparent 58%), linear-gradient(165deg, #152a47 0%, #0c192b 55%, #060c14 100%)",
      gradient: "radial-gradient(circle at 50% 15%, rgba(110,231,183,0.26), transparent 50%), radial-gradient(circle at 18% 82%, rgba(245,158,11,0.18), transparent 55%), linear-gradient(155deg, #1c4d3e 0%, #102620 55%, #08110e 100%)",
      amber: "radial-gradient(circle at 70% 24%, rgba(251,191,36,0.30), transparent 52%), radial-gradient(circle at 25% 78%, rgba(180,83,9,0.26), transparent 58%), linear-gradient(160deg, #3b2612 0%, #1e150c 55%, #0c0906 100%)",
      sapphire: "radial-gradient(circle at 30% 22%, rgba(56,189,248,0.28), transparent 50%), radial-gradient(circle at 78% 76%, rgba(99,102,241,0.22), transparent 56%), linear-gradient(160deg, #12294a 0%, #0b1629 55%, #060b14 100%)",
      silk: "radial-gradient(circle at 50% 20%, rgba(236,253,245,0.24), transparent 48%), radial-gradient(circle at 80% 80%, rgba(20,184,166,0.20), transparent 58%), linear-gradient(165deg, #213832 0%, #111f1b 55%, #080e0c 100%)"
    };

    function deepClone(obj) {
      if (typeof structuredClone === "function") {
        try { return structuredClone(obj); } catch (_) {}
      }
      return JSON.parse(JSON.stringify(obj));
    }

    const splashEl = document.getElementById("splashScreen");
    const bgLayerEl = document.getElementById("bgLayer");
    const bgVeilEl = document.getElementById("bgVeil");
    const pagerEl = document.getElementById("pager");
    const rowsEl = document.getElementById("rows");
    const dateEl = document.getElementById("dateText");
    const greetingEl = document.getElementById("greetingText");
    const nextCardEl = document.getElementById("nextCard");
    const nextTitleEl = document.getElementById("nextTitle");
    const countdownEl = document.getElementById("countdown");
    const nextTimeEl = document.getElementById("nextTime");
    const progressEl = document.getElementById("progressBar");
    const tomorrowEl = document.getElementById("tomorrowText");
    const statusEl = document.getElementById("statusText");
    const pageTwoCityEl = document.getElementById("pageTwoCity");
    const tasbihCardEl = document.getElementById("tasbihCard");
    const tasbihIncBtnEl = document.getElementById("tasbihIncBtn");
    const tasbihUndoBtnEl = document.getElementById("tasbihUndoBtn");
    const tasbihTodayMetaEl = document.getElementById("tasbihTodayMeta");
    const tasbihCountEl = document.getElementById("tasbihCount");
    const tasbihGoalTextEl = document.getElementById("tasbihGoalText");
    const undoTrackerResetBtnEl = document.getElementById("undoTrackerResetBtn");
    const trackerCelebrationEl = document.getElementById("trackerCelebration");
    const trackerProgressTextEl = document.getElementById("trackerProgressText");
    const trackerProgressBarEl = document.getElementById("trackerProgressBar");
    const pageTwoCountdownEl = document.getElementById("pageTwoCountdown");
    const kazaGridEl = document.getElementById("kazaGrid");
    const cuzNoteInputEl = document.getElementById("cuzNoteInput");
    const cuzGridEl = document.getElementById("cuzGrid");
    const cuzHeadingEl = document.getElementById("cuzHeading");
    const pageThreeSummaryEl = document.getElementById("pageThreeSummary");
    const modalVersionTitleEl = document.getElementById("modalVersionTitle");
    const ramadanInfoEl = document.getElementById("ramadanInfo");
    const modalEl = document.getElementById("settingsModal");
    const ramadanToggleEl = document.getElementById("ramadanToggle");
    const greetingToggleEl = document.getElementById("greetingToggle");
    const backupAreaEl = document.getElementById("backupArea");
    const backupStatusEl = document.getElementById("backupStatus");
    const glassSliderEl = document.getElementById("glassSlider");
    const blurSliderEl = document.getElementById("blurSlider");
    const veilSliderEl = document.getElementById("veilSlider");
    const glassValEl = document.getElementById("glassVal");
    const blurValEl = document.getElementById("blurVal");
    const veilValEl = document.getElementById("veilVal");

    const rowCache = {};
    let cacheMap = {};
    let currentData = deepClone(FALLBACK_TODAY);
    let settings = deepClone(DEFAULT_SETTINGS);
    let tasbihState = { count: 0, target: 33 };
    let kazaState = { Sabah: 0, Öğle: 0, İkindi: 0, Akşam: 0, Yatsı: 0, Vitir: 0 };
    let cuzState = Array(30).fill(false);
    let cuzNote = "";
    let trackerUndoSnapshot = null;
    let trackerUndoTimer = null;
    let prevTrackerDone = -1;
    let tasbihPulseTimer = null, storageWarnTimer = null, tickTimer = null, rafId = null, scrollIdleTimer = null;
    let activePage = 1, lastAlertBucket = "", lastCountdownSignature = "", lastEdepPeriod = "";
    let lastObservedDayKey = getLocalIsoDate();
    let lastAutoThemeHour = -1;
    let splashDismissed = false, fetchController = null, fetchGen = 0, lastSyncSuccessMs = 0, lastStatusMode = "cached", storageWarningActive = false;

    let LOCAL_VAKITLER = null;
    let localVakitlerPromise = null;

    // ---------- Yardımcılar ----------
    function lockPortraitOrientation() {
      try {
        if (screen.orientation && typeof screen.orientation.lock === "function") {
          screen.orientation.lock("portrait").catch(() => {});
        }
      } catch (_) {}
    }

    function showStorageWarning() {
      storageWarningActive = true;
      statusEl.textContent = `${getCityLabel()} · Hafıza dolu`;
      clearTimeout(storageWarnTimer);
      storageWarnTimer = setTimeout(() => { storageWarningActive = false; updateStatusLabel(lastStatusMode); }, 3200);
    }

    function safeStorageSet(key, value) { try { localStorage.setItem(key, value); return true; } catch (_) { showStorageWarning(); return false; } }
    function safeStorageRemove(key) { try { localStorage.removeItem(key); } catch (_) {} }

    function getLocalIsoDate(date = new Date()) {
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    }

    function formatAladhanDate(date = new Date()) {
      return `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;
    }

    function sanitizeClock(val, fallback) {
      if (typeof val !== "string") return fallback;
      const match = val.trim().match(/^(\d{1,2}):(\d{2})/);
      if (!match) return fallback;
      const h = Number(match[1]), m = Number(match[2]);
      if (h < 0 || h > 23 || m < 0 || m > 59) return fallback;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }

    function getCityLabel(cityKey = settings.city) { return CITIES[cityKey] || CITIES.Konya; }

    function loadTasbih() {
      try {
        const parsed = JSON.parse(localStorage.getItem(TASBIH_KEY) || "null");
        if (parsed) tasbihState = { count: Math.max(0, Number(parsed.count) || 0), target: [33, 99, 0].includes(Number(parsed.target)) ? Number(parsed.target) : 33 };
      } catch (_) {}
      window._edepstate.set("tasbih", tasbihState);
    }
    function saveTasbih() { safeStorageSet(TASBIH_KEY, JSON.stringify(tasbihState)); }

    function triggerTasbihFeedback(completedLap) {
      clearTimeout(tasbihPulseTimer);
      tasbihCardEl.classList.remove("tasbih-pulse", "lap-flash");
      tasbihCountEl.classList.remove("pop"); tasbihIncBtnEl.classList.remove("pressed");
      void tasbihCardEl.offsetWidth;
      tasbihCardEl.classList.add(completedLap ? "lap-flash" : "tasbih-pulse");
      tasbihCountEl.classList.add("pop"); tasbihIncBtnEl.classList.add("pressed");
      try { if (navigator.vibrate) navigator.vibrate(completedLap ? [28, 35, 28] : 14); } catch (_) {}
      tasbihPulseTimer = setTimeout(() => {
        tasbihCardEl.classList.remove("tasbih-pulse", "lap-flash");
        tasbihCountEl.classList.remove("pop"); tasbihIncBtnEl.classList.remove("pressed");
      }, completedLap ? 420 : 180);
    }

    function renderTasbih() {
      tasbihCountEl.textContent = String(tasbihState.count);
      if (tasbihState.target > 0) {
        const lap = Math.floor(tasbihState.count / tasbihState.target);
        const rem = tasbihState.count % tasbihState.target;
        tasbihGoalTextEl.textContent = tasbihState.count && !rem ? `Tur: ${lap} · Tur tamamlandı ✓` : `Tur: ${lap} · Kalan: ${tasbihState.target - rem}/${tasbihState.target}`;
        tasbihTodayMetaEl.textContent = `Toplam: ${tasbihState.count} · Hedef: ${tasbihState.target}`;
      } else {
        tasbihGoalTextEl.textContent = "Serbest sayım";
        tasbihTodayMetaEl.textContent = `Toplam: ${tasbihState.count} · Hedef: Serbest`;
      }
      const ring = tasbihState.target || 33;
      tasbihIncBtnEl.style.setProperty("--p", tasbihState.count && !(tasbihState.count % ring) ? "100%" : `${(tasbihState.count % ring) / ring * 100}%`);
      document.querySelectorAll("#tasbihPad .chip[data-target]").forEach((el) => el.classList.toggle("active", Number(el.dataset.target) === tasbihState.target));
    }

    const EMPTY_TRACKER = () => ({ date: getLocalIsoDate(), tesbihat: [false, false, false, false, false], mevlevi: [false], ucaylar: [false] });
    let trackerState = EMPTY_TRACKER();

    function loadTracker() {
      const today = getLocalIsoDate();
      try {
        const parsed = JSON.parse(localStorage.getItem(TRACKER_KEY) || "null");
        if (parsed && parsed.date === today) {
          trackerState = { date: today, tesbihat: Array.from({ length: 5 }, (_, i) => Boolean(parsed.tesbihat?.[i])), mevlevi: [Boolean(parsed.mevlevi?.[0])], ucaylar: [Boolean(parsed.ucaylar?.[0])] };
          window._edepstate.set("tracker", trackerState);
          return;
        }
      } catch (_) {}
      trackerState = EMPTY_TRACKER(); saveTracker();
      window._edepstate.set("tracker", trackerState);
    }
    function saveTracker() { safeStorageSet(TRACKER_KEY, JSON.stringify(trackerState)); }

    function blendHexColor(hexA, hexB, t) {
      const clamped = Math.min(1, Math.max(0, t));
      const a = [parseInt(hexA.slice(1, 3), 16), parseInt(hexA.slice(3, 5), 16), parseInt(hexA.slice(5, 7), 16)];
      const b = [parseInt(hexB.slice(1, 3), 16), parseInt(hexB.slice(3, 5), 16), parseInt(hexB.slice(5, 7), 16)];
      return `rgb(${Math.round(a[0] + (b[0] - a[0]) * clamped)}, ${Math.round(a[1] + (b[1] - a[1]) * clamped)}, ${Math.round(a[2] + (b[2] - a[2]) * clamped)})`;
    }

    function renderTracker() {
      let done = 0;
      document.querySelectorAll("#trackerList .check-box").forEach((btn) => {
        const group = btn.dataset.group, idx = Number(btn.dataset.idx);
        const isChecked = Boolean(trackerState[group]?.[idx]);
        if (isChecked) done += 1;
        btn.classList.toggle("checked", isChecked);
        btn.setAttribute("aria-pressed", String(isChecked));
      });
      const ratio = done / 7;
      const color = done === 7 ? "#16a34a" : (ratio <= 0.5 ? blendHexColor("#c2413b", "#d4a84f", ratio / 0.5) : blendHexColor("#d4a84f", "#16a34a", (ratio - 0.5) / 0.5));
      trackerProgressTextEl.textContent = `${done} / 7`;
      trackerProgressBarEl.style.width = `${(ratio * 100).toFixed(1)}%`;
      trackerProgressBarEl.style.backgroundColor = color;
      undoTrackerResetBtnEl.style.display = trackerUndoSnapshot ? "inline-block" : "none";
      const isComplete = done === 7;
      document.querySelectorAll("#trackerList .tracker-row").forEach((row) => { row.style.display = isComplete ? "none" : ""; });
      const justCompleted = prevTrackerDone >= 0 && prevTrackerDone < 7 && isComplete;
      prevTrackerDone = done;
      trackerCelebrationEl.classList.toggle("show", isComplete);
      if (justCompleted) { trackerCelebrationEl.classList.remove("celebrate"); void trackerCelebrationEl.offsetWidth; trackerCelebrationEl.classList.add("celebrate"); }
    }

    function loadKazaAndCuz() {
      try { const kp = JSON.parse(localStorage.getItem(KAZA_KEY) || "null"); if (kp) KAZA_PRAYERS.forEach((p) => { kazaState[p] = Math.max(0, Number(kp[p]) || 0); }); } catch (_) {}
      try { const cp = JSON.parse(localStorage.getItem(CUZ_KEY) || "null"); if (Array.isArray(cp)) cuzState = Array.from({ length: 30 }, (_, i) => Boolean(cp[i])); } catch (_) {}
      try { cuzNote = localStorage.getItem(CUZ_NOTE_KEY) || ""; } catch (_) { cuzNote = ""; }
      window._edepstate.set("kaza", kazaState);
      window._edepstate.set("cuz", cuzState);
      window._edepstate.set("cuzNote", cuzNote);
    }
    function saveKaza() { safeStorageSet(KAZA_KEY, JSON.stringify(kazaState)); }
    function saveCuz() { safeStorageSet(CUZ_KEY, JSON.stringify(cuzState)); }
    function saveCuzNote() { safeStorageSet(CUZ_NOTE_KEY, cuzNote); }

    function renderKazaAndCuz() {
      kazaGridEl.innerHTML = KAZA_PRAYERS.map((p) => `<div class="kaza-item"><span class="kaza-name">${p}</span><span class="kaza-val">${kazaState[p]}</span><div class="kaza-actions"><button type="button" data-kaza="${p}" data-delta="-1">−</button><button type="button" data-kaza="${p}" data-delta="1">+</button></div></div>`).join("");
      cuzNoteInputEl.value = cuzNote;
      cuzGridEl.innerHTML = Array.from({ length: 30 }, (_, i) => `<button type="button" class="cuz-box ${cuzState[i] ? "checked" : ""}" data-cuz="${i}" aria-pressed="${cuzState[i]}">${i + 1}${cuzState[i] ? " ✓" : ""}</button>`).join("");
      const cuzDone = cuzState.filter(Boolean).length;
      const kazaTotal = KAZA_PRAYERS.reduce((sum, p) => sum + (kazaState[p] || 0), 0);
      cuzHeadingEl.textContent = `30 Cüz Takibi (${cuzDone}/30)`;
      pageThreeSummaryEl.textContent = `Kaza: ${kazaTotal} · Cüz: ${cuzDone}/30`;
    }

    function sanitizeIntCount(v) { const n = Number(v); return Number.isFinite(n) ? Math.min(999999, Math.max(0, Math.floor(n))) : 0; }
    function buildBackupPayload() { return JSON.stringify({ version: APP_VERSION, tasbih: tasbihState, tracker: trackerState, kaza: kazaState, cuz: cuzState, cuzNote }); }

    function applyBackupPayload(rawText) {
      if (typeof rawText !== "string") throw new Error("format");
      if (rawText.length > BACKUP_MAX_BYTES) throw new Error("size");
      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== "object") throw new Error("format");
      if (parsed.tasbih && typeof parsed.tasbih === "object") {
        const tgt = Number(parsed.tasbih.target);
        tasbihState = { count: sanitizeIntCount(parsed.tasbih.count), target: [33, 99, 0].includes(tgt) ? tgt : 33 };
        saveTasbih();
        window._edepstate.set("tasbih", tasbihState);
      }
      if (parsed.tracker && typeof parsed.tracker === "object") {
        const tDate = typeof parsed.tracker.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.tracker.date) ? parsed.tracker.date : getLocalIsoDate();
        trackerState = {
          date: tDate,
          tesbihat: Array.isArray(parsed.tracker.tesbihat) ? Array.from({ length: 5 }, (_, i) => Boolean(parsed.tracker.tesbihat[i])) : [false, false, false, false, false],
          mevlevi: Array.isArray(parsed.tracker.mevlevi) ? [Boolean(parsed.tracker.mevlevi[0])] : [false],
          ucaylar: Array.isArray(parsed.tracker.ucaylar) ? [Boolean(parsed.tracker.ucaylar[0])] : [false]
        };
        saveTracker();
        window._edepstate.set("tracker", trackerState);
      }
      if (parsed.kaza && typeof parsed.kaza === "object") {
        KAZA_PRAYERS.forEach((p) => { kazaState[p] = sanitizeIntCount(parsed.kaza[p]); });
        saveKaza();
        window._edepstate.set("kaza", kazaState);
      }
      if (Array.isArray(parsed.cuz)) {
        cuzState = Array.from({ length: 30 }, (_, i) => Boolean(parsed.cuz[i]));
        saveCuz();
        window._edepstate.set("cuz", cuzState);
      }
      if (typeof parsed.cuzNote === "string") {
        cuzNote = parsed.cuzNote.slice(0, 120);
        saveCuzNote();
        window._edepstate.set("cuzNote", cuzNote);
      }
      prevTrackerDone = -1; renderTasbih(); renderTracker(); renderKazaAndCuz();
    }

    function syncDots(page) {
      activePage = [1, 2, 3, 4].includes(page) ? page : 1;
      window._edepstate.set("page", activePage);
      document.querySelectorAll(".dots .dot").forEach((dot) => dot.classList.toggle("active", Number(dot.dataset.page) === activePage));
    }
    function updateDotsFromScroll() {
      const w = pagerEl.clientWidth || 1;
      const nextPage = Math.min(4, Math.max(1, Math.round(pagerEl.scrollLeft / w) + 1));
      if (nextPage !== activePage) syncDots(nextPage);
    }

    function markScrolling(ms = 120) {
      pagerEl.classList.add("is-scrolling");
      clearTimeout(scrollIdleTimer);
      scrollIdleTimer = setTimeout(() => pagerEl.classList.remove("is-scrolling"), ms);
    }

    function setPage(page) {
      const targetPage = [1, 2, 3, 4].includes(page) ? page : 1;
      syncDots(targetPage);
      markScrolling(300);
      const targetLeft = (targetPage - 1) * (pagerEl.clientWidth || 1);
      if (typeof pagerEl.scrollTo === "function") {
        pagerEl.scrollTo({ left: targetLeft, behavior: "smooth" });
      } else {
        pagerEl.scrollLeft = targetLeft;
      }
    }

    window.edepGoPage = setPage;

    function ensureRowsMounted() {
      if (Object.keys(rowCache).length === ORDER.length) return;
      rowsEl.innerHTML = "";
      ORDER.forEach((name) => {
        const row = document.createElement("div"); row.className = "row";
        const label = document.createElement("span"); const val = document.createElement("span");
        row.append(label, val); rowsEl.appendChild(row); rowCache[name] = { row, label, val };
      });
    }

    function normalizeCityData(raw) {
      const times = {}; ORDER.forEach((n) => { times[n] = sanitizeClock(raw?.times?.[n], FALLBACK_TODAY.times[n]); });
      return { date: typeof raw?.date === "string" && raw.date.trim() ? raw.date : FALLBACK_TODAY.date, times, tomorrow: { İmsak: sanitizeClock(raw?.tomorrow?.İmsak, FALLBACK_TODAY.tomorrow.İmsak), Güneş: sanitizeClock(raw?.tomorrow?.Güneş, FALLBACK_TODAY.tomorrow.Güneş) }, updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : "", lastSyncDate: typeof raw?.lastSyncDate === "string" ? raw.lastSyncDate : "" };
    }

    function loadCache() {
      try { const rawMap = localStorage.getItem(CACHE_MAP_KEY); if (rawMap) cacheMap = JSON.parse(rawMap) || {}; } catch (_) { cacheMap = {}; }
      if (!cacheMap.Konya) { try { const legacyRaw = localStorage.getItem(LEGACY_CACHE_KEY); if (legacyRaw) cacheMap.Konya = normalizeCityData(JSON.parse(legacyRaw)); } catch (_) {} }
      currentData = normalizeCityData(cacheMap[settings.city]);
      window._edepstate.set("cacheMap", cacheMap);
      window._edepstate.set("currentData", currentData);
    }
    function saveCityCache(cityKey, data) {
      cacheMap[cityKey] = normalizeCityData(data);
      safeStorageSet(CACHE_MAP_KEY, JSON.stringify(cacheMap));
      window._edepstate.set("cacheMap", cacheMap);
    }

    function loadSettings() {
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (raw) {
          const p = JSON.parse(raw); const city = CITIES[p.city] ? p.city : "Konya";
          settings = { ...DEFAULT_SETTINGS, ...p, city, adhanSec: [60, 120, 180].includes(Number(p.adhanSec)) ? Number(p.adhanSec) : 180 };
        }
      } catch (_) {}
      window._edepstate.set("settings", settings);
    }
    function saveSettings() { safeStorageSet(SETTINGS_KEY, JSON.stringify(settings)); }
    function parseMinutes(hhmm) { const [h, m] = sanitizeClock(hhmm, "00:00").split(":").map(Number); return h * 60 + m; }
    function addMinutesToClock(hhmm, deltaMin) { const total = (((parseMinutes(hhmm) + deltaMin) % 1440) + 1440) % 1440; return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`; }
    function getEffectiveTimes() { const out = {}; ORDER.forEach((n) => { out[n] = sanitizeClock(currentData.times[n], FALLBACK_TODAY.times[n]); }); return out; }
    function getDervisGreeting(nowMin, times) {
      if (nowMin >= parseMinutes(times.İmsak) && nowMin < parseMinutes(times.Öğle)) return "Hayırlı sabahlar Dervişan";
      if (nowMin >= parseMinutes(times.Akşam) && nowMin < parseMinutes(times.Yatsı)) return "Hayırlı akşamlar Dervişan";
      if (nowMin >= parseMinutes(times.Yatsı) || nowMin < parseMinutes(times.İmsak)) return "Hayırlı geceler Dervişan";
      return "Hayırlı günler Dervişan";
    }

    function syncEdepColorByPeriod(nowMin, times, activeTheme) {
      let period = "gece";
      if (nowMin >= parseMinutes(times.İmsak) && nowMin < parseMinutes(times.Güneş)) period = "fecr";
      else if (nowMin >= parseMinutes(times.Güneş) && nowMin < parseMinutes(times.Öğle)) period = "sabah";
      else if (nowMin >= parseMinutes(times.Öğle) && nowMin < parseMinutes(times.İkindi)) period = "ogle";
      else if (nowMin >= parseMinutes(times.İkindi) && nowMin < parseMinutes(times.Akşam)) period = "ikindi";
      else if (nowMin >= parseMinutes(times.Akşam) && nowMin < parseMinutes(times.Yatsı)) period = "aksam";

      const key = `${activeTheme}-${period}`;
      if (key === lastEdepPeriod) return;
      lastEdepPeriod = key;

      const palette = activeTheme === "light"
        ? { fecr: "#285b43", sabah: "#285b43", ogle: "#5c4623", ikindi: "#6e4d17", aksam: "#5c4623", gece: "#285b43" }
        : { fecr: "#f4efe4", sabah: "#f4efe4", ogle: "#f4efe4", ikindi: "#f4efe4", aksam: "#f4efe4", gece: "#f4efe4" };
      document.documentElement.style.setProperty("--edep-color", palette[period]);
    }

    function getActiveAdhanPrayer(nowSec, times) { const w = Number(settings.adhanSec) || 180; for (let i = 0; i < ORDER.length; i++) { const d = nowSec - parseMinutes(times[ORDER[i]]) * 60; if (d >= 0 && d <= w) return ORDER[i]; } return null; }
    function getProgressPercent(nowSec, times, nextIndex, targetSec) {
      const yatsiSec = parseMinutes(times.Yatsı) * 60;
      let startSec = nextIndex === -1 ? yatsiSec : (nextIndex === 0 ? (nowSec >= yatsiSec ? yatsiSec : yatsiSec - 86400) : parseMinutes(times[ORDER[nextIndex - 1]]) * 60);
      if (startSec >= targetSec) startSec = targetSec - 3600;
      return Math.min(100, Math.max(0, ((nowSec - startSec) / Math.max(1, targetSec - startSec)) * 100));
    }
    function renderDailyQuote(force = false) { /* söz kartı kaldırıldı */ }

    function applyTheme() {
      const now = new Date();
      lastAutoThemeHour = now.getHours();

      const currentLook = document.body.dataset.look || window._edepstate.get("look") || "klasik";

      let activeTheme = settings.theme;
      if (activeTheme === "auto") { const hour = now.getHours(); activeTheme = hour >= 7 && hour < 18 ? "light" : "dark"; }
      if (currentLook === "ebru") activeTheme = "light";
      else if (currentLook === "kubbe" || currentLook === "gece") activeTheme = "dark";

      window._edepstate.patch({
        look: currentLook,
        theme: activeTheme,
        bg: settings.bg,
        tint: settings.tint,
        ramadan: settings.ramadan,
        greeting: settings.greeting,
      });

      const newTitle = `${getCityLabel()} Namaz Vakitleri`;
      if (document.title !== newTitle) document.title = newTitle;

      let customBg = ""; try { customBg = localStorage.getItem(CUSTOM_BG_KEY) || ""; } catch (_) {}
      const isCustom = settings.bg === "custom" && Boolean(customBg);
      const bgBlurPx = isCustom ? Math.min(3, settings.blur) : settings.blur;

      const isLowPerf = document.body.dataset.perf === "low";
      const isMidPerf = document.body.dataset.perf === "mid";

      const letCssHandleBg = (currentLook !== "klasik") && !isCustom;

      if (letCssHandleBg) {
        bgLayerEl.style.backgroundImage = "";
        bgLayerEl.style.filter = "none";
        bgVeilEl.style.background = "";
        bgLayerEl.style.setProperty("inset", "0px", "important");
      } else {
        bgLayerEl.style.backgroundImage = isCustom
          ? `url("${customBg.replace(/"/g, "%22")}")`
          : (SCENE_STYLES[settings.bg] || SCENE_STYLES.emerald);

        const insetVal = bgBlurPx > 0 ? `-${Math.ceil(bgBlurPx + 4)}px` : "0px";
        bgLayerEl.style.setProperty("inset", insetVal, "important");

        if (isLowPerf || bgBlurPx === 0) {
          bgLayerEl.style.filter = "none";
        } else if (activeTheme === "light") {
          bgLayerEl.style.filter = isCustom
            ? `blur(${bgBlurPx}px) brightness(0.84) saturate(0.86) contrast(1.04)`
            : `blur(${bgBlurPx}px) brightness(1.08) saturate(0.72) contrast(0.98)`;
        } else {
          bgLayerEl.style.filter = `blur(${bgBlurPx}px) contrast(1.03)`;
        }

        const rawVeil = Number(settings.veil) / 100;
        let veilAlpha;
        if (activeTheme === "light") {
          veilAlpha = isCustom
            ? Math.min(0.42, Math.max(0.18, rawVeil * 0.45))
            : Math.min(0.76, Math.max(0.46, rawVeil * 0.45 + 0.44));
        } else {
          veilAlpha = Math.min(0.75, Math.max(0, rawVeil * (isCustom ? 0.55 : 1)));
        }
        bgVeilEl.style.background = activeTheme === "light"
          ? (isCustom
              ? `linear-gradient(180deg, rgba(246, 242, 233, ${(veilAlpha * 0.75).toFixed(2)}) 0%, rgba(20, 34, 28, ${(veilAlpha * 0.35).toFixed(2)}) 100%)`
              : `rgba(246, 242, 233, ${veilAlpha.toFixed(2)})`)
          : `rgba(8, 16, 12, ${veilAlpha.toFixed(2)})`;
      }

      const rawGlass = Number(settings.glass) / 100;
      const customGlassScale = isCustom ? 0.68 : 1;

      let glassAlpha;
      if (activeTheme === "light") {
        glassAlpha = Math.min(0.86, Math.max(isCustom ? 0.62 : 0.68, (rawGlass * 0.62 + 0.32) * customGlassScale));
      } else {
        glassAlpha = Math.min(0.9, Math.max(0.22, rawGlass * customGlassScale));
      }
      if (isLowPerf) {
        glassAlpha = Math.max(glassAlpha, activeTheme === "light" ? 0.9 : 0.86);
      }

      let glassBlurPx = 0;
      if (!isLowPerf && !isMidPerf) {
        glassBlurPx = isCustom
          ? Math.min(2, Math.max(0, Math.round(settings.blur * 0.2)))
          : Math.min(6, Math.max(0, Math.round(settings.blur * 0.45)));
      }

      document.documentElement.style.setProperty("--glass-alpha", glassAlpha.toFixed(2));
      document.documentElement.style.setProperty("--glass-blur", glassBlurPx + "px");
      document.documentElement.style.setProperty("--bg-blur", bgBlurPx + "px");

      if (glassBlurPx > 0) {
        document.body.dataset.glassBlur = "on";
      } else {
        delete document.body.dataset.glassBlur;
      }

      glassSliderEl.value = settings.glass; blurSliderEl.value = settings.blur; veilSliderEl.value = settings.veil;
      glassValEl.textContent = `${settings.glass}%`; blurValEl.textContent = `${settings.blur}px`; veilValEl.textContent = `${settings.veil}%`;
      ramadanToggleEl.textContent = settings.ramadan ? "Açık" : "Kapalı"; greetingToggleEl.textContent = settings.greeting ? "Açık" : "Kapalı";
      modalVersionTitleEl.textContent = "Ayarlar";
      document.querySelectorAll("#cityChips .chip").forEach((el) => el.classList.toggle("active", el.dataset.city === settings.city));
      document.querySelectorAll("#themeChips .chip").forEach((el) => el.classList.toggle("active", el.dataset.theme === settings.theme));
      document.querySelectorAll("#bgChips .chip").forEach((el) => el.classList.toggle("active", el.dataset.bg === settings.bg));
      document.querySelectorAll("#tintChips .chip").forEach((el) => el.classList.toggle("active", el.dataset.tint === settings.tint));
      document.querySelectorAll("#adhanChips .chip").forEach((el) => el.classList.toggle("active", Number(el.dataset.sec) === Number(settings.adhanSec)));
      document.querySelectorAll("#glassPresets .chip").forEach((el) => el.classList.toggle("active", Number(el.dataset.glass) === Number(settings.glass)));
      syncEdepColorByPeriod(now.getHours() * 60 + now.getMinutes(), getEffectiveTimes(), activeTheme);
    }

    function formatTurkishDate(apiDate, targetDate = new Date()) { const nowTr = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(targetDate); const hMonth = HIJRI_MONTHS_TR[apiDate?.hijri?.month?.en] || apiDate?.hijri?.month?.en || "", hDay = apiDate?.hijri?.day || ""; return `${nowTr}${hDay && hMonth ? ` · ${hDay} ${hMonth}` : ""}${targetDate.getDay() === 5 ? " · Cumâ" : ""}`; }
    function updateStatusLabel(mode = lastStatusMode) { lastStatusMode = mode; if (storageWarningActive) return; const cityLabel = getCityLabel(), todayIso = getLocalIsoDate(); if (mode === "loading") { statusEl.textContent = `${cityLabel} · Güncelleniyor`; return; } if (mode === "live") { statusEl.textContent = `${cityLabel} · Aladhan · +10dk`; return; } if (mode === "local") { statusEl.textContent = `${cityLabel} · Yerel Veri`; return; } statusEl.textContent = `${cityLabel} · Yedek${currentData.lastSyncDate && currentData.lastSyncDate !== todayIso ? " · ±1g" : ""}`; }
    function renderPageTwoSummary(times) { pageTwoCityEl.textContent = `${getCityLabel()} · Tesbihat ve Ders`; const fastMin = Math.max(0, parseMinutes(times.Akşam) - parseMinutes(times.İmsak)); ramadanInfoEl.textContent = `İmsak–Akşam: ${Math.floor(fastMin / 60)} sa ${fastMin % 60} dk`; }

    function getTimelineColorByRemaining(diffSec) {
      const t = Math.min(1, Math.max(0, 1 - diffSec / 3600));
      return t <= 0.5 ? blendHexColor("#fdf8ec", "#ffd062", t * 2) : blendHexColor("#ffd062", "#ff6253", t * 2 - 1);
    }

    function renderTimes(syncMeta = false) {
      ensureRowsMounted();
      const times = getEffectiveTimes(), nextDateStr = currentData.date || FALLBACK_TODAY.date;
      if (dateEl.textContent !== nextDateStr) dateEl.textContent = nextDateStr;
      const now = new Date();

      if (settings.theme === "auto" && now.getHours() !== lastAutoThemeHour) {
        applyTheme();
      }

      const nowMin = now.getHours() * 60 + now.getMinutes(), nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      syncEdepColorByPeriod(nowMin, times, window._edepstate.get("theme") || "dark");
      const greetingStr = getDervisGreeting(nowMin, times);
      if (greetingEl.textContent !== greetingStr) greetingEl.textContent = greetingStr;
      const tmrImsak = sanitizeClock(currentData.tomorrow?.İmsak, FALLBACK_TODAY.tomorrow.İmsak);
      const tmrGunes = sanitizeClock(currentData.tomorrow?.Güneş, FALLBACK_TODAY.tomorrow.Güneş);
      const tmrStr = `İmsak ${tmrImsak} · Güneş ${tmrGunes}`;
      if (tomorrowEl.textContent !== tmrStr) tomorrowEl.textContent = tmrStr;
      let nextName = "İmsak", nextTime = tmrImsak, nextIndex = 0, targetSec = 86400 + parseMinutes(nextTime) * 60;
      for (let i = 0; i < ORDER.length; i++) { const sec = parseMinutes(times[ORDER[i]]) * 60; if (sec > nowSec) { nextName = ORDER[i]; nextTime = times[ORDER[i]]; nextIndex = i; targetSec = sec; break; } }
      const activeAdhan = getActiveAdhanPrayer(nowSec, times);
      ORDER.forEach((name) => {
        const entry = rowCache[name], isIftarHighlight = settings.ramadan && name === "Akşam", isAdhanNow = activeAdhan === name;
        const nextClass = "row" + (isAdhanNow ? " adhan-now" : (name === nextName ? " active" : ""));
        if (entry.row.className !== nextClass) entry.row.className = nextClass;
        const nextLabel = `${name}${isIftarHighlight ? " (İftar)" : ""}`;
        if (entry.label.textContent !== nextLabel) entry.label.textContent = nextLabel;
        if (entry.val.textContent !== times[name]) entry.val.textContent = times[name];
      });
      const diff = Math.max(0, targetSec - nowSec), isWithinLastHour = diff <= 3600, isBlinkFinal = diff > 0 && diff <= 60, isUrgent = !activeAdhan && !isWithinLastHour && diff <= 5400;
      const timelineColor = activeAdhan ? "#e6d7b8" : getTimelineColorByRemaining(diff);
      const alertBucket = activeAdhan ? "adhan" : `tl-${Math.floor(diff / 30)}`;
      if (alertBucket !== lastAlertBucket) {
        lastAlertBucket = alertBucket;
        document.documentElement.style.setProperty("--dynamic-alert", timelineColor);
      }
      const countdownSignature = `${activeAdhan || ""}|${isWithinLastHour}|${isBlinkFinal}|${isUrgent}|${nextName}|${nextTime}|${settings.ramadan}`;
      if (countdownSignature !== lastCountdownSignature) {
        lastCountdownSignature = countdownSignature;
        nextCardEl.classList.toggle("adhan-active", Boolean(activeAdhan));
        nextCardEl.classList.toggle("critical", !activeAdhan && isWithinLastHour);
        nextCardEl.classList.toggle("blink-final", !activeAdhan && isBlinkFinal);
        nextCardEl.classList.toggle("urgent", isUrgent);
        nextTitleEl.textContent = activeAdhan ? (activeAdhan === "Güneş" ? "Güneş Doğdu" : `${activeAdhan} Ezanı Vakti`) : (settings.ramadan && nextName === "Akşam" ? (isWithinLastHour ? "İftara son 1 saat" : "İftara Kalan Süre") : `Sıradaki Vakit: ${nextName}`);
        nextTimeEl.textContent = activeAdhan ? `Giren vakit: ${activeAdhan} (${times[activeAdhan]}) · Sıradaki: ${nextTime}` : `Vakit saati: ${nextTime}`;
      }
      const countdownStr = `${String(Math.floor(diff / 3600)).padStart(2, "0")}:${String(Math.floor((diff % 3600) / 60)).padStart(2, "0")}:${String(diff % 60).padStart(2, "0")}`;
      if (countdownEl.textContent !== countdownStr) countdownEl.textContent = countdownStr;
      const pageTwoStr = activeAdhan ? `${activeAdhan} Ezanı` : `${nextName}: ${countdownStr}`;
      if (pageTwoCountdownEl.textContent !== pageTwoStr) pageTwoCountdownEl.textContent = pageTwoStr;
      const pct = getProgressPercent(nowSec, times, nextIndex, targetSec), pctStr = `${pct.toFixed(1)}%`;
      if (progressEl.style.width !== pctStr) progressEl.style.width = pctStr;
      if (progressEl.style.backgroundColor !== timelineColor) progressEl.style.backgroundColor = timelineColor;
      const minW = pct > 0 ? "6px" : "0px";
      if (progressEl.style.minWidth !== minW) progressEl.style.minWidth = minW;
      if (syncMeta) renderPageTwoSummary(times);
    }

    async function loadLocalVakitler() {
      if (LOCAL_VAKITLER) return LOCAL_VAKITLER;
      if (localVakitlerPromise) return localVakitlerPromise;
      localVakitlerPromise = fetch("./vakitler.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { LOCAL_VAKITLER = data; return data; })
        .catch(() => null);
      return localVakitlerPromise;
    }

    function getLocalDayData(cityKey, isoDate) {
      if (!LOCAL_VAKITLER || !LOCAL_VAKITLER.cities) return null;
      const city = LOCAL_VAKITLER.cities[cityKey];
      if (!city) return null;
      return city[isoDate] || null;
    }

    async function fetchTimingsForDate(cityKey, dateObj, signal) { const res = await fetch(`https://api.aladhan.com/v1/timingsByCity/${formatAladhanDate(dateObj)}?city=${encodeURIComponent(cityKey)}&country=Turkey&method=${ALADHAN_METHOD}`, { signal }); if (!res.ok) throw new Error("HTTP"); return res.json(); }

    async function fetchTimes() {
      const cityKey = settings.city, gen = ++fetchGen;
      if (fetchController) fetchController.abort();
      const controller = new AbortController(); fetchController = controller;
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      try { await loadLocalVakitler(); } catch (_) {}
      if (controller.signal.aborted || gen !== fetchGen) { clearTimeout(timeoutId); if (fetchController === controller) fetchController = null; return; }

      const todayIso = getLocalIsoDate();
      const todayLocal = getLocalDayData(cityKey, todayIso);
      if (todayLocal) {
        clearTimeout(timeoutId);
        if (fetchController === controller) fetchController = null;
        const tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
        const tomorrowLocal = getLocalDayData(cityKey, getLocalIsoDate(tmr));
        const cityData = normalizeCityData({
          date: formatTurkishDate({ hijri: todayLocal.hijri }, new Date()),
          times: todayLocal.times,
          tomorrow: tomorrowLocal?.times || FALLBACK_TODAY.tomorrow,
          updatedAt: "Yerel",
          lastSyncDate: todayIso
        });
        saveCityCache(cityKey, cityData);
        if (settings.city === cityKey && gen === fetchGen) {
          currentData = cityData;
          window._edepstate.set("currentData", currentData);
          lastSyncSuccessMs = Date.now();
          updateStatusLabel("local");
          lastCountdownSignature = "";
          renderTimes(true);
        }
        return;
      }

      updateStatusLabel("loading");
      try {
        const now = new Date(), tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const json = await fetchTimingsForDate(cityKey, now, controller.signal); if (controller.signal.aborted || gen !== fetchGen) return;
        const t = json.data.timings, d = json.data.date; let tmr = cacheMap[cityKey]?.tomorrow || FALLBACK_TODAY.tomorrow;
        try {
          const tj = await fetchTimingsForDate(cityKey, tomorrowDate, controller.signal);
          const rawTmrImsak = sanitizeClock(tj.data.timings.Imsak || tj.data.timings.Fajr, tmr.İmsak);
          tmr = { İmsak: addMinutesToClock(rawTmrImsak, IMSAK_API_CORRECTION_MIN), Güneş: sanitizeClock(tj.data.timings.Sunrise, tmr.Güneş) };
        } catch (_) {}
        if (controller.signal.aborted || gen !== fetchGen) return;
        const correctedImsak = addMinutesToClock(t.Imsak || t.Fajr, IMSAK_API_CORRECTION_MIN);
        const cityData = normalizeCityData({ date: formatTurkishDate(d, now), times: { İmsak: correctedImsak, Güneş: t.Sunrise, Öğle: t.Dhuhr, İkindi: t.Asr, Akşam: t.Maghrib, Yatsı: t.Isha }, tomorrow: tmr, updatedAt: new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" }).format(now), lastSyncDate: getLocalIsoDate(now) });
        saveCityCache(cityKey, cityData);
        if (settings.city === cityKey && gen === fetchGen) {
          currentData = cityData;
          window._edepstate.set("currentData", currentData);
          lastSyncSuccessMs = Date.now(); updateStatusLabel("live"); lastCountdownSignature = ""; renderTimes(true);
        }
      } catch (err) {
        if (err?.name === "AbortError" && gen !== fetchGen) return;
        if (settings.city === cityKey && gen === fetchGen) { updateStatusLabel("cached"); lastCountdownSignature = ""; renderTimes(true); }
      } finally { clearTimeout(timeoutId); if (fetchController === controller) fetchController = null; }
    }

    function maybeAutoSync(force = false) { const nowMs = Date.now(), todayIso = getLocalIsoDate(new Date(nowMs)); if (force || (currentData.lastSyncDate && currentData.lastSyncDate !== todayIso) || (nowMs - lastSyncSuccessMs >= AUTO_SYNC_INTERVAL_MS) || lastSyncSuccessMs === 0) { fetchTimes(); } }

    function compressImageToDataUrl(file, maxEdge = 1080, quality = 0.78) { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onerror = () => reject(new Error("read")); reader.onload = () => { const img = new Image(); img.onerror = () => reject(new Error("img")); img.onload = () => { const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1)); const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale)); const ctx = canvas.getContext("2d"); if (!ctx) return reject(new Error("ctx")); ctx.drawImage(img, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL("image/jpeg", quality)); }; img.src = String(reader.result); }; reader.readAsDataURL(file); }); }

    function checkMidnightRollover() {
      const todayKey = getLocalIsoDate();
      if (todayKey === lastObservedDayKey) return;
      lastObservedDayKey = todayKey;
      trackerUndoSnapshot = null;
      prevTrackerDone = -1;
      loadTracker();
      renderTracker();
      lastCountdownSignature = "";
      lastEdepPeriod = "";
      applyTheme();
      renderTimes(true);
      maybeAutoSync(true);
    }

    function setupPwaSupport() {
      const isNative = Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform());
      if (isNative) {
        try {
          if ("serviceWorker" in navigator) {
            navigator.serviceWorker.getRegistrations()
              .then((regs) => regs.forEach((r) => r.unregister()))
              .catch(() => {});
          }
        } catch (_) {}
        return;
      }
      if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
        return;
      }
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      }
    }

    function startTicker() {
      if (!tickTimer) {
        tickTimer = setInterval(() => {
          checkMidnightRollover();
          renderTimes(false);
          if (new Date().getSeconds() === 0) maybeAutoSync(false);
        }, 1000);
      }
    }
    function stopTicker() { if (tickTimer) { clearInterval(tickTimer); tickTimer = null; } }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        document.body.classList.add("is-hidden");
        stopTicker();
      } else {
        document.body.classList.remove("is-hidden");
        lockPortraitOrientation();
        checkMidnightRollover();
        maybeAutoSync(false);
        applyTheme();
        lastCountdownSignature = "";
        renderTimes(true);
        startTicker();
      }
    });

    pagerEl.addEventListener("scroll", () => {
      markScrolling(120);
      if (!rafId) rafId = requestAnimationFrame(() => { rafId = null; updateDotsFromScroll(); });
    }, { passive: true });

    // 4. sayfa dahil yatay jesti kararlı yakala ve snap'e oturt
    let swipeStartX = 0, swipeStartY = 0, swipeTracking = false, swipeCommitted = false;
    pagerEl.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest("input, textarea, select, button, .hadis-books")) {
        swipeTracking = false;
        return;
      }
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
      swipeTracking = true;
      swipeCommitted = false;
    }, { passive: true });

    pagerEl.addEventListener("touchmove", (e) => {
      if (!swipeTracking || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - swipeStartX;
      const dy = e.touches[0].clientY - swipeStartY;
      if (!swipeCommitted && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        swipeCommitted = true;
        markScrolling(240);
      }
    }, { passive: true });

    pagerEl.addEventListener("touchend", (e) => {
      if (!swipeTracking) return;
      const touch = e.changedTouches && e.changedTouches[0];
      if (touch && swipeCommitted) {
        const dx = touch.clientX - swipeStartX;
        const dy = touch.clientY - swipeStartY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0 && activePage < 4) setPage(activePage + 1);
          else if (dx > 0 && activePage > 1) setPage(activePage - 1);
          else setPage(activePage);
        } else {
          setPage(activePage);
        }
      }
      swipeTracking = false;
      swipeCommitted = false;
    }, { passive: true });

    pagerEl.addEventListener("touchcancel", () => {
      swipeTracking = false;
      swipeCommitted = false;
    }, { passive: true });

    window.addEventListener("resize", () => setPage(activePage), { passive: true });
    window.addEventListener("orientationchange", () => setTimeout(() => setPage(activePage), 120), { passive: true });
    document.querySelectorAll(".dots .dot").forEach((dot) => dot.addEventListener("pointerdown", (e) => { e.preventDefault(); setPage(Number(dot.dataset.page)); }));

    function openSettings() { backupStatusEl.textContent = ""; applyTheme(); modalEl.classList.add("open"); }
    document.getElementById("pageOneBtn").addEventListener("click", () => setPage(1));
    document.getElementById("backToPageOneBtn").addEventListener("click", () => setPage(1));

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-settings-trigger], #settingsBtn, #settingsBtnTwo, #settingsBtnThree, #settingsBtnFour");
      if (trigger) openSettings();
    });

    document.getElementById("tasbihPad").addEventListener("click", (e) => { const targetBtn = e.target.closest(".chip[data-target]"); if (targetBtn) { tasbihState.target = Number(targetBtn.dataset.target); saveTasbih(); renderTasbih(); } });
    tasbihIncBtnEl.addEventListener("click", () => { tasbihState.count += 1; const completedLap = tasbihState.target > 0 && tasbihState.count % tasbihState.target === 0; saveTasbih(); renderTasbih(); triggerTasbihFeedback(completedLap); });
    tasbihUndoBtnEl.addEventListener("click", () => { if (tasbihState.count <= 0) return; tasbihState.count -= 1; saveTasbih(); renderTasbih(); });
    document.getElementById("tasbihResetBtn").addEventListener("click", () => { tasbihState.count = 0; saveTasbih(); renderTasbih(); });

    document.getElementById("trackerList").addEventListener("click", (e) => { const btn = e.target.closest(".check-box"); if (!btn) return; const group = btn.dataset.group, idx = Number(btn.dataset.idx); if (!trackerState[group]) return; trackerState[group][idx] = !trackerState[group][idx]; trackerState.date = getLocalIsoDate(); saveTracker(); renderTracker(); });

    document.getElementById("resetTrackerBtn").addEventListener("click", () => {
      trackerUndoSnapshot = deepClone(trackerState);
      clearTimeout(trackerUndoTimer);
      trackerState = EMPTY_TRACKER();
      saveTracker();
      window._edepstate.set("tracker", trackerState);
      renderTracker();
      trackerUndoTimer = setTimeout(() => { trackerUndoSnapshot = null; renderTracker(); }, 6000);
    });

    undoTrackerResetBtnEl.addEventListener("click", () => {
      if (!trackerUndoSnapshot) return;
      clearTimeout(trackerUndoTimer);
      trackerState = trackerUndoSnapshot;
      trackerUndoSnapshot = null;
      saveTracker();
      window._edepstate.set("tracker", trackerState);
      renderTracker();
    });

    kazaGridEl.addEventListener("click", (e) => { const btn = e.target.closest("button[data-kaza]"); if (!btn) return; kazaState[btn.dataset.kaza] = Math.max(0, (kazaState[btn.dataset.kaza] || 0) + Number(btn.dataset.delta)); saveKaza(); renderKazaAndCuz(); });
    document.getElementById("resetKazaBtn").addEventListener("click", () => { KAZA_PRAYERS.forEach((p) => { kazaState[p] = 0; }); saveKaza(); renderKazaAndCuz(); });

    cuzNoteInputEl.addEventListener("input", () => { cuzNote = cuzNoteInputEl.value; saveCuzNote(); window._edepstate.set("cuzNote", cuzNote); });
    cuzGridEl.addEventListener("click", (e) => { const btn = e.target.closest("button[data-cuz]"); if (!btn) return; cuzState[Number(btn.dataset.cuz)] = !cuzState[Number(btn.dataset.cuz)]; saveCuz(); renderKazaAndCuz(); });

    document.getElementById("allCuzBtn").addEventListener("click", () => {
      cuzState = Array(30).fill(true);
      saveCuz();
      window._edepstate.set("cuz", cuzState);
      renderKazaAndCuz();
    });
    document.getElementById("resetCuzBtn").addEventListener("click", () => {
      cuzState = Array(30).fill(false);
      saveCuz();
      window._edepstate.set("cuz", cuzState);
      renderKazaAndCuz();
    });

    document.getElementById("exportBackupBtn").addEventListener("click", async () => {
      const payload = buildBackupPayload();
      backupAreaEl.value = payload;
      try { if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(payload); backupStatusEl.textContent = "Yedek panoya kopyalandı."; }
      catch (_) { backupStatusEl.textContent = "Yedek metni aşağıda hazır."; }
    });

    document.getElementById("importBackupBtn").addEventListener("click", () => {
      const raw = backupAreaEl.value.trim();
      if (!raw) { backupStatusEl.textContent = "Önce yedek metni yapıştırın."; return; }
      if (raw.length > BACKUP_MAX_BYTES) { backupStatusEl.textContent = "Yedek çok büyük (256 KB sınırı)."; return; }
      try {
        applyBackupPayload(raw);
        backupStatusEl.textContent = "Yedek geri yüklendi.";
      } catch (err) {
        backupStatusEl.textContent = err && err.message === "size" ? "Yedek çok büyük." : "Geçersiz yedek formatı.";
      }
    });

    document.getElementById("cityChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn || !CITIES[btn.dataset.city]) return;
      settings.city = btn.dataset.city;
      currentData = normalizeCityData(cacheMap[settings.city]);
      window._edepstate.set("currentData", currentData);
      lastSyncSuccessMs = 0;
      saveSettings(); applyTheme(); lastCountdownSignature = ""; renderTimes(true); maybeAutoSync(true);
    });

    document.getElementById("glassPresets").addEventListener("click", (e) => { const btn = e.target.closest(".chip"); if (!btn) return; settings.glass = Number(btn.dataset.glass); saveSettings(); applyTheme(); });
    document.getElementById("adhanChips").addEventListener("click", (e) => { const btn = e.target.closest(".chip"); if (!btn) return; settings.adhanSec = Number(btn.dataset.sec); saveSettings(); lastCountdownSignature = ""; renderTimes(true); });
    nextCardEl.addEventListener("click", openSettings);
    statusEl.addEventListener("click", () => maybeAutoSync(true));
    document.getElementById("refreshBtn").addEventListener("click", () => maybeAutoSync(true));
    document.getElementById("closeSettingsBtn").addEventListener("click", () => modalEl.classList.remove("open"));
    modalEl.addEventListener("click", (e) => { if (e.target === modalEl) modalEl.classList.remove("open"); });
    document.getElementById("themeChips").addEventListener("click", (e) => { const btn = e.target.closest(".chip"); if (!btn) return; settings.theme = btn.dataset.theme; saveSettings(); applyTheme(); });
    document.getElementById("bgChips").addEventListener("click", (e) => { const btn = e.target.closest(".chip"); if (!btn) return; settings.bg = btn.dataset.bg; saveSettings(); applyTheme(); });
    document.getElementById("tintChips").addEventListener("click", (e) => { const btn = e.target.closest(".chip"); if (!btn) return; settings.tint = btn.dataset.tint; saveSettings(); applyTheme(); });
    glassSliderEl.addEventListener("input", () => { settings.glass = Number(glassSliderEl.value); saveSettings(); applyTheme(); });
    blurSliderEl.addEventListener("input", () => { settings.blur = Number(blurSliderEl.value); saveSettings(); applyTheme(); });
    veilSliderEl.addEventListener("input", () => { settings.veil = Number(veilSliderEl.value); saveSettings(); applyTheme(); });

    document.getElementById("customBgInput").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const prevBg = settings.bg;
      try {
        const compressed = await compressImageToDataUrl(file);
        if (safeStorageSet(CUSTOM_BG_KEY, compressed)) {
          settings.bg = "custom";
          saveSettings();
          applyTheme();
        } else {
          settings.bg = prevBg;
          applyTheme();
        }
      } catch (_) {
        settings.bg = prevBg;
        applyTheme();
      }
      e.target.value = "";
    });

    document.getElementById("clearCustomBgBtn").addEventListener("click", () => { safeStorageRemove(CUSTOM_BG_KEY); if (settings.bg === "custom") settings.bg = "emerald"; saveSettings(); applyTheme(); });
    greetingToggleEl.addEventListener("click", () => { settings.greeting = !settings.greeting; saveSettings(); applyTheme(); renderTimes(false); });
    ramadanToggleEl.addEventListener("click", () => { settings.ramadan = !settings.ramadan; saveSettings(); applyTheme(); lastCountdownSignature = ""; renderTimes(true); });

    document.addEventListener("keydown", (e) => {
      const target = e.target;
      const isTyping = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

      if (e.key === "Escape") {
        if (modalEl.classList.contains("open")) {
          modalEl.classList.remove("open");
          e.preventDefault();
          return;
        }
      }

      if (isTyping || modalEl.classList.contains("open")) return;

      if (activePage === 2 && (e.code === "Space" || e.key === "Enter")) {
        if (target && target.closest("button")) return;
        e.preventDefault();
        tasbihIncBtnEl.click();
      }
    });

    window._edepstate.subscribe("theme", (newTheme) => {
      const times = getEffectiveTimes();
      const now = new Date();
      syncEdepColorByPeriod(now.getHours() * 60 + now.getMinutes(), times, newTheme);
    });

    // ---------- Başlatma ----------
    lockPortraitOrientation();
    loadCache(); loadSettings(); loadTasbih(); loadTracker(); loadKazaAndCuz();
    applyTheme(); renderTasbih(); renderTracker(); renderKazaAndCuz(); renderTimes(true);
    updateStatusLabel(currentData.updatedAt ? "cached" : "loading");
    setupPwaSupport();
    maybeAutoSync(true); startTicker();

    window.addEventListener("DOMContentLoaded", () => {
      applyTheme();
      renderTimes(true);
    });
    setTimeout(() => {
      applyTheme();
      renderTimes(true);
    }, 150);
