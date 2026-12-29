// Vakit renkleri, kandiller, kıble
(() => {
  const ST = window._edepstate;

  // Store API fallback'leri
  const setPeriod = (v) => {
    if (ST && typeof ST.set === "function") {
      if (ST.get("period") !== v) ST.set("period", v);
    } else {
      document.body.dataset.period = v;
    }
  };
  const setOzelGun = (on) => {
    if (ST && typeof ST.setClass === "function") {
      ST.setClass("ozel-gun", Boolean(on));
    } else {
      document.body.classList.toggle("ozel-gun", Boolean(on));
    }
  };

  // 1) Vakte göre renk + Cuma, kandil, bayram
  const DAYS = window.MUBAREK_GUNLER = {
    "2027-02-08": "Ramazan-ı Şerif", "2027-01-04": "Miraç Kandili", "2027-01-22": "Berat Kandili",
    "2027-03-05": "Kadir Gecesi", "2027-03-09": "Ramazan Bayramı", "2027-05-16": "Kurban Bayramı",
    "2027-08-13": "Mevlid Kandili", "2027-12-02": "Regaib Kandili", "2027-12-24": "Miraç Kandili",
    "2027-12-17": "Şeb-i Arûs"
  };
  const special = () => DAYS[getLocalIsoDate()] ? `${DAYS[getLocalIsoDate()]} mübarek olsun` : (new Date().getDay() === 5 ? "Hayırlı Cumalar Dervişan" : "");
  const oldGreet = getDervisGreeting;
  getDervisGreeting = (n, t) => special() || oldGreet(n, t);

  function paint() {
    const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), t = getEffectiveTimes();
    const passed = ORDER.filter((n) => parseMinutes(t[n]) <= now).length;
    // CSS'in beklediği değerler: gece | fecr | sabah | ogle | ikindi | aksam
    const newPeriod = ["gece", "fecr", "sabah", "ogle", "ikindi", "aksam", "gece"][passed];
    setPeriod(newPeriod);
    setOzelGun(!!special());
  }
  paint();
  setInterval(paint, 30000);

  // 2) Kıble pusulası
  const CITY = { Konya: [37.87, 32.48], Ankara: [39.93, 32.86], Istanbul: [41.01, 28.98], Izmir: [38.42, 27.14], Bursa: [40.18, 29.06], Antalya: [36.89, 30.71] };
  function bearing() {
    const r = Math.PI / 180, [lat, lon] = CITY[settings.city] || CITY.Konya, d = (39.8262 - lon) * r;
    return (Math.atan2(Math.sin(d), Math.cos(lat * r) * Math.tan(21.4225 * r) - Math.sin(lat * r) * Math.cos(d)) / r + 360) % 360;
  }
  const m = document.createElement("div");
  m.className = "modal-backdrop";
  m.innerHTML = '<div class="modal"><div class="modal-head"><span>Kıble</span><button class="btn" type="button">Kapat</button></div><div id="dial"><div id="needle"></div></div><div class="page-meta" id="qText" style="text-align:center"></div><div class="page-meta" style="text-align:center;opacity:.7">Yön şaşarsa telefonu havada 8 çizerek ayarla.</div></div>';
  document.body.appendChild(m);
  const needle = m.querySelector("#needle"), txt = m.querySelector("#qText");
  let got = false, listening = false, heading = null;
  const turn = (e) => {
    const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null);
    if (h == null) return;
    heading = heading == null ? h : (heading + (((h - heading + 540) % 360) - 180) * 0.25 + 360) % 360;
    if (!m.classList.contains("open")) return;
    got = true;
    if (Math.abs(e.beta || 0) > 60 || Math.abs(e.gamma || 0) > 60) return void (txt.textContent = "Telefonu yere paralel tut");
    const diff = (bearing() - heading - 6 + 720) % 360;
    needle.style.transform = `rotate(${diff}deg)`;
    txt.textContent = diff < 5 || diff > 355 ? "Kıbledesin ✓" : "Telefonu düz tut, Kâbe en üste gelene kadar dön";
  };
  const ev = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
  m.querySelector("button").onclick = () => m.classList.remove("open");
  m.onclick = (e) => { if (e.target === m) m.classList.remove("open"); };
  const kb = document.createElement("button");
  kb.className = "btn"; kb.type = "button"; kb.textContent = "Kıble";
  document.querySelector("#pageOne .footer-actions").prepend(kb);
  kb.onclick = async () => {
    got = false;
    m.classList.add("open");
    needle.style.transform = `rotate(${bearing()}deg)`;
    txt.textContent = "Pusula okunuyor…";
    try { await DeviceOrientationEvent.requestPermission?.(); } catch (_) {}
    if (!listening) { listening = true; addEventListener(ev, turn); }
    setTimeout(() => { if (!got) txt.textContent = `Pusula okunamadı. Kıble, kuzeyden saat yönünde ${Math.round(bearing())}°.`; }, 1500);
  };
})();