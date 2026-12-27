// Kandil sayacı, üst düğmeler, kaza toplu giriş, zikir modu
(() => {
  const header = document.querySelector("#pageOne .header");
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text || "";
    if (tag === "button") n.type = "button";
    return n;
  };

  // Kıble başlığa, İmsakiye "Yarın" satırına
  const find = (t) => [...document.querySelectorAll("#pageOne .footer-actions button")].find((b) => b.textContent.trim() === t);
  const kible = find("Kıble");
  const imsakiye = find("İmsakiye");
  if (header && kible) {
    kible.className = "gear-btn sag";
    kible.setAttribute("aria-label", "Kıble");
    kible.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>';
    header.append(kible);
  }
  const tomorrowRow = document.querySelector(".tomorrow");
  if (imsakiye && tomorrowRow) {
    imsakiye.classList.add("mini");
    tomorrowRow.append(imsakiye);
  }

  // Kandil sayacı (tarihler ekstra.js içinde)
  const line = make("div", "sayac");
  if (header) header.append(line);
  function countdownDays() {
    if (!line) return;
    const today = getLocalIsoDate();
    const days = window.MUBAREK_GUNLER || {};
    const next = Object.keys(days).sort().find((k) => k > today);
    const n = next ? Math.round((Date.parse(next) - Date.parse(today)) / 86400000) : 999;
    if (!next || n > 60) {
      line.textContent = "";
      return;
    }
    const name = days[next];
    const suffix = name.endsWith("Arûs") ? "’a" : name.endsWith("ı") ? "’na" : name.endsWith("i") ? "’ne" : "’e";
    line.textContent = n === 1 ? `${name} yarın` : `${name}${suffix} ${n} gün`;
  }
  countdownDays();
  const countdownTimer = setInterval(countdownDays, 60000);
  window.addEventListener("pagehide", () => clearInterval(countdownTimer), { once: true });

  // Kaza: +1 / −1 gün ve sayıya dokunup yazma
  const reset = document.getElementById("resetKazaBtn");
  if (reset && reset.parentNode) {
    const group = make("div", "footer-actions");
    reset.before(group);
    const addDay = (d) => {
      KAZA_PRAYERS.forEach((p) => { kazaState[p] = Math.max(0, (kazaState[p] || 0) + d); });
      saveKaza();
      renderKazaAndCuz();
    };
    [["+1 gün", 1], ["−1 gün", -1]].forEach(([t, d]) => {
      const b = make("button", "btn", t);
      b.onclick = () => addDay(d);
      group.append(b);
    });
    group.append(reset);
  }

  if (typeof kazaGridEl !== "undefined" && kazaGridEl) {
    kazaGridEl.addEventListener("click", (e) => {
      if (e.target.closest("button[data-kaza]")) return;
      const val = e.target.closest(".kaza-val");
      if (!val || val.querySelector("input")) return;
      const item = val.closest(".kaza-item");
      const nameEl = item && item.querySelector(".kaza-name");
      if (!nameEl) return;
      const name = nameEl.textContent.trim();

      const input = make("input", "kaza-input");
      input.type = "number";
      input.inputMode = "numeric";
      input.min = "0";
      input.value = String(kazaState[name] || 0);
      val.replaceWith(input);
      input.focus();
      input.select();

      let committed = false;
      const commit = () => {
        if (committed) return;
        committed = true;
        kazaState[name] = sanitizeIntCount(input.value);
        saveKaza();
        renderKazaAndCuz();
      };
      input.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          commit();
        } else if (ev.key === "Escape") {
          committed = true;
          renderKazaAndCuz();
        }
      });
      input.addEventListener("blur", commit, { once: true });
    });
  }

  // Zikir modu: karanlık ekran, her yere dokununca sayar
  const z = make("div", "modal-backdrop zikir");
  z.innerHTML = '<button class="btn" type="button">Çık</button><span></span><b></b><small>Saymak için herhangi bir yere dokun</small>';
  document.body.append(z);
  const [exit, word, num] = z.children;
  const show = () => {
    num.textContent = String(tasbihState.count);
    const smallEl = tasbihIncBtnEl && tasbihIncBtnEl.querySelector("small");
    word.textContent = smallEl ? smallEl.textContent : "";
    num.style.color = tasbihState.count && tasbihState.count % 33 === 0 ? "#e6c888" : "";
  };
  z.addEventListener("click", (e) => {
    if (e.target === exit) {
      z.classList.remove("open");
      return;
    }
    if (tasbihIncBtnEl) tasbihIncBtnEl.click();
    show();
  });

  if (typeof tasbihUndoBtnEl !== "undefined" && tasbihUndoBtnEl && tasbihUndoBtnEl.parentNode) {
    const open = make("button", "btn", "Zikir Modu");
    open.onclick = () => {
      show();
      z.classList.add("open");
    };
    tasbihUndoBtnEl.before(open);
  }
})();
