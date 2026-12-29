// Günün sözü: sozler.json + riyazussalihin_hadisler.json ve yazıyı sığdırma
(() => {
  // --- Yazıyı karta sığdırma (mevcut) ---
  function fit() {
    const el = quoteTextEl, cs = getComputedStyle(quoteCardEl);
    const space = quoteCardEl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - quoteSrcEl.offsetHeight - 4;
    if (space <= 0) return;
    let size = 23;
    el.style.maxHeight = "none";
    el.style.fontSize = size + "px";
    while (size > 13 && el.scrollHeight > space) el.style.fontSize = (size -= 0.5) + "px";
    el.style.maxHeight = space + "px";
    el.classList.toggle("cut", el.scrollHeight > space + 3);
  }
  new ResizeObserver(fit).observe(quoteCardEl);
  new MutationObserver(fit).observe(quoteTextEl, { childList: true });
  document.fonts.addEventListener("loadingdone", fit);

  // --- Riyâzü's-Sâlihîn JSON'ını sozler formatına çevir ---
  function parseRiyaz(hadis) {
    let metin = (hadis.cümle || "").trim();
    let kaynak = "";

    // 1) Sondaki kaynak parantezi: "(B1 Buhârî, Bed'ü'l-vahy, 1; M4927 Müslim, İmâre, 155)"
    const m = metin.match(/\(([BM]?\d+[^)]+)\)\s*$/);
    if (m) {
      kaynak = m[1]
        .replace(/[BM]?\d+\s+/g, "")   // "B1 ", "M4927 " gibi önekler
        .replace(/;\s*/g, " · ")       // noktalı virgül → orta nokta
        .trim();
      metin = metin.slice(0, m.index).trim();
    }

    // 2) Baştaki ravî kısmını temizle: son ":" sonrası hadis metnidir
    const patterns = [
      /buyurmuştur\s*:\s*(.+)$/i,
      /buyurdu\s*:\s*(.+)$/i,
      /nakletmiştir\s*:\s*(.+)$/i,
      /rivayet edildiğine göre[^:]*:\s*(.+)$/i,
      /anlatıyor\s*:\s*(.+)$/i,
      /şöyle demiştir\s*:\s*(.+)$/i,
      /şöyle derdi\s*:\s*(.+)$/i,
      /dedi ki\s*:\s*(.+)$/i,
      /dedi\s*:\s*(.+)$/i,
    ];
    for (const p of patterns) {
      const match = metin.match(p);
      if (match && match[1].length >= 15) { metin = match[1]; break; }
    }

    // 3) Dış tırnakları temizle, boşlukları sadeleştir
    metin = metin.replace(/^[""''«»]|[""''«»]$/g, "").trim();
    metin = metin.replace(/\s+/g, " ");

    // 4) Çok uzunsa ilk 2 cümleye, olmadı ilk cümleye indir
    if (metin.length > 280) {
      const first2 = metin.match(/^(?:[^.!?]+[.!?]\s*){1,2}/);
      if (first2 && first2[0].length >= 20 && first2[0].length <= 280) {
        metin = first2[0].trim();
      } else {
        const first = metin.match(/^[^.!?]+[.!?]/);
        if (first && first[0].length >= 20 && first[0].length <= 280) {
          metin = first[0].trim();
        } else {
          return null; // kurtarılamadı
        }
      }
    }

    // 5) Çok kısa olanları atla
    if (metin.length < 15) return null;

    // Tırnak zaten varsa tekrar ekleme
    const hasQuote = /^[""''«»]/.test(metin);
    return { metin: hasQuote ? metin : `"${metin}"`, kaynak, tur: "hadis" };
  }

  // --- Ana yükleme: iki kaynağı birleştir ---
  Promise.all([
    fetch("./sozler.json").then((r) => (r.ok ? r.json() : [])).catch(() => []),
    fetch("./riyazussalihin_hadisler.json").then((r) => (r.ok ? r.json() : [])).catch(() => [])
  ]).then(([sozler, riyaz]) => {
    // Mevcut sozler.json (varsa Mesnevî sözleri de buradan gelir)
    const normal = (sozler || []).filter((s) => s.metin && s.kaynak && s.tur);

    // Riyaz'dan parse edilenler
    const riyazli = (riyaz || []).map(parseRiyaz).filter(Boolean);

    // Birleştir: Riyaz + normal (Riyaz önce, havuzun çoğu oradan gelsin)
    const all = [...riyazli, ...normal];

    if (!all.length) return;

    // Tekrar eden sözleri kaldır
    const seen = new Set();
    const unique = all.filter((s) => {
      const key = s.metin.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 80);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Günlük söz seçici (mevcut mantık)
    renderDailyQuote = (force = false) => {
      const n = new Date();
      const day = Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000);
      const mode = settings.quoteMode;
      const key = `${day}-${mode}`;
      if (!force && key === lastQuoteDayKey) return;
      lastQuoteDayKey = key;

      let list = unique.filter((s) => {
        if (mode === "mixed") return true;
        if (mode === "hadith") return s.tur === "hadis";
        if (mode === "mesnevi") return s.tur === "mesnevi";
        return true;
      });
      if (!list.length) list = unique;

      const s = list[day % list.length];
      quoteTextEl.textContent = s.metin;
      quoteSrcEl.textContent = s.kaynak;
    };

    renderDailyQuote(true);
  }).catch(() => {});

  fit();
})();