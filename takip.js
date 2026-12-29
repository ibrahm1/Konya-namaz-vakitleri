// Geçmiş, imsakiye, zikir sırası, 3 aylar, yazı boyutu
(() => {
  const ST = window._edepstate;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
  const iso = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return getLocalIsoDate(d); };
  let hist = read("konya_gecmis_v1", {});
  function log(change) {
    const k = iso();
    hist[k] = { ders: 0, toplam: 7, zikir: 0, ...hist[k] };
    change(hist[k]);
    Object.keys(hist).sort().slice(0, -60).forEach((old) => delete hist[old]);
    safeStorageSet("konya_gecmis_v1", JSON.stringify(hist));
  }
  function modal(title) {
    const m = document.createElement("div");
    m.className = "modal-backdrop";
    m.innerHTML = `<div class="modal"><div class="modal-head"><span>${title}</span><button class="btn" type="button">Kapat</button></div><div></div></div>`;
    document.body.appendChild(m);
    m.querySelector("button").onclick = () => m.classList.remove("open");
    m.onclick = (e) => { if (e.target === m) m.classList.remove("open"); };
    return { body: m.firstChild.lastChild, open: () => m.classList.add("open") };
  }
  function button(text, parent, fn) {
    const b = document.createElement("button");
    b.className = "btn"; b.type = "button"; b.textContent = text; b.onclick = fn;
    parent.prepend(b);
  }

  // Aylık imsakiye
  const imk = modal("Aylık İmsakiye");
  button("İmsakiye", document.querySelector("#pageOne .footer-actions"), () => {
    const data = read("konya_ay_v1", {})[settings.city] || {};
    const rows = Object.keys(data).filter((k) => k >= iso()).sort().slice(0, 31)
      .map((k) => `<tr><td>${k.slice(8)}.${k.slice(5, 7)}</td>${ORDER.map((n) => `<td>${sanitizeClock(data[k].t[n], "--")}</td>`).join("")}</tr>`).join("");
    imk.body.innerHTML = rows
      ? `<table class="imsakiye"><tr><th>${getCityLabel()}</th>${ORDER.map((n) => `<th>${n}</th>`).join("")}</tr>${rows}</table>`
      : '<div class="page-meta">Vakitler henüz inmedi. İnternet açıkken biraz bekleyip tekrar dene.</div>';
    imk.open();
  });

  // Son 7 gün
  const past = modal("Son 7 Gün");
  button("Geçmiş", document.querySelector("#pageTwo .schedule-head .footer-actions"), () => {
    past.body.innerHTML = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const k = iso(-i), h = hist[k];
      const day = new Date(`${k}T12:00`).toLocaleDateString("tr-TR", { weekday: "short", day: "numeric" });
      return `<div class="gun"><span>${day}</span><div class="tracker-bar"><div style="width:${h ? (h.ders / h.toplam) * 100 : 0}%;background:var(--accent)"></div></div><span>${h ? `${h.ders}/${h.toplam}` : "–"}</span><span>${h?.zikir || 0} zikir</span></div>`;
    }).join("");
    past.open();
  });

  // Tesbih: 33'lük sıralı zikir, 99'da tesbihat işaretlenir
  const names = ["Sübhânallah", "Elhamdülillah", "Allahu ekber"];
  const oldTasbih = renderTasbih;
  renderTasbih = () => {
    oldTasbih();
    tasbihIncBtnEl.querySelector("small").textContent = tasbihState.target ? names[Math.floor(tasbihState.count / 33) % 3] : "Zikir Matik";
  };
  tasbihUndoBtnEl.addEventListener("click", () => { if (tasbihState.count > 0) log((h) => { h.zikir = Math.max(0, h.zikir - 1); }); }, true);
  tasbihIncBtnEl.addEventListener("click", () => {
    log((h) => h.zikir++);
    const c = tasbihState.count;
    if (!tasbihState.target) return;
    if (c % 33 === 0 && navigator.vibrate) navigator.vibrate([28, 35, 28]);
    if (c % 99 === 0) {
      const i = trackerState.tesbihat.indexOf(false);
      if (i >= 0) { trackerState.tesbihat[i] = true; saveTracker(); renderTracker(); }
    }
  });

  // 3 Aylar Dersi yalnızca Recep, Şaban, Ramazan'da (tarih bilinmiyorsa görünür)
  const threeMonths = () => !/ · /.test(currentData.date || "") || /Recep|Şaban|Ramazan/.test(currentData.date);
  renderTracker = () => {
    const show = threeMonths();
    let done = 0, total = 0;
    document.querySelectorAll("#trackerList .check-box").forEach((b) => {
      const g = b.dataset.group, on = !!trackerState[g]?.[+b.dataset.idx];
      b.classList.toggle("checked", on);
      b.setAttribute("aria-pressed", String(on));
      if (show || g !== "ucaylar") { total++; if (on) done++; }
    });
    const full = done === total, r = done / total;
    document.querySelectorAll("#trackerList .tracker-row").forEach((row) => {
      row.style.display = full || (!show && row.dataset.key === "ucaylar") ? "none" : "";
    });
    trackerProgressTextEl.textContent = `${done} / ${total}`;
    trackerProgressBarEl.style.width = `${r * 100}%`;
    trackerProgressBarEl.style.backgroundColor = full ? "#16a34a" : r <= 0.5 ? blendHexColor("#c2413b", "#d4a84f", r * 2) : blendHexColor("#d4a84f", "#16a34a", r * 2 - 1);
    undoTrackerResetBtnEl.style.display = trackerUndoSnapshot ? "inline-block" : "none";
    trackerCelebrationEl.classList.toggle("show", full);
    if (full && prevTrackerDone >= 0 && prevTrackerDone < total) trackerCelebrationEl.classList.add("celebrate");
    prevTrackerDone = done;
    log((h) => { h.ders = done; h.toplam = total; });
  };
  const oldTimes = renderTimes;
  let lastDate = "";
  renderTimes = (sync) => {
    oldTimes(sync);
    if (currentData.date !== lastDate) { lastDate = currentData.date; renderTracker(); }
  };

  // Yazı boyutu (store + fallback)
  const group = document.createElement("div");
  group.className = "setting-group";
  group.innerHTML = '<div class="setting-label">Yazı Boyutu</div><div class="chip-row">' + ["Normal", "Büyük", "Çok Büyük"].map((t, i) => `<button class="chip" data-fs="${i}" type="button">${t}</button>`).join("") + "</div>";
  modalEl.querySelector(".modal-head").after(group);

  const setSize = (v) => {
    // v: 0 | "0" | 1 | "1" | 2 | "2"
    const num = Number(v) || 0;
    const canonical = String(num);              // "0" | "1" | "2" → chip karşılaştırması için
    const storeVal = num > 0 ? canonical : "";  // "" | "1" | "2" → store/DOM için

    if (ST && typeof ST.set === "function") {
      ST.set("fs", storeVal);                   // DOM_SYNC.fs otomatik günceller
    } else {
      // Fallback: store yoksa doğrudan DOM
      if (storeVal) document.body.dataset.fs = storeVal;
      else delete document.body.dataset.fs;
    }

    group.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.dataset.fs === canonical));
  };

  group.onclick = (e) => {
    const c = e.target.closest(".chip");
    if (c) { safeStorageSet("konya_fs", c.dataset.fs); setSize(c.dataset.fs); }
  };
  setSize(read("konya_fs", 0));
  renderTasbih();
  renderTracker();
})();