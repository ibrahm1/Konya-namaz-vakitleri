// Alt menü, geri tuşu, kısayollar (en son yüklenir)
(() => {
  // 1) Alt menü
  const icons = [
    '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    '<circle cx="12" cy="10" r="7" stroke-width="3.2" stroke-dasharray="0 4.398"/><path d="M12 17v5"/>',
    '<path d="M5 3h14v18H5zM8 9l1.5 1.5L12 8M8 15l1.5 1.5L12 14M15 10h1M15 16h1"/>'
  ];
  const bar = document.createElement("nav");
  bar.id = "tabbar";
  bar.className = "dots";
  ["Vakitler", "Tesbih", "Takip"].forEach((name, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dot" + (activePage === i + 1 ? " active" : "");
    b.dataset.page = i + 1;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[i]}</svg>${name}`;
    b.addEventListener("click", () => setPage(i + 1));
    bar.appendChild(b);
  });
  document.body.appendChild(bar);

  // 2) Android geri tuşu: önce pencereyi kapatır, sonra ana sayfaya döner
  const modals = [...document.querySelectorAll(".modal-backdrop")];
  let depth = 0, skip = false;
  const isOpen = () => modals.some((m) => m.classList.contains("open"));
  function syncBack() {
    if (skip) return;
    const want = (activePage !== 1 ? 1 : 0) + (isOpen() ? 1 : 0);
    while (depth < want) history.pushState({ depth: ++depth }, "");
    if (depth > want) { skip = true; history.go(want - depth); depth = want; }
  }
  window.addEventListener("popstate", () => {
    if (skip) { skip = false; syncBack(); return; }
    depth = Math.max(0, depth - 1);
    if (isOpen()) modals.forEach((m) => m.classList.remove("open"));
    else setPage(1);
  });
  modals.forEach((m) => new MutationObserver(syncBack).observe(m, { attributes: true, attributeFilter: ["class"] }));

  // 3) Tesbih sayfasında ekran açık kalır
  let lock = null;
  async function wake() {
    try {
      if (activePage === 2 && !document.hidden) {
        if (!lock || lock.released) lock = await navigator.wakeLock.request("screen");
        if (activePage !== 2) await lock.release();
      } else if (lock) await lock.release();
    } catch (_) {}
  }
  const oldSync = syncDots;
  syncDots = (page) => { oldSync(page); syncBack(); wake(); };
  document.addEventListener("visibilitychange", wake);

})();

  const goHash = () => {
    if (location.hash === "#tesbih") setPage(2);
    else if (location.hash === "#takip") setPage(3);
  };
  addEventListener("hashchange", goHash);
  goHash();
