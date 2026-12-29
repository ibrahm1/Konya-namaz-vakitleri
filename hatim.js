// Duyurular ve ortak hatim
(() => {
  const ST = window._edepstate;
  const get = (k) => localStorage.getItem(k);

  // Store fallback: v3 öncesinde de çalışır
  const setDuyuruVar = (on) => {
    if (ST && typeof ST.setClass === "function") ST.setClass("duyuru-var", Boolean(on));
    else document.body.classList.toggle("duyuru-var", Boolean(on));
  };

  function modal(title) {
    const m = document.createElement("div");
    m.className = "modal-backdrop";
    m.innerHTML = `<div class="modal"><div class="modal-head"><span>${title}</span><button class="btn" type="button">Kapat</button></div><div></div></div>`;
    document.body.appendChild(m);
    m.querySelector("button").onclick = () => m.classList.remove("open");
    m.onclick = (e) => { if (e.target === m) m.classList.remove("open"); };
    return { el: m, body: m.firstChild.lastChild, open: () => m.classList.add("open") };
  }
  const make = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; n.textContent = text || ""; return n; };

  // Duyurular
  let cfg = { hatimAdresi: "" };
  const ann = modal("Duyurular");
  const banner = make("button", "");
  banner.id = "duyuru"; banner.type = "button"; banner.onclick = ann.open;
  document.querySelector("#pageOne .header").after(banner);
  fetch("./duyurular.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => {
    cfg = d;
    const list = (d.duyurular || []).filter((x) => x.baslik && (!x.bitis || x.bitis >= getLocalIsoDate()));
    if (!list.length) return;
    banner.textContent = `📣 ${list[0].baslik}${list.length > 1 ? ` (+${list.length - 1})` : ""}`;
    setDuyuruVar(true); // ← Store API (fallback'li)
    list.forEach((x) => {
      const row = make("div", "duyuru-satir");
      row.append(make("strong", "", x.baslik), make("div", "", x.metin));
      ann.body.append(row);
    });
  }).catch(() => {});

  // Ortak hatim (Firebase Realtime Database, REST)
  const hm = modal("Ortak Hatim");
  hm.body.innerHTML = '<div class="hatim-form"><input id="hAd" class="cuz-note-input" maxlength="20" placeholder="Adın veya lakabın"><input id="hKod" class="cuz-note-input" maxlength="30" placeholder="Grup kodu (en az 6 karakter)"><button class="btn" id="hGir" type="button">Katıl / Yenile</button></div><div class="page-meta" id="hDurum"></div><div class="hatim-grid"></div><div class="hatim-islem"></div>';
  const [adEl, kodEl, joinEl] = ["#hAd", "#hKod", "#hGir"].map((s) => hm.body.querySelector(s));
  const state = hm.body.querySelector("#hDurum"), grid = hm.body.querySelector(".hatim-grid"), acts = hm.body.querySelector(".hatim-islem");
  let ad = "", kod = "", data = {};
  try { const s = JSON.parse(get("konya_hatim")) || {}; adEl.value = s.ad || ""; kodEl.value = s.kod || ""; } catch (_) {}
  const url = (path) => `${cfg.hatimAdresi.replace(/\/+$/, "")}/hatim/${encodeURIComponent(kod)}${path}.json`;
  async function send(path, method, body) {
    try {
      const r = await fetch(url(path), { method, body: body === undefined ? undefined : JSON.stringify(body) });
      await load();
      if (!r.ok) state.textContent = "İşlem yapılamadı; cüz başkası tarafından alınmış olabilir.";
    } catch (_) { state.textContent = "Bağlantı kurulamadı."; }
  }
  async function load() {
    ad = adEl.value.trim();
    kod = kodEl.value.trim().toLocaleLowerCase("tr").replace(/[.#$\[\]\/\s]/g, "");
    if (!cfg.hatimAdresi) return void (state.textContent = "Ortak hatim henüz kurulmadı.");
    if (!ad || kod.length < 6) return void (state.textContent = "Adını ve en az 6 karakterlik grup kodunu yaz.");
    safeStorageSet("konya_hatim", JSON.stringify({ ad, kod }));
    try {
      const r = await fetch(url(""), { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP");
      data = (await r.json()) || {};
      draw();
    } catch (_) { state.textContent = "Bağlantı kurulamadı."; }
  }
  function action(text, fn) { const b = make("button", "btn", text); b.type = "button"; b.onclick = () => { acts.replaceChildren(); fn(); }; acts.append(b); }
  function draw() {
    grid.replaceChildren();
    let taken = 0, read = 0;
    for (let n = 1; n <= 30; n++) {
      const e = data[n], b = make("button", e ? (e.bitti ? "bitti" : "dolu") : "", String(n));
      b.type = "button";
      if (e) {
        taken++; if (e.bitti) read++;
        if (e.ad === ad) b.classList.add("benim");
        b.append(make("small", "", e.ad));
      }
      b.onclick = () => {
        acts.replaceChildren();
        if (!e) return send(`/${n}`, "PUT", { ad, bitti: false });
        state.textContent = `${n}. cüz: ${e.ad}${e.bitti ? " (okundu)" : ""}`;
        if (e.ad !== ad) return;
        if (!e.bitti) action("Okudum", () => send(`/${n}/bitti`, "PUT", true));
        action("Cüzü bırak", () => send(`/${n}`, "DELETE"));
      };
      grid.append(b);
    }
    state.textContent = `Alınan ${taken}/30 · Okunan ${read}/30`;
  }
  joinEl.onclick = () => { acts.replaceChildren(); load(); };
  const openBtn = make("button", "btn", "Ortak Hatim");
  openBtn.type = "button";
  openBtn.onclick = () => { hm.open(); load(); };
  cuzNoteInputEl.before(openBtn);
  setInterval(() => { if (hm.el.classList.contains("open") && !document.hidden && data) load(); }, 15000);
  applyTheme();
})();