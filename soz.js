// Günün sözü: sozler.json ve yazıyı sığdırma
(() => {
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
  fetch("./sozler.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((data) => {
    const all = data.filter((s) => s.metin && s.kaynak && s.tur);
    if (!all.length) return;
    renderDailyQuote = (force = false) => {
      const n = new Date(), day = Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000);
      const mode = settings.quoteMode, key = `${day}-${mode}`;
      if (!force && key === lastQuoteDayKey) return;
      lastQuoteDayKey = key;
      let list = all.filter((s) => mode === "mixed" || s.tur === (mode === "hadith" ? "hadis" : mode));
      if (!list.length) list = all;
      const s = list[day % list.length];
      quoteTextEl.textContent = `“${s.metin}”`;
      quoteSrcEl.textContent = s.kaynak;
    };
    renderDailyQuote(true);
  }).catch(() => {});
  fit();
})();
