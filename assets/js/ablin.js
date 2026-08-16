/* ==========================================================================
   ABLIN New Technologies — behaviour
   Progressive enhancement: every feature here is additive. With JS disabled
   the nav links still work, the full catalog is visible, and the form falls
   back to native browser validation.
   ========================================================================== */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Set true only once initMotion() has actually run. Anything that hides an
  // element before animating it back in MUST check this first — if motion never
  // initialises (reduced-motion, GSAP failed to load, or the tab was in the
  // background so requestAnimationFrame never fired), a tween would set
  // opacity:0 and never advance, leaving the content permanently invisible.
  var motionReady = false;

  /* ---------- current year ---------------------------------------------- */

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- mobile nav ------------------------------------------------- */

  var toggle = document.getElementById("navToggle");
  var links = document.getElementById("navLinks");
  var navCta = document.getElementById("navCta");

  if (toggle && links) {
    var setNav = function (open) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      links.classList.toggle("is-open", open);
      if (navCta) navCta.classList.toggle("is-open", false);
    };

    toggle.addEventListener("click", function () {
      setNav(toggle.getAttribute("aria-expanded") !== "true");
    });

    // Escape closes, and focus returns to the trigger
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setNav(false);
        toggle.focus();
      }
    });

    // close when a link is chosen
    links.addEventListener("click", function (e) {
      if (e.target.closest("a")) setNav(false);
    });

    // reset when resizing up into the desktop layout
    window.addEventListener("resize", function () {
      if (window.innerWidth > 960) setNav(false);
    });
  }

  /* ---------- sticky header state --------------------------------------- */

  var header = document.getElementById("siteHeader");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- machinery catalog filter ---------------------------------- */

  var filterBar = document.getElementById("filters");
  var catalog = document.getElementById("catalog");

  if (filterBar && catalog) {
    var items = Array.prototype.slice.call(catalog.querySelectorAll("[data-cat]"));
    var empty = document.getElementById("noResults");
    var liveCount = document.getElementById("resultCount");

    var apply = function (cat) {
      var shown = 0;

      items.forEach(function (item) {
        var match = cat === "all" || item.getAttribute("data-cat") === cat;
        item.hidden = !match;
        if (match) shown++;
      });

      if (empty) empty.hidden = shown !== 0;
      if (liveCount) {
        liveCount.textContent =
          shown + (shown === 1 ? " machine shown" : " machines shown");
      }

      // re-stagger the newly visible tiles (only when motion is actually live —
      // otherwise the tiles are left plainly visible, which is the correct
      // fallback for a filter that must work regardless)
      if (motionReady && shown > 0) {
        window.gsap.fromTo(
          items.filter(function (i) { return !i.hidden; }),
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.32,
            stagger: { each: 0.03, from: "start", grid: "auto" },
            ease: "power2.out",
            overwrite: true
          }
        );
      }
    };

    filterBar.addEventListener("click", function (e) {
      var btn = e.target.closest(".filter-btn");
      if (!btn) return;

      filterBar.querySelectorAll(".filter-btn").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });

      apply(btn.getAttribute("data-filter"));
    });
  }

  /* ---------- enquiry form ---------------------------------------------- */

  var form = document.getElementById("enquiryForm");

  if (form) {
    var status = document.getElementById("formStatus");

    var showError = function (field, message) {
      var wrap = field.closest(".field");
      if (!wrap) return;
      var slot = wrap.querySelector(".error-text");
      wrap.classList.add("has-error");
      field.setAttribute("aria-invalid", "true");
      if (slot) slot.textContent = message;
    };

    var clearError = function (field) {
      var wrap = field.closest(".field");
      if (!wrap) return;
      wrap.classList.remove("has-error");
      field.removeAttribute("aria-invalid");
    };

    // validate on blur, clear as the user corrects
    form.querySelectorAll("input, select, textarea").forEach(function (field) {
      field.addEventListener("blur", function () {
        if (field.value.trim() && field.checkValidity()) clearError(field);
      });
      field.addEventListener("input", function () {
        if (field.checkValidity()) clearError(field);
      });
    });

    var statusText = document.getElementById("formStatusText");
    var submitBtn = document.getElementById("enquirySubmit");
    var subjectField = document.getElementById("formSubject");
    var btnLabel = submitBtn ? submitBtn.querySelector(".btn-label") : null;

    var setStatus = function (kind, html) {
      if (!status) return;
      status.classList.remove("form-status--ok", "form-status--error");
      status.classList.add("is-visible", "form-status--" + kind);
      if (statusText) statusText.innerHTML = html;
      status.focus();
    };

    var setBusy = function (busy) {
      if (!submitBtn) return;
      submitBtn.disabled = busy;
      submitBtn.setAttribute("aria-busy", String(busy));
      if (btnLabel) btnLabel.textContent = busy ? "Sending…" : "Send enquiry";
    };

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var firstBad = null;

      form.querySelectorAll("input, select, textarea").forEach(function (field) {
        clearError(field);

        if (!field.checkValidity()) {
          var msg = field.validity.valueMissing
            ? "This field is required."
            : field.type === "email"
              ? "Enter a valid email address, e.g. name@company.com"
              : "Please check this value.";
          showError(field, msg);
          if (!firstBad) firstBad = field;
        }
      });

      if (firstBad) {
        firstBad.focus();
        return;
      }

      var data = new FormData(form);

      // Give the notification email a subject that identifies the sender at a
      // glance, rather than every enquiry arriving with the same title.
      if (subjectField && data.get("company")) {
        subjectField.value = "Bonding enquiry — " + data.get("company");
        data.set("_subject", subjectField.value);
      }

      setBusy(true);

      fetch(form.action, {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" }
      })
        .then(function (res) {
          if (res.ok) {
            form.reset();
            setStatus(
              "ok",
              "Thank you — your enquiry has been sent. We usually reply within one working day."
            );
          } else {
            return res.json().then(
              function (body) {
                var detail =
                  body && body.errors && body.errors.length
                    ? body.errors.map(function (x) { return x.message; }).join(", ")
                    : "";
                throw new Error(detail || "Server rejected the submission");
              },
              function () {
                throw new Error("Server rejected the submission");
              }
            );
          }
        })
        .catch(function () {
          // Never strand the enquiry: offer the direct routes instead.
          setStatus(
            "error",
            "Sorry — the message could not be sent just now. Please email " +
              '<a href="mailto:able_technologies@yahoo.com">able_technologies@yahoo.com</a> ' +
              'or <a href="https://wa.me/94770724067" target="_blank" rel="noopener">message us on WhatsApp</a>.'
          );
        })
        .then(function () {
          setBusy(false);
        });
    });
  }

  /* ---------- hero video ------------------------------------------------ */

  var heroVideo = document.getElementById("heroVideo");
  var heroToggle = document.getElementById("heroVideoToggle");

  if (heroVideo && heroToggle) {
    // This file is large and many of our visitors are on metered mobile data in
    // Bangladesh, so autoplay is a privilege, not a default. When it is denied
    // the poster still shows and the button becomes the primary affordance.
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
    var slowLink = /^(slow-2g|2g|3g)$/.test(conn.effectiveType || "");
    var mayAutoplay = !reduceMotion && conn.saveData !== true && !slowLink;

    // Whether playback is currently wanted. Starts true only if we are allowed
    // to autoplay; the toggle flips it either way.
    var wantsPlay = mayAutoplay;
    var inView = false;

    var syncButton = function () {
      var playing = !heroVideo.paused && !heroVideo.ended;
      heroToggle.classList.toggle("is-playing", playing);
      heroToggle.setAttribute("aria-label", playing ? "Pause video" : "Play video");
      // once it has played at least once, shrink back to the corner control
      if (playing) heroToggle.classList.remove("is-prominent");
    };

    var tryPlay = function () {
      var p = heroVideo.play();
      if (p && typeof p.catch === "function") {
        // Autoplay can still be refused (battery saver, browser policy).
        // Surface the button rather than leaving a frozen-looking poster.
        p.catch(function () {
          heroToggle.classList.add("is-prominent");
          syncButton();
        });
      }
    };

    heroVideo.addEventListener("play", syncButton);
    heroVideo.addEventListener("pause", syncButton);

    heroToggle.addEventListener("click", function () {
      wantsPlay = heroVideo.paused;
      if (wantsPlay) {
        tryPlay();
      } else {
        heroVideo.pause();
      }
    });

    if (!mayAutoplay) {
      heroToggle.classList.add("is-prominent");
    }

    // The observer is attached regardless of whether autoplay is permitted: it
    // must still PAUSE an off-screen video that the visitor started by hand.
    // Only the auto-START is gated on mayAutoplay, via wantsPlay's initial value.
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            inView = entry.isIntersecting;
            if (!inView) {
              heroVideo.pause();
            } else if (wantsPlay) {
              tryPlay();
            }
          });
        },
        { threshold: 0.4 }
      ).observe(heroVideo);
    } else if (mayAutoplay) {
      tryPlay();
    }

    // never keep decoding in a background tab
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        heroVideo.pause();
      } else if (inView && wantsPlay) {
        tryPlay();
      }
    });

    syncButton();
  }

  /* ---------- motion (GSAP) --------------------------------------------- */

  // Guard: if GSAP fails to load from the CDN, .reveal elements stay visible
  // because the opacity:0 rule is scoped to html.gsap-ready.
  var initMotion = function () {
    if (reduceMotion || !window.gsap) return;

    var gsap = window.gsap;
    if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);

    document.documentElement.classList.add("gsap-ready");
    motionReady = true;

    // NOTE: these use gsap.set() for the hidden state and gsap.to() to play it.
    // gsap.fromTo() with a ScrollTrigger re-applies its "from" values on every
    // refresh (immediateRender), which can leave elements stranded at opacity 0
    // if a refresh lands after the trigger has already fired. set + to does not.

    // Scroll Reveal — Standard tier: 400-600ms, power2.out
    gsap.utils.toArray(".reveal").forEach(function (el) {
      gsap.set(el, { opacity: 0, y: 24 });
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.5,
        ease: "power2.out",
        scrollTrigger: {
          trigger: el,
          start: "top 85%",
          toggleActions: "play none none none"
        }
      });
    });

    // Stagger List — bento / card grids, grid:'auto' for a natural wave
    ["#supplyBento", "#segmentGrid", "#stepGrid", "#marketGrid", "#serviceGrid", "#officeGrid"].forEach(
      function (sel) {
        var grid = document.querySelector(sel);
        if (!grid) return;
        var tiles = grid.querySelectorAll(".grid-item");
        if (!tiles.length) return;

        gsap.set(tiles, { opacity: 0, scale: 0.96, y: 16 });
        gsap.to(tiles, {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.42,
          ease: "power2.out",
          stagger: { each: 0.06, from: "start", grid: "auto" },
          scrollTrigger: {
            trigger: grid,
            start: "top 85%",
            toggleActions: "play none none none"
          }
        });
      }
    );

    // Catalog tiles: cap the stagger so late items never feel laggy
    var catGrid = document.getElementById("catalog");
    if (catGrid) {
      var products = catGrid.querySelectorAll(".product");
      gsap.set(products, { opacity: 0, y: 18 });
      gsap.to(products, {
        opacity: 1,
        y: 0,
        duration: 0.4,
        ease: "power2.out",
        stagger: { each: 0.025, from: "start", grid: "auto" },
        scrollTrigger: {
          trigger: catGrid,
          start: "top 88%",
          toggleActions: "play none none none"
        }
      });
    }

    // Hover Micro-interaction — quickTo avoids GC churn across many cards
    gsap.utils.toArray(".card, .product, .step, .market").forEach(function (el) {
      var lift = gsap.quickTo(el, "y", { duration: 0.25, ease: "power2.out" });
      el.addEventListener("mouseenter", function () { lift(-4); });
      el.addEventListener("mouseleave", function () { lift(0); });
    });

    // Stat counters
    gsap.utils.toArray("[data-count]").forEach(function (el) {
      var target = parseFloat(el.getAttribute("data-count"));
      var suffix = el.getAttribute("data-suffix") || "";
      var obj = { v: 0 };

      gsap.to(obj, {
        v: target,
        duration: 1.1,
        ease: "power2.out",
        scrollTrigger: { trigger: el, start: "top 90%", once: true },
        onUpdate: function () {
          el.innerHTML =
            Math.round(obj.v) + (suffix ? '<span class="unit">' + suffix + "</span>" : "");
        }
      });
    });

    // Webfont swap and late-loading images change element offsets, which would
    // otherwise leave every trigger measuring stale positions.
    if (window.ScrollTrigger) {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
          window.ScrollTrigger.refresh();
        });
      }
      window.addEventListener("resize", function () {
        window.ScrollTrigger.refresh();
      });
    }
  };

  // A backgrounded tab gets no requestAnimationFrame, so GSAP's ticker never
  // advances. Hiding elements first and animating them in would leave the page
  // blank until the tab is focused — so defer setup until the tab is visible.
  window.addEventListener("load", function () {
    if (!document.hidden) {
      initMotion();
      return;
    }
    var onVisible = function () {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", onVisible);
      initMotion();
    };
    document.addEventListener("visibilitychange", onVisible);
  });
})();
