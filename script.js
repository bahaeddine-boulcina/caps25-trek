/* ==========================================================================
   Trek Marathon — Subscription Form Script
   - Language switching (EN / FR / AR) with persisted preference + RTL
   - Custom form validation with elegant feedback styling
   - Submission: save to localStorage, show success UI
   ========================================================================== */

// ---------------------------------------------------------------------------
// Translation strings
// ---------------------------------------------------------------------------
const translations = {
  en: {
    siteTitle: "TREK",
    pageTitle: "TREK",
    heroDesc: "Fill in the form below to register for the trek marathon. Please attach your payment proof.",
    adminLink: "Admin Dashboard",
    langAria: "Choose language",

    firstName: "First Name",
    lastName: "Last Name",
    dateOfBirth: "Date of Birth",
    dobDay: "Day",
    dobMonth: "Month",
    dobYear: "Year",
    dateFormatHint: "Format: DD-MM-YYYY",
    paymentProof: "Payment Proof",
    chooseFile: "Choose file",
    submitBtn: "Subscribe",

    successTitle: "Thank you for subscribing!",
    successMessage: "Your registration for the Trek Marathon has been received.",

    errorTitle: "Submission Failed",
    errorMessage: "An error occurred. Please try again.",
    errorDuplicate: "A registration with the same name, date of birth, and payment proof already exists.",

    errFirstNameRequired: "Please enter your first name.",
    errFirstNameFormat: "First name must contain only letters, spaces, hyphens, or apostrophes.",
    errFirstNameLength: "First name must be between 2 and 50 characters.",
    errLastNameRequired: "Please enter your last name.",
    errLastNameFormat: "Last name must contain only letters, spaces, hyphens, or apostrophes.",
    errLastNameLength: "Last name must be between 2 and 50 characters.",
    errDobRequired: "Please enter your date of birth.",
    errDobPast: "Date of birth must be in the past.",
    errDobAge: "You must be at least 8 years old to subscribe.",
    errPaymentRequired: "Please upload your payment proof.",
    errPaymentImage: "Please upload a valid image file (JPG, PNG, WEBP).",
    errPaymentSize: "Payment proof image must be smaller than 5 MB.",
  },
  fr: {
    siteTitle: "TREK",
    pageTitle: "TREK",
    heroDesc: "Remplissez le formulaire ci-dessous pour vous inscrire au marathon trek. Veuillez joindre votre preuve de paiement.",
    adminLink: "Tableau de bord administrateur",
    langAria: "Choisir la langue",

    firstName: "Prénom",
    lastName: "Nom de famille",
    dateOfBirth: "Date de naissance",
    dobDay: "Jour",
    dobMonth: "Mois",
    dobYear: "Année",
    dateFormatHint: "Format : JJ-MM-AAAA",
    paymentProof: "Preuve de paiement",
    chooseFile: "Choisir un fichier",
    submitBtn: "S'inscrire",

    successTitle: "Merci pour votre inscription !",
    successMessage: "Votre inscription au Marathon Trek a été enregistrée.",

    errorTitle: "Échec de l'inscription",
    errorMessage: "Une erreur est survenue. Veuillez réessayer.",
    errorDuplicate: "Une inscription avec le même nom, date de naissance et preuve de paiement existe déjà.",

    errFirstNameRequired: "Veuillez entrer votre prénom.",
    errFirstNameFormat: "Le prénom doit contenir uniquement des lettres, espaces, tirets ou apostrophes.",
    errFirstNameLength: "Le prénom doit contenir entre 2 et 50 caractères.",
    errLastNameRequired: "Veuillez entrer votre nom de famille.",
    errLastNameFormat: "Le nom de famille doit contenir uniquement des lettres, espaces, tirets ou apostrophes.",
    errLastNameLength: "Le nom de famille doit contenir entre 2 et 50 caractères.",
    errDobRequired: "Veuillez entrer votre date de naissance.",
    errDobPast: "La date de naissance doit être dans le passé.",
    errDobAge: "Vous devez avoir au moins 8 ans pour vous inscrire.",
    errPaymentRequired: "Veuillez téléverser votre preuve de paiement.",
    errPaymentImage: "Veuillez téléverser un fichier image valide (JPG, PNG, WEBP).",
    errPaymentSize: "L'image de preuve de paiement doit faire moins de 5 Mo.",
  },
  ar: {
    siteTitle: "TREK",
    pageTitle: "TREK",
    heroDesc: "يرجى ملء النموذج أدناه للتسجيل في ماراثون التريك. يجب إرفاق إثبات الدفع.",
    adminLink: "لوحة تحكم المسؤول",
    langAria: "اختر اللغة",

    firstName: "الاسم الأول",
    lastName: "الاسم الأخير",
    dateOfBirth: "تاريخ الميلاد",
    dobDay: "اليوم",
    dobMonth: "الشهر",
    dobYear: "السنة",
    dateFormatHint: "التنسيق: يي-مما-يييي",
    paymentProof: "إثبات الدفع",
    chooseFile: "اختر ملفًا",
    submitBtn: "اشتراك",

    successTitle: "شكرًا على اشتراكك!",
    successMessage: "تم استلام تسجيلك في ماراثون التريك بنجاح.",

    errorTitle: "فشل التسجيل",
    errorMessage: "حدث خطأ. يرجى المحاولة مرة أخرى.",
    errorDuplicate: "يوجد تسجيل بالفعل بنفس الاسم وتاريخ الميلاد وإثبات الدفع.",

    errFirstNameRequired: "الرجاء إدخال الاسم الأول.",
    errFirstNameFormat: "يجب أن يحتوي الاسم الأول على حروف ومسافات وشرطات فقط.",
    errFirstNameLength: "يجب أن يكون الاسم الأول بين حرفين و50 حرفًا.",
    errLastNameRequired: "الرجاء إدخال الاسم الأخير.",
    errLastNameFormat: "يجب أن يحتوي الاسم الأخير على حروف ومسافات وشرطات فقط.",
    errLastNameLength: "يجب أن يكون الاسم الأخير بين حرفين و50 حرفًا.",
    errDobRequired: "الرجاء إدخال تاريخ الميلاد.",
    errDobPast: "يجب أن يكون تاريخ الميلاد في الماضي.",
    errDobAge: "يجب أن لا يقل عمرك عن 8 سنوات للاشتراك.",
    errPaymentRequired: "الرجاء تحميل إثبات الدفع.",
    errPaymentImage: "الرجاء تحميل ملف صورة صالح (JPG, PNG, WEBP).",
    errPaymentSize: "يجب أن تكون صورة إثبات الدفع أصغر من 5 ميغابايت.",
  },
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let currentLang = "en";
let filePayload = null; // { name, type, size, dataUrl } for the payment proof

const STORAGE_KEY = "trek_submissions";
const LANG_KEY = "trek_lang";

// API configuration
// For local development: http://localhost:3000
// For production: change to your Render API URL, e.g. https://trek-api.onrender.com
// const API_URL = "http://localhost:3000";
const API_URL = "https://trek-api-a8h6.onrender.com";

// hCaptcha public site key (safe to expose in the frontend — it only configures
// the widget; the secret key never leaves the server).
// Set your real key from https://hcaptcha.com before enabling in production.
const HCAPTCHA_SITE_KEY = "c0ac9932-a83e-404c-af9c-626eeef0f980";

// hCaptcha state
let hcaptchaToken = null;      // token returned by the widget after verification
let hcaptchaConfigured = false;

// ---------------------------------------------------------------------------
// Language helpers
// ---------------------------------------------------------------------------
function getSavedLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && translations[saved]) return saved;
  } catch (e) {
    // ignore storage errors
  }
  return navigator.language.startsWith("ar") ? "ar" : navigator.language.startsWith("fr") ? "fr" : "en";
}

