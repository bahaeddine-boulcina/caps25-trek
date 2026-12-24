/* ==========================================================================
   Trek Marathon — Admin Dashboard Script
   - Load registered candidates from localStorage
   - Search / filter by name, date of birth, or status
   - Accept/Deny functionality for admin
   - Print functionality for each list
   - Payment-proof preview modal with full-screen image view
   - Language switching (EN / FR / AR) with RTL
   ========================================================================== */

// Reuse the same translation strings from script.js by defining them here
// (kept inline so dashboard.html can stand alone)
const translations = {
  en: {
    siteTitle: "TREK",
    dashboardTitle: "TREK - Admin Dashboard",
    registeredCandidates: "View all registered subscribers and their payment proofs.",
    adminLink: "Admin Dashboard",
    langAria: "Choose language",
    totalCandidates: "Total Candidates",
    pendingCandidates: "Pending",
    acceptedCandidates: "Accepted",
    deniedCandidates: "Denied",
    searchPlaceholder: "Search by name or date of birth...",
    noCandidates: "No candidates found.",
    firstName: "First Name",
    lastName: "Last Name",
    dobCol: "Date of Birth",
    submittedCol: "Submitted On",
    paymentProofLabel: "Payment Proof",
    detailsTitle: "Candidate Details",
    viewDetails: "View Details",
    submittedOn: "Submitted on",
    noProof: "No payment proof uploaded.",
    close: "Close",
    acceptBtn: "Accept",
    denyBtn: "Deny",
    markPendingBtn: "Mark Pending",
    statusLabel: "Status",
    statusPending: "Pending",
    statusAccepted: "Accepted",
    statusDenied: "Denied",
    filterAll: "All",
    filterPending: "Pending",
    filterAccepted: "Accepted",
    filterDenied: "Denied",
    printList: "Print List",
    printPreview: "Print Preview",
    printBtn: "Print",
    printTitleAll: "All Candidates",
    printTitlePending: "Pending Candidates",
    printTitleAccepted: "Accepted Candidates",
    printTitleDenied: "Denied Candidates",
    confirmAccept: "Accept this registration?",
    confirmDeny: "Deny this registration?",
    confirmPending: "Mark as pending?",
    accepted: "Accepted",
    denied: "Denied",
    pending: "Pending",
    prev: "Prev",
    next: "Next",
    logoutBtn: "Logout",
  },
  fr: {
    siteTitle: "TREK",
    dashboardTitle: "TREK - Tableau de bord",
    registeredCandidates: "Voir tous les abonnés inscrits et leurs preuves de paiement.",
    adminLink: "Tableau de bord administrateur",
    langAria: "Choisir la langue",
    totalCandidates: "Total des candidats",
    pendingCandidates: "En attente",
    acceptedCandidates: "Acceptés",
    deniedCandidates: "Refusés",
    searchPlaceholder: "Rechercher par nom ou date de naissance...",
    noCandidates: "Aucun candidat trouvé.",
    firstName: "Prénom",
    lastName: "Nom de famille",
    dobCol: "Date de naissance",
    submittedCol: "Soumis le",
    paymentProofLabel: "Preuve de paiement",
    detailsTitle: "Détails du candidat",
    viewDetails: "Voir les détails",
    submittedOn: "Soumis le",
    noProof: "Aucune preuve de paiement déposée.",
    close: "Fermer",
    acceptBtn: "Accepter",
    denyBtn: "Refuser",
    markPendingBtn: "Marquer en attente",
    statusLabel: "Statut",
    statusPending: "En attente",
    statusAccepted: "Accepté",
    statusDenied: "Refusé",
    filterAll: "Tous",
    filterPending: "En attente",
    filterAccepted: "Acceptés",
    filterDenied: "Refusés",
    printList: "Imprimer la liste",
    printPreview: "Aperçu avant impression",
    printBtn: "Imprimer",
    printTitleAll: "Tous les candidats",
    printTitlePending: "Candidats en attente",
    printTitleAccepted: "Candidats acceptés",
    printTitleDenied: "Candidats refusés",
    confirmAccept: "Accepter cette inscription ?",
    confirmDeny: "Refuser cette inscription ?",
    confirmPending: "Marquer comme en attente ?",
    accepted: "Accepté",
    denied: "Refusé",
    pending: "En attente",
    prev: "Préc.",
    next: "Suiv.",
    logoutBtn: "Déconnexion",
  },
  ar: {
    siteTitle: "TREK",
    dashboardTitle: "TREK - لوحة التحكم",
    registeredCandidates: "عرض جميع المشتركين المسجلين وإثباتات الدفع الخاصة بهم.",
    adminLink: "لوحة تحكم المسؤول",
    langAria: "اختر اللغة",
    totalCandidates: "إجمالي المرشحين",
    pendingCandidates: "قيد الانتظار",
    acceptedCandidates: "مقبول",
    deniedCandidates: "مرفوض",
    searchPlaceholder: "البحث بالاسم أو تاريخ الميلاد...",
    noCandidates: "لا توجد نتائج.",
    firstName: "الاسم الأول",
    lastName: "الاسم الأخير",
    dobCol: "تاريخ الميلاد",
    submittedCol: "تاريخ الإرسال",
    paymentProofLabel: "إثبات الدفع",
    detailsTitle: "تفاصيل المرشح",
    viewDetails: "عرض التفاصيل",
    submittedOn: "تم الإرسال في",
    noProof: "لم يتم تحميل إثبات دفع.",
    close: "إغلاق",
    acceptBtn: "قبول",
    denyBtn: "رفض",
    markPendingBtn: "وضع في الانتظار",
    statusLabel: "الحالة",
    statusPending: "قيد الانتظار",
    statusAccepted: "مقبول",
    statusDenied: "مرفوض",
    filterAll: "الكل",
    filterPending: "قيد الانتظار",
    filterAccepted: "مقبول",
    filterDenied: "مرفوض",
    printList: "طباعة القائمة",
    printPreview: "معاينة الطباعة",
    printBtn: "طباعة",
    printTitleAll: "جميع المرشحين",
    printTitlePending: "المرشحون في الانتظار",
    printTitleAccepted: "المرشحون المقبولون",
    printTitleDenied: "المرشحون المرفوضون",
    confirmAccept: "قبول هذا التسجيل؟",
    confirmDeny: "رفض هذا التسجيل؟",
    confirmPending: "وضع في الانتظار؟",
    accepted: "مقبول",
    denied: "مرفوض",
    pending: "قيد الانتظار",
    prev: "السابق",
    next: "التالي",
    logoutBtn: "تسجيل الخروج",
  },
};

