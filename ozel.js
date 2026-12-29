// Ramazan, Şeb-i Arûs, semazen, uygulamayı paylaş
(() => {
  const ST = window._edepstate;
  const btn = (text) => { const b = document.createElement("button"); b.className = "btn"; b.type = "button"; b.textContent = text; return b; };

  // Store fallback: v3 öncesinde de çalışır
  const setArus = (on) => {
    if (ST && typeof ST.setClass === "function") ST.setClass("arus", Boolean(on));
    else document.body.classList.toggle("arus", Boolean(on));
  };

  // Ramazan modu hicrî aya göre kendiliğinden açılır ve kapanır
  function special() {
    const date = currentData.date || "", ramadan = / Ramazan/.test(date), auto = localStorage.getItem("konya_ramazan_oto") === "1";
    if (date.includes("·") && ramadan !== auto) {
      settings.ramadan = ramadan; saveSettings();
      safeStorageSet("konya_ramazan_oto", ramadan ? "1" : "0");
      applyTheme(); lastCountdownSignature = "";
    }
    const n = new Date();
    // Şeb-i Arûs: 10-17 Aralık (hicrî 17 Aralık civarı anma haftası)
    setArus(n.getMonth() === 11 && n.getDate() >= 10 && n.getDate() <= 17);
  }
  special();
  setInterval(special, 30000);
  // Vakitler yenilenip tarih değişince hemen uygulanır
  const oldTimes = renderTimes;
  let seen = currentData.date;
  renderTimes = (sync) => { oldTimes(sync); if (currentData.date !== seen) { seen = currentData.date; special(); renderTimes(true); } };

  // Ramazan imsakiyesini resim olarak paylaş (Diyanet: 8 Şubat – 8 Mart 2027)
  async function shareImsakiye(button) {
    button.textContent = "Hazırlanıyor…";
    try {
      const days = [];
      for (const month of [2, 3]) {
        const r = await fetch(`https://api.aladhan.com/v1/calendarByCity/2027/${month}?city=${settings.city}&country=Turkey&method=${ALADHAN_METHOD}`);
        if (!r.ok) throw new Error("HTTP");
        for (const x of (await r.json()).data) {
          const [d, m, y] = x.date.gregorian.date.split("-"), iso = `${y}-${m}-${d}`, t = x.timings;
          if (iso >= "2027-02-08" && iso <= "2027-03-08") days.push([`${d}.${m}`, addMinutesToClock(t.Imsak, IMSAK_API_CORRECTION_MIN), t.Sunrise, t.Dhuhr, t.Asr, t.Maghrib, t.Isha].map((v, i) => (i ? sanitizeClock(v, "--:--") : v)));
        }
      }
      const c = document.createElement("canvas"), x = c.getContext("2d");
      c.width = 1080; c.height = 320 + days.length * 46;
      x.fillStyle = "#0e3b32"; x.fillRect(0, 0, c.width, c.height);
      x.textAlign = "center"; x.fillStyle = "#e6c888";
      x.font = "bold 56px Georgia, serif"; x.fillText(`${getCityLabel()} Ramazan İmsakiyesi 2027`, 540, 90);
      const cols = [70, 200, 340, 470, 600, 730, 860, 990];
      x.font = "bold 28px system-ui";
      ["Gün", "Tarih", ...ORDER].forEach((h, i) => x.fillText(h, cols[i], 170));
      x.font = "30px system-ui";
      days.forEach((row, n) => {
        const top = 196 + n * 46;
        if (n % 2 === 0) { x.fillStyle = "rgba(255,255,255,.07)"; x.fillRect(24, top, 1032, 46); }
        x.fillStyle = "#f6f2e9";
        [n + 1, ...row].forEach((v, i) => x.fillText(v, cols[i], top + 33));
      });
      x.fillStyle = "#e6c888"; x.font = "26px system-ui";
      x.fillText("Aladhan verisidir; oruçtan önce Diyanet takvimiyle karşılaştırın.", 540, c.height - 40);
      const blob = await new Promise((res) => c.toBlob(res));
      const file = new File([blob], "ramazan-imsakiyesi.png", { type: "image/png" });
      let shared = false;
      try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); shared = true; } }
      catch (e) { shared = e.name === "AbortError"; }
      if (!shared) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); }
      button.textContent = "Ramazan imsakiyesini paylaş";
    } catch (_) { button.textContent = "İnternet gerekli, tekrar dene"; }
  }
  const head = [...document.querySelectorAll(".modal-head")].find((h) => h.textContent.includes("Aylık İmsakiye"));
  if (head) { const b = btn("Ramazan imsakiyesini paylaş"); b.onclick = () => shareImsakiye(b); head.after(b); }

  // Uygulamayı paylaş
  const share = btn("Uygulamayı dervişlere gönder");
  share.onclick = async () => {
    const url = location.protocol === "https:" ? location.origin + location.pathname : "https://ibrahm1.github.io/Konya-namaz-vakitleri/";
    try {
      if (navigator.share) await navigator.share({ title: "Konya Namaz Vakitleri", url });
      else { await navigator.clipboard.writeText(url); share.textContent = "Bağlantı kopyalandı"; }
    } catch (_) {}
  };
  modalEl.querySelector(".modal").append(share);
})();