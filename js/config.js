/* ============================================================
   Rhody Stone Care: site settings. THE ONLY FILE TO EDIT FOR SETUP.
   ============================================================ */
window.RSC_CONFIG = {
  // 1) Paste your Web3Forms access key between the quotes (free at web3forms.com).
  //    The key is designed to be public; it hides your email address.
  //    Leave empty and the form shows a friendly "not active yet" message.
  web3formsAccessKey: "",

  // 2) Spam protection. A hidden honeypot is always on.
  //    Set to true after enabling hCaptcha in your Web3Forms dashboard (free plan).
  hcaptcha: false,

  //    Cloudflare Turnstile site key. Requires Web3Forms Pro or your own Worker endpoint.
  turnstileSiteKey: "",

  // 3) Photo uploads in the form. Web3Forms FREE does NOT accept files.
  //    Set to true only on a plan or endpoint that accepts attachments (e.g., Web3Forms Pro).
  allowUploads: false,

  // Optional: a different endpoint (e.g., your own Cloudflare Worker). Default is Web3Forms.
  endpoint: "https://api.web3forms.com/submit",

  // Email subject line you'll see for each inquiry.
  subject: "New quote request from the Rhody Stone Care website"
};
