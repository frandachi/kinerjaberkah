/* ==========================================================================
   Kinerja Berkah — Motion & Interaction Engine
   Version : 2026-12-30a
   Features: shared-element title + dialog morph, spring easing, stagger enter,
             FLIP layout animation, rolling numbers, exit animation ghost,
             mobile thumb-zone dock, ripple micro-interaction.
   Notes   : vanilla JS, no dependencies, defensive, respects reduced-motion.
   ========================================================================== */
(function () {
  "use strict";

  if (window.__kbMotionLoaded) return;
  window.__kbMotionLoaded = true;

  var SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
  var SPRING_SOFT = "cubic-bezier(0.22, 1.28, 0.36, 1)";
  var EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
  var EASE_EXIT = "cubic-bezier(0.4, 0, 1, 1)";

  function prefersReduced() {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      return false;
    }
  }

  function canAnimate() {
    return !prefersReduced() && typeof Element !== "undefined" && typeof Element.prototype.animate === "function";
  }

  function toArray(list) {
    return list ? Array.prototype.slice.call(list) : [];
  }

  function raf(fn) {
    return (window.requestAnimationFrame || function (cb) { return setTimeout(cb, 16); })(fn);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function inViewport(rect, pad) {
    pad = pad || 0;
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    var vw = window.innerWidth || document.documentElement.clientWidth || 0;
    return rect.bottom > -pad && rect.top < vh + pad && rect.right > -pad && rect.left < vw + pad;
  }

  function isGhost(el) {
    return !!(el && el.closest && el.closest("[data-kb-ghost]"));
  }

  /* ======================================================================
     1. MOBILE THUMB-ZONE DOCK (bottom nav in thumb reach)
     ====================================================================== */
  var dockState = null;

  function imgIcon(name) {
    var paths = {
      home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z"/>',
      chart: '<path d="M3 3v18h18"/><path d="M8 17v-5"/><path d="M13 17V8"/><path d="M18 17v-8"/>',
      master: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
      bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
      book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
      help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.2-3 4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
      menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>'
    };
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (paths[name] || paths.chart) +
      "</svg>"
    );
  }

  function normPath(href) {
    try {
      var u = new URL(href, window.location.origin);
      return u.pathname.replace(/\/+$/, "") || "/";
    } catch (e) {
      return "";
    }
  }

  function updateDockActive() {
    if (!dockState) return;
    var path = normPath(window.location.pathname);
    toArray(dockState.dock.querySelectorAll(".kb-dock-btn[data-href]")).forEach(function (btn) {
      var h = btn.getAttribute("data-href");
      var active = h && (path === h || (h !== "/kinerjaberkah" && path.indexOf(h + "/") === 0));
      btn.classList.toggle("is-active", !!active);
      if (active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
  }

  function teardownDock() {
    if (!dockState) return;
    try { if (dockState.dock && dockState.dock.parentNode) dockState.dock.parentNode.removeChild(dockState.dock); } catch (e) {}
    try { if (dockState.backdrop && dockState.backdrop.parentNode) dockState.backdrop.parentNode.removeChild(dockState.backdrop); } catch (e) {}
    document.body.classList.remove("kb-has-dock");
    document.body.classList.remove("kb-menu-open");
    dockState = null;
  }

  function initDock() {
    var pathNow = normPath(window.location.pathname);
    if (/\/login$/.test(pathNow)) {
      teardownDock();
      return;
    }
    var aside = document.querySelector("aside");
    if (!aside || !aside.isConnected) {
      teardownDock();
      return;
    }
    if (dockState && dockState.aside === aside && dockState.dock.isConnected) {
      updateDockActive();
      return;
    }
    if (dockState) teardownDock();

    var links = toArray(aside.querySelectorAll("a[href]"));
    if (!links.length) return;

    function findLink(pred) {
      for (var i = 0; i < links.length; i++) {
        if (pred(links[i])) return links[i];
      }
      return null;
    }
    function byPath(re) {
      return findLink(function (a) {
        return re.test(normPath(a.getAttribute("href")));
      });
    }
    function byText(re) {
      return findLink(function (a) {
        return re.test((a.textContent || "").toLowerCase());
      });
    }

    var dash = byPath(/\/kinerjaberkah$/) || byPath(/\/dashboard$/) || byText(/dashboard|beranda|home/);
    var kpi =
      byPath(/kpi-individu/) ||
      byText(/kpi individu/) ||
      byPath(/kpi-unit/) ||
      byText(/scorecard|kpi unit/);
    var master = byPath(/kpi-management/) || byText(/master kpi/);
    var laporan = byPath(/\/laporan$/) || byText(/laporan/);
    var notif = byPath(/\/notifikasi$/) || byText(/notifikasi/);
    var panduan = byPath(/\/panduan$/) || byText(/panduan/);
    var faq = byPath(/\/faq$/) || byText(/faq/);

    var chosen = [];
    function add(anchor, key, label, icon) {
      if (!anchor) return;
      var href = normPath(anchor.getAttribute("href"));
      if (!href) return;
      for (var i = 0; i < chosen.length; i++) {
        if (chosen[i].href === href) return;
      }
      chosen.push({ key: key, label: label, icon: icon, href: href });
    }
    add(dash, "home", "Home", "home");
    add(kpi, "kpi", "KPI", "chart");
    add(master, "master", "Master", "master");
    add(laporan, "laporan", "Laporan", "chart");
    add(notif, "notif", "Notif", "bell");
    add(panduan, "panduan", "Panduan", "book");
    add(faq, "faq", "FAQ", "help");

    var items = chosen.slice(0, 4);
    if (!items.length) {
      links.slice(0, 3).forEach(function (a, i) {
        var href = normPath(a.getAttribute("href"));
        if (!href) return;
        items.push({
          key: "link" + i,
          label: (a.textContent || "Menu").trim().slice(0, 9),
          icon: i === 0 ? "home" : "chart",
          href: href
        });
      });
    }
    if (!items.length) return;

    var dock = document.createElement("nav");
    dock.className = "kb-thumb-dock";
    dock.setAttribute("aria-label", "Navigasi cepat");
    dock.style.setProperty("--kb-dock-count", String(items.length + 1));

    var backdrop = document.createElement("div");
    backdrop.className = "kb-menu-backdrop";
    backdrop.setAttribute("aria-hidden", "true");

    function closeMenu() {
      document.body.classList.remove("kb-menu-open");
      var menuBtn = dock.querySelector('[data-kb-dock="menu"]');
      if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
    }

    function openMenu() {
      document.body.classList.add("kb-menu-open");
      var menuBtn = dock.querySelector('[data-kb-dock="menu"]');
      if (menuBtn) menuBtn.setAttribute("aria-expanded", "true");
    }

    function go(href) {
      var anchor = toArray(aside.querySelectorAll("a[href]")).find(function (a) {
        return normPath(a.getAttribute("href")) === href;
      });
      if (anchor) {
        anchor.click();
      } else {
        window.location.href = href;
      }
    }

    items.forEach(function (it) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kb-dock-btn";
      btn.setAttribute("data-kb-dock", it.key);
      btn.setAttribute("data-href", it.href);
      btn.innerHTML = imgIcon(it.icon) + "<span>" + it.label + "</span>";
      btn.addEventListener("click", function () {
        closeMenu();
        go(it.href);
      });
      dock.appendChild(btn);
    });

    var menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "kb-dock-btn";
    menuBtn.setAttribute("data-kb-dock", "menu");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Buka menu");
    menuBtn.innerHTML = imgIcon("menu") + "<span>Menu</span>";
    menuBtn.addEventListener("click", function () {
      if (document.body.classList.contains("kb-menu-open")) closeMenu();
      else openMenu();
    });
    dock.appendChild(menuBtn);

    dockState = { aside: aside, dock: dock, backdrop: backdrop, closeMenu: closeMenu, openMenu: openMenu };

    document.body.appendChild(backdrop);
    document.body.appendChild(dock);
    document.body.classList.add("kb-has-dock");

    backdrop.addEventListener("click", closeMenu);
    aside.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("a[href]")) closeMenu();
    });

    updateDockActive();
  }

  /* ======================================================================
     2. RIPPLE / PRESS MICRO-INTERACTION
     ====================================================================== */
  function initRipple() {
    document.addEventListener(
      "pointerdown",
      function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        var host = e.target && e.target.closest ? e.target.closest("button, [role='button']") : null;
        if (!host || host.disabled || host.getAttribute("aria-disabled") === "true") return;
        if (host.closest("[data-no-ripple], [data-kb-ghost]")) return;
        if (prefersReduced()) return;
        var rect = host.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8) return;
        var cs = window.getComputedStyle(host);
        if (cs.position === "static") host.style.position = "relative";
        if (cs.overflow === "visible") host.classList.add("kb-ripple-host");
        var ink = document.createElement("span");
        ink.className = "kb-ink";
        ink.style.left = (e.clientX - rect.left) + "px";
        ink.style.top = (e.clientY - rect.top) + "px";
        ink.style.color = cs.color || "currentColor";
        host.appendChild(ink);
        setTimeout(function () {
          if (ink.parentNode) ink.parentNode.removeChild(ink);
          if (host && !host.querySelector(".kb-ink")) host.classList.remove("kb-ripple-host");
        }, 560);
      },
      { passive: true, capture: true }
    );
  }

  /* ======================================================================
     3. SHARED-ELEMENT TITLE TRANSITION (page header FLIP)
     ====================================================================== */
  var lastTitle = null;

  function titleStyle(el) {
    var cs = window.getComputedStyle(el);
    return {
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      lineHeight: cs.lineHeight,
      letterSpacing: cs.letterSpacing,
      color: cs.color,
      fontFamily: cs.fontFamily
    };
  }

  function captureTitle() {
    var h1 = document.querySelector("main h1");
    if (!h1) {
      lastTitle = null;
      return;
    }
    var rect = h1.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    try {
      if (CSS && CSS.supports && CSS.supports("view-transition-name", "kb-page-title")) {
        h1.style.viewTransitionName = "kb-page-title";
      }
    } catch (e) {}
    lastTitle = {
      el: h1,
      text: (h1.textContent || "").trim(),
      rect: rect,
      style: titleStyle(h1)
    };
  }

  function maybeSharedTitle() {
    var h1 = document.querySelector("main h1");
    if (!h1) return;
    var rect = h1.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    var text = (h1.textContent || "").trim();
    var prev = lastTitle;

    if (prev && prev.el !== h1 && !isGhost(h1)) {
      try {
        if (prev.el && prev.el.style) prev.el.style.viewTransitionName = "";
      } catch (e) {}
      if (canAnimate() && prev.rect && prev.text !== text) {
        var ghost = document.createElement("span");
        ghost.className = "kb-title-ghost";
        ghost.textContent = text;
        ghost.setAttribute("data-kb-ghost", "1");
        ghost.setAttribute("aria-hidden", "true");
        ghost.style.left = prev.rect.left + "px";
        ghost.style.top = prev.rect.top + "px";
        ghost.style.fontSize = prev.style.fontSize;
        ghost.style.fontWeight = prev.style.fontWeight;
        ghost.style.lineHeight = prev.style.lineHeight;
        ghost.style.letterSpacing = prev.style.letterSpacing;
        ghost.style.color = prev.style.color;
        ghost.style.fontFamily = prev.style.fontFamily;
        document.body.appendChild(ghost);

        var dx = rect.left - prev.rect.left;
        var dy = rect.top - prev.rect.top;
        var dur = 460;
        var anim = ghost.animate(
          [
            { translate: "0px 0px", opacity: 1 },
            { translate: dx + "px " + dy + "px", opacity: 1, offset: 0.72 },
            { translate: dx + "px " + dy + "px", opacity: 0 }
          ],
          { duration: dur, easing: SPRING_SOFT, fill: "both" }
        );
        function killGhost() {
          if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
        }
        anim.finished.then(killGhost).catch(killGhost);
        setTimeout(killGhost, dur + 120);

        try {
          h1.animate(
            [
              { opacity: 0, translate: "0px 8px" },
              { opacity: 1, translate: "0px 0px" }
            ],
            { duration: 320, delay: 90, easing: EASE_OUT, fill: "both" }
          );
        } catch (e) {}
      }
      captureTitle();
    } else if (!prev) {
      captureTitle();
    } else if (prev.el === h1) {
      // Same page title updated text (e.g., dynamic name) — refresh stored state.
      if (prev.text !== text) captureTitle();
    }
  }

  /* ======================================================================
     4. DIALOG SHARED-ELEMENT MORPH (trigger -> dialog)
     ====================================================================== */
  var lastTrigger = null;
  var seenDialogs = new WeakSet();

  function recordTrigger(e) {
    if (!e.target || !e.target.closest) return;
    var t = e.target.closest("button, a, [role='button'], [role='tab']");
    if (!t || isGhost(t)) return;
    var r = t.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    lastTrigger = { rect: r, ts: Date.now() };
  }

  function animateDialogMorph(dialog) {
    if (!dialog || seenDialogs.has(dialog)) return;
    seenDialogs.add(dialog);
    if (!canAnimate()) return;
    if (window.innerWidth <= 640) return; // mobile uses bottom-sheet CSS animation
    if (!lastTrigger || Date.now() - lastTrigger.ts > 1400) return;

    raf(function () {
      raf(function () {
        if (!dialog.isConnected) return;
        var rect = dialog.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 20) return;
        var tr = lastTrigger.rect;
        if (!inViewport(tr, 120)) return;
        var dx = tr.left + tr.width / 2 - (rect.left + rect.width / 2);
        var dy = tr.top + tr.height / 2 - (rect.top + rect.height / 2);
        var sx = clamp(tr.width / rect.width, 0.12, 0.94);
        var sy = clamp(tr.height / rect.height, 0.12, 0.94);
        try {
          dialog.animate(
            [
              { translate: dx + "px " + dy + "px", scale: sx + " " + sy, opacity: 0.35 },
              { translate: "0px 0px", scale: "1 1", opacity: 1 }
            ],
            { duration: 520, easing: SPRING_SOFT, fill: "none" }
          );
        } catch (e) {}
        lastTrigger = null;
      });
    });
  }

  /* ======================================================================
     5. EXIT ANIMATION (ghost clone on node removal)
     ====================================================================== */
  var EXIT_SELECTOR = '[role="dialog"], [role="alertdialog"], [data-sonner-toast], [role="menu"], [role="listbox"], [role="tooltip"], .kb-exit';

  function installExitAnimation() {
    if (typeof Node === "undefined" || !Node.prototype || !Node.prototype.removeChild) return;
    var origRemoveChild = Node.prototype.removeChild;
    if (origRemoveChild.__kbExitWrapped) return;

    var wrapped = function (child) {
      try {
        if (
          child &&
          child.nodeType === 1 &&
          !child.getAttribute("data-kb-ghost") &&
          !isGhost(child) &&
          child.matches &&
          child.matches(EXIT_SELECTOR) &&
          canAnimate()
        ) {
          var rect = child.getBoundingClientRect();
          if (rect.width > 12 && rect.height > 12 && inViewport(rect, 80)) {
            var ghost = child.cloneNode(true);
            ghost.setAttribute("data-kb-ghost", "1");
            ghost.setAttribute("aria-hidden", "true");
            toArray(ghost.querySelectorAll("[id]")).forEach(function (n) { n.removeAttribute("id"); });
            ghost.removeAttribute("id");
            ghost.removeAttribute("role");
            ghost.style.setProperty("position", "fixed", "important");
            ghost.style.setProperty("left", rect.left + "px", "important");
            ghost.style.setProperty("top", rect.top + "px", "important");
            ghost.style.setProperty("width", rect.width + "px", "important");
            ghost.style.setProperty("height", rect.height + "px", "important");
            ghost.style.setProperty("margin", "0", "important");
            ghost.style.transform = "none";
            ghost.style.translate = "0 0";
            ghost.style.scale = "1";
            ghost.style.setProperty("z-index", "2147483000", "important");
            ghost.style.setProperty("pointer-events", "none", "important");
            ghost.style.setProperty("max-height", "none", "important");
            ghost.style.setProperty("overflow", "hidden", "important");
            document.body.appendChild(ghost);
            var dur = 210;
            try {
              var anim = ghost.animate(
                [
                  { opacity: 1, translate: "0px 0px", scale: "1" },
                  { opacity: 0, translate: "0px 10px", scale: "0.97" }
                ],
                { duration: dur, easing: EASE_EXIT, fill: "both" }
              );
              anim.finished.then(function () {
                try { origRemoveChild.call(ghost.parentNode || document.body, ghost); } catch (e) {}
              }).catch(function () {
                try { origRemoveChild.call(ghost.parentNode || document.body, ghost); } catch (e) {}
              });
            } catch (e) {
              try { origRemoveChild.call(ghost.parentNode || document.body, ghost); } catch (e2) {}
            }
            setTimeout(function () {
              try {
                if (ghost && ghost.parentNode) origRemoveChild.call(ghost.parentNode, ghost);
              } catch (e) {}
            }, dur + 140);
          }
        }
      } catch (e) {}
      return origRemoveChild.call(this, child);
    };
    wrapped.__kbExitWrapped = true;
    Node.prototype.removeChild = wrapped;
  }

  /* ======================================================================
     6. STAGGER ENTER
     ====================================================================== */
  var staggerSeen = new WeakSet();
  var staggerQueue = [];
  var staggerRaf = 0;

  var STAGGER_CONTAINERS = "main .grid, main .space-y-6, main .space-y-8, [role='dialog'] .grid";

  function queueStaggerFor(el) {
    if (prefersReduced()) return;
    if (!el || el.nodeType !== 1 || isGhost(el)) return;
    if (el.closest && el.closest("aside, header, nav, table")) return;
    if (el.matches && el.matches(".grid, .space-y-6, .space-y-8")) staggerQueue.push(el);
    var inner = el.querySelectorAll ? el.querySelectorAll(STAGGER_CONTAINERS) : [];
    for (var i = 0; i < inner.length && i < 14; i++) staggerQueue.push(inner[i]);
    var closest = el.closest ? el.closest(STAGGER_CONTAINERS) : null;
    if (closest) staggerQueue.push(closest);
    if (staggerQueue.length && !staggerRaf) staggerRaf = raf(flushStagger);
  }

  function markStagger(container) {
    if (!container || !container.children) return;
    if (container.closest && container.closest("table, aside, header, [data-kb-ghost]")) return;
    var kids = toArray(container.children);
    if (kids.length < 2 || kids.length > 20) return;
    var idx = 0;
    for (var i = 0; i < kids.length && idx < 10; i++) {
      var k = kids[i];
      if (!k || k.nodeType !== 1 || staggerSeen.has(k)) continue;
      var tag = (k.tagName || "").toLowerCase();
      if (tag === "script" || tag === "style" || tag === "template" || tag === "br") continue;
      var cs = window.getComputedStyle(k);
      if (cs.display === "none" || cs.position === "fixed") continue;
      if (cs.animationName && cs.animationName !== "none") continue; // respect existing animation
      staggerSeen.add(k);
      k.style.setProperty("--kb-i", String(idx));
      k.classList.add("kb-stagger-item");
      setTimeout((function (node) {
        return function () { node.classList.remove("kb-stagger-item"); };
      })(k), 900 + idx * 50);
      idx += 1;
    }
  }

  function flushStagger() {
    staggerRaf = 0;
    var seen = new Set();
    var list = staggerQueue.slice(0, 30);
    staggerQueue.length = 0;
    list.forEach(function (c) {
      if (!c || seen.has(c)) return;
      seen.add(c);
      markStagger(c);
    });
  }

  /* ======================================================================
     7. LAYOUT ANIMATION (FLIP on reorder / filter / tab changes)
     ====================================================================== */
  var flipRects = new Map();
  var flipCaptureTs = 0;
  var flipRaf = 0;
  var flipAnimating = new WeakSet();

  var FLIP_SELECTOR = "main .grid > *, main [role='listitem'], main tbody tr";

  function captureFlipRects() {
    if (!canAnimate()) return;
    flipRects.clear();
    var els = toArray(document.querySelectorAll(FLIP_SELECTOR));
    var limit = Math.min(els.length, 160);
    for (var i = 0; i < limit; i++) {
      var el = els[i];
      if (!el || flipAnimating.has(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (!inViewport(r, 160)) continue;
      flipRects.set(el, { left: r.left, top: r.top, width: r.width, height: r.height });
    }
    flipCaptureTs = Date.now();
  }

  function runFlip() {
    flipRaf = 0;
    if (!canAnimate()) {
      flipRects.clear();
      return;
    }
    if (!flipCaptureTs || Date.now() - flipCaptureTs > 1200) {
      flipRects.clear();
      return;
    }
    var entries = Array.from(flipRects.entries());
    flipRects.clear();
    flipCaptureTs = 0;
    entries.forEach(function (pair) {
      var el = pair[0];
      var old = pair[1];
      if (!el || !el.isConnected || flipAnimating.has(el)) return;
      var now = el.getBoundingClientRect();
      if (now.width < 4 || now.height < 4) return;
      var dx = old.left - now.left;
      var dy = old.top - now.top;
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      flipAnimating.add(el);
      try {
        var anim = el.animate(
          [
            { translate: dx + "px " + dy + "px" },
            { translate: "0px 0px" }
          ],
          { duration: 320, easing: SPRING_SOFT, fill: "none" }
        );
        anim.finished.then(function () { flipAnimating.delete(el); }).catch(function () { flipAnimating.delete(el); });
      } catch (e) {
        flipAnimating.delete(el);
      }
    });
  }

  /* ======================================================================
     8. ROLLING NUMBERS
     ====================================================================== */
  var rollState = new WeakMap();
  var rollObserver = null;
  var rollQueued = new Set();
  var rollRaf = 0;
  var rollIo = null;
  var rollIoMap = new Map();

  function parseNumericText(text) {
    var s = String(text || "");
    if (!s || s.length > 28) return null;
    var trimmed = s.trim();
    if (!trimmed) return null;

    var first = -1;
    var last = -1;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch >= "0" && ch <= "9") {
        if (first < 0) first = i;
        last = i;
      }
    }
    if (first < 0) return null;

    var prefix = s.slice(0, first);
    var suffix = s.slice(last + 1);
    var numStr = s.slice(first, last + 1);
    if (!/^\s*(?:Rp\.?\s*|IDR\s*|[±+\-~]\s*)?$/i.test(prefix)) return null;
    if (!/^\s*(?:%|x|poin|pts|rb|jt|m|kali)?\s*$/i.test(suffix)) return null;
    if (!/^[\d.,]+$/.test(numStr)) return null;

    // Ambiguity guard: single separator with exactly 3 digits (e.g. "1.234")
    // could be 1,234 or 1.234 — skip rolling rather than risk wrong value.
    var dots = (numStr.match(/\./g) || []).length;
    var commas = (numStr.match(/,/g) || []).length;
    var decSep = "";
    var thouSep = "";
    var useGrouping = false;
    var decimals = 0;

    if (dots && commas) {
      if (numStr.lastIndexOf(",") > numStr.lastIndexOf(".")) {
        decSep = ",";
        thouSep = ".";
      } else {
        decSep = ".";
        thouSep = ",";
      }
      useGrouping = true;
      decimals = numStr.split(decSep)[1].length;
    } else if (commas) {
      if (commas > 1) {
        thouSep = ",";
        useGrouping = true;
      } else {
        var afterC = numStr.split(",")[1].length;
        if (afterC === 3 && numStr.split(",")[0].length <= 3) return null;
        decSep = ",";
        decimals = afterC;
      }
    } else if (dots) {
      if (dots > 1) {
        thouSep = ".";
        useGrouping = true;
      } else {
        var afterD = numStr.split(".")[1].length;
        if (afterD === 3 && numStr.split(".")[0].length <= 3) return null;
        decSep = ".";
        decimals = afterD;
      }
    }

    var raw = numStr;
    if (thouSep) raw = raw.split(thouSep).join("");
    if (decSep && decSep !== ".") raw = raw.split(decSep).join(".");
    var value = parseFloat(raw);
    if (!isFinite(value)) return null;

    return {
      prefix: prefix,
      suffix: suffix,
      original: s,
      value: value,
      decimals: decimals,
      decSep: decSep || ",",
      thouSep: thouSep || ".",
      useGrouping: useGrouping,
      hasDecimal: decimals > 0
    };
  }

  function formatRollValue(v, meta) {
    var fixed = v.toFixed(meta.decimals);
    var parts = fixed.split(".");
    var intPart = parts[0];
    if (meta.useGrouping) {
      intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, meta.thouSep);
    }
    var out = intPart;
    if (meta.decimals > 0) out += meta.decSep + parts[1];
    return meta.prefix + out + meta.suffix;
  }

  function isRollCandidate(el) {
    if (!el || el.nodeType !== 1 || isGhost(el)) return false;
    if (el.childElementCount !== 0) return false;
    var tag = (el.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || tag === "option" || tag === "script" || tag === "style" || tag === "code" || tag === "pre") return false;
    if (el.closest && el.closest("aside, header, nav, form input, textarea, select, [contenteditable='true'], [data-no-roll]")) return false;
    if (!el.closest) return false;
    var explicit = el.hasAttribute("data-kb-roll") || (el.closest && el.closest("[data-kb-roll]"));
    if (!explicit && !el.closest("main")) return false;
    var text = (el.textContent || "").trim();
    if (!text) return false;
    var parsed = parseNumericText(text);
    if (!parsed) return false;
    var cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    var fs = parseFloat(cs.fontSize) || 0;
    if (!explicit && fs < 17) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    return true;
  }

  function startRoll(el, targetText, parsed, fromValue) {
    var state = rollState.get(el) || {};
    if (state.raf) cancelAnimationFrame(state.raf);
    state.animating = true;
    state.lastText = targetText;
    state.lastValue = parsed.value;
    rollState.set(el, state);

    var startValue = typeof fromValue === "number" && isFinite(fromValue) ? fromValue : 0;
    if (Math.abs(parsed.value - startValue) < 1e-9) {
      el.textContent = targetText;
      state.animating = false;
      return;
    }
    var duration = 850;
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();

    function frame(now) {
      var t = clamp((now - t0) / duration, 0, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      var val = startValue + (parsed.value - startValue) * eased;
      if (t >= 1) {
        el.textContent = targetText;
        state.animating = false;
        state.raf = 0;
        return;
      }
      el.textContent = formatRollValue(val, parsed);
      state.raf = raf(frame);
    }
    state.raf = raf(frame);
  }

  function queueRoll(el) {
    if (prefersReduced()) return;
    if (!el || rollQueued.has(el)) return;
    var state = rollState.get(el);
    if (state && state.animating) return;
    var targetText = el.textContent || "";
    if (state && state.lastText === targetText) return;
    if (!isRollCandidate(el)) return;
    rollQueued.add(el);
    if (rollIo) {
      if (!rollIoMap.has(el)) {
        rollIoMap.set(el, true);
        try { rollIo.observe(el); } catch (e) {}
      }
    }
    if (!rollRaf) {
      rollRaf = raf(flushRollQueue);
    }
  }

  function runQueuedRoll(el) {
    rollQueued.delete(el);
    if (!el || !el.isConnected) return;
    var state = rollState.get(el);
    if (state && state.animating) return;
    if (!isRollCandidate(el)) return;
    var text = el.textContent || "";
    if (state && state.lastText === text) return;
    var parsed = parseNumericText(text);
    if (!parsed) return;
    var from = state && typeof state.lastValue === "number" ? state.lastValue : 0;
    startRoll(el, text, parsed, from);
  }

  function flushRollQueue() {
    rollRaf = 0;
    var arr = Array.from(rollQueued).slice(0, 80);
    arr.forEach(function (el) {
      if (rollIo) return; // wait for intersection
      runQueuedRoll(el);
    });
  }

  function initRollObserver() {
    if (typeof IntersectionObserver !== "undefined") {
      rollIo = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              var el = entry.target;
              try { rollIo.unobserve(el); } catch (e) {}
              rollIoMap.delete(el);
              runQueuedRoll(el);
            }
          });
        },
        { rootMargin: "120px 0px", threshold: 0.01 }
      );
    }
  }

  function collectRollCandidates(root) {
    if (!root) return;
    var els = [];
    if (root.nodeType === 1) {
      if (isRollCandidate(root)) els.push(root);
      if (root.querySelectorAll) {
        var found = root.querySelectorAll("[data-kb-roll], .text-xl, .text-2xl, .text-3xl, .text-4xl, .text-5xl, .text-6xl, .font-bold, .font-extrabold, .font-semibold");
        for (var i = 0; i < found.length && i < 160; i++) els.push(found[i]);
      }
    }
    els.forEach(function (el) { queueRoll(el); });
  }

  /* ======================================================================
     9. MUTATION OBSERVER (wires all DOM-driven motion)
     ====================================================================== */
  var pendingDialogs = [];
  var processRaf = 0;
  var pendingRoots = [];
  var pendingText = [];
  var globalSeenDialogNodes = new WeakSet();

  function scheduleFlush() {
    if (processRaf) return;
    processRaf = raf(function () {
      processRaf = 0;
      var roots = pendingRoots.splice(0, 40);
      var texts = pendingText.splice(0, 60);
      var dialogs = pendingDialogs.splice(0, 10);

      dialogs.forEach(function (d) { animateDialogMorph(d); });

      roots.forEach(function (node) {
        if (!node) return;
        if (node.nodeType !== 1) return;
        if (isGhost(node)) return;
        queueStaggerFor(node);
        collectRollCandidates(node);
        if (node.matches && node.matches('[role="dialog"], [role="alertdialog"]')) {
          animateDialogMorph(node);
        }
        if (node.querySelectorAll) {
          var ds = node.querySelectorAll('[role="dialog"], [role="alertdialog"]');
          for (var i = 0; i < ds.length && i < 6; i++) animateDialogMorph(ds[i]);
        }
      });

      texts.forEach(function (el) {
        if (!el || !el.isConnected || isGhost(el)) return;
        queueRoll(el);
      });

      if (flipCaptureTs && flipRects.size && !flipRaf) {
        flipRaf = raf(runFlip);
      }
    });
  }

  function initObserver() {
    if (typeof MutationObserver === "undefined") return;
    var obs = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === "childList") {
          var added = m.addedNodes;
          for (var j = 0; j < added.length; j++) {
            var node = added[j];
            if (!node || node.nodeType === 3) {
              if (node && node.nodeType === 3 && node.parentElement) {
                var pEl = node.parentElement;
                var pState = rollState.get(pEl);
                if (pState && pState.animating) continue;
                if (pState || isRollCandidate(pEl)) pendingText.push(pEl);
              }
              continue;
            }
            if (node.nodeType !== 1) continue;
            if (node.getAttribute && node.getAttribute("data-kb-ghost") === "1") continue;
            pendingRoots.push(node);
            if (node.matches && node.matches(EXIT_SELECTOR)) {
              globalSeenDialogNodes.add(node);
            }
          }
        } else if (m.type === "characterData") {
          var parent = m.target && m.target.parentElement;
          if (parent && !isGhost(parent)) {
            var st = rollState.get(parent);
            if (st && st.animating) continue;
            if (isRollCandidate(parent)) pendingText.push(parent);
          }
        }
      }
      if (pendingRoots.length > 80) pendingRoots.splice(0, pendingRoots.length - 80);
      if (pendingText.length > 120) pendingText.splice(0, pendingText.length - 120);
      scheduleFlush();
    });
    obs.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  /* ======================================================================
     10. BOOT / GLOBAL LISTENERS
     ====================================================================== */
  function bootMotion() {
    initRollObserver();
    initObserver();
    installExitAnimation();
    initRipple();

    // Track triggers for shared-element dialog morph
    document.addEventListener("pointerdown", recordTrigger, { passive: true, capture: true });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        recordTrigger(e);
      }
    }, true);

    // Layout animation capture points
    document.addEventListener("pointerdown", function () {
      captureFlipRects();
    }, { passive: true, capture: true });
    document.addEventListener("change", captureFlipRects, true);
    document.addEventListener("input", captureFlipRects, true);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowUp" || e.key === "ArrowDown") {
        captureFlipRects();
      }
    }, true);

    // Patch history so SPA navigation notifies dock + motion
    try {
      ["pushState", "replaceState"].forEach(function (fn) {
        var orig = history[fn];
        if (!orig || orig.__kbWrapped) return;
        var wrapped = function () {
          var r = orig.apply(this, arguments);
          try { window.dispatchEvent(new Event("kb:location")); } catch (e) {}
          return r;
        };
        wrapped.__kbWrapped = true;
        history[fn] = wrapped;
      });
    } catch (e) {}

    // Thumb dock (re-evaluated so logout/login and route changes stay in sync)
    initDock();
    setInterval(initDock, 400);
    window.addEventListener("popstate", function () {
      if (dockState) dockState.closeMenu();
      setTimeout(updateDockActive, 40);
      setTimeout(initDock, 80);
    });
    window.addEventListener("kb:location", function () {
      if (dockState) dockState.closeMenu();
      setTimeout(updateDockActive, 40);
      setTimeout(initDock, 80);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && dockState) dockState.closeMenu();
    });

    // Shared title tracking
    captureTitle();
    setInterval(maybeSharedTitle, 500);
    window.addEventListener("scroll", function () {
      if (lastTitle && lastTitle.el && lastTitle.el.isConnected) {
        var r = lastTitle.el.getBoundingClientRect();
        if (r.width > 1) lastTitle.rect = r;
      }
    }, { passive: true, capture: true });
    window.addEventListener("resize", function () {
      if (lastTitle && lastTitle.el && lastTitle.el.isConnected) {
        var r = lastTitle.el.getBoundingClientRect();
        if (r.width > 1) lastTitle.rect = r;
      }
      initDock();
    }, { passive: true });

    // Route observer: re-attach when <main> mounts after login / reload
    var routeObs = null;
    var observedMain = null;
    function onRouteMutation(mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type !== "childList") continue;
        for (var j = 0; j < m.addedNodes.length; j++) {
          var an = m.addedNodes[j];
          if (an.nodeType === 1 && an.getAttribute && an.getAttribute("data-kb-ghost") !== "1") {
            maybeSharedTitle();
            return;
          }
        }
        for (var k = 0; k < m.removedNodes.length; k++) {
          if (m.removedNodes[k].nodeType === 1) {
            maybeSharedTitle();
            return;
          }
        }
      }
    }
    if (typeof MutationObserver !== "undefined") {
      routeObs = new MutationObserver(onRouteMutation);
      var ensureRouteObserver = function () {
        var m = document.querySelector("main");
        if (!m) return;
        if (m === observedMain) return;
        try { routeObs.disconnect(); } catch (e) {}
        observedMain = m;
        try { routeObs.observe(m, { childList: true, subtree: true }); } catch (e) {}
        maybeSharedTitle();
      };
      ensureRouteObserver();
      setInterval(ensureRouteObserver, 500);
    }

    // Initial content pass (numbers, stagger)
    function initialPass() {
      var mainEl = document.querySelector("main");
      if (!mainEl) return;
      var roots = toArray(mainEl.children).slice(0, 10);
      roots.forEach(function (r) {
        queueStaggerFor(r);
        collectRollCandidates(r);
      });
      var grids = mainEl.querySelectorAll(STAGGER_CONTAINERS);
      for (var i = 0; i < grids.length && i < 20; i++) queueStaggerFor(grids[i]);
    }
    raf(function () { raf(initialPass); });
    setTimeout(initialPass, 700);
    setTimeout(initialPass, 1600);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootMotion, { once: true });
  } else {
    bootMotion();
  }
})();
