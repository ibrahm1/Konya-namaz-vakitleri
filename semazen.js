// Zikir modunda 360° dönen semazen; yumuşak etek/dönüş tepkisi ve dönüşte aktif kalan zikir sayacı
(() => {
  const z = document.querySelector(".modal-backdrop.zikir");
  if (!z) return;

  const ST = window._edepstate;
  const setZikirde = (on) => {
    if (ST && typeof ST.setClass === "function") ST.setClass("zikirde", Boolean(on));
    else document.body.classList.toggle("zikirde", Boolean(on));
  };

  const isLowPerf = document.body.dataset.perf === "low";

  // Yükselmeden önce atacağı tur sayısı ve yükselme hızı
  const TUR_SAYISI = 2, YUKSELME_HIZI = 0.16;
  // Orijinal hızlar: kollar yavaş yavaş açılır, huHold sırasında da devam eder
  const KOL_ACILIS = 0.3, KOL_KAPANIS = 0.22;
  const ease = (t) => t * t * (3 - 2 * t);
  const clamp = (t) => Math.max(0, Math.min(1, t));

  z.insertAdjacentHTML("afterbegin", `<svg class="semazen" viewBox="0 0 240 306" aria-hidden="true">
<g class="arka"></g>
<g class="bacak" fill="none" stroke-linecap="round"><path class="b1" stroke="#b9b1a0" stroke-width="8.5"/><path class="b2" stroke="#b9b1a0" stroke-width="8.5"/><path class="i1" stroke="#ece7da" stroke-width="6.5"/><path class="i2" stroke="#ece7da" stroke-width="6.5"/></g>
<g class="ayaklar">
  <path class="ayak-sol" fill="#5c3a22" stroke="#caa477" stroke-width="1.1"/>
  <path class="ayak-sag" fill="#4e311d" stroke="#caa477" stroke-width="1.1"/>
</g>
<path class="etek" fill="#f3efe4"/><g class="kivrim" fill="none" stroke="#a89f8c" stroke-width="2" stroke-linecap="round"></g>
<path d="M101 118q19-9 38 0l-3 52h-32z" fill="#f3efe4"/><path d="M103 162h34v9h-34z" fill="#2a2421"/>
<g class="hirka"><path class="h-govde" fill="#17120f" stroke="#3b312a" d="M104 118Q120 110 136 118Q150 150 154 185Q166 235 176 270Q120 286 64 270Q74 235 86 185Q90 150 104 118Z"/><path class="h-kat" fill="none" stroke="#4a3d33" stroke-width="2" stroke-linecap="round"/></g>
<g class="on"></g>
<g class="bas"><path d="M114 102h12v17h-12z" fill="#d5a982"/><circle cx="120" cy="97" r="15" fill="#e0b792"/><g class="yuz"></g>
<path d="M107 82l3-38q10-9 20 0l3 38z" fill="#8a5a2e"/><path class="isik" d="M0 0" stroke="#bd8a52" stroke-width="3" stroke-linecap="round"/>
<path d="M102 77q18-11 36 0v11q-18-7-36 0z" fill="#1f8a4c"/><g class="sarik" stroke="#12603a" stroke-width="2"></g></g><g class="ust"></g></svg>`);

  const svg = z.querySelector(".semazen");
  document.head.insertAdjacentHTML("beforeend", "<style>body.zikirde .pager,body.zikirde #bgLayer,body.zikirde #bgVeil,body.zikirde .bg-tint,body.zikirde #tabbar{visibility:hidden}</style>");
  const q = (s) => svg.querySelector(s);
  const ayakSol = q(".ayak-sol");
  const ayakSag = q(".ayak-sag");
  const etekEl = q(".etek");
  const kivrimEl = q(".kivrim");
  const yuzEl = q(".yuz");
  const sarikEl = q(".sarik");
  const isikEl = q(".isik");
  const basEl = q(".bas");

  const gogus = q('path[d^="M101 118"]');
  const hirka = q(".hirka"), hirkaKat = q(".h-kat");
  const make = (parent, n, attrs = {}) => Array.from({ length: n }, () => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    parent.append(el);
    return el;
  });
  const line = { fill: "none", "stroke-linecap": "round" };
  const folds = make(kivrimEl, 12), wraps = make(sarikEl, 8);
  const eyes = make(yuzEl, 2, { ...line, stroke: "#4a3222", "stroke-width": 1.6 });
  const [nose] = make(yuzEl, 1, { ...line, stroke: "#c4926c", "stroke-width": 1.5 });
  const [beard] = make(yuzEl, 1, { fill: "#5b4536" });
  const [moustache] = make(yuzEl, 1, { ...line, stroke: "#5b4536", "stroke-width": 2 });
  const spinGate = () => ease(clamp((pose - 0.25) / 0.35));
  const tone = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`;
  const SHOE = [[-7, 0], [-5.5, 5], [3, 6.2], [11, 4.6], [15, 0], [11, -4.6], [3, -6.2], [-5.5, -5]];
  ayakSag.after(ayakSol);
  const arm = () => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.innerHTML = '<path fill="none" stroke="#b3aa97" stroke-width="13.5" stroke-linecap="round"/><path fill="none" stroke="#efeade" stroke-width="11" stroke-linecap="round"/><path fill="#e0b792"/>';
    return g;
  };
  const right = arm(), left = arm(), onEl = q(".on"), arkaEl = q(".arka"), ustEl = q(".ust");
  const legs = [[q(".b1"), q(".i1")], [q(".b2"), q(".i2")]];

  const SAG = [[13, 14, 128, -36, 12, 164], [-6, 17, 160, -46, 8, 146], [-36, 14, 110, -58, 6, 150], [-88, 0, 64, -50, 0, 110]];
  const SOL = [[-13, 13, 134, 36, 11, 168], [6, 16, 160, 46, 8, 146], [36, 14, 118, 58, 6, 154], [88, 0, 150, 50, 0, 138]];
  function between(keys, t) {
    const i = Math.min(2, Math.floor(t)), u = t - i;
    const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(3, i + 2)];
    return p1.map((v, k) => 0.5 * (2 * v + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * u * u + (3 * v - p0[k] - 3 * p2[k] + p3[k]) * u * u * u));
  }
  function place(g, keys, p, cos, sin, dx, dy, side) {
    const [hl, hf, hy, cl, cf, cy] = between(keys, p * 3);
    const at = (L, F, Y) => { const d = F * cos - L * sin; return [120 + L * cos + F * sin + dx, Y + (d * 10) / 88 + dy, d]; };
    const a = at(16 * side, 2, 124), c = at(cl, cf, cy), h = at(hl, hf, hy);
    const path = `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${h[0].toFixed(1)} ${h[1].toFixed(1)}`;
    g.children[0].setAttribute("d", path);
    g.children[1].setAttribute("d", path);
    const k = -7 * side * p;
    g.children[2].setAttribute("d", `M-6 ${-k / 4}Q0 ${k + 4 * (1 - p)} 6 ${-k / 4}Q0 ${-5 * (1 - p)} -6 ${-k / 4}Z`);
    g.children[2].setAttribute("transform", `translate(${h[0].toFixed(1)} ${h[1].toFixed(1)})`);
    return (c[2] + h[2]) / 2;
  }
  // Arkadaki kol gövdenin arkasında; bize doğru gelen açık kol başın da önünde
  function layers(zr, zl, p) {
    const pick = (z) => (z < 0 ? arkaEl : p > 0.55 && z > 16 ? ustEl : onEl);
    const forRight = pick(zr), forLeft = pick(zl);
    if (left.parentNode !== forLeft) forLeft.append(left);
    if (right.parentNode !== forRight || (forRight === forLeft && forRight.lastChild !== right)) forRight.append(right);
  }

  let pose = 0, lastDrawnPose = NaN, cloakGone = false;
  let angle = 0, boost = 0, spreadSmooth = 0, last = 0, frame = 0, lastDrawnAngle = NaN, lastDrawnSpread = NaN;
  let spreadVel = 0, ripple = 0, breath = 0, breathAmp = 0, lastBreath = 0, selam = 0, starAlpha = 0, turned = 0;

  function draw(dt = 0.016) {
    // Yaylı etek: yavaşlarken dalgalanarak yumuşakça iner
    const targetSpread = Math.min(1, boost / 4.5);
    spreadVel += ((targetSpread - spreadSmooth) * (targetSpread > spreadSmooth ? 7 : 4) - spreadVel * 3.5) * dt;
    spreadSmooth = Math.max(0, spreadSmooth + spreadVel * dt);
    ripple += spreadVel * dt * 5;
    // Niyazda dururken hafif nefes
    const resting = pose < 0.04 && boost < 0.15 && up < 0.02 && mode === "free";
    breathAmp += ((resting ? 1 : 0) - breathAmp) * Math.min(1, dt * 1.2);
    breath = breathAmp * 1.7 * Math.sin((performance.now() / 1000) * 1.3);

    if (Math.abs(angle - lastDrawnAngle) < 0.005 && Math.abs(spreadSmooth - lastDrawnSpread) < 0.006 && Math.abs(pose - lastDrawnPose) < 0.003 && Math.abs(breath - lastBreath) < 0.12 && Math.abs(spreadVel) < 0.01) return;
    lastBreath = breath;
    lastDrawnPose = pose;
    lastDrawnAngle = angle;
    lastDrawnSpread = spreadSmooth;

    const spread = spreadSmooth * spinGate();
    const R = 52 + spread * 44;
    const hemBaseY = 254 - spread * 8;

    if (pose >= 0.35) cloakGone = true;
    const off = cloakGone ? 1 : ease(clamp(pose / 0.35)), p = ease(clamp((pose - 0.3) / 0.7)), bow = 1 - ease(clamp(pose / 0.5));
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const dx = 5 * bow * sin, dy = 3 * bow - breath;
    layers(place(right, SAG, p, cos, sin, dx, dy, -1), place(left, SOL, p, cos, sin, dx, dy, 1), p);
    gogus.setAttribute("transform", `translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
    for (const g of [right, left]) {
      g.children[0].setAttribute("stroke", tone([8, 6, 5], [179, 170, 151], off));
      g.children[1].setAttribute("stroke", tone([30, 24, 20], [239, 234, 222], off));
    }
    hirka.style.display = off < 0.995 ? "" : "none";
    hirka.setAttribute("opacity", (1 - off * off).toFixed(2));
    hirka.setAttribute("transform", `translate(${(120 + dx).toFixed(1)} 276) scale(${(1 + 0.22 * off).toFixed(3)} ${((1 - 0.65 * off) * (1 + breath * 0.006)).toFixed(3)}) translate(-120 -276)`);
    hirkaKat.setAttribute("d", `M${120 + 5 * sin} 120Q${120 + 16 * sin} 195 ${120 + 22 * sin} 276M${120 - 22 * cos} 150Q${120 - 30 * cos} 210 ${120 - 36 * cos} 272`);

    const footSpread = 12 + spread * 14;
    const mix = (a, b) => a + (b - a) * p;
    const step = Math.sin(angle * 2) * spread;
    const foot = (el, L, F, lift, turn) => {
      const cx = 120 + L * cos + F * sin, cy = hemBaseY + 29 + (F * cos - L * sin) * 0.06 - lift;
      const leg = `M${(120 + L * 0.4 * cos + F * 0.3 * sin).toFixed(1)} 222L${cx.toFixed(1)} ${(cy - 2).toFixed(1)}`;
      legs[el === ayakSol ? 0 : 1].forEach((path) => path.setAttribute("d", leg));
      const c = Math.cos(angle + turn), t = Math.sin(angle + turn);
      const pts = SHOE.map(([f, w]) => [cx + f * t + w * c, cy + (f * c - w * t) * 0.48]);
      const mid = (i) => `${((pts[i][0] + pts[(i + 1) % 8][0]) / 2).toFixed(1)} ${((pts[i][1] + pts[(i + 1) % 8][1]) / 2).toFixed(1)}`;
      el.setAttribute("d", `M${mid(7)}${pts.map((pt, i) => `Q${pt[0].toFixed(1)} ${pt[1].toFixed(1)} ${mid(i)}`).join("")}Z`);
    };
    foot(ayakSol, mix(-6, -footSpread), mix(3, 9 * step), p * Math.max(0, step) * 5, -0.22 * p);
    foot(ayakSag, mix(7, footSpread * 0.5), 0, 0, 0.22 * p);

    let hem = "";
    for (let i = 24; i >= 0; i--) {
      const a = (Math.PI * i) / 24;
      hem += `L${(120 + R * Math.cos(a)).toFixed(1)} ${(hemBaseY + 12 * Math.sin(a) + (3.5 * spread + 9 * Math.min(0.4, Math.abs(spreadVel))) * Math.sin(6 * (a + angle) + ripple)).toFixed(1)}`;
    }
    etekEl.setAttribute("d", `M104 168Q${(112 - R / 2).toFixed(1)} 215 ${(120 - R).toFixed(1)} ${hemBaseY}${hem}Q${(128 + R / 2).toFixed(1)} 215 136 168Z`);

    const show = (el, on, d) => el.setAttribute("d", on ? d : "");
    folds.forEach((el, i) => {
      if (isLowPerf && (i & 1)) { el.setAttribute("opacity", "0"); return; }
      const a = (i * Math.PI) / 6 - angle, h = Math.sin(a), c = Math.cos(a);
      el.setAttribute("opacity", Math.max(0, h).toFixed(2));
      show(el, h > 0.05, `M${120 + 14 * c} 173Q${120 + R * c * 0.45} 222 ${120 + R * c * 0.96} ${hemBaseY - 4 + 12 * h}`);
    });
    eyes.forEach((el, i) => {
      const a = Math.PI / 2 + (i ? 0.4 : -0.4) - angle;
      show(el, Math.sin(a) > 0.2, `M${117 + 14 * Math.cos(a)} 95.5q3 2.5 6 0`);
    });
    const bx = 120 + 9 * sin, w = 10 * Math.max(cos, 0.35);
    show(nose, cos > 0.2, `M${120 + 13.5 * sin} 97v4`);
    show(beard, cos > -0.1, `M${bx - w} 101Q${bx - w * 1.15} 118 ${bx} 129Q${bx + w * 1.15} 118 ${bx + w} 101Q${bx} 112 ${bx - w} 101Z`);
    show(moustache, cos > -0.1, `M${bx - w * 0.8} 107Q${bx - w * 0.4} 102.5 ${bx} 104.5Q${bx + w * 0.4} 102.5 ${bx + w * 0.8} 107`);
    wraps.forEach((el, i) => {
      if (isLowPerf && (i & 1)) { el.setAttribute("opacity", "0"); return; }
      const a = (i * Math.PI) / 4 - angle;
      show(el, Math.sin(a) > 0.1, `M${117 + 16 * Math.cos(a)} 85l6-9`);
    });

    const light = 2.2 - angle, x = 120 + 8 * Math.cos(light);
    isikEl.setAttribute("d", `M${x.toFixed(1)} 50V72`);
    isikEl.setAttribute("opacity", Math.max(0, Math.sin(light)).toFixed(2));
    basEl.setAttribute("transform", `translate(${(6 * bow * sin).toFixed(1)} ${(6 * bow - breath).toFixed(2)}) rotate(${(-17 * p * cos + 14 * bow * sin).toFixed(1)} 120 112)`);
  }

  const sky = document.createElement("div"); sky.className = "gok";
  const beam = document.createElement("div"); beam.className = "isin";
  const hu = document.createElement("div"); hu.className = "hu"; hu.textContent = "Huuuu";
  hu.style.transition = "none";
  hu.style.willChange = "opacity";
  hu.style.backfaceVisibility = "hidden";
  const canvas = document.createElement("canvas"); canvas.className = "kivilcim";
  svg.before(sky); sky.append(beam, svg, hu); z.append(canvas);
  beam.style.willChange = "opacity"; canvas.style.transform = "translateZ(0)";

  const ctx = canvas.getContext("2d");
  const dot = document.createElement("canvas"); dot.width = dot.height = 32;
  const dctx = dot.getContext("2d");
  const glow = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, "#fff");
  glow.addColorStop(0.25, "rgba(255,224,140,.9)");
  glow.addColorStop(1, "rgba(255,200,90,0)");
  dctx.fillStyle = glow;
  dctx.fillRect(0, 0, 32, 32);

  let up = 0, charge = 0, mode = "free", huTimer = 0, huAlpha = 0, lastTapMs = 0, sparks = [], skyHeight = 600, skyCenterX = 200;
  let cooldownUntil = 0; // iniş sonrası kısa bekleme (sürekli tıklamada yerde kalsın)

  function measureSky() {
    const rect = sky.getBoundingClientRect();
    skyHeight = rect.bottom || window.innerHeight || 600;
    skyCenterX = rect.left + rect.width * 0.5;
  }

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const stars = Array.from({ length: isLowPerf ? 24 : 60 }, () => ({ x: Math.random(), y: Math.random() * 0.72, r: 3 + Math.random() * 7, f: 0.5 + Math.random(), p: Math.random() * 6.3 }));
  const selamEl = document.createElement("div"); selamEl.className = "selam"; selamEl.style.opacity = "0";
  sky.append(selamEl);

  // Ney: index.html yanında ney.mp3 varsa düğme görünür
  const ney = new Audio("./ney.mp3"); ney.loop = true; ney.preload = "metadata"; ney.volume = 0;
  const neyBtn = document.createElement("button"); neyBtn.type = "button"; neyBtn.className = "btn ney"; neyBtn.hidden = true;
  let neyOn = false; try { neyOn = localStorage.getItem("konya_ney") === "1"; } catch (_) {}
  const neyLabel = () => { neyBtn.textContent = neyOn ? "Ney: Açık" : "Ney: Kapalı"; };
  neyLabel(); z.append(neyBtn);
  ney.addEventListener("loadedmetadata", () => { neyBtn.hidden = false; });
  neyBtn.addEventListener("click", (e) => {
    e.stopPropagation(); // zikir sayılmasın
    neyOn = !neyOn; neyLabel();
    try { localStorage.setItem("konya_ney", neyOn ? "1" : "0"); } catch (_) {}
    if (neyOn) ney.play().catch(() => {}); else ney.pause();
  });
  document.head.insertAdjacentHTML("beforeend", "<style>.zikir .btn.ney{right:auto;left:16px}.zikir .btn.ney[hidden]{display:none}.selam{align-self:center;transform:translateY(3.4rem);font:600 1.1rem Georgia,serif;letter-spacing:.06em;color:#e6c888;pointer-events:none;white-space:nowrap}</style>");

  function isReturningLocked() {
    return mode === "returning" || mode === "huHold" || mode === "closing";
  }

  function onTap() {
    if (!z.classList.contains("open")) return;
    const nowMs = performance.now();
    // İniş sonrası soğuma: tıklamalar sayıyı artırır (app.js) ama semazen hareket etmez
    if (nowMs < cooldownUntil) return;
    if (isReturningLocked()) return;

    const deltaMs = lastTapMs ? nowMs - lastTapMs : 999;
    lastTapMs = nowMs;

    boost = Math.min(4, boost + (deltaMs < 360 ? 0.9 : 0.65));
    if (mode === "free") {
      charge = Math.min(1.05, charge + (deltaMs < 360 ? 0.096 : 0.076));
    }
  }

  function ascend(dt) {
    const nowMs = performance.now();
    const tapGapSec = lastTapMs ? (nowMs - lastTapMs) / 1000 : 99;

    // --- pose (kollar): orijinal bağımsız mantık ---
    // Kollar yavaş yavaş açılır; huHold sırasında da artmaya devam eder
    const active = mode === "huHold" || (mode === "free" && (up > 0.03 || tapGapSec < 3.5));
    if (mode === "returning") {
      pose = Math.min(pose, 0.62 + 38e-2 * ease(up));
    } else if (mode === "closing") {
      pose = clamp(pose - dt * KOL_KAPANIS * 2);
    } else {
      pose = clamp(pose + dt * (active ? KOL_ACILIS : -KOL_KAPANIS));
    }

    // --- up (yükseklik) ---
    if (mode === "free") {
      const decay = tapGapSec > 0.65 ? 0.52 : 0.08;
      charge = Math.max(0, charge - dt * decay);

      const followRate = charge > up ? 0.68 : 1.35;
      let rise = (charge - up) * Math.min(1, dt * followRate);
      if (up >= 0.3 && rise > 0) rise = Math.min(rise, dt * YUKSELME_HIZI);
      up = Math.max(0, Math.min(1, up + rise));
      // Yeterince dönmeden yerden kalkmaz (0,3'e kadar görünür yükselme yok)
      if (turned < TUR_SAYISI * 2 * Math.PI) up = Math.min(up, 0.3);
      if (pose < 0.05) turned = 0;

      // Kollar tam açılmadan huHold başlamasın
      if (up >= 0.95 && pose >= 0.9) {
        charge = 0;
        mode = "huHold";
        turned = 0;
        selam += 1; // her yükseliş bir selam
        huTimer = selam >= 4 ? 4.8 : 3.2;
        selamEl.textContent = selam >= 4 ? "4. Selâm · Allah kabul etsin" : `${selam}. Selâm`;
        if (selam >= 4) { try { navigator.vibrate?.([40, 80, 40, 80, 140]); } catch (_) {} }
      }
    } else if (mode === "huHold") {
      up += (1 - up) * Math.min(1, dt * 8);
      huTimer -= dt;
      if (huTimer <= 0) {
        huTimer = 0;
        mode = "returning";
        if (selam >= 4) selam = 0;
      }
    } else if (mode === "returning") {
      const returnRate = tapGapSec > 1.0 ? 0.34 : 0.26;
      up = Math.max(0, up - dt * returnRate);

      if (up === 0) {
        boost = 0;
        charge = 0;
        mode = "closing";
      }
    } else if (mode === "closing") {
      up = 0;
      if (pose < 0.01) {
        pose = 0;
        mode = "free";
        charge = 0;
        lastTapMs = 0;
        cooldownUntil = performance.now() + 1500; // 1.5 sn yerde kalsın
      }
    }

    // Duruş açısına dönüş (free, düşük boost)
    if (mode === "free" && boost < 0.4 && up < 0.05) {
      const goal = Math.ceil((angle - 0.03) / (2 * Math.PI)) * 2 * Math.PI;
      angle += Math.min(Math.max(0, goal - angle), dt * Math.min(2.4, Math.max(0.7, (goal - angle) * 1.8)));
    }

    // returning sırasında boost
    if (mode === "returning") {
      const cruise = Math.min(1, up / 0.22);
      const spinEnvelope = Math.sin(Math.min(1, up / 0.55) * (Math.PI * 0.5));
      const targetReturnBoost = 3 * cruise * (0.45 + 0.55 * spinEnvelope);
      boost += (targetReturnBoost - boost) * Math.min(1, dt * (cruise < 0.35 ? 6.5 : 3.2));
    }

    // e: yükseklik (hem up hem pose'a bağlı — kollar tam açılmadan yukarı çıkmaz)
    const e = ease(Math.max(0, up - 0.3) / 0.7) * ease(clamp((pose - 0.6) / 0.4));
    const liftY = -e * (skyHeight * 0.96 + 56);
    svg.style.transform = e > 0.001 ? `translate3d(0,${liftY.toFixed(1)}px,0) scale(${(1 - 0.42 * e).toFixed(3)})` : "";
    svg.style.opacity = String(Math.max(0, 1 - e * 1.15));
    beam.style.opacity = String(Math.min(1, e * 1.7) * (1 - 0.35 * e));

    // huAlpha
    const targetHuAlpha = mode === "huHold" ? 1 : 0;
    const huRate = targetHuAlpha > huAlpha ? 3.5 : 6.5;
    huAlpha += (targetHuAlpha - huAlpha) * Math.min(1, dt * huRate);
    if (Math.abs(targetHuAlpha - huAlpha) < 0.015) huAlpha = targetHuAlpha;
    hu.style.opacity = huAlpha.toFixed(3);
    hu.classList.toggle("acik", huAlpha > 0.01);
    selamEl.style.opacity = huAlpha.toFixed(3);

    // sparks
    const cw = Math.ceil(innerWidth / 2), ch = Math.ceil(innerHeight / 2);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }

    const maxSparks = isLowPerf ? 14 : 34;
    if (!calm && up > 0.08 && sparks.length < maxSparks) {
      const atPeak = mode === "huHold";
      for (let i = 0; i < 1; i++) {
        sparks.push({
          x: skyCenterX + (Math.random() - 0.5) * (atPeak ? 180 : 220),
          y: atPeak ? skyHeight * (0.26 + Math.random() * 0.24) : skyHeight * (0.45 + Math.random() * 0.45),
          vx: (Math.random() - 0.5) * 24,
          vy: -20 - Math.random() * (atPeak ? 20 : 80),
          life: 1,
          size: 5 + Math.random() * 10
        });
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    starAlpha += ((mode === "huHold" || up > 0.5 ? 1 : 0) - starAlpha) * Math.min(1, dt * 0.6);
    if (!calm && starAlpha > 0.01) {
      stars.forEach((st) => {
        ctx.globalAlpha = starAlpha * (0.45 + 0.35 * Math.sin((nowMs / 1000) * st.f + st.p));
        ctx.drawImage(dot, st.x * innerWidth, st.y * innerHeight, st.r, st.r);
      });
    }
    if (sparks.length) {
      sparks = sparks.filter((s) => (s.life -= dt / 1.55) > 0);
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        ctx.globalAlpha = s.life * 0.8;
        ctx.drawImage(dot, s.x - s.size * 0.5, s.y - s.size * 0.5, s.size, s.size);
      }
    }
  }

  function land() {
    up = charge = boost = spreadSmooth = huTimer = huAlpha = lastTapMs = 0;
    cooldownUntil = 0;
    mode = "free";
    pose = angle = 0;
    cloakGone = false;
    spreadVel = ripple = breath = breathAmp = selam = starAlpha = turned = 0;
    selamEl.style.opacity = "0";
    ney.pause(); ney.volume = 0;
    lastDrawnAngle = lastDrawnPose = NaN;
    sparks = [];
    svg.style.transform = "";
    svg.style.opacity = "";
    beam.style.opacity = "0";
    hu.style.opacity = "0";
    hu.classList.remove("acik");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function tick(time) {
    const dt = Math.max(0, Math.min(0.05, (time - last) / 1000));
    last = time;
    // Yükselirken dönüş yavaşlar
    if (mode === "free" && up > 0.3) boost = Math.min(boost, 4 - 1.8 * ((up - 0.3) / 0.7));
    angle += boost * dt * spinGate();
    if (mode === "free" && pose > 0.6) turned += boost * dt * spinGate();
    if (mode !== "returning") {
      boost *= Math.exp(-dt / 1.45);
      if (boost < 0.015) boost = 0;
    }
    if (neyOn && !ney.paused) ney.volume = clamp(ney.volume + (0.3 + 0.3 * Math.min(1, boost / 4) - ney.volume) * Math.min(1, dt * 0.8));
    if (svg.style.opacity !== "0") draw(dt);
    ascend(dt);
    frame = requestAnimationFrame(tick);
  }

  new MutationObserver(() => {
    const open = z.classList.contains("open");
    setZikirde(open);
    if (open && !frame) {
      measureSky();
      if (neyOn) ney.play().catch(() => {});
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
    if (!open && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      land();
    }
  }).observe(z, { attributes: true, attributeFilter: ["class"] });

  window.addEventListener("resize", measureSky, { passive: true });
  if (typeof tasbihIncBtnEl !== "undefined" && tasbihIncBtnEl) {
    tasbihIncBtnEl.addEventListener("click", onTap);
  }

  draw(0.016);
})();