function setLang(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch (e) {
    // ignore
  }

  const select = document.getElementById("language-switcher");
  if (select) select.value = lang;

  // Translate all [data-i18n] elements
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const val = translations[lang][key];
    if (val !== undefined) el.textContent = val;
  });

  // Translate attribute targets (e.g. placeholder, aria-label)
  document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    const key = el.getAttribute("data-i18n-attr");
    const val = translations[lang][key];
    if (val !== undefined) el.setAttribute(key, val);
  });

  // Re-apply placeholders that use the placeholder attribute specifically
  document.querySelectorAll("[placeholder][data-i18n-attr='placeholder']").forEach((el) => {
    const key = el.getAttribute("data-i18n-key-placeholder");
    if (key && translations[lang][key] !== undefined) {
      el.placeholder = translations[lang][key];
    }
  });
}

// Map inputs to their translation key for placeholder re-render
function initPlaceholderKeys() {
  const map = {
    "first-name": "firstName",
    "last-name": "lastName",
    "date-of-birth": "dateOfBirth",
  };
  Object.entries(map).forEach(([id, key]) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute("data-i18n-key-placeholder", key);
  });
}

function t(key) {
  return translations[currentLang][key] || key;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
const nameRegex = /^[A-Za-zÀ-ÿ\u0600-\u06FF\s'-]{2,50}$/;

function clearFeedback(inputId) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(`${inputId}-error`);
  if (input) input.classList.remove("error", "success");
  if (err) { err.textContent = ""; err.classList.remove("visible"); }
}

function showError(inputId, message) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(`${inputId}-error`);
  if (input) { input.classList.add("error"); input.classList.remove("success"); }
  if (err) { err.textContent = message; err.classList.add("visible"); }
}

