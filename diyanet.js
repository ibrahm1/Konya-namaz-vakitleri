// Diyanet vakitleri. index.html'de app.js'den hemen sonra yüklenir.
(function () {
  const API = "https://ezanvakti.imsakiyem.com/api/v2/times";
  const ILCE = { Konya: 9676, Ankara: 9206, Istanbul: 9541, Izmir: 9560, Bursa: 9335, Antalya: 9225 };
  const KEY = "diyanet_v1_";
  const bellek = {};

  const gun = (n = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return getLocalIsoDate(d);
  };
  const gecerli = () => currentData.updatedAt === "Diyanet" && currentData.lastSyncDate === gun();

  function oku(city) {
    if (!bellek[city]) {
      try {
        bellek[city] = JSON.parse(localStorage.getItem(KEY + city));
      } catch (_) {}
    }
    return bellek[city];
  }

  // Kayıtlı Diyanet verisini ekrana bas
  function goster(city) {
    const todayKey = gun();
    const tomorrowKey = gun(1);
    const days = oku(city)?.days;
    const b = days?.[todayKey];
    if (b) {
      const vakit = (a) => Object.fromEntries(ORDER.map((ad, i) => [ad, a[i]]));
      const normalized = normalizeCityData({
        date: formatTurkishDate({ hijri: { day: b[6], month: { en: b[7] } } }),
        times: vakit(b),
        tomorrow: vakit(days[tomorrowKey] || b),
        updatedAt: "Diyanet",
        lastSyncDate: todayKey
      });
      currentData = {
        ...normalized,
        updatedAt: "Diyanet",
        lastSyncDate: todayKey
      };
      saveCityCache(city, currentData);
      window._edepstate.set("currentData", currentData);
      lastSyncSuccessMs = Date.now();
    }
    updateStatusLabel(b ? "live" : "cached");
    lastCountdownSignature = "";
    renderTimes(true);
  }

  updateStatusLabel = function (mode = lastStatusMode) {
    lastStatusMode = mode;
    if (storageWarningActive) return;
    const metin = mode === "loading" ? "Güncelleniyor" : gecerli() ? "Diyanet" : "Güncel vakit yok";
    statusEl.textContent = `${getCityLabel()} · ${metin}`;
  };

  // Güncel veri yoksa yanlış saat gösterme
  const ciz = renderTimes;
  renderTimes = function (syncMeta) {
    if (gecerli()) return ciz(syncMeta);
    ensureRowsMounted();
    ORDER.forEach((ad) => {
      const r = rowCache[ad];
      r.row.className = "row";
      r.label.textContent = ad;
      r.val.textContent = "--:--";
    });
    dateEl.textContent = "Güncel vakit alınamadı";
    nextTitleEl.textContent = "İnternete bağlanıp Yenile'ye dokun";
    countdownEl.textContent = "--:--:--";
    nextTimeEl.textContent = "Vakit saati: --:--";
    tomorrowEl.textContent = "İmsak --:-- · Güneş --:--";
    pageTwoCountdownEl.textContent = "Sıradaki: --:--:--";
    progressEl.style.width = "0%";
    lastCountdownSignature = "";
  };

  fetchTimes = async function (force = false) {
    const city = settings.city;
    const gen = ++fetchGen;
    if (fetchController) fetchController.abort();
    fetchController = null;
    goster(city);

    const todayKey = gun();
    const tomorrowKey = gun(1);
    const s = oku(city);
    const cacheFresh = Boolean(s?.days?.[todayKey] && s.days[tomorrowKey] && Date.now() - s.at < 86400000);
    if (!force && cacheFresh) return;

    updateStatusLabel("loading");
    const c = new AbortController();
    fetchController = c;
    const t = setTimeout(() => c.abort(), 15000);
    try {
      const url = `${API}?district=${ILCE[city]}&from=${todayKey}&to=${gun(30)}`;
      const res = await fetch(url, { signal: c.signal, cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      const list = json?.data?.times || json?.times || [];
      const days = {};
      list.forEach((v) => {
        if (!v?.date) return;
        days[v.date] = [
          v.imsak,
          v.gunes,
          v.ogle,
          v.ikindi,
          v.aksam,
          v.yatsi,
          v.hijri?.day,
          v.hijri?.month_name
        ];
      });
      if (!days[todayKey]) throw new Error("bugün yok");
      bellek[city] = { at: Date.now(), days: { ...(s?.days || {}), ...days } };
      safeStorageSet(KEY + city, JSON.stringify(bellek[city]));
    } catch (e) {
      console.warn("Diyanet:", e);
    } finally {
      clearTimeout(t);
    }
    if (gen === fetchGen) {
      fetchController = null;
      goster(city);
    }
  };

  fetchTimes();
})();
