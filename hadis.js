// Hadis Külliyatı — 4. sayfa
// Öncelik 1: ./hadisler/ (yerel / paketlenmiş klasör)
// Öncelik 2: IndexedDB (kullanıcının indirip açtığı hadisler.zip)
// Fallback: ./riyazussalihin_hadisler.json + isteğe bağlı indirme butonu
(() => {
  const INDEX_URL    = "./hadisler/hadisler_index.json";
  const BASE_URL     = "./hadisler/";
  const FALLBACK_URL = "./riyazussalihin_hadisler.json";
  const ZIP_URL      = "https://github.com/ibrahm1/Konya-namaz-vakitleri/releases/download/v1.0.0-hadis/hadisler.zip";
  const ZIP_VERSION  = "v1.0.0-hadis";

  const booksEl = document.getElementById("hadisBooks");
  if (!booksEl) return;

  const pageFourEl  = document.getElementById("pageFour");
  const kitabSelect = document.getElementById("hadisKitabSelect");
  const searchEl    = document.getElementById("hadisSearch");
  const statusEl    = document.getElementById("hadisStatus");
  const listEl      = document.getElementById("hadisList");
  const arabicBtn   = document.getElementById("hadisArabicToggle");
  const randomBtn   = document.getElementById("hadisRandomBtn");
  const summaryEl   = document.getElementById("pageFourSummary");
  const headerEl    = document.getElementById("pageFourHeader");

  // --- Yazı boyutu butonu (Normal / Büyük / Çok Büyük) ---
  const FONT_KEY = "hadis_font_scale_v1";
  const FONT_LEVELS = [
    { key: "normal", label: "A",   title: "Yazı boyutu: Normal" },
    { key: "large",  label: "A+",  title: "Yazı boyutu: Büyük" },
    { key: "xlarge", label: "A++", title: "Yazı boyutu: Çok Büyük" }
  ];

  function ensureFontButton() {
    let btn = document.getElementById("hadisFontBtn");
    if (!btn && arabicBtn && arabicBtn.parentElement) {
      btn = document.createElement("button");
      btn.id = "hadisFontBtn";
      btn.type = "button";
      btn.className = arabicBtn.className || "hadis-arabic-btn";
      btn.setAttribute("aria-label", "Hadis yazı boyutu");
      arabicBtn.parentElement.insertBefore(btn, arabicBtn);
    }
    return btn;
  }
  const fontBtn = ensureFontButton();

  function applyFontScale(key) {
    const idx = Math.max(0, FONT_LEVELS.findIndex((l) => l.key === key));
    const lvl = FONT_LEVELS[idx];
    if (pageFourEl) pageFourEl.setAttribute("data-hadis-font", lvl.key);
    if (fontBtn) {
      fontBtn.textContent = lvl.label;
      fontBtn.title = lvl.title;
      fontBtn.dataset.fontScale = lvl.key;
    }
    try { localStorage.setItem(FONT_KEY, lvl.key); } catch (_) {}
  }

  let savedFont = "normal";
  try { savedFont = localStorage.getItem(FONT_KEY) || "normal"; } catch (_) {}
  applyFontScale(savedFont);

  if (fontBtn) {
    fontBtn.addEventListener("click", () => {
      const cur = pageFourEl?.getAttribute("data-hadis-font") || "normal";
      const nextIdx = (FONT_LEVELS.findIndex((l) => l.key === cur) + 1) % FONT_LEVELS.length;
      applyFontScale(FONT_LEVELS[nextIdx].key);
    });
  }

  let mode = "none";           // "kulliyat" | "riyaz"
  let sourceType = "local";    // "local" | "idb" | "fallback"
  let index = null;
  let currentBook = null;
  let currentKitab = 1;
  let currentMeta = null;
  let currentHadiths = [];
  let showArabic = false;
  let searchQuery = "";
  let fetchGen = 0;
  let zipInstallPromise = null;

  const kitabCache = new Map();
  const metaCache  = new Map();
  const LAST_KEY   = "hadis_last_v1";

  let lastSel = null;
  try { lastSel = JSON.parse(localStorage.getItem(LAST_KEY) || "null"); } catch (_) {}
  function saveLast() {
    if (!currentBook) return;
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ slug: currentBook.slug, kitab: currentKitab })); } catch (_) {}
  }

  const SHORT_NAME = {
    buhari: "Buhârî", muslim: "Müslim", nesai: "Nesâî",
    ebudavud: "Ebû Dâvûd", tirmizi: "Tirmizî", ibnmace: "İbn Mâce",
    malik: "Muvatta", riyazussalihin: "Riyâzü's-Sâlihîn",
    riyaz: "Riyâzü's-Sâlihîn"
  };

  // --- IndexedDB yardımcıları ---
  const DB_NAME = "hadis_kulliyat_db";
  const DB_STORE = "files";
  const META_STORE = "meta";

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB yok"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
        if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("IndexedDB açılamadı"));
    });
  }

  async function idbGet(storeName, key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPutBatch(entries, version) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([DB_STORE, META_STORE], "readwrite");
      const filesStore = tx.objectStore(DB_STORE);
      filesStore.clear();
      for (const [path, text] of entries) {
        filesStore.put(text, path);
      }
      tx.objectStore(META_STORE).put(version, "version");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // --- Standart ZIP okuyucu (Store ve Deflate destekli) ---
  async function inflateRawDeflate(bytes) {
    if ("DecompressionStream" in window) {
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new Uint8Array(buf);
    }
    throw new Error("Bu WebView deflate-raw desteklemiyor");
  }

  async function extractZipEntries(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    const decoder = new TextDecoder("utf-8");
    const entries = [];

    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) throw new Error("Geçersiz ZIP arşivi");

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    let cdOffset = view.getUint32(eocdOffset + 16, true);

    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
      const method = view.getUint16(cdOffset + 10, true);
      const compSize = view.getUint32(cdOffset + 20, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localHeaderOffset = view.getUint32(cdOffset + 42, true);

      let rawName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      rawName = rawName.replace(/^\/+/, "");
      if (rawName.startsWith("hadisler/")) rawName = rawName.slice("hadisler/".length);

      cdOffset += 46 + nameLen + extraLen + commentLen;
      if (!rawName || rawName.endsWith("/") || !rawName.endsWith(".json")) continue;

      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compBytes = bytes.subarray(dataStart, dataStart + compSize);

      let outBytes;
      if (method === 0) {
        outBytes = compBytes;
      } else if (method === 8) {
        outBytes = await inflateRawDeflate(compBytes);
      } else {
        continue;
      }
      entries.push([rawName, decoder.decode(outBytes)]);
    }
    return entries;
  }

  async function installZipFromRelease() {
    if (zipInstallPromise) return zipInstallPromise;
    zipInstallPromise = (async () => {
      statusEl.textContent = "Hadis paketi indiriliyor (17,6 MB)…";
      const res = await fetch(ZIP_URL);
      if (!res.ok) throw new Error("ZIP HTTP " + res.status);
      const buf = await res.arrayBuffer();
      statusEl.textContent = "Hadis paketi açılıyor ve kaydediliyor…";
      const entries = await extractZipEntries(buf);
      if (!entries.length) throw new Error("ZIP içinde JSON bulunamadı");
      await idbPutBatch(entries, ZIP_VERSION);
      kitabCache.clear();
      metaCache.clear();
      return true;
    })().finally(() => {
      zipInstallPromise = null;
    });
    return zipInstallPromise;
  }

  function renderDownloadPrompt(errorMsg = "") {
    if (!listEl) return;
    const errHtml = errorMsg
      ? `<div style="margin-bottom:10px;font-size:12px;opacity:.8">Hata: ${errorMsg}</div>`
      : "";
    listEl.innerHTML = `
      <div class="hadis-empty" style="padding:20px 12px;text-align:center">
        <div style="margin-bottom:8px">8 kitaplık hadis külliyatı cihazda kurulu değil.</div>
        ${errHtml}
        <button id="hadisDownloadBtn" type="button" class="chip active" style="cursor:pointer;padding:10px 16px">
          Hadis Paketini İndir (17,6 MB)
        </button>
      </div>
    `;
    const btn = document.getElementById("hadisDownloadBtn");
    if (!btn) return;
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      btn.textContent = "İndiriliyor…";
      try {
        await installZipFromRelease();
        await init(true);
      } catch (e) {
        const msg = e?.message || String(e);
        statusEl.textContent = "İndirme hatası: " + msg;
        renderDownloadPrompt(msg);
      }
    }, { once: true });
  }

  async function readJsonFromSource(relPath) {
    if (sourceType === "local") {
      const r = await fetch(`${BASE_URL}${relPath}`);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }
    if (sourceType === "idb") {
      const raw = await idbGet(DB_STORE, relPath);
      if (!raw) throw new Error("IDB kaydı yok: " + relPath);
      return JSON.parse(raw);
    }
    throw new Error("Kaynak aktif değil");
  }

  // --- Riyâzü's-Sâlihîn fallback parse ---
  function parseRiyaz(hadis, idx) {
    let metin = (hadis.cümle || "").trim(), kaynak = "";
    const m = metin.match(/\(([BM]?\d+[^)]+)\)\s*$/);
    if (m) {
      kaynak = m[1].replace(/[BM]?\d+\s+/g, "").replace(/;\s*/g, " · ").trim();
      metin = metin.slice(0, m.index).trim();
    }
    const patterns = [
      /buyurmuştur\s*:\s*(.+)$/i, /buyurdu\s*:\s*(.+)$/i, /nakletmiştir\s*:\s*(.+)$/i,
      /rivayet edildiğine göre[^:]*:\s*(.+)$/i, /anlatıyor\s*:\s*(.+)$/i,
      /şöyle demiştir\s*:\s*(.+)$/i, /şöyle derdi\s*:\s*(.+)$/i, /dedi ki\s*:\s*(.+)$/i, /dedi\s*:\s*(.+)$/i
    ];
    for (const p of patterns) {
      const match = metin.match(p);
      if (match && match[1].length >= 15) { metin = match[1]; break; }
    }
    metin = metin.replace(/^[""''«»]|[""''«»]$/g, "").trim().replace(/\s+/g, " ");
    if (metin.length < 15) return null;
    return {
      number: String(hadis.id || idx + 1),
      turkish: metin,
      arabic: hadis.arapca || "",
      grade: { label: kaynak || "Riyâzü's-Sâlihîn", tone: "other" }
    };
  }

  // --- meta.json yükle ---
  async function loadMeta(slug) {
    if (metaCache.has(slug)) return metaCache.get(slug);
    try {
      const data = await readJsonFromSource(`${slug}/meta.json`);
      metaCache.set(slug, data);
      return data;
    } catch (e) {
      console.warn("[hadis] meta yüklenemedi:", slug, e);
      return null;
    }
  }

  // --- Kitap listesi ---
  function renderBooks() {
    booksEl.innerHTML = index.books.map((b) => {
      const short = SHORT_NAME[b.slug] || b.name;
      return `<button class="chip hadis-book-chip" data-slug="${b.slug}" type="button">${short} <small>${Number(b.hadith_count || 0).toLocaleString("tr-TR")}</small></button>`;
    }).join("");
  }

  // --- Kitab dropdown ---
  function renderKitabs() {
    if (!currentBook) { kitabSelect.innerHTML = ""; return; }
    const kitabs = Array.isArray(currentMeta?.kitabs) ? currentMeta.kitabs : [];
    const total = Math.max(currentBook.totalKitabs || 1, kitabs.length || 1);
    let html = "";
    for (let i = 1; i <= total; i++) {
      const item  = kitabs.find((k) => Number(k.number) === i);
      const title = item?.title || "";
      const range = item ? ` (${item.first}–${item.last})` : "";
      html += `<option value="${i}">${i}. ${title || "Kitab " + i}${range}</option>`;
    }
    kitabSelect.innerHTML = html;
    kitabSelect.value = String(currentKitab);
    kitabSelect.disabled = total <= 1;
  }

  // --- Kitap seç ---
  async function selectBook(slug, kitabNo = 1) {
    const book = index.books.find((b) => b.slug === slug);
    if (!book) return;
    currentBook  = book;
    currentKitab = Math.max(1, Math.min(kitabNo, book.totalKitabs || 1));
    booksEl.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.dataset.slug === slug));

    currentMeta = (mode === "kulliyat") ? await loadMeta(slug) : null;

    renderKitabs();
    await loadKitab();
  }

  // --- Kitabın hadislerini yükle ---
  async function loadKitab() {
    if (!currentBook) return;
    const slug = currentBook.slug, no = currentKitab;
    const myGen = ++fetchGen;
    const cacheKey = `${slug}:${no}`;

    saveLast();
    searchEl.value = "";
    searchQuery = "";
    statusEl.textContent = "Yükleniyor…";

    try {
      if (mode === "riyaz") {
        currentHadiths = kitabCache.get(cacheKey) || [];
        if (myGen !== fetchGen) return;
        renderHadiths();
        return;
      }
      let data = kitabCache.get(cacheKey);
      if (!data) {
        data = await readJsonFromSource(`${slug}/kitab_${no}.json`);
        kitabCache.set(cacheKey, data);
      }
      if (myGen !== fetchGen) return;
      currentHadiths = Array.isArray(data) ? data : [];
      renderHadiths();
    } catch (e) {
      if (myGen !== fetchGen) return;
      currentHadiths = [];
      listEl.innerHTML = `<div class="hadis-empty">Hadisler yüklenemedi.<br><small style="opacity:.7">${e.message}</small></div>`;
      statusEl.textContent = "Hata: yüklenemedi";
      console.error("[hadis]", e);
    }
  }

  // --- Hadis listesi ---
  function renderHadiths() {
    const q = searchQuery.trim().toLocaleLowerCase("tr");
    const filtered = q
      ? currentHadiths.filter((h) =>
          (h.turkish || "").toLocaleLowerCase("tr").includes(q) ||
          (h.arabic  || "").toLocaleLowerCase("tr").includes(q) ||
          String(h.number || "").includes(q)
        )
      : currentHadiths;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="hadis-empty">${q ? "Aramanla eşleşen hadis yok." : "Bu kitapta hadis yok."}</div>`;
      statusEl.textContent = `${currentHadiths.length} hadis (filtre boş)`;
      return;
    }

    statusEl.textContent = q
      ? `${filtered.length} / ${currentHadiths.length} hadis`
      : `${currentHadiths.length} hadis`;

    const shortBook = currentBook ? (SHORT_NAME[currentBook.slug] || currentBook.name) : "";
    const metaKitab = currentMeta?.kitabs?.find((k) => Number(k.number) === currentKitab);
    if (summaryEl) summaryEl.textContent = currentBook
      ? `${shortBook} · ${metaKitab?.title || ("Kitab " + currentKitab)}${metaKitab ? ` (${metaKitab.first}–${metaKitab.last})` : ""}`
      : "Kitap seç…";

    const frag = document.createDocumentFragment();
    for (const h of filtered) {
      const item = document.createElement("div");
      item.className = "hadis-item";
      item.setAttribute("role", "listitem");

      const head = document.createElement("div");
      head.className = "hadis-item-head";

      const noEl = document.createElement("span");
      noEl.className = "hadis-no";
      noEl.textContent = "#" + (h.number || "?");

      const gradeEl = document.createElement("span");
      const gradeLabel = h.grade?.label || "";
      const gradeTone  = h.grade?.tone  || "other";
      gradeEl.className = `hadis-grade hadis-grade-${gradeTone}`;
      gradeEl.textContent = gradeLabel;

      head.appendChild(noEl);
      if (gradeLabel) head.appendChild(gradeEl);

      const textEl = document.createElement("div");
      textEl.className = "hadis-text";
      textEl.textContent = h.turkish || "";

      item.appendChild(head);
      item.appendChild(textEl);

      if (showArabic && h.arabic) {
        const arEl = document.createElement("div");
        arEl.className = "hadis-arabic";
        arEl.dir = "rtl";
        arEl.lang = "ar";
        arEl.textContent = h.arabic;
        item.appendChild(arEl);
      }
      frag.appendChild(item);
    }
    listEl.replaceChildren(frag);
    listEl.scrollTop = 0;
  }

  // --- Olaylar ---
  booksEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".hadis-book-chip");
    if (!btn) return;
    selectBook(btn.dataset.slug, 1);
  });

  kitabSelect.addEventListener("change", () => {
    currentKitab = Number(kitabSelect.value);
    loadKitab();
  });

  let searchTimer = null;
  searchEl.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchQuery = searchEl.value;
      renderHadiths();
    }, 180);
  }, { passive: true });

  arabicBtn.addEventListener("click", () => {
    showArabic = !showArabic;
    arabicBtn.classList.toggle("active", showArabic);
    arabicBtn.textContent = showArabic ? "AR ✓" : "AR";
    renderHadiths();
  });

  randomBtn.addEventListener("click", async () => {
    if (!index || !index.books.length) return;
    const book = index.books[Math.floor(Math.random() * index.books.length)];
    const kitabNo = Math.floor(Math.random() * (book.totalKitabs || 1)) + 1;
    if (!currentBook || book.slug !== currentBook.slug || kitabNo !== currentKitab) {
      await selectBook(book.slug, kitabNo);
    }
    if (currentHadiths.length) {
      const idx = Math.floor(Math.random() * currentHadiths.length);
      const target = listEl.children[idx];
      if (target) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          target.classList.add("hadis-item-highlight");
          setTimeout(() => target.classList.remove("hadis-item-highlight"), 1600);
        });
      }
    }
  });

  // --- Fallback: Riyâzü's-Sâlihîn ---
  async function initFallback(reason = "") {
    try {
      const r = await fetch(FALLBACK_URL);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const arr = await r.json();
      const parsed = (arr || []).map(parseRiyaz).filter(Boolean);
      if (!parsed.length) throw new Error("boş");
      mode = "riyaz";
      sourceType = "fallback";
      index = {
        total_hadiths: parsed.length,
        books: [{ slug: "riyaz", name: "Riyâzü's-Sâlihîn", totalKitabs: 1, hadith_count: parsed.length }]
      };
      kitabCache.set("riyaz:1", parsed);
      renderBooks();
      if (headerEl) headerEl.textContent = `Hadis · Riyâzü's-Sâlihîn (${parsed.length})`;
      await selectBook("riyaz", 1);
    } catch (_) {
      statusEl.textContent = "Hadis kaynağı bulunamadı.";
      renderDownloadPrompt(reason);
    }
  }

  // --- Başlat ---
  async function init(skipFallback = false) {
    statusEl.textContent = "Katalog yükleniyor…";
    index = null;

    // 1) Yerel ./hadisler/ dene
    try {
      const r = await fetch(INDEX_URL);
      if (r.ok) {
        sourceType = "local";
        mode = "kulliyat";
        index = await r.json();
      }
    } catch (_) {}

    // 2) IndexedDB dene
    if (!index) {
      try {
        const ver = await idbGet(META_STORE, "version");
        const rawIndex = await idbGet(DB_STORE, "hadisler_index.json");
        if (ver === ZIP_VERSION && rawIndex) {
          sourceType = "idb";
          mode = "kulliyat";
          index = JSON.parse(rawIndex);
        }
      } catch (e) {
        console.warn("[hadis] IDB okunamadı:", e);
      }
    }

    // 3) Yoksa fallback dene; o da yoksa indirme butonu göster
    if (!index || !Array.isArray(index.books) || !index.books.length) {
      if (!skipFallback) {
        await initFallback();
      } else {
        statusEl.textContent = "Katalog okunamadı.";
        renderDownloadPrompt("IndexedDB indeksi bulunamadı");
      }
      return;
    }

    renderBooks();
    if (headerEl) headerEl.textContent = `Hadis Külliyatı · ${Number(index.total_hadiths || 0).toLocaleString("tr-TR")}`;

    let startSlug = index.books[0].slug;
    let startKitab = 1;
    if (lastSel && lastSel.slug) {
      const found = index.books.find((b) => b.slug === lastSel.slug);
      if (found) {
        startSlug = found.slug;
        startKitab = Math.max(1, Math.min(Number(lastSel.kitab) || 1, found.totalKitabs || 1));
      }
    }
    await selectBook(startSlug, startKitab);
  }

  init();
})();
