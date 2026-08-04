

(() => {
  "use strict";

  /* ---------------- Reference data (from the trained encoder) --------- */

  const BOROUGHS = ["Bronx", "Brooklyn", "Manhattan", "Queens", "Staten Island"];

  const NEIGHBOURHOODS = ["Allerton","Arden Heights","Arrochar","Arverne","Astoria","Bath Beach","Battery Park City","Bay Ridge","Bay Terrace","Bay Terrace, Staten Island","Baychester","Bayside","Bayswater","Bedford-Stuyvesant","Belle Harbor","Bellerose","Belmont","Bensonhurst","Bergen Beach","Boerum Hill","Borough Park","Breezy Point","Briarwood","Brighton Beach","Bronxdale","Brooklyn Heights","Brownsville","Bull's Head","Bushwick","Cambria Heights","Canarsie","Carroll Gardens","Castle Hill","Castleton Corners","Chelsea","Chinatown","City Island","Civic Center","Claremont Village","Clason Point","Clifton","Clinton Hill","Co-op City","Cobble Hill","College Point","Columbia St","Concord","Concourse","Concourse Village","Coney Island","Corona","Crown Heights","Cypress Hills","DUMBO","Ditmars Steinway","Dongan Hills","Douglaston","Downtown Brooklyn","Dyker Heights","East Elmhurst","East Flatbush","East Harlem","East Morrisania","East New York","East Village","Eastchester","Edenwald","Edgemere","Elmhurst","Eltingville","Emerson Hill","Far Rockaway","Fieldston","Financial District","Flatbush","Flatiron District","Flatlands","Flushing","Fordham","Forest Hills","Fort Greene","Fort Hamilton","Fresh Meadows","Glendale","Gowanus","Gramercy","Graniteville","Grant City","Gravesend","Great Kills","Greenpoint","Greenwich Village","Grymes Hill","Harlem","Hell's Kitchen","Highbridge","Hollis","Holliswood","Howard Beach","Howland Hook","Huguenot","Hunts Point","Inwood","Jackson Heights","Jamaica","Jamaica Estates","Jamaica Hills","Kensington","Kew Gardens","Kew Gardens Hills","Kingsbridge","Kips Bay","Laurelton","Lighthouse Hill","Little Italy","Little Neck","Long Island City","Longwood","Lower East Side","Manhattan Beach","Marble Hill","Mariners Harbor","Maspeth","Melrose","Middle Village","Midland Beach","Midtown","Midwood","Mill Basin","Morningside Heights","Morris Heights","Morris Park","Morrisania","Mott Haven","Mount Eden","Mount Hope","Murray Hill","Navy Yard","Neponsit","New Brighton","New Dorp","New Dorp Beach","New Springville","NoHo","Nolita","North Riverdale","Norwood","Oakwood","Olinville","Ozone Park","Park Slope","Parkchester","Pelham Bay","Pelham Gardens","Port Morris","Port Richmond","Prince's Bay","Prospect Heights","Prospect-Lefferts Gardens","Queens Village","Randall Manor","Red Hook","Rego Park","Richmond Hill","Ridgewood","Riverdale","Rockaway Beach","Roosevelt Island","Rosebank","Rosedale","Rossville","Schuylerville","Sea Gate","Sheepshead Bay","Shore Acres","Silver Lake","SoHo","Soundview","South Beach","South Ozone Park","South Slope","Springfield Gardens","Spuyten Duyvil","St. Albans","St. George","Stapleton","Stuyvesant Town","Sunnyside","Sunset Park","Theater District","Throgs Neck","Todt Hill","Tompkinsville","Tottenville","Tremont","Tribeca","Two Bridges","Unionport","University Heights","Upper East Side","Upper West Side","Van Nest","Vinegar Hill","Wakefield","Washington Heights","West Brighton","West Farms","West Village","Westchester Square","Westerleigh","Whitestone","Williamsbridge","Williamsburg","Willowbrook","Windsor Terrace","Woodhaven","Woodlawn","Woodside"];

  const CLASS_META = {
    "Entire home/apt": { key: "entire",  label: "Entire home / apt" },
    "Private room":    { key: "private", label: "Private room" },
    "Shared room":     { key: "shared",  label: "Shared room" }
  };

  const EXAMPLE_LISTING = {
    neighbourhood_group: "Manhattan",
    neighbourhood: "Harlem",
    latitude: 40.8116,
    longitude: -73.9465,
    price: 120,
    minimum_nights: 2,
    number_of_reviews: 46,
    reviews_per_month: 1.8,
    calculated_host_listings_count: 1,
    availability_365: 210
  };

  // ---------------------------------------------------------------------
  // API endpoint. Set this to wherever your FastAPI server is deployed.
  // Use a relative path (e.g. "") if this page is served from the same
  // origin as the API (recommended for production — avoids exposing the
  // backend URL and sidesteps CORS entirely).
  // ---------------------------------------------------------------------
  const API_BASE_URL = "https://roomtype-predictor-2.onrender.com";

  /* ---------------- Element refs ---------------- */

  const form            = document.getElementById("predictForm");
  const predictBtn       = document.getElementById("predictBtn");
  const formError        = document.getElementById("formError");
  const resultEmpty      = document.getElementById("resultEmpty");
  const resultFilled     = document.getElementById("resultFilled");
  const resultHeadline   = document.getElementById("resultHeadline");
  const ringFill         = document.getElementById("ringFill");
  const confidenceValue  = document.getElementById("confidenceValue");
  const probBars         = document.getElementById("probBars");
  const predictAgainBtn  = document.getElementById("predictAgain");
  const fillExampleBtn   = document.getElementById("fillExample");
  const availSlider      = document.getElementById("availability_365");
  const availReadout     = document.getElementById("availability_365_val");
  const toastEl          = document.getElementById("toast");

  function getApiBase() {
    return API_BASE_URL.replace(/\/+$/, "");
  }

  /* ---------------- Populate dropdowns ---------------- */

  function populateSelects() {
    const boroughSelect = document.getElementById("neighbourhood_group");
    BOROUGHS.forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b;
      opt.textContent = b;
      boroughSelect.appendChild(opt);
    });

    const datalist = document.getElementById("neighbourhoodList");
    NEIGHBOURHOODS.forEach((n) => {
      const opt = document.createElement("option");
      opt.value = n;
      datalist.appendChild(opt);
    });
  }
  populateSelects();

  /* ---------------- Range slider readout ---------------- */

  availSlider.addEventListener("input", () => {
    availReadout.textContent = availSlider.value;
  });

  /* ---------------- Example fill ---------------- */

  fillExampleBtn.addEventListener("click", () => {
    Object.entries(EXAMPLE_LISTING).forEach(([key, val]) => {
      const el = document.getElementById(key);
      if (!el) return;
      el.value = val;
    });
    availReadout.textContent = EXAMPLE_LISTING.availability_365;
    showToast("Example listing loaded.");
    pulseForm();
  });

  function pulseForm() {
    document.querySelectorAll(".field-group").forEach((fg, i) => {
      fg.style.animation = "none";
      // force reflow to restart animation
      void fg.offsetWidth;
      fg.style.animation = `fadeSlideUp .5s cubic-bezier(.22,1,.36,1) both`;
      fg.style.animationDelay = `${i * 0.05}s`;
    });
  }

  /* ---------------- Toast ---------------- */

  let toastTimer = null;
  function showToast(msg, isError = false) {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.toggle("error", isError);
    toastEl.classList.add("show");
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }

  /* ---------------- Form submit / prediction ---------------- */

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    formError.textContent = "";

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const payload = {
      neighbourhood_group: document.getElementById("neighbourhood_group").value,
      neighbourhood: document.getElementById("neighbourhood").value,
      latitude: parseFloat(document.getElementById("latitude").value),
      longitude: parseFloat(document.getElementById("longitude").value),
      price: parseFloat(document.getElementById("price").value),
      minimum_nights: parseInt(document.getElementById("minimum_nights").value, 10),
      number_of_reviews: parseInt(document.getElementById("number_of_reviews").value, 10),
      reviews_per_month: parseFloat(document.getElementById("reviews_per_month").value),
      calculated_host_listings_count: parseInt(document.getElementById("calculated_host_listings_count").value, 10),
      availability_365: parseInt(document.getElementById("availability_365").value, 10)
    };

    setLoading(true);

    try {
      const res = await fetch(`${getApiBase()}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        let detail = `Request failed (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson.detail) {
            detail = Array.isArray(errJson.detail)
              ? errJson.detail.map((d) => d.msg || JSON.stringify(d)).join("; ")
              : String(errJson.detail);
          }
        } catch (_) { /* ignore parse errors */ }
        throw new Error(detail);
      }

      const data = await res.json();
      renderResult(data);
    } catch (err) {
      formError.textContent = err.message.includes("Failed to fetch")
        ? "Can't reach the prediction service right now. Please try again in a moment."
        : err.message;
      showToast("Prediction failed.", true);
    } finally {
      setLoading(false);
    }
  });

  predictAgainBtn.addEventListener("click", () => {
    resultFilled.hidden = true;
    resultEmpty.hidden = false;
    resultEmpty.style.animation = "none";
    void resultEmpty.offsetWidth;
    resultEmpty.style.animation = "fadeIn .5s ease both";
  });

  function setLoading(isLoading) {
    predictBtn.classList.toggle("loading", isLoading);
    predictBtn.disabled = isLoading;
    if (isLoading) {
      cycleLoadingMessages();
    } else {
      stopLoadingMessages();
    }
  }

  const loadingMessages = [
    "Predict room type",
    "Reading location signals…",
    "Weighing price & availability…",
    "Cross-checking 218 neighbourhoods…",
    "Finalizing prediction…"
  ];
  let loadingInterval = null;
  const btnLabel = predictBtn.querySelector(".btn__label");
  function cycleLoadingMessages() {
    let i = 0;
    btnLabel.textContent = loadingMessages[0];
    loadingInterval = setInterval(() => {
      i = (i + 1) % loadingMessages.length;
      btnLabel.textContent = loadingMessages[i === 0 ? loadingMessages.length - 1 : i];
    }, 650);
  }
  function stopLoadingMessages() {
    clearInterval(loadingInterval);
    btnLabel.textContent = "Predict room type";
  }

  /* ---------------- Render result ---------------- */

  function renderResult(data) {
    const prediction = data.prediction;
    const probabilities = data.probabilities || {};
    const meta = CLASS_META[prediction] || { key: "entire", label: prediction };

    resultEmpty.hidden = true;
    resultFilled.hidden = false;

    resultHeadline.textContent = meta.label;
    resultHeadline.className = `result-headline ${meta.key}`;

    const confidence = probabilities[prediction] != null ? probabilities[prediction] : 0;
    const pct = Math.round(confidence * 100);

    // Animate ring
    const circumference = 2 * Math.PI * 52; // r=52
    ringFill.style.stroke = meta.key === "entire" ? "var(--entire)" : meta.key === "private" ? "var(--private)" : "var(--shared)";
    ringFill.style.strokeDashoffset = circumference; // reset
    void ringFill.getBoundingClientRect();
    requestAnimationFrame(() => {
      const offset = circumference - (circumference * confidence);
      ringFill.style.strokeDashoffset = offset;
    });

    animateCount(confidenceValue, pct);

    // Bars — sorted descending
    probBars.innerHTML = "";
    const sorted = Object.entries(probabilities).sort((a, b) => b[1] - a[1]);
    sorted.forEach(([cls, prob], idx) => {
      const m = CLASS_META[cls] || { key: "entire", label: cls };
      const row = document.createElement("div");
      row.className = "prob-bar";
      row.innerHTML = `
        <div class="prob-bar__label"><span>${m.label}</span><span class="prob-val">0%</span></div>
        <div class="prob-bar__track"><div class="prob-bar__fill ${m.key}"></div></div>
      `;
      probBars.appendChild(row);

      const fillEl = row.querySelector(".prob-bar__fill");
      const valEl = row.querySelector(".prob-val");
      setTimeout(() => {
        fillEl.style.width = `${(prob * 100).toFixed(1)}%`;
      }, 80 + idx * 120);
      animateCount(valEl, Math.round(prob * 100), 90 + idx * 120);
    });

    resultFilled.hidden = false;
    resultFilled.style.animation = "none";
    void resultFilled.offsetWidth;
    resultFilled.style.animation = "resultPop .5s cubic-bezier(.22,1,.36,1) both";
  }

  function animateCount(el, target, delay = 0) {
    setTimeout(() => {
      const start = 0;
      const duration = 900;
      const startTime = performance.now();
      function tick(now) {
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const val = Math.round(start + (target - start) * eased);
        el.textContent = `${val}%`;
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }, delay);
  }

  /* ---------------- Skyline generator ---------------- */

  function buildSkyline() {
    const svg = document.getElementById("skylineSvg");
    const NS = "http://www.w3.org/2000/svg";
    const buildingCount = 14;
    const width = 520, baseY = 258;
    let x = -6;

    const heights = [90, 140, 110, 190, 130, 220, 100, 170, 150, 240, 120, 160, 95, 135];
    const widths  = [30, 26, 34, 24, 30, 28, 36, 24, 32, 26, 28, 30, 34, 26];

    heights.forEach((h, i) => {
      const w = widths[i];
      const bx = x;
      const by = baseY - h;
      x += w + 4;

      const rect = document.createElementNS(NS, "rect");
      rect.setAttribute("x", bx);
      rect.setAttribute("y", by);
      rect.setAttribute("width", w);
      rect.setAttribute("height", h);
      rect.setAttribute("fill", "#0e1424");
      rect.setAttribute("stroke", "rgba(255,255,255,0.05)");
      svg.appendChild(rect);

      // windows grid
      const cols = Math.max(2, Math.floor(w / 8));
      const rows = Math.max(3, Math.floor(h / 12));
      const padX = (w - cols * 5) / (cols + 1);
      const padY = 8;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const wx = bx + padX + c * (5 + padX);
          const wy = by + padY + r * ((h - padY * 2) / rows);
          const win = document.createElementNS(NS, "rect");
          win.setAttribute("x", wx);
          win.setAttribute("y", wy);
          win.setAttribute("width", 3.4);
          win.setAttribute("height", 5);
          win.setAttribute("class", "window" + (Math.random() < 0.35 ? " cyan" : ""));
          svg.appendChild(win);
        }
      }
    });

    // ground line
    const ground = document.createElementNS(NS, "rect");
    ground.setAttribute("x", 0);
    ground.setAttribute("y", baseY);
    ground.setAttribute("width", width);
    ground.setAttribute("height", 2);
    ground.setAttribute("fill", "rgba(245,183,0,0.35)");
    svg.appendChild(ground);

    animateWindows();
  }

  function animateWindows() {
    const windows = document.querySelectorAll("#skylineSvg .window");
    windows.forEach((w) => {
      if (Math.random() < 0.55) w.classList.add("lit");
    });
    setInterval(() => {
      const sampleSize = Math.max(1, Math.floor(windows.length * 0.06));
      for (let i = 0; i < sampleSize; i++) {
        const w = windows[Math.floor(Math.random() * windows.length)];
        w.classList.toggle("lit");
      }
    }, 700);
  }

  buildSkyline();

  /* ---------------- Ambient particles (canvas) ---------------- */

  function initParticles() {
    const canvas = document.getElementById("particles");
    const ctx = canvas.getContext("2d");
    let w, h, particles;

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    const COUNT = Math.min(70, Math.floor((window.innerWidth * window.innerHeight) / 22000));
    particles = Array.from({ length: COUNT }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.4 + 0.3,
      vy: Math.random() * 0.15 + 0.03,
      vx: (Math.random() - 0.5) * 0.06,
      alpha: Math.random() * 0.5 + 0.15,
      hue: Math.random() < 0.5 ? "245,183,0" : "53,230,214"
    }));

    function frame() {
      ctx.clearRect(0, 0, w, h);
      particles.forEach((p) => {
        p.y -= p.vy;
        p.x += p.vx;
        if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue},${p.alpha})`;
        ctx.fill();
      });
      requestAnimationFrame(frame);
    }
    frame();
  }

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    initParticles();
  }

})();