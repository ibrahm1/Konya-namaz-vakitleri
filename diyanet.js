// Diyanet vakitleri. index.html'de app.js'den hemen sonra yüklenir.
(function () {
  const API = "https://ezanvakti.imsakiyem.com/api/v2/times";
  const ILCE = { Konya: 9676, Ankara: 9206, Istanbul: 9541, Izmir: 9560, Bursa: 9335, Antalya: 9225 };
  const KEY = "diyanet_v1_";
  const bellek = {};

  const gun = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return getLocalIsoDate(d); };
  const gecerli = () => currentData.updatedAt === "Diyanet" && currentData.lastSyncDate === gun();

  function oku(city) {
    if (!bellek[city]) { try { bellek[city] = JSON.parse(localStorage.getItem(KEY + city)); } catch (_) {} }
    return bellek[city];
  }

  // Kayıtlı Diyanet verisini ekrana bas
  function goster(city) {
    const days = oku(city)?.days, b = days?.[gun()];
    if (b) {
      const vakit = (a) => Object.fromEntries(ORDER.map((ad, i) => [ad, a[i]]));
      currentData = normalizeCityData({
        date: formatTurkishDate({ hijri: { day: b[6], month: { en: b[7] } } }),
        times: vakit(b), tomorrow: vakit(days[gun(1)] || b),
        updatedAt: "Diyanet", lastSyncDate: gun()
      });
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
    ORDER.forEach((ad) => { const r = rowCache[ad]; r.row.className = "row"; r.label.textContent = ad; r.val.textContent = "--:--"; });
    dateEl.textContent = "Güncel vakit alınamadı";
    nextTitleEl.textContent = "İnternete bağlanıp Yenile'ye dokun";
    countdownEl.textContent = "--:--:--";
    nextTimeEl.textContent = "Vakit saati: --:--";
    tomorrowEl.textContent = "İmsak --:-- · Güneş --:--";
    pageTwoCountdownEl.textContent = "Sıradaki: --:--:--";
    progressEl.style.width = "0%";
    lastCountdownSignature = "";
  };

  fetchTimes = async function () {
    const city = settings.city, gen = ++fetchGen; // eski isteği de geçersiz kılar
    if (fetchController) fetchController.abort();
    fetchController = null;
    goster(city);

    const s = oku(city);
    if (s?.days?.[gun()] && s.days[gun(1)] && Date.now() - s.at < 86400000) return;

    updateStatusLabel("loading");
    const c = new AbortController(); fetchController = c;
    const t = setTimeout(() => c.abort(), 15000);
    try {
      const res = await fetch(`${API}?district=${ILCE[city]}&from=${gun()}&to=${gun(365)}`, { signal: c.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const days = {};
      (await res.json()).data.times.forEach((v) => {
        days[v.date] = [v.imsak, v.gunes, v.ogle, v.ikindi, v.aksam, v.yatsi, v.hijri?.day, v.hijri?.month_name];
      });
      if (!days[gun()]) throw new Error("bugün yok");
      bellek[city] = { at: Date.now(), days };
      safeStorageSet(KEY + city, JSON.stringify(bellek[city]));
    } catch (e) {
      console.warn("Diyanet:", e);
    } finally {
      clearTimeout(t);
    }
    if (gen === fetchGen) { fetchController = null; goster(city); }
  };

  fetchTimes();
})();