function showSuccess(inputId) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(`${inputId}-error`);
  if (input) { input.classList.add("success"); input.classList.remove("error"); }
  if (err) { err.textContent = ""; err.classList.remove("visible"); }
}

function validateFirstName() {
  const input = document.getElementById("first-name");
  const val = input.value.trim();
  if (!val) { showError("first-name", t("errFirstNameRequired")); return false; }
  if (!nameRegex.test(val)) {
    showError("first-name", t("errFirstNameFormat"));
    return false;
  }
  showSuccess("first-name");
  return true;
}

function validateLastName() {
  const input = document.getElementById("last-name");
  const val = input.value.trim();
  if (!val) { showError("last-name", t("errLastNameRequired")); return false; }
  if (!nameRegex.test(val)) {
    showError("last-name", t("errLastNameFormat"));
    return false;
  }
  showSuccess("last-name");
  return true;
}

function validatePayment() {
  if (!filePayload) {
    showError("payment-proof", t("errPaymentRequired"));
    return false;
  }
  const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (!allowed.includes(filePayload.type)) {
    showError("payment-proof", t("errPaymentImage"));
    return false;
  }
  if (filePayload.size > 5 * 1024 * 1024) {
    showError("payment-proof", t("errPaymentSize"));
    return false;
  }
  showSuccess("payment-proof");
  return true;
}

// ---------------------------------------------------------------------------
// File handling
// ---------------------------------------------------------------------------
const fileInput = document.getElementById("payment-proof");
const fileBtn = document.querySelector('.file-input-btn[for="payment-proof"]');
const fileNameDisplay = document.getElementById("file-name");

// Ensure clicking the visible button triggers the hidden file input
if (fileBtn && fileInput) {
  fileBtn.addEventListener("click", (e) => {
    e.preventDefault();
    fileInput.click();
  });
}

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) {
    filePayload = null;
    if (fileNameDisplay) fileNameDisplay.textContent = "";
    clearFeedback("payment-proof");
    return;
  }

  // Read as data URL so we can store a preview in localStorage
  const reader = new FileReader();
  reader.onload = (ev) => {
    filePayload = {
      name: file.name,
      type: file.type,
      size: file.size,
      dataUrl: ev.target.result,
    };
    if (fileNameDisplay) fileNameDisplay.textContent = file.name;
    clearFeedback("payment-proof");
  };
  reader.readAsDataURL(file);
});

