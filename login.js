/* ==========================================================================
   Trek Marathon — Admin Login Script
   - Language switching (EN / FR / AR) with persisted preference + RTL
   - Server-side admin authentication via /api/auth/login
   - Session token stored in localStorage
   ========================================================================== */

// ---------------------------------------------------------------------------
// Translation strings
// ---------------------------------------------------------------------------
const translations = {
  en: {
    siteTitle: "TREK",
    loginTitle: "Admin Login",
    loginDesc: "Enter your credentials to access the admin dashboard.",
    adminLink: "Admin Dashboard",
    langAria: "Choose language",

    username: "Username",
    password: "Password",
    loginBtn: "Login",

    successTitle: "Login Successful",
    redirecting: "Redirecting to dashboard...",

    errorTitle: "Login Failed",
    invalidCredentials: "Invalid username or password.",
    errorRequired: "Please enter both username and password.",

    backToSite: "← Back to Site",

    errUsernameRequired: "Please enter your username.",
    errPasswordRequired: "Please enter your password.",
  },
  fr: {
    siteTitle: "TREK",
    loginTitle: "Connexion Administrateur",
    loginDesc: "Entrez vos identifiants pour accéder au tableau de bord.",
    adminLink: "Tableau de bord administrateur",
    langAria: "Choisir la langue",

    username: "Nom d'utilisateur",
    password: "Mot de passe",
    loginBtn: "Se connecter",

    successTitle: "Connexion réussie",
    redirecting: "Redirection vers le tableau de bord...",

    errorTitle: "Échec de la connexion",
    invalidCredentials: "Nom d'utilisateur ou mot de passe invalide.",
    errorRequired: "Veuillez entrer votre nom d'utilisateur et votre mot de passe.",

    backToSite: "← Retour au site",

    errUsernameRequired: "Veuillez entrer votre nom d'utilisateur.",
    errPasswordRequired: "Veuillez entrer votre mot de passe.",
  },
  ar: {
    siteTitle: "TREK",
    loginTitle: "تسجيل دخول المسؤول",
    loginDesc: "أدخل بيانات اعتمادك للوصول إلى لوحة التحكم.",
    adminLink: "لوحة تحكم المسؤول",
    langAria: "اختر اللغة",

    username: "اسم المستخدم",
    password: "كلمة المرور",
    loginBtn: "دخول",

    successTitle: "تم تسجيل الدخول بنجاح",
    redirecting: "جاري التوجيه إلى لوحة التحكم...",

    errorTitle: "فشل تسجيل الدخول",
    invalidCredentials: "اسم المستخدم أو كلمة المرور غير صحيحة.",
    errorRequired: "يرجى إدخال اسم المستخدم وكلمة المرور.",

    backToSite: "← العودة للموقع",

    errUsernameRequired: "الرجاء إدخال اسم المستخدم.",
    errPasswordRequired: "الرجاء إدخال كلمة المرور.",
  },
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let currentLang = "en";

const LANG_KEY = "trek_lang";
const ADMIN_SESSION_KEY = "trek_admin_token";

// API configuration - change this for production deployment
const API_URL = "https://trek-api-a8h6.onrender.com";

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

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const val = translations[lang][key];
    if (val !== undefined) el.textContent = val;
  });

  document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    const key = el.getAttribute("data-i18n-attr");
    const val = translations[lang][key];
    if (val !== undefined) el.setAttribute(key, val);
  });

  document.querySelectorAll("[placeholder][data-i18n-attr='placeholder']").forEach((el) => {
    const key = el.getAttribute("data-i18n-key-placeholder");
    if (key && translations[lang][key] !== undefined) {
      el.placeholder = translations[lang][key];
    }
  });
}

function t(key) {
  return translations[currentLang][key] || key;
}

function initPlaceholderKeys() {
  const map = {
    "admin-username": "username",
    "admin-password": "password",
  };
  Object.entries(map).forEach(([id, key]) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute("data-i18n-key-placeholder", key);
  });
}

// ---------------------------------------------------------------------------
// Session management (server-side token)
// ---------------------------------------------------------------------------
function getAdminToken() {
  try {
    return localStorage.getItem(ADMIN_SESSION_KEY);
  } catch (e) {
    return null;
  }
}

function setAdminToken(token) {
  try {
    localStorage.setItem(ADMIN_SESSION_KEY, token);
  } catch (e) {
    // ignore
  }
}

function clearAdminToken() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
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

function validateUsername() {
  const input = document.getElementById("admin-username");
  const val = input.value.trim();
  if (!val) { showError("admin-username", t("errUsernameRequired")); return false; }
  showSuccess("admin-username");
  return true;
}

function validatePassword() {
  const input = document.getElementById("admin-password");
  const val = input.value;
  if (!val) { showError("admin-password", t("errPasswordRequired")); return false; }
  showSuccess("admin-password");
  return true;
}

// ---------------------------------------------------------------------------
// Form submission - server-side authentication
// ---------------------------------------------------------------------------
const form = document.getElementById("login-form");
const errorMessage = document.getElementById("login-error-message");
const errorMessageText = document.getElementById("login-error-message-text");
const successMessage = document.getElementById("login-success-message");
const submitBtn = form.querySelector('button[type="submit"]');

function hideMessages() {
  errorMessage.classList.remove("visible");
  successMessage.classList.remove("visible");
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const v1 = validateUsername();
  const v2 = validatePassword();

  if (!(v1 && v2)) return;

  const username = document.getElementById("admin-username").value.trim();
  const password = document.getElementById("admin-password").value;

  // UI: disable button, show loading
  submitBtn.disabled = true;
  submitBtn.textContent = "Logging in...";
  hideMessages();

  try {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || t("invalidCredentials"));
    }

    // Success - store session token
    setAdminToken(data.token);
    errorMessage.classList.remove("visible");
    successMessage.classList.add("visible");

    // Redirect to dashboard
    setTimeout(() => {
      window.location.href = "dashboard.html";
    }, 1500);

  } catch (error) {
    console.error("Login error:", error);
    errorMessageText.textContent = error.message;
    errorMessage.classList.add("visible");
    successMessage.classList.remove("visible");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = t("loginBtn");
  }
});

// Clear error states on user input
["admin-username", "admin-password"].forEach((id) => {
  const input = document.getElementById(id);
  input.addEventListener("input", () => clearFeedback(id));
  input.addEventListener("blur", () => {
    if (input.value.trim()) {
      if (id === "admin-username") validateUsername();
      if (id === "admin-password") validatePassword();
    } else {
      clearFeedback(id);
    }
  });
});

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------
document.getElementById("language-switcher")?.addEventListener("change", (e) => {
  setLang(e.target.value);
});

initPlaceholderKeys();

const saved = getSavedLang();
setLang(saved);

document.getElementById("year").textContent = new Date().getFullYear();