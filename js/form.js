/* Quote request form: validation, spam protection hooks, and submission to Web3Forms (or a custom endpoint).
   Setup lives in js/config.js. No private email address appears anywhere in the site source. */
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
    "f-location": function (v) { return v.trim().length >= 3 ? "" : "Please tell us the cemetery or property location."; },
    "f-type": function (v) { return v ? "" : "Please choose the type of stone or monument."; },
    "f-message": function (v) { return v.trim().length >= 10 ? "" : "Please describe the work you'd like (a sentence or two is fine)."; }
  };

  function setError(id, msg) {
    var input = document.getElementById(id);
    var err = document.getElementById(id + "-err");
    if (!input || !err) return;
    if (msg) { input.setAttribute("aria-invalid", "true"); err.textContent = msg; err.hidden = false; }
    else { input.removeAttribute("aria-invalid"); err.textContent = ""; err.hidden = true; }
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
    input.addEventListener("blur", function () { if (input.value || input.getAttribute("aria-invalid")) setError(id, rules[id](input.value)); });
    input.addEventListener("input", function () { if (input.getAttribute("aria-invalid")) setError(id, rules[id](input.value)); });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var errors = [];
    Object.keys(rules).forEach(function (id) {
      var msg = rules[id](document.getElementById(id).value);
      setError(id, msg);
      if (msg) errors.push({ id: id, msg: msg });
    });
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
          showStatus("success", "<strong>Thank you. Your request has been sent.</strong><br>We'll reply by email as soon as we can. If you have photos of the stone, you can send them when we reply.", true);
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