// ---------------------------------------------------------------------------
// Form submission
// ---------------------------------------------------------------------------
const form = document.getElementById("subscription-form");
const successMessage = document.getElementById("success-message");
const errorMessage = document.getElementById("error-message");
const errorMessageText = document.getElementById("error-message-text");
const submitBtn = form.querySelector('button[type="submit"]');

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const v1 = validateFirstName();
  const v2 = validateLastName();
  const v3 = validateDob();
  const v4 = validatePayment();

  if (!(v1 && v2 && v3 && v4)) return;

  // hCaptcha: trigger the challenge and wait for the callback-delivered token
  let captchaToken = null;
  if (hcaptchaConfigured) {
    const hcaptchaError = document.getElementById("hcaptcha-error");
    hcaptchaToken = null;

    try {
      captchaToken = await new Promise((resolve, reject) => {
        let settled = false;
        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('Captcha verification timed out. Please try again.'));
          }
        }, 30000);

        const pollInterval = setInterval(() => {
          if (hcaptchaToken) {
            clearInterval(pollInterval);
            clearTimeout(timeout);
            settled = true;
            resolve(hcaptchaToken);
          }
        }, 100);

        // Trigger the challenge (the render callback populates hcaptchaToken)
        try {
          window.hcaptcha.execute();
        } catch (err) {
          clearInterval(pollInterval);
          clearTimeout(timeout);
          settled = true;
          reject(err);
        }
      });
    } catch (err) {
      if (hcaptchaError) {
        hcaptchaError.textContent = err.message || "Please complete the CAPTCHA challenge.";
        hcaptchaError.classList.add("visible");
      }
      return;
    }
  }

  // Prepare form data for API
  const dob = getSelectedDob();
  const formData = new FormData();
  formData.append("firstName", document.getElementById("first-name").value.trim());
  formData.append("lastName", document.getElementById("last-name").value.trim());
  formData.append("dateOfBirth", dob);
  formData.append("paymentProof", fileInput.files[0]);
  if (hcaptchaToken) formData.append("hcaptchaToken", hcaptchaToken);

  // UI: disable button, show loading
  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";
  hideMessages();

  try {
    const response = await fetch(`${API_URL}/api/submissions`, {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      // Handle specific errors
      if (response.status === 409) {
        throw new Error(data.error || t("errorDuplicate"));
      }
      throw new Error(data.error || t("errorMessage"));
    }

    // Success!
    console.log("Subscription saved:", data);

    // Reset form
    form.reset();
    filePayload = null;
    hcaptchaToken = null;
    if (fileNameDisplay) fileNameDisplay.textContent = "";
    // hCaptcha tokens are single-use; reset so the next submit gets a fresh challenge
    ["first-name", "last-name", "date-of-birth", "payment-proof"].forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.classList.remove("error", "success");
    });

    successMessage.classList.add("visible");
    successMessage.scrollIntoView({ behavior: "smooth", block: "center" });

    setTimeout(() => {
      successMessage.classList.remove("visible");
    }, 6000);

  } catch (error) {
    console.error("Submission error:", error);
    errorMessageText.textContent = error.message;
    errorMessage.classList.add("visible");
    errorMessage.scrollIntoView({ behavior: "smooth", block: "center" });
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = t("submitBtn");
  }
});

function hideMessages() {
  successMessage.classList.remove("visible");
  errorMessage.classList.remove("visible");
}

// Clear error states on user input
["first-name", "last-name"].forEach((id) => {
  const input = document.getElementById(id);
  input.addEventListener("input", () => clearFeedback(id));
  input.addEventListener("blur", () => {
    if (input.value.trim()) {
      if (id === "first-name") validateFirstName();
      if (id === "last-name") validateLastName();
    } else {
      clearFeedback(id);
    }
  });
});

// Date picker change handlers
["dob-day", "dob-month", "dob-year"].forEach((id) => {
  const select = document.getElementById(id);
  if (select) {
    select.addEventListener("change", () => {
      select.classList.remove("error", "success");
      const errEl = document.getElementById("date-of-birth-error");
      if (errEl) { errEl.textContent = ""; errEl.classList.remove("visible"); }
    });
  }
});

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------
document.getElementById("language-switcher").addEventListener("change", (e) => {
  setLang(e.target.value);
});

initPlaceholderKeys();

