// Hadis Külliyatı — 4. sayfa
// Öncelik: ./hadisler/ (6 kitap, 34.410 hadis, her kitapta meta.json)
// Fallback: ./riyazussalihin_hadisler.json (545 hadis)
(() => {
  const INDEX_URL   = "./hadisler/hadisler_index.json";
  const BASE_URL    = "./hadisler/";
  const FALLBACK_URL = "./riyazussalihin_hadisler.json";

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
  let index = null;
  let currentBook = null;
  let currentKitab = 1;
  let currentMeta = null;      // aktif kitabın meta.json'u
  let currentHadiths = [];
  let showArabic = false;
  let searchQuery = "";
  let fetchGen = 0;

  const kitabCache = new Map();
  const META_KEY   = "hadis_meta_v1";
  const LAST_KEY   = "hadis_last_v1";

  let metaCache = {};
  try { metaCache = JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch (_) {}
  function saveMetaCache() { try { localStorage.setItem(META_KEY, JSON.stringify(metaCache)); } catch (_) {} }

  let lastSel = null;
  try { lastSel = JSON.parse(localStorage.getItem(LAST_KEY) || "null"); } catch (_) {}
  function saveLast() {
    if (!currentBook) return;
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ slug: currentBook.slug, kitab: currentKitab })); } catch (_) {}
  }

  const SHORT_NAME = {
    buhari: "Buhârî", muslim: "Müslim", nesai: "Nesâî",
    ebudavud: "Ebû Dâvûd", tirmizi: "Tirmizî", ibnmace: "İbn Mâce",
    riyaz: "Riyâzü's-Sâlihîn"
  };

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

  // --- meta.json yükle (bir kere, cache'li) ---
  async function loadMeta(slug) {
    if (metaCache[slug]) return metaCache[slug];
    try {
      const r = await fetch(`${BASE_URL}${slug}/meta.json`);
      if (!r.ok) throw new Error("meta HTTP " + r.status);
      const data = await r.json();
      metaCache[slug] = data;
      saveMetaCache();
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
      return `<button class="chip hadis-book-chip" data-slug="${b.slug}" type="button">${short} <small>${b.hadith_count.toLocaleString("tr-TR")}</small></button>`;
    }).join("");
  }

  // --- Kitab dropdown (meta'dan başlıklar) ---
  function renderKitabs() {
    if (!currentBook) { kitabSelect.innerHTML = ""; return; }
    const total = currentBook.totalKitabs || 1;
    const list  = currentMeta?.kitabs || [];
    let html = "";
    for (let i = 1; i <= total; i++) {
      const item  = list.find((k) => Number(k.number) === i);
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
      const url = `${BASE_URL}${slug}/kitab_${no}.json`;
      let data = kitabCache.get(cacheKey);
      if (!data) {
        const r = await fetch(url);
        if (!r.ok) throw new Error("HTTP " + r.status);
        data = await r.json();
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
          (h.arabic  || "").toLocaleLowerCase("tr").includes(q)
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

  // --- Hadis yazısı üzerinde yatay kaydırma ile sayfa geçişi ---
  if (listEl) {
    let hStartX = 0, hStartY = 0, hTracking = false;
    listEl.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      hStartX = e.touches[0].clientX;
      hStartY = e.touches[0].clientY;
      hTracking = true;
    }, { passive: true });

    listEl.addEventListener("touchend", (e) => {
      if (!hTracking) return;
      hTracking = false;
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - hStartX;
      const dy = t.clientY - hStartY;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.45) {
        if (dx > 0) {
          if (typeof window.edepGoPage === "function") window.edepGoPage(3);
          else {
            const pager = document.getElementById("pager");
            if (pager) pager.scrollTo({ left: 2 * pager.clientWidth, behavior: "smooth" });
          }
        }
      }
    }, { passive: true });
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
  async function initFallback() {
    try {
      const r = await fetch(FALLBACK_URL);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const arr = await r.json();
      const parsed = (arr || []).map(parseRiyaz).filter(Boolean);
      if (!parsed.length) throw new Error("boş");
      mode = "riyaz";
      index = {
        total_hadiths: parsed.length,
        books: [{ slug: "riyaz", name: "Riyâzü's-Sâlihîn", totalKitabs: 1, hadith_count: parsed.length }]
      };
      kitabCache.set("riyaz:1", parsed);
      renderBooks();
      if (headerEl) headerEl.textContent = `Hadis · Riyâzü's-Sâlihîn (${parsed.length})`;
      await selectBook("riyaz", 1);
    } catch (e) {
      statusEl.textContent = "Hadis kaynağı bulunamadı. hadisler/ klasörünü index.html yanına koy.";
      console.error("[hadis fallback]", e);
    }
  }

  // --- Başlat ---
  async function init() {
    statusEl.textContent = "Katalog yükleniyor…";
    try {
      const r = await fetch(INDEX_URL);
      if (!r.ok) throw new Error("HTTP " + r.status);
      mode = "kulliyat";
      index = await r.json();
      renderBooks();
      if (headerEl) headerEl.textContent = `Hadis Külliyatı · ${index.total_hadiths.toLocaleString("tr-TR")}`;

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
    } catch (e) {
      console.warn("[hadis] Külliyat yok, fallback deneniyor…", e);
      await initFallback();
    }
  }

  init();
})();
