// Vakit renkleri, kandiller, söz paylaşma, kıble
(() => {
  // 1) Vakte göre renk + Cuma, kandil, bayram
  const DAYS = window.MUBAREK_GUNLER = { "2027-02-08": "Ramazan-ı Şerif", "2027-01-04": "Miraç Kandili", "2027-01-22": "Berat Kandili", "2027-03-05": "Kadir Gecesi", "2027-03-09": "Ramazan Bayramı", "2027-05-16": "Kurban Bayramı", "2027-08-13": "Mevlid Kandili", "2027-12-02": "Regaib Kandili", "2027-12-24": "Miraç Kandili", "2027-12-17": "Şeb-i Arûs" };
  const special = () => DAYS[getLocalIsoDate()] ? `${DAYS[getLocalIsoDate()]} mübarek olsun` : (new Date().getDay() === 5 ? "Hayırlı Cumalar Dervişan" : "");
  const oldGreet = getDervisGreeting;
  getDervisGreeting = (n, t) => special() || oldGreet(n, t);
  function paint() {
    const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), t = getEffectiveTimes();
    const passed = ORDER.filter((n) => parseMinutes(t[n]) <= now).length;
    document.body.dataset.period = ["gece", "fecr", "sabah", "ogle", "ikindi", "aksam", "gece"][passed];
    document.body.classList.toggle("ozel-gun", !!special());
  }
  paint();
  setInterval(paint, 30000);

  // 2) Sözü resim kartı olarak paylaş
  const sb = document.createElement("button");
  sb.id = "shareBtn";
  sb.type = "button";
  sb.setAttribute("aria-label", "Sözü paylaş");
  sb.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>';
  quoteCardEl.appendChild(sb);
  sb.addEventListener("click", async (e) => {
    e.stopPropagation();
    await document.fonts.load('italic 600 60px "Cormorant Garamond"').catch(() => {});
    const c = document.createElement("canvas");
    c.width = 1080; c.height = 1350;
    const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 1350);
    g.addColorStop(0, "#16564a"); g.addColorStop(1, "#071512");
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    x.strokeStyle = "#e6c888"; x.lineWidth = 4; x.strokeRect(48, 48, 984, 1254);
    x.textAlign = "center";
    let size = 78, lines;
    for (;;) {
      x.font = `italic 600 ${size}px "Cormorant Garamond", Georgia, serif`;
      lines = [""];
      quoteTextEl.textContent.split(" ").forEach((w) => {
        const last = lines[lines.length - 1], next = last ? `${last} ${w}` : w;
        if (last && x.measureText(next).width > 860) lines.push(w); else lines[lines.length - 1] = next;
      });
      if (lines.length * size * 1.3 <= 900 || size <= 34) break;
      size -= 4;
    }
    let y = 640 - (lines.length - 1) * size * 0.65;
    x.fillStyle = "#f6f2e9";
    lines.forEach((l) => { x.fillText(l, 540, y); y += size * 1.3; });
    x.fillStyle = "#e6c888";
    x.font = "36px system-ui";
    x.fillText(quoteSrcEl.textContent, 540, y + 30);
    x.fillText("Konya Namaz Vakitleri", 540, 1250);
    c.toBlob(async (blob) => {
      const file = new File([blob], "soz.png", { type: "image/png" });
      try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); }
      catch (err) { if (err.name === "AbortError") return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "soz.png"; a.click();
    });
  });

  // 3) Kıble pusulası
  const CITY = { Konya: [37.87, 32.48], Ankara: [39.93, 32.86], Istanbul: [41.01, 28.98], Izmir: [38.42, 27.14], Bursa: [40.18, 29.06], Antalya: [36.89, 30.71] };
  function bearing() {
    const r = Math.PI / 180, [lat, lon] = CITY[settings.city] || CITY.Konya, d = (39.8262 - lon) * r;
    return (Math.atan2(Math.sin(d), Math.cos(lat * r) * Math.tan(21.4225 * r) - Math.sin(lat * r) * Math.cos(d)) / r + 360) % 360;
  }
  const m = document.createElement("div");
  m.className = "modal-backdrop";
  m.innerHTML = '<div class="modal"><div class="modal-head"><span>Kıble</span><button class="btn" type="button">Kapat</button></div><div id="dial"><div id="needle"></div></div><div class="page-meta" id="qText" style="text-align:center"></div></div>';
  document.body.appendChild(m);
  const needle = m.querySelector("#needle"), txt = m.querySelector("#qText");
  let got = false;
  const turn = (e) => {
    const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null);
    if (h == null) return;
    got = true;
    const diff = (bearing() - h - 6 + 720) % 360; // 6°: Türkiye için yaklaşık manyetik sapma
    needle.style.transform = `rotate(${diff}deg)`;
    txt.textContent = diff < 5 || diff > 355 ? "Kıbledesin ✓" : "Telefonu düz tut, Kâbe en üste gelene kadar dön";
  };
  const ev = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
  m.querySelector("button").onclick = () => m.classList.remove("open");
  m.onclick = (e) => { if (e.target === m) m.classList.remove("open"); };
  new MutationObserver(() => { if (!m.classList.contains("open")) removeEventListener(ev, turn); }).observe(m, { attributes: true });
  const kb = document.createElement("button");
  kb.className = "btn"; kb.type = "button"; kb.textContent = "Kıble";
  document.querySelector("#pageOne .footer-actions").prepend(kb);
  kb.onclick = async () => {
    got = false;
    m.classList.add("open");
    needle.style.transform = `rotate(${bearing()}deg)`;
    txt.textContent = "Pusula okunuyor…";
    try { await DeviceOrientationEvent.requestPermission?.(); } catch (_) {}
    addEventListener(ev, turn);
    setTimeout(() => { if (!got) txt.textContent = `Pusula okunamadı. Kıble, kuzeyden saat yönünde ${Math.round(bearing())}°.`; }, 1500);
  };
})();
