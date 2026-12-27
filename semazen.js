// Zikir modunda 360° dönen semazen; her zikirde hızlanır
(() => {
  const z = document.querySelector(".modal-backdrop.zikir");
  if (!z) return;
  z.insertAdjacentHTML("afterbegin", `<svg class="semazen" viewBox="0 0 240 288" aria-hidden="true">
<g class="arka"></g><path class="etek" fill="#f3efe4"/><g class="kivrim" fill="none" stroke="#a89f8c" stroke-width="2" stroke-linecap="round"></g>
<path d="M101 118q19-9 38 0l-3 52h-32z" fill="#f3efe4"/><path d="M103 162h34v9h-34z" fill="#2a2421"/>
<g class="on"></g>
<g class="bas"><path d="M114 102h12v17h-12z" fill="#d5a982"/><circle cx="120" cy="97" r="15" fill="#e0b792"/><g class="yuz"></g>
<path d="M107 82l3-38q10-9 20 0l3 38z" fill="#8a5a2e"/><path class="isik" d="M0 0" stroke="#bd8a52" stroke-width="3" stroke-linecap="round"/>
<path d="M102 77q18-11 36 0v11q-18-7-36 0z" fill="#1f8a4c"/><g class="sarik" stroke="#12603a" stroke-width="2"></g></g></svg>`);
  const svg = z.querySelector(".semazen"), q = (s) => svg.querySelector(s);
  const arm = () => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.innerHTML = '<path fill="none" stroke="#e9e3d5" stroke-width="12" stroke-linecap="round"/><circle r="5.5" fill="#e0b792"/>';
    return g;
  };
  const right = arm(), left = arm();
  // c: sağ-sol konumu, s: derinlik (artı ise önde)
  function place(g, c, s, elbowY, handY) {
    const hx = 120 + 88 * c, hy = handY + 10 * s;
    g.firstChild.setAttribute("d", `M${120 + 16 * c} 124Q${120 + 50 * c} ${elbowY + 6 * s} ${hx} ${hy}`);
    g.lastChild.setAttribute("cx", hx);
    g.lastChild.setAttribute("cy", hy);
    const layer = q(s >= 0 ? ".on" : ".arka");
    if (g.parentNode !== layer) layer.append(g);
  }
  let angle = 0, boost = 0, last = 0, frame = 0;
  function draw() {
    const R = 80 + Math.min(boost, 8) * 2.6; // hızlandıkça etek açılır
    place(right, -Math.cos(angle), Math.sin(angle), 110, 64);
    place(left, Math.cos(angle), -Math.sin(angle), 138, 150);
    let hem = "";
    for (let i = 24; i >= 0; i--) {
      const a = (Math.PI * i) / 24;
      hem += `L${120 + R * Math.cos(a)} ${260 + 15 * Math.sin(a) + 4 * Math.sin(6 * (a + angle))}`;
    }
    q(".etek").setAttribute("d", `M104 168Q${112 - R / 2} 215 ${120 - R} 260${hem}Q${128 + R / 2} 215 136 168Z`);
    let folds = "", face = "", wraps = "";
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 - angle, s = Math.sin(a), c = Math.cos(a);
      if (s > 0.05) folds += `<path opacity="${s}" d="M${120 + 14 * c} 173Q${120 + R * c * 0.45} 222 ${120 + R * c * 0.96} ${256 + 15 * s}"/>`;
    }
    [-0.4, 0.4].forEach((offset) => {
      const a = Math.PI / 2 + offset - angle;
      if (Math.sin(a) > 0.2) face += `<path d="M${117 + 14 * Math.cos(a)} 96q3 2.500 6 0" fill="none" stroke="#4a3222" stroke-width="1.600"/>`;
    });
    const front = Math.sin(Math.PI / 2 - angle);
    if (front > -0.1) face += `<ellipse cx="${120 + 9 * Math.cos(Math.PI / 2 - angle)}" cy="108" rx="${9 * Math.max(front, 0.4)}" ry="6" fill="#6b5340"/>`;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - angle;
      if (Math.sin(a) > 0.1) wraps += `<path d="M${117 + 16 * Math.cos(a)} 85l6-9"/>`;
    }
    q(".kivrim").innerHTML = folds;
    q(".yuz").innerHTML = face;
    q(".sarik").innerHTML = wraps;
    const light = 2.2 - angle, x = 120 + 8 * Math.cos(light);
    q(".isik").setAttribute("d", `M${x} 50V72`);
    q(".isik").setAttribute("opacity", Math.max(0, Math.sin(light)));
    q(".bas").setAttribute("transform", `rotate(${-9 * Math.cos(angle)} 120 112)`);
  }
  // Göğe yükselme: hızlı zikirde ışıklarla yükselir, "Huuuu" çıkar, yavaşlayınca döner
  const sky = document.createElement("div"); sky.className = "gok";
  const beam = document.createElement("div"); beam.className = "isin";
  const hu = document.createElement("div"); hu.className = "hu"; hu.textContent = "Huuuu";
  const canvas = document.createElement("canvas"); canvas.className = "kivilcim";
  svg.before(sky); sky.append(beam, svg, hu); z.append(canvas);
  const ctx = canvas.getContext("2d");
  const dot = document.createElement("canvas"); dot.width = dot.height = 32;
  const dctx = dot.getContext("2d"), glow = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, "#fff"); glow.addColorStop(0.25, "rgba(255,224,140,.9)"); glow.addColorStop(1, "rgba(255,200,90,0)");
  dctx.fillStyle = glow; dctx.fillRect(0, 0, 32, 32);
  let up = 0, speed = 0, hold = 0, sparks = [];
  function ascend(dt) {
    speed += (boost - speed) * Math.min(1, dt / 0.5);
    if (speed > 5.2) { up = Math.min(1, up + dt / 3.5); hold = 1.8; }
    else if (speed < 3) { if (up >= 1 && hold > 0) hold -= dt; else up = Math.max(0, up - dt / 5); }
    const e = up * up * (3 - 2 * up), box = sky.getBoundingClientRect();
    svg.style.transform = e ? `translateY(${-e * (box.bottom + 30)}px) scale(${1 - 0.45 * e})` : "";
    svg.style.opacity = 1 - e * e;
    beam.style.opacity = Math.min(1, e * 1.8) * (1 - 0.45 * e);
    hu.classList.toggle("acik", up > 0.97);
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) { canvas.width = innerWidth; canvas.height = innerHeight; }
    if (!calm && up > 0.02 && sparks.length < 90) {
      const high = up >= 1; // yukarıdayken "Huuuu" çevresinde az parıltı
      for (let i = 0; i < (high ? 1 : 3); i++) sparks.push({
        x: box.left + box.width * (0.15 + Math.random() * 0.7),
        y: box.top + box.height * (high ? 0.2 + Math.random() * 0.6 : Math.random() * 0.9 + 0.1) - (high ? 0 : e * box.bottom * 0.8),
        vx: (Math.random() - 0.5) * 34, vy: -20 - Math.random() * (high ? 30 : 110), life: 1, size: 5 + Math.random() * 13
      });
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sparks = sparks.filter((s) => (s.life -= dt / 1.7) > 0);
    sparks.forEach((s) => {
      s.x += s.vx * dt; s.y += s.vy * dt;
      ctx.globalAlpha = s.life * (0.65 + 0.35 * Math.sin(s.life * 28));
      ctx.drawImage(dot, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    });
  }
  function land() {
    up = speed = hold = 0; sparks = [];
    svg.style.transform = ""; svg.style.opacity = ""; beam.style.opacity = 0;
    hu.classList.remove("acik"); ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tick(time) {
    const dt = Math.max(0, Math.min(0.05, (time - last) / 1000));
    last = time;
    angle += ((calm ? 0 : 0.8) + boost) * dt;
    boost *= Math.exp(-dt / 0.9);
    draw();
    ascend(dt);
    frame = requestAnimationFrame(tick);
  }
  // Yalnızca zikir modu açıkken çalışır
  new MutationObserver(() => {
    const open = z.classList.contains("open");
    if (open && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    if (!open && frame) { cancelAnimationFrame(frame); frame = 0; land(); }
  }).observe(z, { attributes: true, attributeFilter: ["class"] });
  tasbihIncBtnEl.addEventListener("click", () => { boost = Math.min(9, boost + 3); });
  draw();
})();
