// Kandil sayacı, üst düğmeler, kaza toplu giriş, zikir modu
(() => {
  const header = document.querySelector("#pageOne .header");
  const make = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; n.textContent = text || ""; if (tag === "button") n.type = "button"; return n; };

  // Kıble başlığa, İmsakiye "Yarın" satırına
  const find = (t) => [...document.querySelectorAll("#pageOne .footer-actions button")].find((b) => b.textContent === t);
  const kible = find("Kıble"), imsakiye = find("İmsakiye");
  if (kible) {
    kible.className = "gear-btn sag";
    kible.setAttribute("aria-label", "Kıble");
    kible.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>';
    header.append(kible);
  }
  if (imsakiye) { imsakiye.classList.add("mini"); document.querySelector(".tomorrow").append(imsakiye); }

  // Kandil sayacı (tarihler ekstra.js içinde)
  const line = make("div", "sayac");
  header.append(line);
  function countdownDays() {
    const today = getLocalIsoDate(), days = window.MUBAREK_GUNLER || {};
    const next = Object.keys(days).sort().find((k) => k > today);
    const n = next ? Math.round((Date.parse(next) - Date.parse(today)) / 86400000) : 999;
    if (n > 60) return void (line.textContent = "");
    const name = days[next], suffix = name.endsWith("Arûs") ? "’a" : name.endsWith("ı") ? "’na" : name.endsWith("i") ? "’ne" : "’e";
    line.textContent = n === 1 ? `${name} yarın` : `${name}${suffix} ${n} gün`;
  }
  countdownDays();
  setInterval(countdownDays, 60000);

  // Kaza: +1 / −1 gün ve sayıya dokunup yazma
  const reset = document.getElementById("resetKazaBtn");
  const group = make("div", "footer-actions");
  reset.before(group);
  const addDay = (d) => {
    KAZA_PRAYERS.forEach((p) => { kazaState[p] = Math.max(0, (kazaState[p] || 0) + d); });
    saveKaza(); renderKazaAndCuz();
  };
  [["+1 gün", 1], ["−1 gün", -1]].forEach(([t, d]) => {
    const b = make("button", "btn", t);
    b.onclick = () => addDay(d);
    group.append(b);
  });
  group.append(reset);
  kazaGridEl.addEventListener("click", (e) => {
    const val = e.target.closest(".kaza-val");
    if (!val) return;
    const name = val.parentElement.querySelector(".kaza-name").textContent;
    const input = make("input", "kaza-input");
    input.type = "number"; input.inputMode = "numeric"; input.min = "0";
    input.value = kazaState[name] || "";
    val.replaceWith(input);
    input.focus();
    input.onkeydown = (ev) => { if (ev.key === "Enter") input.blur(); };
    input.onblur = () => {
      input.onblur = null;
      kazaState[name] = sanitizeIntCount(input.value);
      saveKaza();
      setTimeout(renderKazaAndCuz, 0);
    };
  });

  // Zikir modu: karanlık ekran, her yere dokununca sayar
  const z = make("div", "modal-backdrop zikir");
  z.innerHTML = '<button class="btn" type="button">Çık</button><span></span><b></b><small>Saymak için herhangi bir yere dokun</small>';
  document.body.append(z);
  const [exit, word, num] = z.children;
  const show = () => {
    num.textContent = tasbihState.count;
    word.textContent = tasbihIncBtnEl.querySelector("small").textContent;
    num.style.color = tasbihState.count && tasbihState.count % 33 === 0 ? "#e6c888" : "";
  };
  z.addEventListener("click", (e) => {
    if (e.target === exit) return void z.classList.remove("open");
    tasbihIncBtnEl.click();
    show();
  });
  const open = make("button", "btn", "Zikir Modu");
  open.onclick = () => { show(); z.classList.add("open"); };
  tasbihUndoBtnEl.before(open);
})();
