// Güneş yayı, 99 parıltısı, açılış yıldızı
(() => {
  // Güneş yayı (ince ilerleme çubuğunun yerine)
  const box = document.createElement("div");
  box.innerHTML = '<svg id="yay" viewBox="0 0 340 76" aria-hidden="true"><path class="iz" d="M14 46Q170-34 326 46"/><path class="gecen" d="M14 46Q170-34 326 46"/><g class="noktalar"></g><g class="gunes"><circle r="8"/></g><path class="hilal" d="M3-8.5A9 9 0 1 0 8.5 3A7 7 0 0 1 3-8.5Z"/><text class="sol" x="4" y="73"></text><text class="sag" x="336" y="73" text-anchor="end"></text></svg>';
  const svg = box.firstChild, q = (s) => svg.querySelector(s);
  progressEl.parentElement.replaceWith(svg);
  const track = q(".iz"), passed = q(".gecen"), len = track.getTotalLength();
  passed.style.strokeDasharray = len;
  let last = "";
  function draw() {
    const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), t = getEffectiveTimes();
    const key = `${now}|${t.İmsak}|${t.Yatsı}`;
    if (key === last) return;
    last = key;
    const imsak = parseMinutes(t.İmsak), yatsi = parseMinutes(t.Yatsı);
    const night = now >= yatsi || now < imsak;
    const start = night ? yatsi : imsak, end = night ? imsak + 1440 : yatsi;
    const at = (m) => Math.min(1, Math.max(0, (m - start) / (end - start)));
    const p = at(night && now < imsak ? now + 1440 : now), pt = track.getPointAtLength(p * len);
    passed.style.strokeDashoffset = len * (1 - p);
    // Ay, yoldaki araba gibi eğrinin açısına göre yatar
    const a = track.getPointAtLength(Math.max(0, p * len - 3)), b = track.getPointAtLength(Math.min(len, p * len + 3));
    const tilt = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const day = now >= parseMinutes(t.Güneş) && now < parseMinutes(t.Akşam);
    q(".gunes").style.display = day ? "" : "none";
    q(".hilal").style.display = day ? "none" : "";
    q(day ? ".gunes" : ".hilal").setAttribute("transform", `translate(${pt.x} ${pt.y}) rotate(${tilt})`);
    q(".noktalar").innerHTML = night ? "" : ["Güneş", "Öğle", "İkindi", "Akşam"].map((n) => {
      const c = track.getPointAtLength(at(parseMinutes(t[n])) * len);
      return `<circle cx="${c.x}" cy="${c.y}" r="3"/>`;
    }).join("");
    const nextImsak = now >= yatsi ? sanitizeClock(currentData.tomorrow?.İmsak, t.İmsak) : t.İmsak;
    q(".sol").textContent = night ? `Yatsı ${t.Yatsı}` : `İmsak ${t.İmsak}`;
    q(".sag").textContent = night ? `İmsak ${nextImsak}` : `Yatsı ${t.Yatsı}`;
  }
  const oldTimes = renderTimes;
  renderTimes = (sync) => { oldTimes(sync); draw(); };
  draw();

  // 99'da altın parıltı
  let timer;
  tasbihIncBtnEl.addEventListener("click", () => {
    if (!tasbihState.target || tasbihState.count % 99 !== 0) return;
    clearTimeout(timer);
    tasbihIncBtnEl.classList.remove("tamam");
    void tasbihIncBtnEl.offsetWidth;
    tasbihIncBtnEl.classList.add("tamam");
    tasbihIncBtnEl.style.setProperty("--p", "100%");
    timer = setTimeout(() => { tasbihIncBtnEl.classList.remove("tamam"); renderTasbih(); }, 2600);
  });

  // Açılışta dönen Selçuklu yıldızı
  const moon = document.querySelector(".splash-crescent");
  if (moon) {
    const wrap = document.createElement("div");
    wrap.className = "yildiz";
    wrap.innerHTML = '<svg viewBox="-60 -60 120 120" fill="none" stroke="#e6c888" stroke-width="1.6"><rect x="-38" y="-38" width="76" height="76"/><rect x="-38" y="-38" width="76" height="76" transform="rotate(45)"/><circle r="55" stroke-opacity=".35"/><circle r="38" stroke-opacity=".5"/></svg>';
    moon.before(wrap);
    wrap.append(moon);
  }

})();