// ---------------------------------------------------------------------------
// Date Picker initialization
// ---------------------------------------------------------------------------
function initDatePicker() {
  const daySelect = document.getElementById("dob-day");
  const monthSelect = document.getElementById("dob-month");
  const yearSelect = document.getElementById("dob-year");
  const currentYear = new Date().getFullYear();

  // Populate days (1-31)
  if (daySelect) {
    daySelect.innerHTML = `<option value="" data-i18n="dobDay">${t("dobDay")}</option>`;
    for (let d = 1; d <= 31; d++) {
      const option = document.createElement("option");
      option.value = String(d).padStart(2, "0");
      option.textContent = String(d).padStart(2, "0");
      daySelect.appendChild(option);
    }
  }

  // Populate months (1-12 with names)
  const monthNames = {
    en: ["January", "February", "March", "April", "May", "June",
         "July", "August", "September", "October", "November", "December"],
    fr: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
         "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
    ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
         "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  };

  if (monthSelect) {
    monthSelect.innerHTML = `<option value="" data-i18n="dobMonth">${t("dobMonth")}</option>`;
    const months = monthNames[currentLang] || monthNames.en;
    months.forEach((name, index) => {
      const option = document.createElement("option");
      option.value = String(index + 1).padStart(2, "0");
      option.textContent = name;
      monthSelect.appendChild(option);
    });
  }

  // Populate years (1900 to current year - 8)
  if (yearSelect) {
    yearSelect.innerHTML = `<option value="" data-i18n="dobYear">${t("dobYear")}</option>`;
    for (let y = currentYear - 8; y >= 1900; y--) {
      const option = document.createElement("option");
      option.value = String(y);
      option.textContent = String(y);
      yearSelect.appendChild(option);
    }
  }
}

// Update month names when language changes
const originalSetLang = setLang;
setLang = function(lang) {
  originalSetLang.call(this, lang);
  // Re-populate month names
  const monthSelect = document.getElementById("dob-month");
  if (monthSelect && langSelectValue !== lang) {
    const currentValue = monthSelect.value;
    const monthNames = {
      en: ["January", "February", "March", "April", "May", "June",
           "July", "August", "September", "October", "November", "December"],
      fr: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
           "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
      ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
           "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
    };
    const months = monthNames[lang] || monthNames.en;
    // Keep the first option (placeholder), update the rest
    for (let i = 1; i < monthSelect.options.length; i++) {
      monthSelect.options[i].textContent = months[i - 1];
    }
    monthSelect.value = currentValue;
  }
};

let langSelectValue = "";

function getSelectedDob() {
  const day = document.getElementById("dob-day")?.value;
  const month = document.getElementById("dob-month")?.value;
  const year = document.getElementById("dob-year")?.value;

  if (!day || !month || !year) return null;
  return `${year}-${month}-${day}`;
}

function validateDob() {
  const dob = getSelectedDob();
  const errEl = document.getElementById("date-of-birth-error");
  const dayInput = document.getElementById("dob-day");
  const monthInput = document.getElementById("dob-month");
  const yearInput = document.getElementById("dob-year");

  if (!dob) {
    if (dayInput) dayInput.classList.add("error");
    if (monthInput) monthInput.classList.add("error");
    if (yearInput) yearInput.classList.add("error");
    if (errEl) { errEl.textContent = t("errDobRequired"); errEl.classList.add("visible"); }
    return false;
  }

  const dobDate = new Date(dob);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (isNaN(dobDate) || dobDate > today) {
    if (dayInput) dayInput.classList.add("error");
    if (monthInput) monthInput.classList.add("error");
    if (yearInput) yearInput.classList.add("error");
    if (errEl) { errEl.textContent = t("errDobPast"); errEl.classList.add("visible"); }
    return false;
  }

  const ageMs = today - dobDate;
  const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
  if (ageYears < 8) {
    if (dayInput) dayInput.classList.add("error");
    if (monthInput) monthInput.classList.add("error");
    if (yearInput) yearInput.classList.add("error");
    if (errEl) { errEl.textContent = t("errDobAge"); errEl.classList.add("visible"); }
    return false;
  }

  if (dayInput) dayInput.classList.remove("error"); dayInput.classList.add("success");
  if (monthInput) monthInput.classList.remove("error"); monthInput.classList.add("success");
  if (yearInput) yearInput.classList.remove("error"); yearInput.classList.add("success");
  if (errEl) { errEl.textContent = ""; errEl.classList.remove("visible"); }
  return true;
}

const saved = getSavedLang();
setLang(saved);
initDatePicker();

// ---------------------------------------------------------------------------
// hCaptcha widget initialization (called by the hCaptcha API on load)
// ---------------------------------------------------------------------------
window.onHcaptchaLoad = () => {
  if (!HCAPTCHA_SITE_KEY) {
    console.warn("hCaptcha: site key not configured — CAPTCHA verification is disabled");
    return;
  }
  if (!window.hcaptcha) {
    console.warn("hCaptcha: library not loaded");
    return;
  }
  try {
    window.hcaptcha.render("hcaptcha-widget", {
      sitekey: HCAPTCHA_SITE_KEY,
      size: "invisible",
      callback: (token) => {
        hcaptchaToken = token;
        const err = document.getElementById("hcaptcha-error");
        if (err) { err.textContent = ""; err.classList.remove("visible"); }
      },
      "expired-callback": () => { hcaptchaToken = null; },
      "error-callback": () => { hcaptchaToken = null; },
    });
    hcaptchaConfigured = true;
  } catch (e) {
    console.warn("hCaptcha: failed to render widget", e);
  }
};

document.getElementById("year").textContent = new Date().getFullYear();