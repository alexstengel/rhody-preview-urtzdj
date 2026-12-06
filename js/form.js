/* Quote request form: validation, spam protection hooks, and submission to Web3Forms (or a custom endpoint).
   Setup lives in js/config.js. The inquiry address hello@rhodystonecare.com is used only for photo follow-up. */
(function () {
  "use strict";
  var cfg = window.RSC_CONFIG || {};
  var form = document.getElementById("quote-form");
  if (!form) return;
  var status = document.getElementById("form-status");
  var submit = document.getElementById("quote-submit");
  var uploadField = document.getElementById("upload-field");
  var fileInput = document.getElementById("f-attachment");
  var MAX_FILES = 3, MAX_BYTES = 5 * 1024 * 1024;

  if (cfg.allowUploads && uploadField) {
    uploadField.hidden = false;
    form.setAttribute("enctype", "multipart/form-data");
  } else if (fileInput) {
    fileInput.disabled = true; // never sent on the free plan
  }

  // Optional captcha (loaded only when enabled, to keep the page fast and private)
  var mount = document.getElementById("captcha-mount");
  function loadScript(src) { var s = document.createElement("script"); s.src = src; s.async = true; s.defer = true; document.head.appendChild(s); }
  if (cfg.hcaptcha) {
    mount.innerHTML = '<div class="h-captcha" data-captcha="true"></div>';
    loadScript("https://web3forms.com/client/script.js");
  } else if (cfg.turnstileSiteKey) {
    var t = document.createElement("div");
    t.className = "cf-turnstile"; t.setAttribute("data-sitekey", cfg.turnstileSiteKey);
    mount.appendChild(t);
    loadScript("https://challenges.cloudflare.com/turnstile/v0/api.js");
  }

  var rules = {
    "f-name": function (v) { return v.trim().length >= 2 ? "" : "Please enter your name."; },
    "f-email": function (v) {
      if (!v.trim()) return "Please enter your email address.";
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Please enter a valid email address, like name@example.com.";
    },
    "f-phone": function (v) {
      if (!v.trim()) return "";
      return v.replace(/\D/g, "").length >= 10 ? "" : "Please enter a full phone number, or leave this blank.";
    },
    "f-cemetery": function (v) { return v.trim().length >= 3 ? "" : "Please tell us the cemetery name and town."; },
    "f-year": function (v) {
      if (!v.trim()) return "";
      if (!/^\d{4}$/.test(v.trim())) return "Please enter a four-digit year, or leave this blank.";
      var y = parseInt(v.trim(), 10);
      if (y < 1700 || y > 2027) return "Please enter a year between 1700 and 2027, or leave this blank.";
      return "";
    },
    "f-type": function (v) { return ""; },
    "f-message": function (v) { return v.trim().length >= 10 ? "" : "Please describe the work you'd like (a sentence or two is fine)."; }
  };

  function setError(id, msg) {
    var input = document.getElementById(id);
    var err = document.getElementById(id + "-err");
    if (!input || !err) return;
    if (msg) { input.setAttribute("aria-invalid", "true"); err.textContent = msg; err.hidden = false; }
    else { input.removeAttribute("aria-invalid"); err.textContent = ""; err.hidden = true; }
  }
  function headstoneOrPlotMsg() {
    var name = (document.getElementById("f-headstone").value || "").trim();
    var plot = (document.getElementById("f-plot").value || "").trim();
    if (name.length >= 2 || plot.length >= 1) return "";
    return "Please enter the name on the headstone, or a section, lot, or plot number.";
  }
  function setHeadstoneError(msg) {
    setError("f-headstone", msg);
    var plot = document.getElementById("f-plot");
    if (plot) {
      if (msg) plot.setAttribute("aria-invalid", "true");
      else plot.removeAttribute("aria-invalid");
    }
  }
  function photosMsg() {
    var checked = form.querySelector('input[name="has_photos"]:checked');
    return checked ? "" : "Please tell us whether you have a photo of the stone.";
  }
  function setPhotosError(msg) {
    var err = document.getElementById("f-photos-err");
    var yes = document.getElementById("f-photos-yes");
    var no = document.getElementById("f-photos-no");
    if (!err) return;
    if (msg) {
      if (yes) yes.setAttribute("aria-invalid", "true");
      if (no) no.setAttribute("aria-invalid", "true");
      err.textContent = msg; err.hidden = false;
    } else {
      if (yes) yes.removeAttribute("aria-invalid");
      if (no) no.removeAttribute("aria-invalid");
      err.textContent = ""; err.hidden = true;
    }
  }
  function togglePhotoNote() {
    var note = document.getElementById("photo-email-note");
    var yes = document.getElementById("f-photos-yes");
    if (!note) return;
    note.hidden = !(yes && yes.checked);
  }
  function validateFiles() {
    if (!cfg.allowUploads || !fileInput || !fileInput.files.length) return "";
    if (fileInput.files.length > MAX_FILES) return "Please choose up to " + MAX_FILES + " photos.";
    for (var i = 0; i < fileInput.files.length; i++) {
      if (fileInput.files[i].size > MAX_BYTES) return "Each photo must be 5 MB or smaller. You can also email photos after we reply.";
    }
    return "";
  }
  function showStatus(kind, html, focus) {
    status.className = "form-status form-status--" + kind;
    status.innerHTML = html; status.hidden = false;
    if (focus) status.focus();
  }

  Object.keys(rules).forEach(function (id) {
    var input = document.getElementById(id);
    if (!input) return;
    input.addEventListener("blur", function () { if (input.value || input.getAttribute("aria-invalid")) setError(id, rules[id](input.value)); });
    input.addEventListener("input", function () { if (input.getAttribute("aria-invalid")) setError(id, rules[id](input.value)); });
  });
  ["f-headstone", "f-plot"].forEach(function (id) {
    var input = document.getElementById(id);
    if (!input) return;
    input.addEventListener("blur", function () { setHeadstoneError(headstoneOrPlotMsg()); });
    input.addEventListener("input", function () {
      if (document.getElementById("f-headstone").getAttribute("aria-invalid") || document.getElementById("f-plot").getAttribute("aria-invalid")) {
        setHeadstoneError(headstoneOrPlotMsg());
      }
    });
  });
  form.querySelectorAll('input[name="has_photos"]').forEach(function (el) {
    el.addEventListener("change", function () { setPhotosError(""); togglePhotoNote(); });
  });
  togglePhotoNote();

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var errors = [];
    Object.keys(rules).forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      var msg = rules[id](input.value);
      setError(id, msg);
      if (msg) errors.push({ id: id, msg: msg });
    });
    var locMsg = headstoneOrPlotMsg();
    setHeadstoneError(locMsg);
    if (locMsg) {
      var focusId = (document.getElementById("f-headstone").value || "").trim() ? "f-plot" : "f-headstone";
      errors.push({ id: focusId, msg: locMsg });
      // If the plot is the only way to satisfy this, open the optional details.
      if (focusId === "f-plot") {
        var more = form.querySelector(".more-location");
        if (more) more.open = true;
      }
    }
    var pMsg = photosMsg();
    setPhotosError(pMsg);
    if (pMsg) errors.push({ id: "f-photos-yes", msg: pMsg });
    var fileMsg = validateFiles();
    setError("f-attachment", fileMsg);
    if (fileMsg) errors.push({ id: "f-attachment", msg: fileMsg });

    if (errors.length) {
      showStatus("error", "Please check the highlighted fields:<ul>" + errors.map(function (er) {
        return '<li><a href="#' + er.id + '">' + er.msg + "</a></li>";
      }).join("") + "</ul>", false);
      document.getElementById(errors[0].id).focus();
      return;
    }

    // Honeypot: real people never check this hidden box. Pretend success, send nothing.
    if (form.querySelector('[name="botcheck"]').checked) { form.reset(); showStatus("success", "Thank you. Your request has been sent.", true); return; }

    if (cfg.hcaptcha) {
      var h = form.querySelector('textarea[name="h-captcha-response"]');
      if (!h || !h.value) { showStatus("error", "Please complete the “I am human” check before sending.", true); return; }
    }

    if (!cfg.web3formsAccessKey && cfg.endpoint === "https://api.web3forms.com/submit") {
      showStatus("info", "Thanks for your interest. Online requests aren't active just yet. Please check back soon.", true);
      if (window.console) console.info("[Rhody Stone Care] Form not connected: add web3formsAccessKey in js/config.js.");
      return;
    }

    var fd = new FormData(form);
    fd.delete("botcheck");
    if (!cfg.allowUploads) fd.delete("attachment");
    if (cfg.web3formsAccessKey) fd.append("access_key", cfg.web3formsAccessKey);
    fd.append("subject", cfg.subject || "New quote request");
    fd.append("from_name", "Rhody Stone Care website");
    if (!fd.get("has_photos")) fd.set("has_photos", "No");

    submit.disabled = true;
    var label = submit.textContent; submit.textContent = "Sending…";
    showStatus("info", "Sending your request…", false);

    fetch(cfg.endpoint, { method: "POST", body: fd, headers: { Accept: "application/json" } })
      .then(function (res) { return res.json().catch(function () { return { success: res.ok }; }).then(function (j) { return { ok: res.ok, json: j }; }); })
      .then(function (r) {
        if (r.ok && r.json && r.json.success !== false) {
          form.reset();
          togglePhotoNote();
          showStatus("success", "<strong>Thank you. Your request has been sent.</strong><br>We'll reply by email as soon as we can. If you have photos, you can send them to <a href=\"mailto:hello@rhodystonecare.com\">hello@rhodystonecare.com</a>.", true);
        } else {
          throw new Error((r.json && r.json.message) || "Request failed");
        }
      })
      .catch(function () {
        showStatus("error", "Sorry, your request didn't go through. Please check your connection and try again in a moment.", true);
      })
      .finally(function () {
        submit.disabled = false; submit.textContent = label;
        if (window.hcaptcha && cfg.hcaptcha) { try { window.hcaptcha.reset(); } catch (x) {} }
        if (window.turnstile && cfg.turnstileSiteKey) { try { window.turnstile.reset(); } catch (x) {} }
      });
  });
})();
