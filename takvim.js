// Aylık vakitleri saklama ve "Geri al" çubuğu
(() => {
  const ST = window._edepstate;

  // Store'a güvenli yazma (app.js v2 öncesi de çalışsın diye fallback)
  function syncStore(key, value) {
    if (ST && typeof ST.set === "function") {
      ST.set(key, value);
    }
  }

  // 1) Onay penceresi yerine "Geri al" çubuğu
  const bar = document.createElement("div");
  bar.id = "undoBar";
  bar.setAttribute("role", "status");
  bar.innerHTML = "<span></span><button type='button'>Geri al</button>";
  document.body.appendChild(bar);
  let timer, undo = null;
  const hide = () => { bar.style.display = "none"; undo = null; };
  const show = (text, fn) => {
    clearTimeout(timer);
    undo = fn;
    bar.firstChild.textContent = text;
    bar.style.display = "flex";
    timer = setTimeout(hide, 6000);
  };
  bar.lastChild.addEventListener("click", () => { if (undo) undo(); hide(); });

  function setCuz(value, text) {
    if (cuzState.every((c) => c === value)) return;
    const old = [...cuzState];
    cuzState = Array(30).fill(value);
    saveCuz();
    renderKazaAndCuz();
    syncStore("cuz", cuzState); // ST.cuz güncel referansı göstersin
    show(text, () => {
      cuzState = old;
      saveCuz();
      renderKazaAndCuz();
      syncStore("cuz", cuzState); // undo sonrası da güncelle
    });
  }

  const actions = {
    tasbihResetBtn() {
      const old = tasbihState.count;
      if (!old) return;
      tasbihState.count = 0;
      saveTasbih();
      renderTasbih();
      // tasbihState referansı değişmedi → ST.tasbih.count zaten güncel
      show("Sayaç sıfırlandı", () => {
        tasbihState.count += old;
        saveTasbih();
        renderTasbih();
      });
    },
    resetKazaBtn() {
      if (!KAZA_PRAYERS.some((p) => kazaState[p])) return;
      const old = { ...kazaState };
      KAZA_PRAYERS.forEach((p) => { kazaState[p] = 0; });
      saveKaza();
      renderKazaAndCuz();
      syncStore("kaza", kazaState); // reset sonrası ST.kaza
      show("Kaza kayıtları silindi", () => {
        kazaState = old;
        saveKaza();
        renderKazaAndCuz();
        syncStore("kaza", kazaState); // undo sonrası (yeni referans!)
      });
    },
    allCuzBtn: () => setCuz(true, "30 cüz işaretlendi"),
    resetCuzBtn: () => setCuz(false, "Cüz işaretleri silindi")
  };

  // window üzerinde yakalanır, böylece eski onay penceresi açılmaz
  window.addEventListener("click", (e) => {
    const b = e.target.closest?.("button");
    if (b && actions[b.id]) { e.stopPropagation(); actions[b.id](); }
  }, true);

  // 2) Bu ay ve gelecek ayın vakitlerini sakla
  const KEY = "konya_ay_v1";
  let months = {};
  try { months = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) {}
  const iso = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return getLocalIsoDate(d); };
  const tried = {};

  async function download(city) {
    if (!navigator.onLine || months[city]?.[iso(25)] || Date.now() - (tried[city] || 0) < 600000) return;
    tried[city] = Date.now();
    try {
      const now = new Date(), days = {};
      for (const i of [0, 1]) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const res = await fetch(`https://api.aladhan.com/v1/calendarByCity/${d.getFullYear()}/${d.getMonth() + 1}?city=${city}&country=Turkey&method=${ALADHAN_METHOD}`);
        if (!res.ok) throw new Error("HTTP");
        for (const x of (await res.json()).data) {
          const [dd, mm, yy] = x.date.gregorian.date.split("-");
          const t = x.timings, h = x.date.hijri;
          days[`${yy}-${mm}-${dd}`] = {
            t: { İmsak: addMinutesToClock(t.Imsak, IMSAK_API_CORRECTION_MIN), Güneş: t.Sunrise, Öğle: t.Dhuhr, İkindi: t.Asr, Akşam: t.Maghrib, Yatsı: t.Isha },
            h: { day: h.day, month: { en: h.month.en } }
          };
        }
      }
      months = { ...months, [city]: days };
      safeStorageSet(KEY, JSON.stringify(months));
    } catch (_) {}
  }

  function useSaved() {
    const today = iso(), saved = months[settings.city], day = saved?.[today];
    if (currentData.lastSyncDate === today || !day) return;
    currentData = normalizeCityData({ date: formatTurkishDate({ hijri: day.h }), times: day.t, tomorrow: saved[iso(1)]?.t, lastSyncDate: today });
    currentData.fromMonth = true;
    lastCountdownSignature = "";
    // ST.currentData yeni referansı göstersin (aksi halde eski objeyi gösterir)
    syncStore("currentData", currentData);
  }

  const oldRender = renderTimes;
  renderTimes = (sync) => { useSaved(); download(settings.city); oldRender(sync); };
  const oldLabel = updateStatusLabel;
  updateStatusLabel = (mode) => {
    oldLabel(mode);
    if (lastStatusMode === "cached" && currentData.fromMonth) statusEl.textContent = `${getCityLabel()} · Kayıtlı takvim`;
  };
  window.addEventListener("online", () => maybeAutoSync(true));
  renderTimes(true);
  if (!navigator.onLine) updateStatusLabel("cached");
})();