const LANG_KEY = "trek_lang";
const STORAGE_KEY = "trek_submissions";
const ADMIN_TOKEN_KEY = "trek_admin_token";

// API configuration - change this for production deployment
// For local development with docker-compose, use: http://localhost:3000
// For production, use: https://your-api.onrender.com
const API_URL = "https://trek-api-a8h6.onrender.com";

let currentLang = "en";
let allSubmissions = [];
let currentFilter = "all";
let currentSearch = "";
let currentPage = 1;
let totalPages = 1;
let totalCount = 0;
let stats = { total: 0, pending: 0, accepted: 0, denied: 0 };
let selectedSubmission = null;
let pollInterval = null;

// ---------------------------------------------------------------------------
// Language helpers
// ---------------------------------------------------------------------------
function getSavedLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && translations[saved]) return saved;
  } catch (e) {
    // ignore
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

  // Re-render filter tabs
  renderFilterTabs();
  render();
}

function t(key) {
  return translations[currentLang][key] || key;
}

// ---------------------------------------------------------------------------
// Admin authentication (server-side token)
// ---------------------------------------------------------------------------
function getAdminToken() {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch (e) {
    return null;
  }
}

function setAdminToken(token) {
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch (e) {
    // ignore
  }
}

function clearAdminToken() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function verifyAdminSession() {
  const token = getAdminToken();
  if (!token) return false;

  try {
    const response = await fetch(`${API_URL}/api/auth/verify`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      clearAdminToken();
      return false;
    }
    return true;
  } catch (e) {
    clearAdminToken();
    return false;
  }
}

