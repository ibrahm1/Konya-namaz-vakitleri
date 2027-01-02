// Diyanet vakitleri (1 yıllık önbellek, ayda 1 yenileme). index.html'de app.js'den hemen sonra yüklenir.
(function () {
  const API = "https://ezanvakti.imsakiyem.com/api/v2/times";
  const ILCE = { Konya: 9676, Ankara: 9206, Istanbul: 9541, Izmir: 9560, Bursa: 9335, Antalya: 9225 };
  const SEED_URL = "./vakitler_konya_2027.json"; // İsteğe bağlı 1 yıllık paket (yoksa sessizce atlanır)
  const KEY = "diyanet_v1_";
  const SYNC_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000; // 30 gün
  const bellek = {};
  let lastErrorText = "";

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

  function daysCount(daysObj) {
    return daysObj && typeof daysObj === "object" ? Object.keys(daysObj).length : 0;
  }

  function hasFullYearCoverage(record, todayKey) {
    if (!record || !record.days) return false;
    if (!record.days[todayKey] || !record.days[gun(1)]) return false;
    return daysCount(record.days) >= 300 || Boolean(record.days[gun(330)]);
  }

  function normalizeDaysMap(rawDays) {
    if (!rawDays || typeof rawDays !== "object") return {};
    const out = {};
    for (const [k, v] of Object.entries(rawDays)) {
      if (Array.isArray(v) && v.length >= 6) out[k] = v;
    }
    return out;
  }

  async function trySeedFromLocal(city) {
    if (city !== "Konya") return null;
    const globalSeed = window.DIYANET_SEED_DAYS;
    if (globalSeed && typeof globalSeed === "object") {
      const days = normalizeDaysMap(globalSeed);
      if (Object.keys(days).length) return { at: 0, days, seeded: true };
    }
    try {
      const res = await fetch(SEED_URL, { cache: "force-cache" });
      if (!res.ok) return null;
      const json = await res.json();
      const raw = json?.days || json;
      const days = normalizeDaysMap(raw);
      if (!Object.keys(days).length) return null;
      return { at: 0, days, seeded: true };
    } catch (_) {
      return null;
    }
  }

  function goster(city) {
    const todayKey = gun();
    const tomorrowKey = gun(1);
    const record = oku(city);
    const days = record?.days;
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
    const record = oku(settings.city);
    const count = daysCount(record?.days);
    const metin = mode === "loading"
      ? "Güncelleniyor"
      : gecerli()
        ? (count >= 300 ? "Diyanet · 1 Yıl" : `Diyanet · ${count} gün`)
        : "İnternet gerekli";
    statusEl.textContent = `${getCityLabel()} · ${metin}`;
  };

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
    dateEl.textContent = "Diyanet vakti bekleniyor";
    nextTitleEl.textContent = lastErrorText
      ? `Yenile'ye dokun (${lastErrorText})`
      : "İlk 1 yıllık paket için Yenile'ye dokun";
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

    let s = oku(city);
    const todayKey = gun();

    if (!s?.days?.[todayKey]) {
      const seed = await trySeedFromLocal(city);
      if (seed) {
        s = seed;
        bellek[city] = s;
        safeStorageSet(KEY + city, JSON.stringify(s));
      }
    }

    goster(city);

    const hasToday = Boolean(s?.days?.[todayKey]);
    const ageOk = Boolean(s?.at && (Date.now() - s.at) < SYNC_INTERVAL_MS);
    const yearOk = hasFullYearCoverage(s, todayKey);

    if (!force && hasToday && ageOk && yearOk) return;

    const districtId = ILCE[city];
    if (!districtId) {
      lastErrorText = "İlçe tanımı yok";
      updateStatusLabel("cached");
      return;
    }

    updateStatusLabel("loading");
    const c = new AbortController();
    fetchController = c;
    const t = setTimeout(() => c.abort(), 20000);

    try {
      const fromDate = force ? gun(-1) : todayKey;
      const toDate = gun(365);
      const url = `${API}?district=${districtId}&from=${fromDate}&to=${toDate}`;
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

      const mergedDays = { ...(s?.days || {}), ...days };
      bellek[city] = { at: Date.now(), days: mergedDays };
      const ok = safeStorageSet(KEY + city, JSON.stringify(bellek[city]));
      if (ok === false) {
        console.warn("Diyanet: localStorage kotası doldu");
      }
      lastErrorText = "";
    } catch (e) {
      lastErrorText = e?.name === "AbortError" ? "Zaman aşımı" : (e?.message || "Ağ hatası");
      console.warn("Diyanet:", e);
    } finally {
      clearTimeout(t);
    }

    if (gen === fetchGen) {
      fetchController = null;
      goster(city);
    }
  };

  window.__diyanetFetchTimes = fetchTimes;
  fetchTimes(false);
})();
