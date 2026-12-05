/* Builds the "Our Work" gallery from assets/img/projects/manifest.js (written by tools/build_media.py).
   Only Alex's original photos and videos are used. Nothing is shown that is not in the manifest. */
(function () {
  "use strict";
  var data = window.RSC_PHOTOS || { projects: {} };
  var base = "assets/img/projects/";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) { if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]); }
    if (html) n.innerHTML = html;
    return n;
  }
  function srcset(e) {
    return (e.widths || []).map(function (w) { return base + e.src + "-" + w + ".webp " + w + "w"; }).join(", ");
  }
  function img(e, alt, sizes, cls, eager) {
    return el("img", { "class": cls || null, src: base + e.src + ".jpg", srcset: srcset(e), sizes: sizes, alt: alt,
      width: e.w || null, height: e.h || null, loading: eager ? null : "lazy", decoding: "async" });
  }
  var SIZES_SLIDER = "(min-width: 1000px) 520px, (min-width: 700px) 620px, 92vw";
  var SIZES_GRID = "(min-width: 1000px) 170px, 44vw";

  var compareCount = 0;
  function comparePair(pair, title) {
    compareCount++;
    var id = "cmp-" + compareCount;
    var box = el("div", { "class": "compare", style: "--pos:50%;--ratio:" + pair.ratio, "data-view": "compare" });
    var after = img(pair.after, "After cleaning: " + title, SIZES_SLIDER, "compare-after");
    var before = img(pair.before, "Before cleaning: " + title, SIZES_SLIDER, "compare-before");
    var range = el("input", { type: "range", min: "0", max: "100", value: "50", step: "1", "class": "compare-range", id: id,
      "aria-label": "Before and after comparison of the " + title + ". Move left to show more of the after photo, right to show more of the before photo." });
    box.appendChild(after); box.appendChild(before); box.appendChild(range);
    box.appendChild(el("span", { "class": "compare-handle", "aria-hidden": "true" }));
    box.appendChild(el("span", { "class": "compare-label compare-label--before", "aria-hidden": "true" }, "Before"));
    box.appendChild(el("span", { "class": "compare-label compare-label--after", "aria-hidden": "true" }, "After"));
    range.addEventListener("input", function () { box.style.setProperty("--pos", range.value + "%"); });

    var controls = el("div", { "class": "compare-controls", role: "group", "aria-label": "Choose view for " + title });
    [["compare", "Compare"], ["before", "Before"], ["after", "After"]].forEach(function (v) {
      var b = el("button", { type: "button", "class": "chip", "aria-pressed": v[0] === "compare" ? "true" : "false" }, v[1]);
      b.addEventListener("click", function () {
        box.setAttribute("data-view", v[0]);
        range.hidden = v[0] !== "compare";
        controls.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", String(c === b)); });
      });
      controls.appendChild(b);
    });
    var frag = document.createDocumentFragment();
    frag.appendChild(box); frag.appendChild(controls);
    if (pair.caption) frag.appendChild(el("p", { "class": "pair-caption" }, pair.caption));
    return frag;
  }

  function figure(e, title) {
    var f = el("figure");
    f.appendChild(img(e, e.alt || ("Original project photo: " + title), SIZES_GRID));
    if (e.caption) f.appendChild(el("figcaption", null, e.caption));
    return f;
  }

  var ICON_PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 1l11 6-11 6z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 1h4v12H2zM8 1h4v12H8z"/></svg>';

  /* Silent, looping clip. Never plays sound. The files are only requested when the clip scrolls near the screen.
     Visitors who prefer reduced motion see the still poster and press play to start it. */
  function videoFigure(v, title) {
    var f = el("figure");
    var wrap = el("div", { "class": "vid" });
    var vid = el("video", { muted: "", loop: "", playsinline: "", preload: "none", width: v.w, height: v.h,
      poster: base + v.poster.src + ".jpg", "aria-label": v.alt || ("Cleaning video: " + title) });
    vid.muted = true;
    if (v.w && v.h) {
      wrap.style.setProperty("--vid-ratio", v.w + " / " + v.h);
      if (v.w >= v.h) { wrap.classList.add("vid--landscape"); f.classList.add("vid-figure--landscape"); }
    }
    wrap.appendChild(vid);
    var btn = el("button", { type: "button", "class": "vid-toggle", "aria-label": "Play video: " + (v.alt || title) }, ICON_PLAY + "<span>Play</span>");
    wrap.appendChild(btn);
    f.appendChild(wrap);
    f.appendChild(el("figcaption", null, v.alt + ". Short silent clip."));

    var loaded = false;
    function load() {
      if (loaded) return; loaded = true;
      if (vid.canPlayType("video/webm; codecs=vp9") && !/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent)) vid.appendChild(el("source", { src: base + v.webm, type: "video/webm" }));
      vid.appendChild(el("source", { src: base + v.mp4, type: "video/mp4" }));
      vid.load();
    }
    function setState(playing) {
      btn.innerHTML = (playing ? ICON_PAUSE + "<span>Pause</span>" : ICON_PLAY + "<span>Play</span>");
      btn.setAttribute("aria-label", (playing ? "Pause video: " : "Play video: ") + (v.alt || title));
    }
    var userPaused = false;
    function play() { load(); var p = vid.play(); if (p && p.catch) p.catch(function () { setState(false); }); }
    btn.addEventListener("click", function () {
      if (vid.paused) { userPaused = false; play(); } else { userPaused = true; vid.pause(); }
    });
    vid.addEventListener("play", function () { setState(true); });
    vid.addEventListener("pause", function () { setState(false); });

    if ("IntersectionObserver" in window) {
      var timer = null;
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          clearTimeout(timer);
          if (en.isIntersecting) {
            // wait a moment so fast scrolling past the clip doesn't start a download
            if (!reduceMotion && !userPaused) timer = setTimeout(play, 400);   // reduced motion: wait for the visitor to press play
          } else if (!vid.paused) { vid.pause(); }
        });
      }, { threshold: 0.5 }).observe(wrap);
    }
    return f;
  }

  document.querySelectorAll("[data-project]").forEach(function (project) {
    var key = project.getAttribute("data-project");
    var mount = project.querySelector("[data-media]");
    var title = (project.querySelector("h3") || {}).textContent || "project";
    var p = (data.projects || {})[key] || {};
    var show = project.getAttribute("data-show") || "all";
    var pairs = p.pairs || [], photos = (p.photos || []).concat(p.stills || []), videos = p.videos || [];
    var wide = [], gridVideos = [];
    videos.forEach(function (v) { (v.w && v.h && v.w >= v.h ? wide : gridVideos).push(v); });
    if (show !== "extras") {
      pairs.forEach(function (pair) { mount.appendChild(comparePair(pair, title)); });
    }
    if (show !== "slider") {
      wide.forEach(function (v) { mount.appendChild(videoFigure(v, title)); });
      if (photos.length || gridVideos.length) {
        var grid = el("div", { "class": "media-grid" });
        gridVideos.forEach(function (v) { grid.appendChild(videoFigure(v, title)); });
        photos.forEach(function (ph) { grid.appendChild(figure(ph, title)); });
        mount.appendChild(grid);
      }
    }
  });
})();