async function requireAdminAuth() {
  const isValid = await verifyAdminSession();
  if (!isValid) {
    window.location.href = "login.html";
    return false;
  }
  return true;
}

async function logoutAdmin() {
  const token = getAdminToken();
  if (token) {
    try {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (e) {
      // ignore logout errors
    }
  }
  clearAdminToken();
  window.location.href = "login.html";
}

function getAuthHeaders() {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------
async function loadStats() {
  try {
    const response = await fetch(`${API_URL}/api/submissions/stats`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error("Failed to fetch stats");
    stats = await response.json();

    const statTotal = document.getElementById("stat-total");
    const statPending = document.getElementById("stat-pending");
    const statAccepted = document.getElementById("stat-accepted");
    const statDenied = document.getElementById("stat-denied");

    if (statTotal) statTotal.textContent = stats.total;
    if (statPending) statPending.textContent = stats.pending;
    if (statAccepted) statAccepted.textContent = stats.accepted;
    if (statDenied) statDenied.textContent = stats.denied;
  } catch (e) {
    console.warn("Failed to fetch stats", e);
  }
}

async function loadSubmissions() {
  try {
    const params = new URLSearchParams();
    if (currentFilter !== "all") params.append("status", currentFilter);
    if (currentSearch) params.append("search", currentSearch);
    params.append("page", currentPage);
    params.append("limit", "10");

    const response = await fetch(`${API_URL}/api/submissions?${params.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error("Failed to fetch submissions");

    const data = await response.json();
    allSubmissions = data.submissions || [];
    totalPages = data.pagination?.totalPages || 1;
    totalCount = data.pagination?.total || 0;
    currentPage = data.pagination?.page || 1;
  } catch (e) {
    allSubmissions = [];
    console.warn("Failed to fetch submissions", e);
  }
  render();
}

function startPolling() {
  if (pollInterval) clearInterval(pollInterval);
  // Poll every 5 seconds for new submissions
  pollInterval = setInterval(async () => {
    await loadStats();
    await loadSubmissions();
  }, 5000);
}

function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
const candidateList = document.getElementById("candidate-list");
const emptyState = document.getElementById("empty-state");
const searchInput = document.getElementById("candidate-search");

function formatDate(isoString) {
  if (!isoString) return "-";
  const d = new Date(isoString);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function getStatusLabel(status) {
  switch (status) {
    case "accepted": return t("accepted");
    case "denied": return t("denied");
    case "pending":
    default: return t("pending");
  }
}

function getStatusClass(status) {
  return `status-${status}`;
}

function renderFilterTabs() {
  const tabs = document.querySelectorAll(".filter-tab");
  tabs.forEach(tab => {
    const filter = tab.getAttribute("data-filter");
    const key = `filter${filter.charAt(0).toUpperCase() + filter.slice(1)}`;
    tab.textContent = t(key);
  });
}

function render() {
  // Apply search filter on top of status filter
  let filtered = allSubmissions;
  if (currentFilter !== "all") {
    filtered = filtered.filter(s => s.paymentStatus === currentFilter);
  }
  if (currentSearch) {
    const query = currentSearch.toLowerCase().trim();
    filtered = filtered.filter((s) => {
      const haystack = `${s.firstName} ${s.lastName} ${s.dateOfBirth}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  // Clear list
  candidateList.innerHTML = "";

  if (filtered.length === 0) {
    if (emptyState) emptyState.style.display = "block";
    return;
  }
  if (emptyState) emptyState.style.display = "none";

  filtered.forEach((sub) => {
    const card = document.createElement("article");
    card.className = "candidate-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${t("viewDetails")}: ${sub.firstName} ${sub.lastName}`);
    card.dataset.id = sub.id;
    card.addEventListener("click", (e) => {
      // Don't open modal if clicking on action buttons
      if (e.target.closest(".candidate-actions")) return;
      openModal(sub);
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") openModal(sub);
    });

    const hasProof = !!sub.paymentProof;
    const proofThumb = hasProof
      ? `<img src="${escapeHtml(sub.paymentProof)}" alt="payment proof" class="proof-thumb">`
      : `<span class="proof-empty">—</span>`;

    const statusLabel = getStatusLabel(sub.paymentStatus);
    const statusClass = getStatusClass(sub.paymentStatus);

    card.innerHTML = `
      <div class="candidate-info">
        <h4>${escapeHtml(sub.firstName)} ${escapeHtml(sub.lastName)}</h4>
        <p><strong>${t("dobCol")}:</strong> ${formatDate(sub.dateOfBirth)}</p>
        <p><strong>${t("submittedCol")}:</strong> ${formatDate(sub.submittedAt)}</p>
        <span class="status-badge ${statusClass}">${statusLabel}</span>
      </div>
      <div class="candidate-proof">
        ${proofThumb}
      </div>
      <div class="candidate-actions">
        <button class="btn-view" type="button" data-id="${sub.id}">${t("viewDetails")}</button>
      </div>
    `;

    // Add click handler for view button
    const viewBtn = card.querySelector(".btn-view");
    viewBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openModal(sub);
    });

    candidateList.appendChild(card);
  });

  // Pagination controls
  const paginationContainer = document.getElementById("pagination-controls");
  if (paginationContainer) {
    if (totalPages <= 1) {
      paginationContainer.innerHTML = "";
    } else {
      const prevDisabled = currentPage <= 1 ? "disabled" : "";
      const nextDisabled = currentPage >= totalPages ? "disabled" : "";
      paginationContainer.innerHTML = `
        <div class="pagination">
          <button class="btn btn-outline pagination-btn" data-page="${currentPage - 1}" ${prevDisabled}>${t("prev")}</button>
          <span class="pagination-page">${currentPage} / ${totalPages}</span>
          <button class="btn btn-outline pagination-btn" data-page="${currentPage + 1}" ${nextDisabled}>${t("next")}</button>
        </div>
      `;
      paginationContainer.querySelectorAll(".pagination-btn:not([disabled])").forEach(btn => {
        btn.addEventListener("click", () => {
          currentPage = parseInt(btn.getAttribute("data-page"));
          loadSubmissions();
        });
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Modal (detail view with payment proof)
// ---------------------------------------------------------------------------
const modal = document.getElementById("candidate-modal");
const modalBackdrop = document.getElementById("modal-backdrop");
const modalClose = document.getElementById("modal-close");
const modalCloseBtn = document.getElementById("modal-close-btn");
const modalAcceptBtn = document.getElementById("modal-accept-btn");
const modalDenyBtn = document.getElementById("modal-deny-btn");
const modalPendingBtn = document.getElementById("modal-pending-btn");

const detailFirstName = document.getElementById("detail-first-name");
const detailLastName = document.getElementById("detail-last-name");
const detailDob = document.getElementById("detail-dob");
const detailSubmitted = document.getElementById("detail-submitted");
const detailStatus = document.getElementById("detail-status");
const detailProofImg = document.getElementById("detail-proof-img");
const detailProofEmpty = document.getElementById("detail-proof-empty");

function openModal(sub) {
  selectedSubmission = sub;

  detailFirstName.textContent = escapeHtml(sub.firstName);
  detailLastName.textContent = escapeHtml(sub.lastName);
  detailDob.textContent = formatDate(sub.dateOfBirth);
  detailSubmitted.textContent = formatDate(sub.submittedAt);
  detailStatus.textContent = getStatusLabel(sub.paymentStatus);
  detailStatus.className = `detail-value ${getStatusClass(sub.paymentStatus)}`;

  if (sub.paymentProof) {
    detailProofImg.src = sub.paymentProof;
    detailProofImg.alt = "payment proof";
    detailProofImg.style.display = "block";
    detailProofEmpty.style.display = "none";
  } else {
    detailProofImg.style.display = "none";
    detailProofEmpty.style.display = "block";
  }

  // Show/hide action buttons based on current status
  modalAcceptBtn.style.display = sub.paymentStatus !== "accepted" ? "inline-flex" : "none";
  modalDenyBtn.style.display = sub.paymentStatus !== "denied" ? "inline-flex" : "none";
  modalPendingBtn.style.display = sub.paymentStatus !== "pending" ? "inline-flex" : "none";

  modal.classList.add("visible");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  modal.classList.remove("visible");
  document.body.style.overflow = "";
  selectedSubmission = null;
}

modalClose.addEventListener("click", closeModal);
modalCloseBtn.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", closeModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal.classList.contains("visible")) closeModal();
});

// ---------------------------------------------------------------------------
// Action buttons (Accept/Deny/Pending)
// ---------------------------------------------------------------------------
async function updateSubmissionStatus(status) {
  if (!selectedSubmission) return;

  const confirmMessages = {
    accepted: t("confirmAccept"),
    denied: t("confirmDeny"),
    pending: t("confirmPending"),
  };

  if (!confirm(confirmMessages[status])) return;

  try {
    const response = await fetch(`${API_URL}/api/submissions/${selectedSubmission.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ paymentStatus: status }),
    });

    if (!response.ok) throw new Error("Failed to update status");

    const updated = await response.json();

    // Update local data
    selectedSubmission.paymentStatus = status;
    const idx = allSubmissions.findIndex(s => s.id === selectedSubmission.id);
    if (idx !== -1) allSubmissions[idx].paymentStatus = status;

    closeModal();
    loadStats();
    render();
  } catch (error) {
    console.error("Failed to update status:", error);
    alert("Failed to update status. Please try again.");
  }
}

modalAcceptBtn.addEventListener("click", () => updateSubmissionStatus("accepted"));
modalDenyBtn.addEventListener("click", () => updateSubmissionStatus("denied"));
modalPendingBtn.addEventListener("click", () => updateSubmissionStatus("pending"));

// ---------------------------------------------------------------------------
// Full-screen Image Modal
// ---------------------------------------------------------------------------
const imageModal = document.getElementById("image-modal");
const imageModalBackdrop = document.getElementById("image-modal-backdrop");
const imageModalClose = document.getElementById("image-modal-close");
const fullscreenImage = document.getElementById("fullscreen-image");
const detailProofImgEl = document.getElementById("detail-proof-img");

function openImageModal(src) {
  fullscreenImage.src = src;
  imageModal.classList.add("visible");
  document.body.style.overflow = "hidden";
}

function closeImageModal() {
  imageModal.classList.remove("visible");
  document.body.style.overflow = "";
  fullscreenImage.src = "";
}

detailProofImgEl.addEventListener("click", () => {
  if (detailProofImgEl.src) openImageModal(detailProofImgEl.src);
});

imageModalClose.addEventListener("click", closeImageModal);
imageModalBackdrop.addEventListener("click", closeImageModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && imageModal.classList.contains("visible")) closeImageModal();
});

// ---------------------------------------------------------------------------
// Print Modal
// ---------------------------------------------------------------------------
const printModal = document.getElementById("print-modal");
const printModalBackdrop = document.getElementById("print-modal-backdrop");
const printModalClose = document.getElementById("print-modal-close");
const printCancelBtn = document.getElementById("print-cancel-btn");
const printConfirmBtn = document.getElementById("print-confirm-btn");
const printPreviewContent = document.getElementById("print-preview-content");
const printBtn = document.getElementById("print-btn");

function getFilterTitle() {
  switch (currentFilter) {
    case "pending": return t("printTitlePending");
    case "accepted": return t("printTitleAccepted");
    case "denied": return t("printTitleDenied");
    default: return t("printTitleAll");
  }
}

function openPrintModal() {
  // Generate print preview content
  let filtered = allSubmissions;
  if (currentFilter !== "all") {
    filtered = filtered.filter(s => s.paymentStatus === currentFilter);
  }
  if (currentSearch) {
    const query = currentSearch.toLowerCase().trim();
    filtered = filtered.filter((s) => {
      const haystack = `${s.firstName} ${s.lastName} ${s.dateOfBirth}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  const rows = filtered.map((sub, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(sub.firstName)} ${escapeHtml(sub.lastName)}</td>
      <td>${formatDate(sub.dateOfBirth)}</td>
      <td>${formatDate(sub.submittedAt)}</td>
      <td><span class="status-badge ${getStatusClass(sub.paymentStatus)}">${getStatusLabel(sub.paymentStatus)}</span></td>
      <td>${sub.paymentProof ? `<img src="${escapeHtml(sub.paymentProof)}" alt="proof" class="print-proof-thumb">` : "—"}</td>
    </tr>
  `).join("");

  printPreviewContent.innerHTML = `
    <div class="print-header">
      <h2>${getFilterTitle()}</h2>
      <p>${t("dashboardTitle")} - ${new Date().toLocaleDateString()}</p>
      <p>${t("totalCandidates")}: ${filtered.length}</p>
    </div>
    <table class="print-table">
      <thead>
        <tr>
          <th>#</th>
          <th>${t("firstName")} ${t("lastName")}</th>
          <th>${t("dobCol")}</th>
          <th>${t("submittedCol")}</th>
          <th>${t("statusLabel")}</th>
          <th>${t("paymentProofLabel")}</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  `;

  printModal.classList.add("visible");
  document.body.style.overflow = "hidden";
}

function closePrintModal() {
  printModal.classList.remove("visible");
  document.body.style.overflow = "";
}

function doPrint() {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Popup blocked! Please allow popups for this site to print.");
    return;
  }
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${getFilterTitle()}</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 20px; }
        .print-header { text-align: center; margin-bottom: 20px; }
        .print-header h2 { margin: 0 0 10px; color: #2e7d5b; }
        .print-header p { margin: 5px 0; color: #666; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
        th { background: #f5f5f5; font-weight: 600; }
        .status-badge { padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600; }
        .status-pending { background: #fff3cd; color: #856404; }
        .status-accepted { background: #d4edda; color: #155724; }
        .status-denied { background: #f8d7da; color: #721c24; }
        .print-proof-thumb { width: 50px; height: 50px; object-fit: cover; border-radius: 4px; }
        @media print { .no-print { display: none; } }
      </style>
    </head>
    <body>
      ${printPreviewContent.innerHTML}
      <script>window.onload = () => window.print();<\/script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

printBtn.addEventListener("click", openPrintModal);
printModalClose.addEventListener("click", closePrintModal);
printCancelBtn.addEventListener("click", closePrintModal);
printModalBackdrop.addEventListener("click", closePrintModal);
printConfirmBtn.addEventListener("click", () => {
  doPrint();
  closePrintModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && printModal.classList.contains("visible")) closePrintModal();
});

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------
searchInput.addEventListener("input", (e) => {
  currentSearch = e.target.value;
  currentPage = 1;
  loadSubmissions(); // Reload from API with search param
});

// ---------------------------------------------------------------------------
// Filter tabs
// ---------------------------------------------------------------------------
document.querySelectorAll(".filter-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    // Update active state
    document.querySelectorAll(".filter-tab").forEach(t => {
      t.classList.remove("active");
      t.setAttribute("aria-selected", "false");
    });
    tab.classList.add("active");
    tab.setAttribute("aria-selected", "true");

    currentFilter = tab.getAttribute("data-filter");
    currentPage = 1;
    loadSubmissions(); // Reload from API with filter param
  });
});

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
// Check admin authentication first (async)
async function init() {
  const isAuthenticated = await requireAdminAuth();
  if (!isAuthenticated) {
    // requireAdminAuth redirects to login.html, so this won't execute if not authenticated
    return;
  }

  // Add logout button handler
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", logoutAdmin);
  }

  document.getElementById("language-switcher").addEventListener("change", (e) => {
    setLang(e.target.value);
  });

  const saved = getSavedLang();
  setLang(saved);

  loadStats();
  loadSubmissions();
  startPolling();

  document.getElementById("year").textContent = new Date().getFullYear();
}

init();