/* ShiftMate website behaviour. No dependencies; every page still works without JavaScript. */
(function () {
  "use strict";

  var doc = document.documentElement;
  doc.classList.add("js");

  function onReady(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { /* private mode or storage blocked: fine */ }
    return null;
  }

  /* ---------- Header and mobile menu ---------- */
  function initHeader() {
    var header = document.querySelector("[data-header]");
    var toggle = document.querySelector("[data-nav-toggle]");
    var nav = document.getElementById("site-nav");
    if (header) {
      var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 4); };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    if (!toggle || !nav) return;

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
      document.body.style.overflow = open ? "hidden" : "";
    }
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setOpen(false); toggle.focus(); }
    });
    window.matchMedia("(min-width: 901px)").addEventListener("change", function (e) { if (e.matches) setOpen(false); });
  }

  /* ---------- Gentle reveal on scroll ---------- */
  function initReveal() {
    var items = document.querySelectorAll("[data-reveal]");
    if (!items.length || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); io.unobserve(entry.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) {
      // Anything already on screen stays put, so the first paint never flickers.
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add("reveal");
      io.observe(el);
    });
  }

  /* ---------- Pricing ---------- */
  // Keep in step with the app's billing regions (backend config/billingRegions) and the terms of service.
  var PRICES = {
    GBP: { symbol: "£", basic: 2.79, pro: 4.79, minimum: 9, locale: "en-GB" },
    USD: { symbol: "$", basic: 3.49, pro: 5.99, minimum: 12, locale: "en-US" },
    EUR: { symbol: "€", basic: 3.29, pro: 5.49, minimum: 11, locale: "en-IE" }
  };
  var YEARLY_MONTHS_PAID = 10; // pay for 10 months, get 12

  function money(amount, currency, decimals) {
    var p = PRICES[currency];
    var d = decimals === undefined ? 2 : decimals;
    try {
      return new Intl.NumberFormat(p.locale, { style: "currency", currency: currency, minimumFractionDigits: d, maximumFractionDigits: d }).format(amount);
    } catch (e) {
      return p.symbol + amount.toFixed(d);
    }
  }

  function guessCurrency() {
    var saved = store("sm-currency");
    if (saved && PRICES[saved]) return saved;
    var lang = (navigator.language || "en-GB").toLowerCase();
    if (lang === "en-gb" || lang.indexOf("-gb") > 0) return "GBP";
    if (lang === "en-us" || lang.indexOf("-us") > 0) return "USD";
    if (/^(de|fr|es|it|nl|pt|fi|el|sk|sl|et|lv|lt|mt|ga)\b/.test(lang) || /-(ie|de|fr|es|it|nl|at|be|pt|fi)$/.test(lang)) return "EUR";
    return "GBP";
  }

  function initPricing() {
    var root = document.querySelector("[data-pricing]");
    if (!root) return;
    var state = { currency: guessCurrency(), billing: store("sm-billing") === "yearly" ? "yearly" : "monthly" };

    var calcUsers = root.querySelector("[data-calc-users]");
    var calcPlan = root.querySelectorAll("[data-calc-plan]");

    function perUserMonthly(plan) {
      var base = PRICES[state.currency][plan];
      return state.billing === "yearly" ? (base * YEARLY_MONTHS_PAID) / 12 : base;
    }

    function render() {
      var p = PRICES[state.currency];
      root.querySelectorAll("[data-set-currency]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-set-currency") === state.currency));
      });
      root.querySelectorAll("[data-set-billing]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-set-billing") === state.billing));
      });
      root.querySelectorAll("[data-price]").forEach(function (el) {
        el.textContent = money(perUserMonthly(el.getAttribute("data-price")), state.currency);
      });
      root.querySelectorAll("[data-billing-note]").forEach(function (el) {
        var plan = el.getAttribute("data-billing-note");
        el.textContent = state.billing === "yearly"
          ? "Billed yearly: " + money(p[plan] * YEARLY_MONTHS_PAID, state.currency) + " per active user"
          : "Billed monthly. Minimum " + money(p.minimum, state.currency, 0) + " a month.";
      });
      root.querySelectorAll("[data-minimum]").forEach(function (el) {
        el.textContent = money(p.minimum, state.currency, 0);
      });
      renderCalc();
    }

    function selectedPlan() {
      var plan = "basic";
      calcPlan.forEach(function (r) { if (r.checked) plan = r.value; });
      return plan;
    }

    function renderCalc() {
      if (!calcUsers) return;
      var users = parseInt(calcUsers.value, 10) || 1;
      var plan = selectedPlan();
      var p = PRICES[state.currency];
      var monthlyList = users * p[plan];
      var monthly = Math.max(monthlyList, p.minimum);
      var out = root.querySelector("[data-calc-users-out]");
      if (out) out.textContent = String(users);
      calcUsers.setAttribute("aria-valuetext", users + (users === 1 ? " active user" : " active users"));

      var total = root.querySelector("[data-calc-total]");
      var per = root.querySelector("[data-calc-per]");
      var detail = root.querySelector("[data-calc-detail]");
      var planName = plan === "pro" ? "Pro" : "Basic";
      if (state.billing === "yearly") {
        var yearly = monthly * YEARLY_MONTHS_PAID;
        total.textContent = money(yearly / 12, state.currency);
        per.textContent = "a month on average, billed " + money(yearly, state.currency) + " a year";
        detail.textContent = planName + ", " + users + (users === 1 ? " active user" : " active users") +
          ". You save " + money(monthly * 12 - yearly, state.currency) + " a year compared with monthly billing.";
      } else {
        total.textContent = money(monthly, state.currency);
        per.textContent = "a month, billed monthly";
        detail.textContent = planName + ", " + users + (users === 1 ? " active user" : " active users") + " × " +
          money(p[plan], state.currency) + (monthlyList < p.minimum ? ". The " + money(p.minimum, state.currency, 0) + " monthly minimum applies." : ".");
      }
    }

    root.addEventListener("click", function (e) {
      var c = e.target.closest("[data-set-currency]");
      var b = e.target.closest("[data-set-billing]");
      if (c) { state.currency = c.getAttribute("data-set-currency"); store("sm-currency", state.currency); render(); }
      if (b) { state.billing = b.getAttribute("data-set-billing"); store("sm-billing", state.billing); render(); }
    });
    if (calcUsers) calcUsers.addEventListener("input", renderCalc);
    calcPlan.forEach(function (r) { r.addEventListener("change", renderCalc); });
    root.querySelectorAll("[data-js-only]").forEach(function (el) { el.hidden = false; });
    render();
  }

  /* ---------- Contact form ---------- */
  function initContact() {
    var form = document.querySelector("[data-contact-form]");
    if (!form) return;
    var status = form.querySelector("[data-form-status]");
    var to = form.getAttribute("data-email");
    var endpoint = form.getAttribute("data-endpoint"); // optional: a form service URL that accepts JSON

    function setError(field, message) {
      var input = form.elements[field];
      var error = form.querySelector('[data-error-for="' + field + '"]');
      if (!input) return;
      input.setAttribute("aria-invalid", message ? "true" : "false");
      if (error) error.textContent = message || "";
    }

    function validate() {
      var ok = true;
      var name = form.elements.name.value.trim();
      var email = form.elements.email.value.trim();
      var message = form.elements.message.value.trim();
      setError("name", name ? "" : "Please tell us your name.");
      setError("email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Please enter an email address we can reply to.");
      setError("message", message.length >= 10 ? "" : "Please add a little more detail (at least 10 characters).");
      if (!name) ok = false;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ok = false;
      if (message.length < 10) ok = false;
      return ok;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.elements.website && form.elements.website.value) return; // spam trap
      if (!validate()) {
        var first = form.querySelector('[aria-invalid="true"]');
        if (first) first.focus();
        return;
      }
      var data = {
        name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        business: form.elements.business.value.trim(),
        teamSize: form.elements.teamSize.value,
        topic: form.elements.topic.value,
        message: form.elements.message.value.trim()
      };

      if (endpoint) {
        var button = form.querySelector("button[type=submit]");
        button.disabled = true;
        fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data) })
          .then(function (r) { if (!r.ok) throw new Error(String(r.status)); })
          .then(function () {
            form.reset();
            showStatus("Thanks, " + data.name.split(" ")[0] + ". Your message is on its way and we'll reply to " + data.email + ", usually within one working day.");
          })
          .catch(function () { openMail(data); })
          .then(function () { button.disabled = false; });
      } else {
        openMail(data);
      }
    });

    function openMail(data) {
      var subject = "[ShiftMate] " + data.topic + (data.business ? " – " + data.business : "");
      var body = data.message + "\n\n—\nName: " + data.name + "\nEmail: " + data.email +
        (data.business ? "\nBusiness: " + data.business : "") + (data.teamSize ? "\nTeam size: " + data.teamSize : "");
      window.location.href = "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
      showStatus("Your email app should now open with your message ready to send. If nothing happens, email us at " + to + ".");
    }

    function showStatus(text) {
      status.textContent = text;
      status.hidden = false;
      status.focus();
    }

    ["name", "email", "message"].forEach(function (f) {
      var input = form.elements[f];
      if (input) input.addEventListener("blur", function () { if (input.getAttribute("aria-invalid") === "true") validate(); });
    });
  }

  /* ---------- Topic from the URL (support.html?topic=pricing#contact) ---------- */
  function initTopicFromUrl() {
    var select = document.querySelector("[data-contact-form] select[name=topic]");
    if (!select) return;
    var topic = new URLSearchParams(window.location.search).get("topic");
    var map = { pricing: "Pricing and plans", account: "Help with my account", privacy: "Privacy or data request", demo: "Question about ShiftMate", "early-access": "Early access to ShiftMate", iphone: "iPhone app" };
    if (topic && map[topic]) select.value = map[topic];
  }


  /* =====================================================================
     Depth and motion. All of it is decoration: if anything here fails, the page is unchanged.
     Nothing runs while it's off screen, and none of it runs for people who prefer reduced motion.
     ===================================================================== */
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /* ---------- Animated mesh gradient (a small WebGL shader, like the one on Stripe's site) ---------- */
  var MESH_PALETTES = {
    light: { base: [247, 247, 245], a: [255, 212, 191], b: [207, 238, 228], c: [218, 224, 243], strength: 1.0 },
    dark: { base: [14, 20, 36], a: [224, 89, 42], b: [13, 122, 105], c: [58, 74, 110], strength: 0.5 }
  };
  var MESH_VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}";
  var MESH_FRAG = [
    "precision mediump float;",
    "uniform vec2 uRes;uniform float uT;uniform vec3 uBase,uA,uB,uC;uniform float uS;",
    "float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);",
    " return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),u.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),u.x),u.y);}",
    "float blob(vec2 p,vec2 c,float r){float d=length(p-c);return exp(-d*d/(r*r));}",
    "void main(){",
    " vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;vec2 p=vec2(uv.x*asp,uv.y);float t=uT;",
    " vec2 w=vec2(noise(p*1.6+t*0.06),noise(p*1.6+7.3-t*0.05))-0.5;p+=w*0.55;",
    " vec3 col=uBase;",
    " col=mix(col,uA,uS*blob(p,vec2(asp*(0.80+0.08*sin(t*0.21)),0.74+0.10*cos(t*0.17)),0.46));",
    " col=mix(col,uB,uS*blob(p,vec2(asp*(0.12+0.08*cos(t*0.19)),0.16+0.10*sin(t*0.23)),0.42));",
    " col=mix(col,uC,uS*0.9*blob(p,vec2(asp*(0.52+0.14*sin(t*0.13+1.0)),0.46+0.12*cos(t*0.11)),0.36));",
    " col+=(hash(gl_FragCoord.xy+fract(t))-0.5)*(2.0/255.0);",
    " gl_FragColor=vec4(col,1.0);",
    "}"
  ].join("\n");

  function initMesh() {
    document.querySelectorAll(".page-head").forEach(function (head) {
      if (head.querySelector(".mesh")) return;
      var c = document.createElement("canvas");
      c.className = "mesh";
      c.setAttribute("data-mesh", "light");
      c.setAttribute("aria-hidden", "true");
      head.insertBefore(c, head.firstChild);
    });
    document.querySelectorAll("canvas[data-mesh]").forEach(startMesh);
  }

  function startMesh(canvas) {
    var gl;
    try { gl = canvas.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: "low-power" }); } catch (e) { gl = null; }
    if (!gl) return;
    function shader(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    }
    var vs = shader(gl.VERTEX_SHADER, MESH_VERT), fs = shader(gl.FRAGMENT_SHADER, MESH_FRAG);
    if (!vs || !fs) return;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var pal = MESH_PALETTES[canvas.getAttribute("data-mesh")] || MESH_PALETTES.light;
    function rgb(name, v) { gl.uniform3f(gl.getUniformLocation(prog, name), v[0] / 255, v[1] / 255, v[2] / 255); }
    rgb("uBase", pal.base); rgb("uA", pal.a); rgb("uB", pal.b); rgb("uC", pal.c);
    gl.uniform1f(gl.getUniformLocation(prog, "uS"), pal.strength);
    var uRes = gl.getUniformLocation(prog, "uRes"), uT = gl.getUniformLocation(prog, "uT");

    // The gradient is soft, so drawing it at half resolution looks identical and costs a quarter as much.
    var scale = 0.5;
    function resize() {
      var w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uRes, w, h);
      }
    }
    var seed = Math.random() * 40, start = performance.now(), visible = false, running = false;
    function draw(now) {
      resize();
      gl.uniform1f(uT, seed + (now - start) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function frame(now) {
      if (!visible || document.hidden) { running = false; return; }
      draw(now);
      requestAnimationFrame(frame);
    }
    function kick() { if (!running && visible && !document.hidden && !reducedMotion) { running = true; requestAnimationFrame(frame); } }

    draw(start);
    canvas.classList.add("is-ready");
    if (reducedMotion) {
      if ("ResizeObserver" in window) new ResizeObserver(function () { draw(start); }).observe(canvas);
      return;
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; kick(); }).observe(canvas);
    } else { visible = true; kick(); }
    document.addEventListener("visibilitychange", kick);
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); visible = false; canvas.classList.remove("is-ready"); });
  }

  /* ---------- Hero: the tablet and phone as one 3D scene ---------- */
  function initScene() {
    var scene = document.querySelector("[data-scene]");
    var rig = scene && scene.querySelector("[data-scene-rig]");
    if (!rig || reducedMotion) return;
    var hero = scene.closest(".hero") || document.body;
    var cur = { rx: 20, ry: -30 }; // starts steep and settles, as part of the entrance
    var ptr = { x: 0, y: 0 };
    var visible = true, running = false;

    if (finePointer) {
      hero.addEventListener("pointermove", function (e) {
        var r = hero.getBoundingClientRect();
        ptr.x = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
        ptr.y = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
        kick();
      });
      hero.addEventListener("pointerleave", function () { ptr.x = 0; ptr.y = 0; kick(); });
    }

    function frame() {
      var k = window.innerWidth < 960 ? 0.55 : 1;
      // Flattens towards the viewer as you scroll past, like a screen coming up to meet you.
      var s = clamp(window.scrollY / Math.max(1, hero.offsetHeight * 0.75), 0, 1);
      var tx = (7 - s * 7 - ptr.y * 10) * k;
      var ty = (-13 + s * 11 + ptr.x * 16) * k;
      cur.rx += (tx - cur.rx) * 0.075;
      cur.ry += (ty - cur.ry) * 0.075;
      rig.style.setProperty("--rx", cur.rx.toFixed(2) + "deg");
      rig.style.setProperty("--ry", cur.ry.toFixed(2) + "deg");
      var settled = Math.abs(tx - cur.rx) < 0.02 && Math.abs(ty - cur.ry) < 0.02;
      if (visible && !settled) requestAnimationFrame(frame);
      else running = false;
    }
    function kick() { if (!running && visible) { running = true; requestAnimationFrame(frame); } }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; kick(); }).observe(hero);
    }
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    kick();
  }

  /* ---------- Screenshot panels: tilt towards the pointer, phones rise as they scroll in ---------- */
  function initTilt() {
    var panels = Array.prototype.slice.call(document.querySelectorAll("[data-tilt]"));
    if (!panels.length || reducedMotion) return;

    if (finePointer) {
      panels.forEach(function (el) {
        el.addEventListener("pointermove", function (e) {
          var r = el.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          el.classList.add("is-tilting");
          el.style.setProperty("--ty", ((x - 0.5) * 9).toFixed(2) + "deg");
          el.style.setProperty("--tx", ((0.5 - y) * 7).toFixed(2) + "deg");
          el.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
          el.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
        });
        el.addEventListener("pointerleave", function () {
          el.classList.remove("is-tilting");
          el.style.setProperty("--tx", "0deg");
          el.style.setProperty("--ty", "0deg");
        });
      });
    }

    var onScreen = [];
    var queued = false;
    function update() {
      queued = false;
      var vh = window.innerHeight;
      onScreen.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var offset = clamp((r.top + r.height / 2 - vh / 2) / vh, 0, 1);
        el.style.setProperty("--py", (offset * 64).toFixed(1) + "px");
      });
    }
    function queue() { if (!queued && onScreen.length) { queued = true; requestAnimationFrame(update); } }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var i = onScreen.indexOf(en.target);
          if (en.isIntersecting && i < 0) onScreen.push(en.target);
          if (!en.isIntersecting && i >= 0) onScreen.splice(i, 1);
        });
        queue();
      });
      panels.forEach(function (el) { io.observe(el); });
      window.addEventListener("scroll", queue, { passive: true });
      window.addEventListener("resize", queue);
    }
  }

  /* ---------- Cursor spotlight on cards ---------- */
  function initSpotlight() {
    if (!finePointer) return;
    var SELECTOR = ".split__card, .quote, .help-card, .tile, .plan, .option";
    var last = null;
    document.addEventListener("pointermove", function (e) {
      var el = e.target.closest ? e.target.closest(SELECTOR) : null;
      if (last && last !== el) { last.style.removeProperty("--mx"); last.style.removeProperty("--my"); }
      last = el;
      if (!el) return;
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (e.clientX - r.left).toFixed(0) + "px");
      el.style.setProperty("--my", (e.clientY - r.top).toFixed(0) + "px");
    }, { passive: true });
  }

  /* ---------- Main buttons lean slightly towards the pointer ---------- */
  function initMagnetic() {
    if (!finePointer || reducedMotion) return;
    document.querySelectorAll(".hero__actions .btn, .cta__actions .btn").forEach(function (btn) {
      btn.addEventListener("pointermove", function (e) {
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        btn.style.transform = "translate(" + (dx * 4).toFixed(1) + "px," + (dy * 3).toFixed(1) + "px)";
      });
      btn.addEventListener("pointerleave", function () { btn.style.transform = ""; });
    });
  }

  onReady(function () {
    initHeader();
    initReveal();
    initPricing();
    initContact();
    initTopicFromUrl();
    document.querySelectorAll("[data-print]").forEach(function (b) { b.addEventListener("click", function () { window.print(); }); });
    try { initMesh(); } catch (e) { /* decoration only */ }
    try { initScene(); initTilt(); initSpotlight(); initMagnetic(); } catch (e) { /* decoration only */ }
  });
})();
