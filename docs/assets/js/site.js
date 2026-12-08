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
    var map = { pricing: "Pricing and plans", account: "Help with my account", privacy: "Privacy or data request", demo: "Question about ShiftMate" };
    if (topic && map[topic]) select.value = map[topic];
  }

  onReady(function () {
    initHeader();
    initReveal();
    initPricing();
    initContact();
    initTopicFromUrl();
  });
})();
