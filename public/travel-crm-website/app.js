/* ==========================================================================
   FleetCRM Complete Web Application Logic (app.js)
   - Only Mobile Number + Password Login & Registration (No Email Login)
   - Left Sidebar is ALWAYS visible on the left; selecting any New Form keeps
     the form on the RIGHT SIDE of the sidebar
   - In all forms, Details Entry Tabs and input fields are placed SIDE BY SIDE
   - Dedicated GST Select Tabs (0% No GST, 5% GST, 12% GST, 18% GST) with live
     CGST + SGST + Grand Total calculation
   - Next Service Note placed at the very end of the Vehicle Form
   ========================================================================== */

const STORAGE_KEYS = {
  ACCOUNTS: 'fleetcrm_mobile_accounts',
  SESSION: 'fleetcrm_active_mobile_session',
  DATA_PREFIX: 'fleetcrm_user_data_'
};

const SECTIONS = [
  { id: 'DASHBOARD', title: 'Dashboard Overview', icon: '&#129517;', tint: '#38BDF8' },
  { id: 'LEADS', title: 'Leads', icon: '&#128100;', tint: '#FBBF24' },
  { id: 'BOOKING_HISTORY', title: 'Booking History', icon: '&#128197;', tint: '#38BDF8' },
  { id: 'INVOICES_BILLING', title: 'Invoices History', icon: '&#129534;', tint: '#34D399' },
  { id: 'GST_TAX', title: 'GST Select & Tax Details', icon: '&#37;', tint: '#2DD4BF' },
  { id: 'VEHICLES_MAINTENANCE', title: 'Vehicles Maintenance', icon: '&#128663;', tint: '#FACC15' },
  { id: 'DRIVER_ROSTER', title: 'Driver Roster', icon: '&#129706;', tint: '#F472B6' },
  { id: 'TRIP_EXPENSES', title: 'Trip Details & Expenses', icon: '&#8645;', tint: '#FB7185' },
  { id: 'CUSTOMERS_ACCOUNTS', title: 'Customer Data', icon: '&#128101;', tint: '#38BDF8' },
  { id: 'USER_ROLES', title: 'User Accounts & Roles', icon: '&#128272;', tint: '#C4B5FD' },
  { id: 'REPORTS_EXPORT', title: 'Reports & Export', icon: '&#128202;', tint: '#4ADE80' },
  { id: 'SYSTEM_SETTINGS', title: 'System Settings', icon: '&#9881;', tint: '#E2E8F0' }
];

const INFLOW_CATEGORIES = [
  'All Inflows',
  'GST Tax Tab',
  'Realized (Paid)',
  'Pending Receivables',
  'Sedans',
  'Compact SUVs',
  'SUVs',
  'Tourist Travellers'
];

const GST_SLABS = [
  { rate: 0, label: '0% (No GST)', sub: 'Exempt / Zero Tax' },
  { rate: 5, label: '5% GST', sub: '2.5% CGST + 2.5% SGST' },
  { rate: 12, label: '12% GST', sub: '6% CGST + 6% SGST' },
  { rate: 18, label: '18% GST', sub: '9% CGST + 9% SGST' }
];

let state = {
  authMode: 'login',
  activeMobile: '',
  selectedSection: 'DASHBOARD',
  selectedInflowCategory: 'All Inflows',
  selectedVehicleTab: 0, // 0 = Vehicles & Documents, 1 = Vehicle Maintenance
  selectedGstFilterTab: 'ALL', // 'ALL', '0', '5', '12', '18'
  activeFormGstRate: 5,
  editingBookingId: null,
  editingVehicleId: null,
  editingDriverId: null,
  editingCustomerId: null,
  bookings: [],
  drivers: [],
  vehicles: [],
  leads: [],
  customers: [],
  settings: {
    agencyName: '',
    agencyGstin: '',
    defaultGstPercent: 5
  }
};

function todayDdMmYyyy() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatInr(amount) {
  const num = Number(amount) || 0;
  return '₹' + num.toLocaleString('en-IN');
}

function normalizeMobile(raw) {
  return String(raw || '').replace(/\D/g, '').slice(-10);
}

function focusStepSection(stepElementId, tabBtn) {
  if (tabBtn && tabBtn.parentElement) {
    Array.from(tabBtn.parentElement.children).forEach(c => c.classList.remove('active'));
    tabBtn.classList.add('active');
  }
  const el = document.getElementById(stepElementId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const firstInput = el.querySelector('input, select, textarea');
    if (firstInput) firstInput.focus();
  }
}

/* ==========================================================================
   GST SELECT TAB COMPONENT (ALL 4 TABS SIDE BY SIDE)
   ========================================================================== */
function renderGstSelectTabsHtml(currentRate, onSelectFnName) {
  const numericRate = Number(currentRate) || 0;
  const tabs = GST_SLABS.map(s => {
    const isActive = numericRate === s.rate;
    return `
      <button type="button" class="gst-tab-option ${isActive ? 'active' : ''}" onclick="${onSelectFnName}(${s.rate})">
        <span class="gst-tab-rate">${s.label}</span>
        <span class="gst-tab-sub">${s.sub}</span>
      </button>
    `;
  }).join('');

  return `
    <div class="gst-select-tabs-container">
      <div class="gst-select-header">
        <span class="gst-select-title">&#37; GST SELECT TAB (Side-by-Side Tax Slabs)</span>
        <span class="gst-select-badge" id="active-gst-badge">Selected: ${numericRate}% GST</span>
      </div>
      <div class="gst-tabs-grid">
        ${tabs}
      </div>
    </div>
  `;
}

/* ==========================================================================
   MOBILE NUMBER + PASSWORD AUTHENTICATION (NO EMAIL LOGIN)
   ========================================================================== */
function getAccounts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.ACCOUNTS) || '{}');
  } catch (_) {
    return {};
  }
}

function saveAccounts(accounts) {
  localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
}

function switchAuthTab(mode) {
  state.authMode = mode;
  document.getElementById('tab-login').classList.toggle('active', mode === 'login');
  document.getElementById('tab-register').classList.toggle('active', mode === 'register');
  document.getElementById('confirm-password-group').style.display = mode === 'register' ? 'block' : 'none';
  document.getElementById('forgot-password-row').style.display = mode === 'login' ? 'block' : 'none';
  document.getElementById('auth-submit-btn').textContent = mode === 'login' ? 'Login' : 'Register & Login';
  hideAuthAlert();
}

function showAuthAlert(msg, type = 'error') {
  const el = document.getElementById('auth-alert');
  el.textContent = msg;
  el.className = `alert-banner ${type}`;
  el.style.display = 'block';
}

function hideAuthAlert() {
  const el = document.getElementById('auth-alert');
  if (el) el.style.display = 'none';
}

function handleAuthSubmit(e) {
  e.preventDefault();
  const mobile = normalizeMobile(document.getElementById('auth-mobile').value);
  const password = document.getElementById('auth-password').value;
  const confirmPassword = document.getElementById('auth-confirm-password').value;

  if (mobile.length !== 10) {
    return showAuthAlert('Enter a valid 10-digit mobile number.');
  }
  if (password.length < 4) {
    return showAuthAlert('Password must be at least 4 characters.');
  }

  const accounts = getAccounts();
  if (state.authMode === 'register') {
    if (password !== confirmPassword) {
      return showAuthAlert('Passwords do not match.');
    }
    accounts[mobile] = { password };
    saveAccounts(accounts);
    completeMobileLogin(mobile);
  } else {
    if (!accounts[mobile]) {
      return showAuthAlert('Mobile number not registered. Tap Register to create login.');
    }
    if (accounts[mobile].password !== password) {
      return showAuthAlert('Incorrect mobile number or password.');
    }
    completeMobileLogin(mobile);
  }
}

function completeMobileLogin(mobile) {
  state.activeMobile = mobile;
  localStorage.setItem(STORAGE_KEYS.SESSION, mobile);
  loadUserData(mobile);
  document.getElementById('auth-view').style.display = 'none';
  document.getElementById('app-view').style.display = 'flex';
  renderApp();
}

function signOutMobile() {
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  state.activeMobile = '';
  document.getElementById('app-view').style.display = 'none';
  document.getElementById('auth-view').style.display = 'flex';
  document.getElementById('auth-password').value = '';
}

function openResetPasswordModal() {
  const currentMobile = document.getElementById('auth-mobile').value || '';
  openModal(`
    <div class="modal-wave-header">
      <div>
        <div class="modal-badge-pill">MOBILE PASSWORD RESET</div>
        <div class="modal-title">Reset Password</div>
      </div>
      <button class="back-white-btn" onclick="closeModal()">&#10005;</button>
    </div>
    <form onsubmit="submitPasswordReset(event)">
      <div class="modal-body-scroll">
        <div class="step-card">
          <div class="step-card-body">
            <div class="field-group">
              <label class="field-label">Registered 10-Digit Mobile Number</label>
              <div class="input-box">
                <span class="input-prefix">+91</span>
                <input type="tel" id="reset-mobile" maxlength="10" value="${currentMobile}" required />
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">New Password</label>
              <div class="input-box">
                <input type="password" id="reset-new-pwd" placeholder="Enter new password" required />
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Confirm New Password</label>
              <div class="input-box">
                <input type="password" id="reset-confirm-pwd" placeholder="Confirm new password" required />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-footer-bar">
        <button type="submit" class="btn-save-green">Update Password</button>
        <button type="button" class="btn-cancel-outline" onclick="closeModal()">Cancel</button>
      </div>
    </form>
  `);
}

function submitPasswordReset(e) {
  e.preventDefault();
  const mobile = normalizeMobile(document.getElementById('reset-mobile').value);
  const newPwd = document.getElementById('reset-new-pwd').value;
  const confirmPwd = document.getElementById('reset-confirm-pwd').value;
  const accounts = getAccounts();
  if (mobile.length !== 10 || !accounts[mobile]) {
    alert('Mobile number is not registered.');
    return;
  }
  if (newPwd.length < 4 || newPwd !== confirmPwd) {
    alert('Passwords must match and be at least 4 characters.');
    return;
  }
  accounts[mobile].password = newPwd;
  saveAccounts(accounts);
  closeModal();
  switchAuthTab('login');
  document.getElementById('auth-mobile').value = mobile;
  showAuthAlert(`Password updated for +91 ${mobile}. Please login.`, 'success');
}

/* ==========================================================================
   LOCAL USER DATA PERSISTENCE (SCOPED PER LOGGED-IN MOBILE NUMBER)
   ========================================================================== */
function loadUserData(mobile) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DATA_PREFIX + mobile);
    if (!raw) {
      state.bookings = [];
      state.drivers = [];
      state.vehicles = [];
      state.leads = [];
      state.customers = [];
      return;
    }
    const parsed = JSON.parse(raw);
    state.bookings = parsed.bookings || [];
    state.drivers = parsed.drivers || [];
    state.vehicles = parsed.vehicles || [];
    state.leads = parsed.leads || [];
    state.customers = parsed.customers || [];
    state.settings = parsed.settings || { agencyName: '', agencyGstin: '', defaultGstPercent: 5 };
    state.activeFormGstRate = Number(state.settings.defaultGstPercent) || 0;
  } catch (_) {}
}

function saveUserData() {
  if (!state.activeMobile) return;
  const payload = {
    bookings: state.bookings,
    drivers: state.drivers,
    vehicles: state.vehicles,
    leads: state.leads,
    customers: state.customers,
    settings: state.settings
  };
  localStorage.setItem(STORAGE_KEYS.DATA_PREFIX + state.activeMobile, JSON.stringify(payload));
}

function showStatusBanner(msg) {
  const banner = document.getElementById('status-banner');
  banner.textContent = msg + ' (Click to dismiss)';
  banner.style.display = 'block';
}

function hideStatusBanner() {
  document.getElementById('status-banner').style.display = 'none';
}

function toggleMobileSidebar() {
  const sb = document.getElementById('crm-sidebar');
  if (sb) sb.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function selectSection(sectionId) {
  state.selectedSection = sectionId;
  closeModal();
  renderApp();
}

function resetEditingStateAndFocusForm() {
  state.editingBookingId = null;
  state.editingVehicleId = null;
  state.editingDriverId = null;
  state.editingCustomerId = null;
  renderApp();
  const formCard = document.querySelector('.inline-webpage-form-card');
  if (formCard) {
    formCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const firstInput = formCard.querySelector('input');
    if (firstInput) firstInput.focus();
  }
}

/* ==========================================================================
   MAIN RENDERING ENGINE (SIDEBAR ON LEFT + ACTIVE FORM ON RIGHT SIDE)
   ========================================================================== */
function renderApp() {
  renderSidebar();
  const isDashboard = state.selectedSection === 'DASHBOARD';
  document.getElementById('module-wave-backdrop').style.display = isDashboard ? 'none' : 'block';
  document.getElementById('dashboard-top-heading').style.display = isDashboard ? 'block' : 'none';
  document.getElementById('module-top-car-icon').style.display = isDashboard ? 'none' : 'block';

  const container = document.getElementById('section-content');
  switch (state.selectedSection) {
    case 'DASHBOARD':
      container.innerHTML = renderDashboardSection();
      break;
    case 'LEADS':
      container.innerHTML = renderLeadsSection();
      break;
    case 'BOOKING_HISTORY':
      container.innerHTML = renderBookingHistorySection();
      break;
    case 'INVOICES_BILLING':
      container.innerHTML = renderInvoicesSection();
      break;
    case 'GST_TAX':
      container.innerHTML = renderGstTaxSection();
      break;
    case 'VEHICLES_MAINTENANCE':
      container.innerHTML = renderVehiclesSection();
      break;
    case 'DRIVER_ROSTER':
      container.innerHTML = renderDriversSection();
      break;
    case 'TRIP_EXPENSES':
      container.innerHTML = renderTripExpensesSection();
      break;
    case 'CUSTOMERS_ACCOUNTS':
      container.innerHTML = renderCustomersSection();
      break;
    case 'USER_ROLES':
      container.innerHTML = renderUserRolesSection();
      break;
    case 'REPORTS_EXPORT':
      container.innerHTML = renderReportsSection();
      break;
    case 'SYSTEM_SETTINGS':
      container.innerHTML = renderSettingsSection();
      break;
  }
}

function renderSidebar() {
  const nav = document.getElementById('sidebar-nav-container');
  nav.innerHTML = SECTIONS.map((sec, idx) => {
    const isSelected = state.selectedSection === sec.id;
    const badge = sec.id === 'DRIVER_ROSTER' && state.drivers.length > 0
      ? `<span class="sidebar-badge">${state.drivers.length}</span>`
      : '';
    return `
      <button class="sidebar-nav-item ${isSelected ? 'active' : ''}" onclick="selectSection('${sec.id}')">
        <span class="sidebar-nav-icon" style="color:${isSelected ? '#FFFFFF' : sec.tint};">${sec.icon}</span>
        <span>${sec.title}</span>
        ${badge}
      </button>
      ${idx < SECTIONS.length - 1 && !isSelected ? '<div class="sidebar-divider"></div>' : ''}
    `;
  }).join('');
}

function renderModuleHeader(title, actionLabel, onActionClickJs) {
  const actionBtn = actionLabel
    ? `<button class="module-primary-action-btn" onclick="${onActionClickJs}"><span>&#43;</span> <span>${actionLabel}</span></button>`
    : '';
  return `
    <div class="module-header-row">
      <div class="module-header-left">
        <button class="back-white-btn" onclick="selectSection('DASHBOARD')" title="Back to Dashboard Overview">&#8592;</button>
        <h2 class="module-header-title">${title}</h2>
      </div>
      ${actionBtn}
    </div>
  `;
}

/* ==========================================================================
   1. DASHBOARD OVERVIEW (12 VIBRANT GRADIENT WAVE KPI CARDS)
   ========================================================================== */
function renderDashboardSection() {
  const valid = state.bookings.filter(b => b.tripStatus !== 'Cancelled');
  const today = todayDdMmYyyy();
  const todaysTrips = valid.filter(b => b.tripDate === today).length;
  const totalRevenue = valid.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const realizedRevenue = valid.filter(b => b.paymentStatus === 'Paid').reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const pendingRevenue = valid.filter(b => b.paymentStatus !== 'Paid').reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const totalGst = valid.reduce((s, b) => s + (Number(b.gstAmount) || 0), 0);
  const tripExpenses = valid.reduce((s, b) => s + (Number(b.expenseAmount) || 0), 0);
  const maintExpenses = state.vehicles.reduce((s, v) => s + (Number(v.maintenanceCost) || 0), 0);
  const totalExpenses = tripExpenses + maintExpenses;
  const netProfit = totalRevenue - totalExpenses - totalGst;

  const kpis = [
    { title: 'TOTAL BOOKINGS', value: valid.length, sub: 'Saved bookings', badge: 'Open →', section: 'BOOKING_HISTORY', grad: 'linear-gradient(135deg,#0058DF,#008BF8,#0EA5E9)', icon: '&#128197;' },
    { title: "TODAY'S TRIPS", value: todaysTrips, sub: today, badge: 'Trips →', section: 'BOOKING_HISTORY', grad: 'linear-gradient(135deg,#0284C7,#06B6D4,#22D3EE)', icon: '&#128663;' },
    { title: 'GROSS REVENUE', value: formatInr(totalRevenue), sub: 'Total billed', badge: 'Invoices →', section: 'INVOICES_BILLING', grad: 'linear-gradient(135deg,#0D9B5C,#10B981,#34D399)', icon: '&#128176;' },
    { title: 'REALIZED (PAID)', value: formatInr(realizedRevenue), sub: 'Collected inflows', badge: 'Paid →', section: 'INVOICES_BILLING', grad: 'linear-gradient(135deg,#0891B2,#06B6D4,#2DD4BF)', icon: '&#9989;' },
    { title: 'PENDING DUES', value: formatInr(pendingRevenue), sub: 'Receivables', badge: 'Collect →', section: 'CUSTOMERS_ACCOUNTS', grad: 'linear-gradient(135deg,#E11D48,#F43F5E,#FB7185)', icon: '&#9203;' },
    { title: 'GST COLLECTED', value: formatInr(totalGst), sub: 'Tax (' + (state.settings.defaultGstPercent || 0) + '% Slab)', badge: 'GST Tab →', section: 'GST_TAX', grad: 'linear-gradient(135deg,#6D28D9,#7C3AED,#A855F7)', icon: '&#37;' },
    { title: 'TRIP & FLEET EXPENSES', value: formatInr(totalExpenses), sub: 'Fuel, toll & service', badge: 'Expenses →', section: 'TRIP_EXPENSES', grad: 'linear-gradient(135deg,#EA580C,#F97316,#FBBF24)', icon: '&#9981;' },
    { title: 'NET OPERATING PROFIT', value: formatInr(netProfit), sub: 'After expenses & GST', badge: 'Reports →', section: 'REPORTS_EXPORT', grad: 'linear-gradient(135deg,#2563EB,#3B82F6,#60A5FA)', icon: '&#128200;' },
    { title: 'FLEET VEHICLES', value: state.vehicles.length, sub: 'Registered vehicles', badge: 'Fleet →', section: 'VEHICLES_MAINTENANCE', grad: 'linear-gradient(135deg,#4F46E5,#6366F1,#818CF8)', icon: '&#128661;' },
    { title: 'DRIVER ROSTER', value: state.drivers.length, sub: 'Active drivers', badge: 'Drivers →', section: 'DRIVER_ROSTER', grad: 'linear-gradient(135deg,#9333EA,#A855F7,#C084FC)', icon: '&#129706;' },
    { title: 'CUSTOMER ACCOUNTS', value: state.customers.length, sub: 'Saved clients', badge: 'Customers →', section: 'CUSTOMERS_ACCOUNTS', grad: 'linear-gradient(135deg,#0369A1,#0284C7,#38BDF8)', icon: '&#128101;' },
    { title: 'ACTIVE LEADS', value: state.leads.length, sub: 'Inquiries pipeline', badge: 'Leads →', section: 'LEADS', grad: 'linear-gradient(135deg,#D97706,#F59E0B,#FBBF24)', icon: '&#128222;' }
  ];

  const kpiCardsHtml = kpis.map(k => `
    <div class="kpi-wave-card" style="background:${k.grad};" onclick="selectSection('${k.section}')">
      <div class="kpi-card-top">
        <span class="kpi-card-title">${k.title}</span>
        <span class="kpi-icon-badge" style="color:#0A66EE;">${k.icon}</span>
      </div>
      <div class="kpi-card-value">${k.value}</div>
      <div class="kpi-card-bottom">
        <span class="kpi-subtext">${k.sub}</span>
        <span class="kpi-pill">${k.badge}</span>
      </div>
    </div>
  `).join('');

  const pillsHtml = INFLOW_CATEGORIES.map(cat => `
    <button class="category-pill ${state.selectedInflowCategory === cat ? 'active' : ''}" onclick="setInflowCategory('${cat}')">${cat}</button>
  `).join('');

  const filteredBookings = valid.filter(b => {
    const c = state.selectedInflowCategory;
    if (c === 'All Inflows') return true;
    if (c === 'GST Tax Tab') return (Number(b.gstAmount) || 0) > 0;
    if (c === 'Realized (Paid)') return b.paymentStatus === 'Paid';
    if (c === 'Pending Receivables') return b.paymentStatus !== 'Paid';
    if (c === 'Sedans') return b.vehicleCategory === 'Sedan' || b.vehicleCategory === 'Sedans';
    return b.vehicleCategory === c;
  });

  const recentRows = filteredBookings.length === 0
    ? `<div style="padding:14px; text-align:center; color:var(--text-secondary);">No saved transactions in "${state.selectedInflowCategory}" yet.</div>`
    : filteredBookings.slice(0, 6).map(b => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--card-border);">
          <div>
            <div style="font-size:13px; color:var(--text-primary);">${b.customerName} • ${b.vehicleCategory}</div>
            <div style="font-size:11px; color:var(--text-secondary);">${b.pickupLocation} → ${b.dropLocation} (${b.paymentChannel})</div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="text-align:right;">
              <div style="font-size:13px;">${formatInr(b.totalAmount)}</div>
              <div style="font-size:10.5px; color:var(--text-secondary);">GST (${b.gstPercent || 0}%): ${formatInr(b.gstAmount)}</div>
            </div>
            <span class="status-badge ${b.paymentStatus === 'Paid' ? 'green' : 'amber'}" style="cursor:pointer;" onclick="toggleBookingPayment('${b.id}')">${b.paymentStatus}</span>
          </div>
        </div>
      `).join('');

  return `
    <div class="kpi-grid">${kpiCardsHtml}</div>
    <div class="crm-white-card">
      <div class="card-header-line">
        <div class="card-main-heading">Revenue Details &amp; Cashflow Performance</div>
        <button class="btn-blue-filled" onclick="openBookingModal()">&#43; New Booking (Right Side Form)</button>
      </div>
      <div class="filter-pills-row">${pillsHtml}</div>
      <div>${recentRows}</div>
    </div>
  `;
}

function setInflowCategory(cat) {
  state.selectedInflowCategory = cat;
  renderApp();
}

/* ==========================================================================
   2. BOOKING HISTORY, INVOICES & GST SELECT TAB SECTION (RIGHT OF SIDEBAR + SIDE-BY-SIDE TABS)
   ========================================================================== */
function buildBookingFormFieldsHtml(existing = {}, isInvoiceForm = false, prefix = 'bk') {
  const title = existing.id
    ? 'Edit Booking Form (Right of Sidebar • Side-by-Side Entry Tabs)'
    : (isInvoiceForm ? 'Generate New Invoice Form (Side-by-Side Details Entry Tabs)' : 'New Booking Form (Side-by-Side Details Entry Tabs)');
  const badge = isInvoiceForm ? 'TAX INVOICE ENTRY FORM' : 'BOOKING ENTRY FORM';
  const currentRate = existing.gstPercent !== undefined ? Number(existing.gstPercent) : state.activeFormGstRate;
  const initBase = Number(existing.baseAmount) || 0;
  const initToll = Number(existing.tollCharges) || 0;
  const initParking = Number(existing.parkingCharges) || 0;
  const initGst = existing.gstAmount !== undefined ? Number(existing.gstAmount) : Math.round((initBase * currentRate) / 100);
  const initTotal = initBase + initToll + initParking + initGst;

  return `
    <div class="inline-webpage-form-card" id="${prefix}-form-root">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">${badge}</div>
          <div class="modal-title">${title}</div>
        </div>
        ${existing.id ? `<button type="button" class="module-primary-action-btn" onclick="resetEditingStateAndFocusForm()">&#43; New Blank Form</button>` : ''}
      </div>

      <!-- SIDE-BY-SIDE DETAILS ENTRY TABS BAR -->
      <div class="form-entry-tabs-row">
        <button type="button" class="form-entry-tab-pill active" onclick="focusStepSection('${prefix}-step-1', this)">
          <span class="form-entry-tab-num">1</span><span>Customer Details</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('${prefix}-step-2', this)">
          <span class="form-entry-tab-num">2</span><span>Pickup &amp; Drop</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('${prefix}-step-3', this)">
          <span class="form-entry-tab-num">3</span><span>Vehicle &amp; Driver</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('${prefix}-step-4', this)">
          <span class="form-entry-tab-num">4</span><span>Tariff &amp; GST Select</span>
        </button>
      </div>

      <form onsubmit="submitBookingForm(event, '${existing.id || ''}', '${prefix}')">
        <div class="modal-body-scroll">
          <div class="steps-side-by-side-grid">
            <!-- Step 1: Customer Name, Company Name & Contact Mobile Side-by-Side -->
            <div class="step-card" id="${prefix}-step-1">
              <div class="step-banner">
                <span class="step-number-circle">1</span>
                <span>Customer Name &amp; Company Details</span>
              </div>
              <div class="step-card-body">
                <div class="field-group">
                  <label class="field-label">Customer Name</label>
                  <div class="input-box"><span class="input-icon">&#128100;</span><input type="text" id="${prefix}-customer" placeholder="Customer Name" value="${existing.customerName || ''}" required /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Company Name</label>
                  <div class="input-box"><span class="input-icon">&#127970;</span><input type="text" id="${prefix}-company" placeholder="Company Name" value="${existing.companyName || ''}" /></div>
                </div>
                <div class="field-group full-span">
                  <label class="field-label">Contact Mobile Number</label>
                  <div class="input-box"><span class="input-icon">&#128222;</span><input type="tel" id="${prefix}-phone" placeholder="Contact Mobile" value="${existing.customerPhone || ''}" required /></div>
                </div>
              </div>
            </div>

            <!-- Step 2: Date, Pickup, Drop & Distance Side-by-Side -->
            <div class="step-card" id="${prefix}-step-2">
              <div class="step-banner purple">
                <span class="step-number-circle">2</span>
                <span>Pickup &amp; Drop Details</span>
              </div>
              <div class="step-card-body">
                <div class="field-group">
                  <label class="field-label">Date (DD-MM-YYYY)</label>
                  <div class="input-box"><span class="input-icon">&#128197;</span><input type="text" id="${prefix}-date" placeholder="DD-MM-YYYY" value="${existing.tripDate || todayDdMmYyyy()}" required /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Trip Distance (KM)</label>
                  <div class="input-box"><span class="input-icon">&#128739;</span><input type="number" id="${prefix}-distance" placeholder="Distance (KM)" value="${existing.distanceKm || ''}" /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Pickup Location</label>
                  <div class="input-box"><span class="input-icon">&#128205;</span><input type="text" id="${prefix}-pickup" placeholder="Pickup Location" value="${existing.pickupLocation || ''}" required /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Drop Location</label>
                  <div class="input-box"><span class="input-icon">&#127937;</span><input type="text" id="${prefix}-drop" placeholder="Drop Location" value="${existing.dropLocation || ''}" required /></div>
                </div>
              </div>
            </div>

            <!-- Step 3: Vehicle & Driver Assignment Side-by-Side -->
            <div class="step-card" id="${prefix}-step-3">
              <div class="step-banner">
                <span class="step-number-circle">3</span>
                <span>Vehicle &amp; Driver Assignment</span>
              </div>
              <div class="step-card-body">
                <div class="field-group">
                  <label class="field-label">Vehicle Category</label>
                  <div class="input-box">
                    <select id="${prefix}-category">
                      ${['Sedan', 'Compact SUVs', 'SUVs', 'Tourist Travellers'].map(c => `<option value="${c}" ${existing.vehicleCategory === c ? 'selected' : ''}>${c}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="field-group">
                  <label class="field-label">Vehicle Model</label>
                  <div class="input-box"><span class="input-icon">&#128663;</span><input type="text" id="${prefix}-veh-model" placeholder="e.g. Swift Dzire" value="${existing.vehicleModel || ''}" /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Vehicle Number</label>
                  <div class="input-box"><span class="input-icon">&#128661;</span><input type="text" id="${prefix}-veh-no" placeholder="e.g. AP39Y8820" value="${existing.vehicleNumber || ''}" /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Driver Name</label>
                  <div class="input-box"><span class="input-icon">&#129706;</span><input type="text" id="${prefix}-driver" placeholder="Driver Name" value="${existing.driverName || ''}" /></div>
                </div>
                <div class="field-group full-span">
                  <label class="field-label">Driver Mobile</label>
                  <div class="input-box"><span class="input-icon">&#128222;</span><input type="tel" id="${prefix}-driver-phone" placeholder="Driver Mobile" value="${existing.driverPhone || ''}" /></div>
                </div>
              </div>
            </div>

            <!-- Step 4: Tariff, Toll, GST Select Tab & Trip Expenses Side-by-Side -->
            <div class="step-card" id="${prefix}-step-4">
              <div class="step-banner purple">
                <span class="step-number-circle">4</span>
                <span>Tariff, Toll, GST Select Tab &amp; Payment</span>
              </div>
              <div class="step-card-body">
                <div class="field-group">
                  <label class="field-label">Base Fare (₹)</label>
                  <div class="input-box"><span class="input-icon">&#8377;</span><input type="number" id="${prefix}-base" placeholder="Base Fare (₹)" value="${existing.baseAmount || ''}" oninput="recalcBookingGst('${prefix}')" required /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Toll &amp; Fastag (₹)</label>
                  <div class="input-box"><span class="input-icon">&#8377;</span><input type="number" id="${prefix}-toll" placeholder="Toll (₹)" value="${existing.tollCharges || ''}" oninput="recalcBookingGst('${prefix}')" /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Parking (₹)</label>
                  <div class="input-box"><span class="input-icon">&#8377;</span><input type="number" id="${prefix}-parking" placeholder="Parking (₹)" value="${existing.parkingCharges || ''}" oninput="recalcBookingGst('${prefix}')" /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">GST Amount (₹)</label>
                  <div class="input-box"><span class="input-icon">&#37;</span><input type="number" id="${prefix}-gst" placeholder="GST (₹)" value="${initGst}" oninput="recalcBookingTotalManual('${prefix}')" /></div>
                </div>

                <!-- Interactive GST Select Tab (Side-by-Side 0%, 5%, 12%, 18%) -->
                <input type="hidden" id="${prefix}-gst-percent" value="${currentRate}" />
                <div id="${prefix}-gst-tabs-holder" class="field-group full-span">
                  ${renderGstSelectTabsHtml(currentRate, `selectBookingGstRate_${prefix}`)}
                </div>

                <div class="field-group">
                  <label class="field-label">Trip Expense (₹)</label>
                  <div class="input-box"><span class="input-icon">&#9981;</span><input type="number" id="${prefix}-expense" placeholder="Fuel / Bata (₹)" value="${existing.expenseAmount || ''}" /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Payment Status</label>
                  <div class="input-box">
                    <select id="${prefix}-pay-status">
                      <option value="Paid" ${existing.paymentStatus === 'Paid' ? 'selected' : ''}>Paid</option>
                      <option value="Pending" ${existing.paymentStatus === 'Pending' ? 'selected' : ''}>Pending</option>
                    </select>
                  </div>
                </div>
                <div class="field-group full-span">
                  <label class="field-label">Payment Channel</label>
                  <div class="input-box">
                    <select id="${prefix}-pay-channel">
                      ${['UPI', 'Cash', 'Bank Transfer', 'Corporate Credit'].map(ch => `<option value="${ch}" ${existing.paymentChannel === ch ? 'selected' : ''}>${ch}</option>`).join('')}
                    </select>
                  </div>
                </div>

                <div class="icy-summary-box" id="${prefix}-live-total-box">
                  <div>
                    <div class="icy-total-text" id="${prefix}-grand-total-display">Grand Total: ${formatInr(initTotal)}</div>
                    <div class="icy-breakdown-text" id="${prefix}-gst-split-display">GST (${currentRate}%): ${formatInr(initGst)} (CGST: ${formatInr(Math.round(initGst/2))} + SGST: ${formatInr(initGst - Math.round(initGst/2))})</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer-bar">
          <button type="submit" class="btn-save-green">&#128196; Save Booking &amp; Generate PDF</button>
          <button type="button" class="btn-cancel-outline" onclick="resetEditingStateAndFocusForm()">Clear / Reset</button>
        </div>
      </form>
    </div>
  `;
}

window.selectBookingGstRate_bk = function(rate) {
  setBookingGstRateForPrefix('bk', rate);
};
window.selectBookingGstRate_modal_bk = function(rate) {
  setBookingGstRateForPrefix('modal_bk', rate);
};

function setBookingGstRateForPrefix(prefix, rate) {
  state.activeFormGstRate = rate;
  const pctEl = document.getElementById(`${prefix}-gst-percent`);
  if (pctEl) pctEl.value = rate;
  const holder = document.getElementById(`${prefix}-gst-tabs-holder`);
  if (holder) {
    holder.innerHTML = renderGstSelectTabsHtml(rate, `selectBookingGstRate_${prefix}`);
  }
  recalcBookingGst(prefix);
}

function recalcBookingGst(prefix) {
  const base = Math.max(0, Number(document.getElementById(`${prefix}-base`)?.value) || 0);
  const toll = Math.max(0, Number(document.getElementById(`${prefix}-toll`)?.value) || 0);
  const parking = Math.max(0, Number(document.getElementById(`${prefix}-parking`)?.value) || 0);
  const rate = Math.max(0, Number(document.getElementById(`${prefix}-gst-percent`)?.value) || 0);
  const gst = Math.round((base * rate) / 100);
  const gstInput = document.getElementById(`${prefix}-gst`);
  if (gstInput) gstInput.value = gst;
  updateLiveTotalDisplay(prefix, base, toll, parking, gst, rate);
}

function recalcBookingTotalManual(prefix) {
  const base = Math.max(0, Number(document.getElementById(`${prefix}-base`)?.value) || 0);
  const toll = Math.max(0, Number(document.getElementById(`${prefix}-toll`)?.value) || 0);
  const parking = Math.max(0, Number(document.getElementById(`${prefix}-parking`)?.value) || 0);
  const gst = Math.max(0, Number(document.getElementById(`${prefix}-gst`)?.value) || 0);
  const rate = Math.max(0, Number(document.getElementById(`${prefix}-gst-percent`)?.value) || 0);
  updateLiveTotalDisplay(prefix, base, toll, parking, gst, rate);
}

function updateLiveTotalDisplay(prefix, base, toll, parking, gst, rate) {
  const total = base + toll + parking + gst;
  const cgst = Math.round(gst / 2);
  const sgst = gst - cgst;
  const totalEl = document.getElementById(`${prefix}-grand-total-display`);
  const splitEl = document.getElementById(`${prefix}-gst-split-display`);
  if (totalEl) totalEl.textContent = `Grand Total: ${formatInr(total)}`;
  if (splitEl) splitEl.textContent = `GST (${rate}%): ${formatInr(gst)} (CGST: ${formatInr(cgst)} + SGST: ${formatInr(sgst)})`;
}

function renderBookingHistorySection() {
  const header = renderModuleHeader('Booking History', 'New Booking', 'openBookingModal()');
  const editingObj = state.bookings.find(b => b.id === state.editingBookingId) || {};
  const inlineForm = buildBookingFormFieldsHtml(editingObj, false, 'bk');
  const historyList = state.bookings.length === 0
    ? `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved bookings yet. Fill the New Booking Form above (right side of sidebar) to save your first booking.</div>`
    : state.bookings.map(b => `
      <div class="crm-white-card">
        <div class="card-header-line">
          <div class="card-title-group">
            <div class="blue-icon-tile">&#128663;</div>
            <div>
              <div class="card-main-heading">${b.customerName} (${b.vehicleCategory}${b.vehicleModel ? ' • ' + b.vehicleModel : ''})</div>
              <div class="card-route-sub">${b.pickupLocation} → ${b.dropLocation}</div>
            </div>
          </div>
          <span class="status-badge ${b.tripStatus === 'Completed' ? 'green' : b.tripStatus === 'Cancelled' ? 'red' : 'green'}">${b.tripStatus}</span>
        </div>
        <div class="meta-info-list">
          <div class="meta-info-item"><span class="icon">&#128100;</span>Driver: ${b.driverName || 'Unassigned'} ${b.driverPhone ? '(' + b.driverPhone + ')' : ''}</div>
          <div class="meta-info-item"><span class="icon">&#128663;</span>Vehicle: ${b.vehicleModel ? b.vehicleModel + ' - ' : ''}${b.vehicleNumber || 'N/A'}</div>
          <div class="meta-info-item"><span class="icon">&#128197;</span>Date: ${b.tripDate}</div>
        </div>
        <div class="icy-summary-box">
          <div>
            <div class="icy-total-text">Total: ${formatInr(b.totalAmount)}</div>
            <div class="icy-breakdown-text">Base: ${formatInr(b.baseAmount)} • Toll: ${formatInr(b.tollCharges)} • GST (${b.gstPercent || 0}%): ${formatInr(b.gstAmount)}</div>
          </div>
          <span class="status-badge ${b.paymentStatus === 'Paid' ? 'green' : 'amber'}" style="cursor:pointer;" onclick="toggleBookingPayment('${b.id}')">${b.paymentStatus} (${b.paymentChannel})</span>
        </div>
        <div class="card-actions-row">
          <button class="btn-blue-filled" onclick="openInvoicePreviewModal('${b.id}')">&#128196; Invoice PDF</button>
          <button class="btn-outlined" onclick="openBookingModal('${b.id}')">&#9998; Edit Details</button>
          ${b.tripStatus !== 'Completed' ? `<button class="btn-outlined" onclick="setBookingStatus('${b.id}','Completed')">&#10003; Complete</button>` : ''}
          <button class="btn-outlined danger" onclick="deleteBooking('${b.id}')">&#128465; Delete</button>
        </div>
      </div>
    `).join('');
  return header + inlineForm + historyList;
}

function renderInvoicesSection() {
  const header = renderModuleHeader('Invoices History', 'Generate New Invoice', 'openBookingModal(null, true)');
  const editingObj = state.bookings.find(b => b.id === state.editingBookingId) || {};
  const inlineForm = buildBookingFormFieldsHtml(editingObj, true, 'bk');
  if (state.bookings.length === 0) {
    return header + inlineForm + `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved invoices yet. Fill the Invoice Form above to create one.</div>`;
  }
  return header + inlineForm + state.bookings.map(b => `
    <div class="crm-white-card">
      <div class="card-header-line">
        <div class="card-title-group">
          <div class="blue-icon-tile">&#129534;</div>
          <div>
            <div class="card-main-heading">${b.customerName} ${b.companyName ? '• ' + b.companyName : ''}</div>
            <div class="card-route-sub">${b.pickupLocation} → ${b.dropLocation} (${b.tripDate})</div>
          </div>
        </div>
        <span class="status-badge ${b.paymentStatus === 'Paid' ? 'green' : 'amber'}" style="cursor:pointer;" onclick="toggleBookingPayment('${b.id}')">${b.paymentStatus}</span>
      </div>
      <div class="icy-summary-box">
        <div class="icy-total-text">Invoice Total: ${formatInr(b.totalAmount)}</div>
        <div class="icy-breakdown-text">Base: ${formatInr(b.baseAmount)} • Toll: ${formatInr(b.tollCharges)} • Parking: ${formatInr(b.parkingCharges)} • GST (${b.gstPercent || 0}%): ${formatInr(b.gstAmount)}</div>
      </div>
      <div class="card-actions-row">
        <button class="btn-blue-filled" onclick="openInvoicePreviewModal('${b.id}')">&#128196; View / Print Invoice PDF</button>
        <button class="btn-outlined" onclick="openBookingModal('${b.id}', true)">&#9998; Edit Invoice</button>
      </div>
    </div>
  `).join('');
}

function selectDefaultGstRateFromGstPage(rate) {
  state.settings.defaultGstPercent = rate;
  state.activeFormGstRate = rate;
  saveUserData();
  renderApp();
  showStatusBanner(`Default GST Select Tab updated to ${rate}% GST.`);
}

function renderGstTaxSection() {
  const header = renderModuleHeader('GST Select & Tax Details', 'Download GST Details', 'window.print()');
  const taxable = state.bookings.filter(b => b.tripStatus !== 'Cancelled');
  const filteredByGst = taxable.filter(b => {
    if (state.selectedGstFilterTab === 'ALL') return true;
    const rate = Number(b.gstPercent) || 0;
    return String(rate) === state.selectedGstFilterTab;
  });

  const totalBase = filteredByGst.reduce((s, b) => s + (Number(b.baseAmount) || 0), 0);
  const totalGst = filteredByGst.reduce((s, b) => s + (Number(b.gstAmount) || 0), 0);
  const cgst = Math.round(totalGst / 2);
  const sgst = totalGst - cgst;

  const filterButtons = [
    { id: 'ALL', label: 'All GST' },
    { id: '0', label: '0% Slab' },
    { id: '5', label: '5% Slab' },
    { id: '12', label: '12% Slab' },
    { id: '18', label: '18% Slab' }
  ].map(tab => `
    <button class="segmented-tab-btn ${state.selectedGstFilterTab === tab.id ? 'active' : ''}" onclick="state.selectedGstFilterTab='${tab.id}'; renderApp();">${tab.label}</button>
  `).join('');

  const rowsHtml = filteredByGst.length === 0
    ? `<div style="padding:14px; text-align:center; color:var(--text-secondary);">No GST records found for selected GST tab.</div>`
    : filteredByGst.map(b => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--card-border);">
          <div>
            <div style="font-size:13px;">${b.customerName} (${b.tripDate})</div>
            <div style="font-size:11px; color:var(--text-secondary);">${b.pickupLocation} → ${b.dropLocation} • Base: ${formatInr(b.baseAmount)}</div>
          </div>
          <div style="text-align:right;">
            <span class="status-badge blue">GST ${b.gstPercent || 0}%: ${formatInr(b.gstAmount)}</span>
            <div style="font-size:11.5px; margin-top:3px;">Total: ${formatInr(b.totalAmount)}</div>
          </div>
        </div>
      `).join('');

  return header + `
    <div class="inline-webpage-form-card">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">GST SELECT TAB &amp; TAX CONFIGURATION</div>
          <div class="modal-title">GST Select Tab &amp; Agency Tax Control</div>
        </div>
      </div>
      <div class="form-entry-tabs-row">
        <button type="button" class="form-entry-tab-pill active" onclick="focusStepSection('gst-step-1', this)">
          <span class="form-entry-tab-num">1</span><span>Default GST Slab</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('gst-step-2', this)">
          <span class="form-entry-tab-num">2</span><span>Filter Invoices by GST</span>
        </button>
      </div>
      <div class="modal-body-scroll">
        <div class="steps-side-by-side-grid">
          <div class="step-card" id="gst-step-1">
            <div class="step-banner">
              <span class="step-number-circle">1</span>
              <span>Select Default GST Slab (0%, 5%, 12%, 18%)</span>
            </div>
            <div class="step-card-body">
              ${renderGstSelectTabsHtml(state.settings.defaultGstPercent || 0, 'selectDefaultGstRateFromGstPage')}
              <div class="icy-summary-box">
                <div>
                  <div class="icy-total-text">Total GST Collected: ${formatInr(totalGst)}</div>
                  <div class="icy-breakdown-text">Taxable Base: ${formatInr(totalBase)} • CGST: ${formatInr(cgst)} • SGST: ${formatInr(sgst)}</div>
                </div>
                <button class="btn-blue-filled" onclick="window.print()">&#128196; Print / Save GST PDF</button>
              </div>
            </div>
          </div>

          <div class="step-card" id="gst-step-2">
            <div class="step-banner purple">
              <span class="step-number-circle">2</span>
              <span>Filter Invoices by GST Select Tab</span>
            </div>
            <div class="step-card-body">
              <div class="segmented-tabs full-span" style="grid-column:1/-1;">${filterButtons}</div>
              <div class="field-group full-span">${rowsHtml}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ==========================================================================
   3. VEHICLES MAINTENANCE (SIDE-BY-SIDE TABS & NEXT SERVICE NOTE AT END)
   ========================================================================== */
function buildVehicleFormHtml(existing = {}, isMaint = false, prefix = 'vh') {
  return `
    <div class="inline-webpage-form-card" id="${prefix}-form-root">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">${isMaint ? 'VEHICLE MAINTENANCE FORM' : 'VEHICLE REGISTRY FORM'}</div>
          <div class="modal-title">${existing.id ? 'Edit Vehicle (Side-by-Side Tabs)' : (isMaint ? 'Add Vehicle Maintenance' : 'Add Vehicle & Documents')}</div>
        </div>
        ${existing.id ? `<button type="button" class="module-primary-action-btn" onclick="resetEditingStateAndFocusForm()">&#43; New Blank Vehicle</button>` : ''}
      </div>

      <!-- SIDE-BY-SIDE DETAILS ENTRY TABS BAR -->
      <div class="form-entry-tabs-row">
        <button type="button" class="form-entry-tab-pill active" onclick="focusStepSection('${prefix}-step-1', this)">
          <span class="form-entry-tab-num">1</span><span>Vehicle Details</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('${prefix}-step-2', this)">
          <span class="form-entry-tab-num">2</span><span>Service &amp; Docs</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('${prefix}-step-3', this)">
          <span class="form-entry-tab-num">3</span><span>Next Service Note</span>
        </button>
      </div>

      <form onsubmit="submitVehicleForm(event, '${existing.id || ''}', '${prefix}')">
        <div class="modal-body-scroll">
          <div class="steps-side-by-side-grid">
            <div class="step-card" id="${prefix}-step-1">
              <div class="step-banner">
                <span class="step-number-circle">1</span>
                <span>Vehicle Identification</span>
              </div>
              <div class="step-card-body">
                <div class="field-group">
                  <label class="field-label">Registration No.</label>
                  <div class="input-box"><input type="text" id="${prefix}-reg" placeholder="e.g. AP39Y8820" value="${existing.registrationNumber || ''}" required /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Vehicle Model</label>
                  <div class="input-box"><input type="text" id="${prefix}-model" placeholder="e.g. Swift Dzire" value="${existing.modelName || ''}" required /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Mfg Year</label>
                  <div class="input-box"><input type="text" id="${prefix}-year" placeholder="Year" value="${existing.manufacturingYear || ''}" /></div>
                </div>
                <div class="field-group">
                  <label class="field-label">Fleet Category</label>
                  <div class="input-box">
                    <select id="${prefix}-category">
                      ${['Sedan', 'Compact SUVs', 'SUVs', 'Tourist Travellers'].map(c => `<option value="${c}" ${existing.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div class="step-card" id="${prefix}-step-2">
              <div class="step-banner purple">
                <span class="step-number-circle">2</span>
                <span>Odometer, Service &amp; Expiry Dates</span>
              </div>
              <div class="step-card-body">
                <div class="field-group"><label class="field-label">Running Odometer (KM)</label><div class="input-box"><input type="number" id="${prefix}-run-km" placeholder="Odometer KM" value="${existing.presentRunningKilometers || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Present Service Date</label><div class="input-box"><input type="text" id="${prefix}-srv-date" placeholder="DD-MM-YYYY" value="${existing.serviceDate || todayDdMmYyyy()}" /></div></div>
                <div class="field-group"><label class="field-label">Present Service KM</label><div class="input-box"><input type="number" id="${prefix}-srv-km" placeholder="Service KM" value="${existing.serviceKilometers || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Next Service Date</label><div class="input-box"><input type="text" id="${prefix}-next-date" placeholder="DD-MM-YYYY" value="${existing.nextServiceDate || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Next Service KM</label><div class="input-box"><input type="number" id="${prefix}-next-km" placeholder="Next KM" value="${existing.nextServiceKilometers || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Service Cost (₹)</label><div class="input-box"><input type="number" id="${prefix}-cost" placeholder="Cost (₹)" value="${existing.maintenanceCost || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Insurance Details</label><div class="input-box"><input type="text" id="${prefix}-ins" placeholder="Policy Details" value="${existing.insuranceDetails || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Insurance Expiry</label><div class="input-box"><input type="text" id="${prefix}-ins-exp" placeholder="DD-MM-YYYY" value="${existing.insuranceExpiryDate || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Fitness Expiry</label><div class="input-box"><input type="text" id="${prefix}-fit-exp" placeholder="DD-MM-YYYY" value="${existing.fitnessExpiryDate || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Pollution Expiry</label><div class="input-box"><input type="text" id="${prefix}-pol-exp" placeholder="DD-MM-YYYY" value="${existing.pollutionExpiryDate || ''}" /></div></div>
              </div>
            </div>

            <!-- Next Service Note placed at the very end of the form per user requirement -->
            <div class="step-card full-width-step" id="${prefix}-step-3">
              <div class="step-banner">
                <span class="step-number-circle">3</span>
                <span>Next Service Note</span>
              </div>
              <div class="step-card-body">
                <div class="field-group full-span">
                  <label class="field-label">Next Service Note (Parts changed / upcoming maintenance note)</label>
                  <div class="input-box" style="height:auto; padding:8px 10px;">
                    <textarea id="${prefix}-next-note" rows="2" placeholder="Next Service Note (Parts changed / upcoming maintenance note)">${existing.partsChanged || ''}</textarea>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer-bar">
          <button type="submit" class="btn-save-green">Save Vehicle Record</button>
          <button type="button" class="btn-cancel-outline" onclick="resetEditingStateAndFocusForm()">Clear / Reset</button>
        </div>
      </form>
    </div>
  `;
}

function renderVehiclesSection() {
  const actionLabel = state.selectedVehicleTab === 0 ? 'Add Vehicle & Documents' : 'Add Vehicle Maintenance';
  const actionFn = state.selectedVehicleTab === 0 ? 'openVehicleModal(null, false)' : 'openVehicleModal(null, true)';
  const header = renderModuleHeader('Vehicles Maintenance', actionLabel, actionFn);

  const switcher = `
    <div class="segmented-tabs">
      <button class="segmented-tab-btn ${state.selectedVehicleTab === 0 ? 'active' : ''}" onclick="state.selectedVehicleTab=0; renderApp();">1. Vehicles &amp; Documents</button>
      <button class="segmented-tab-btn ${state.selectedVehicleTab === 1 ? 'active' : ''}" onclick="state.selectedVehicleTab=1; renderApp();">2. Vehicle Maintenance</button>
    </div>
  `;

  const editingObj = state.vehicles.find(v => v.id === state.editingVehicleId) || {};
  const inlineForm = buildVehicleFormHtml(editingObj, state.selectedVehicleTab === 1, 'vh');

  if (state.vehicles.length === 0) {
    return header + switcher + inlineForm + `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved vehicles in registry yet. Fill the side-by-side form above.</div>`;
  }

  const cards = state.vehicles.map(v => {
    if (state.selectedVehicleTab === 0) {
      return `
        <div class="crm-white-card">
          <div class="card-header-line">
            <div class="card-title-group">
              <div class="blue-icon-tile">&#128663;</div>
              <div>
                <div class="card-main-heading">${v.modelName} (${v.registrationNumber})</div>
                <div class="card-route-sub">${v.category} • Mfg Year: ${v.manufacturingYear || 'N/A'}</div>
              </div>
            </div>
            <span class="status-badge green">${v.status || 'Available'}</span>
          </div>
          <div class="icy-summary-box" style="flex-direction:column; align-items:flex-start;">
            <div>Insurance: ${v.insuranceDetails || 'N/A'} (Exp: ${v.insuranceExpiryDate || 'N/A'})</div>
            <div>Fitness: ${v.fitnessDetails || 'N/A'} (Exp: ${v.fitnessExpiryDate || 'N/A'}) • Pollution Exp: ${v.pollutionExpiryDate || 'N/A'}</div>
            <div>Next Service Note: ${v.partsChanged || 'Not specified'}</div>
          </div>
          <div class="card-actions-row">
            <button class="btn-outlined" onclick="openVehicleModal('${v.id}', false)">&#9998; Edit Vehicle &amp; Documents</button>
            <button class="btn-outlined danger" onclick="deleteVehicle('${v.id}')">&#128465; Delete</button>
          </div>
        </div>
      `;
    } else {
      return `
        <div class="crm-white-card">
          <div class="card-header-line">
            <div class="card-title-group">
              <div class="blue-icon-tile">&#128663;</div>
              <div class="card-main-heading">${v.modelName} (${v.registrationNumber})</div>
            </div>
            <span class="status-badge amber">Cost: ${formatInr(v.maintenanceCost)}</span>
          </div>
          <div class="icy-summary-box" style="flex-direction:column; align-items:flex-start;">
            <div>Present Odometer KM: ${v.presentRunningKilometers || 0} km</div>
            <div style="color:var(--primary-blue);">Present Service Date: ${v.serviceDate || 'Not set'} • Present Service KM: ${v.serviceKilometers || 0} km</div>
            <div style="color:var(--kpi-green-icon);">Next Service Date: ${v.nextServiceDate || 'Not set'} • Next Service KM: ${v.nextServiceKilometers || 0} km</div>
            <div>Next Service Note: ${v.partsChanged || 'Not specified'}</div>
          </div>
          <div class="card-actions-row">
            <button class="btn-outlined" onclick="openVehicleModal('${v.id}', true)">&#9998; Edit Vehicle Maintenance</button>
            <button class="btn-outlined danger" onclick="deleteVehicle('${v.id}')">&#128465; Delete</button>
          </div>
        </div>
      `;
    }
  }).join('');

  return header + switcher + inlineForm + cards;
}

/* ==========================================================================
   4. LEADS, DRIVER ROSTER, TRIP EXPENSES, CUSTOMERS, USER ROLES, REPORTS, SETTINGS
   ========================================================================== */
function buildLeadFormHtml(prefix = 'ld') {
  return `
    <div class="inline-webpage-form-card" id="${prefix}-form-root">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">NEW INQUIRY LEAD (SIDE-BY-SIDE ENTRY TABS)</div>
          <div class="modal-title">Add Travel Lead</div>
        </div>
      </div>
      <div class="form-entry-tabs-row">
        <button type="button" class="form-entry-tab-pill active" onclick="focusStepSection('${prefix}-step-1', this)">
          <span class="form-entry-tab-num">1</span><span>Client &amp; Route</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('${prefix}-step-2', this)">
          <span class="form-entry-tab-num">2</span><span>Quote &amp; Source</span>
        </button>
      </div>
      <form onsubmit="submitLeadForm(event, '${prefix}')">
        <div class="modal-body-scroll">
          <div class="steps-side-by-side-grid">
            <div class="step-card" id="${prefix}-step-1">
              <div class="step-banner"><span class="step-number-circle">1</span><span>Client &amp; Route Details</span></div>
              <div class="step-card-body">
                <div class="field-group"><label class="field-label">Client Name</label><div class="input-box"><input type="text" id="${prefix}-name" placeholder="Client Name" required /></div></div>
                <div class="field-group"><label class="field-label">Client Mobile</label><div class="input-box"><input type="tel" id="${prefix}-phone" placeholder="Client Mobile" required /></div></div>
                <div class="field-group full-span"><label class="field-label">Route Summary</label><div class="input-box"><input type="text" id="${prefix}-route" placeholder="Route (e.g. Vijayawada to Guntur)" required /></div></div>
              </div>
            </div>
            <div class="step-card" id="${prefix}-step-2">
              <div class="step-banner purple"><span class="step-number-circle">2</span><span>Quoted Fare &amp; Source</span></div>
              <div class="step-card-body">
                <div class="field-group"><label class="field-label">Quoted Fare (₹)</label><div class="input-box"><input type="number" id="${prefix}-quote" placeholder="Quoted Fare (₹)" required /></div></div>
                <div class="field-group"><label class="field-label">Lead Source</label><div class="input-box"><input type="text" id="${prefix}-source" placeholder="Phone / Walk-in / Website" value="Direct Call" /></div></div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer-bar">
          <button type="submit" class="btn-save-green">Save Lead</button>
          <button type="reset" class="btn-cancel-outline">Clear</button>
        </div>
      </form>
    </div>
  `;
}

function renderLeadsSection() {
  const header = renderModuleHeader('Leads & Inquiries Pipeline', 'Add Lead', 'openLeadModal()');
  const inlineForm = buildLeadFormHtml('ld');
  if (state.leads.length === 0) {
    return header + inlineForm + `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved travel leads yet. Fill the side-by-side form above to add a lead.</div>`;
  }
  return header + inlineForm + state.leads.map(l => `
    <div class="crm-white-card">
      <div class="card-header-line">
        <div class="card-title-group">
          <div class="blue-icon-tile">&#128100;</div>
          <div>
            <div class="card-main-heading">${l.clientName}</div>
            <div class="card-route-sub">${l.clientPhone} • Source: ${l.source}</div>
          </div>
        </div>
        <span class="status-badge blue">${l.status}</span>
      </div>
      <div class="icy-summary-box">
        <div>Route: ${l.routeSummary} (${l.preferredCategory})</div>
        <div class="icy-total-text">Quote: ${formatInr(l.quotedAmount)}</div>
      </div>
      <div class="card-actions-row">
        <button class="btn-green-filled" onclick="convertLeadToBooking('${l.id}')">&#10003; Convert to Booking</button>
        <button class="btn-outlined danger" onclick="deleteLead('${l.id}')">&#128465; Delete</button>
      </div>
    </div>
  `).join('');
}

function buildDriverFormHtml(existing = {}, prefix = 'dr') {
  return `
    <div class="inline-webpage-form-card" id="${prefix}-form-root">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">DRIVER ROSTER FORM (SIDE-BY-SIDE ENTRY TABS)</div>
          <div class="modal-title">${existing.id ? 'Edit Driver' : 'Add Driver'}</div>
        </div>
        ${existing.id ? `<button type="button" class="module-primary-action-btn" onclick="resetEditingStateAndFocusForm()">&#43; New Blank Driver</button>` : ''}
      </div>
      <div class="form-entry-tabs-row">
        <button type="button" class="form-entry-tab-pill active" onclick="focusStepSection('${prefix}-step-1', this)">
          <span class="form-entry-tab-num">1</span><span>Driver Personal Info</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('${prefix}-step-2', this)">
          <span class="form-entry-tab-num">2</span><span>License, Aadhar &amp; Vehicle</span>
        </button>
      </div>
      <form onsubmit="submitDriverForm(event, '${existing.id || ''}', '${prefix}')">
        <div class="modal-body-scroll">
          <div class="steps-side-by-side-grid">
            <div class="step-card" id="${prefix}-step-1">
              <div class="step-banner"><span class="step-number-circle">1</span><span>Driver Name, Phone &amp; Address</span></div>
              <div class="step-card-body">
                <div class="field-group"><label class="field-label">Driver Full Name</label><div class="input-box"><input type="text" id="${prefix}-name" placeholder="Driver Full Name" value="${existing.name || ''}" required /></div></div>
                <div class="field-group"><label class="field-label">Mobile Number</label><div class="input-box"><input type="tel" id="${prefix}-phone" placeholder="Mobile Number" value="${existing.phone || ''}" required /></div></div>
                <div class="field-group full-span"><label class="field-label">Residential Address</label><div class="input-box"><input type="text" id="${prefix}-address" placeholder="Residential Address" value="${existing.address || ''}" /></div></div>
              </div>
            </div>
            <div class="step-card" id="${prefix}-step-2">
              <div class="step-banner purple"><span class="step-number-circle">2</span><span>License, Aadhar &amp; Vehicle</span></div>
              <div class="step-card-body">
                <div class="field-group"><label class="field-label">Driving License No.</label><div class="input-box"><input type="text" id="${prefix}-lic" placeholder="DL Number" value="${existing.licenseNumber || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Aadhar Card No.</label><div class="input-box"><input type="text" id="${prefix}-aadhar" placeholder="Aadhar Number" value="${existing.aadharNumber || ''}" /></div></div>
                <div class="field-group full-span"><label class="field-label">Assigned Vehicle (Model &amp; Reg No)</label><div class="input-box"><input type="text" id="${prefix}-veh" placeholder="Assigned Vehicle" value="${existing.assignedVehicle || ''}" /></div></div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer-bar">
          <button type="submit" class="btn-save-green">Save Driver</button>
          <button type="button" class="btn-cancel-outline" onclick="resetEditingStateAndFocusForm()">Clear / Reset</button>
        </div>
      </form>
    </div>
  `;
}

function renderDriversSection() {
  const header = renderModuleHeader('Driver Roster', 'Add Driver', 'openDriverModal()');
  const editingObj = state.drivers.find(d => d.id === state.editingDriverId) || {};
  const inlineForm = buildDriverFormHtml(editingObj, 'dr');
  if (state.drivers.length === 0) {
    return header + inlineForm + `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved drivers yet. Fill the side-by-side form above to register a driver.</div>`;
  }
  return header + inlineForm + state.drivers.map(d => `
    <div class="crm-white-card">
      <div class="card-header-line">
        <div class="card-title-group">
          <div class="blue-icon-tile">&#129706;</div>
          <div>
            <div class="card-main-heading">${d.name}</div>
            <div class="card-route-sub">${d.phone} • ${d.address || 'Address N/A'}</div>
          </div>
        </div>
        <span class="status-badge green">${d.status}</span>
      </div>
      <div class="icy-summary-box" style="flex-direction:column; align-items:flex-start;">
        <div>DL No: ${d.licenseNumber || 'N/A'} • Aadhar: ${d.aadharNumber || 'N/A'}</div>
        <div>Assigned Vehicle: ${d.assignedVehicle || 'Unassigned'} (${d.vehicleCategory || 'Sedan'})</div>
      </div>
      <div class="card-actions-row">
        <button class="btn-outlined" onclick="openDriverModal('${d.id}')">&#9998; Edit Driver</button>
        <button class="btn-outlined danger" onclick="deleteDriver('${d.id}')">&#128465; Delete</button>
      </div>
    </div>
  `).join('');
}

function renderTripExpensesSection() {
  const header = renderModuleHeader('Trip Details and Trip Expenses', 'Log New Trip', 'openBookingModal()');
  const editingObj = state.bookings.find(b => b.id === state.editingBookingId) || {};
  const inlineForm = buildBookingFormFieldsHtml(editingObj, false, 'bk');
  if (state.bookings.length === 0) {
    return header + inlineForm + `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved trips logged yet.</div>`;
  }
  return header + inlineForm + state.bookings.map(b => {
    const netMargin = (Number(b.totalAmount) || 0) - (Number(b.expenseAmount) || 0) - (Number(b.gstAmount) || 0);
    return `
      <div class="crm-white-card">
        <div class="card-header-line">
          <div class="card-title-group">
            <div class="blue-icon-tile">&#128663;</div>
            <div>
              <div class="card-main-heading">${b.pickupLocation} → ${b.dropLocation}</div>
              <div class="card-route-sub">Driver: ${b.driverName || 'N/A'} • ${b.vehicleNumber || 'N/A'} • ${b.distanceKm || 0} km</div>
            </div>
          </div>
          <button class="btn-outlined" onclick="openBookingModal('${b.id}')">&#9998; Edit Expenses</button>
        </div>
        <div class="icy-summary-box">
          <div>Gross: ${formatInr(b.totalAmount)} • Trip Expenses: ${formatInr(b.expenseAmount)} • GST: ${formatInr(b.gstAmount)}</div>
          <div class="icy-total-text" style="color:var(--kpi-green-icon);">Net Profit: ${formatInr(netMargin)}</div>
        </div>
      </div>
    `;
  }).join('');
}

function buildCustomerFormHtml(existing = {}, prefix = 'cu') {
  return `
    <div class="inline-webpage-form-card" id="${prefix}-form-root">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">CUSTOMER RECORD (SIDE-BY-SIDE ENTRY TABS)</div>
          <div class="modal-title">${existing.id ? 'Edit Customer' : 'Add Customer'}</div>
        </div>
        ${existing.id ? `<button type="button" class="module-primary-action-btn" onclick="resetEditingStateAndFocusForm()">&#43; New Blank Customer</button>` : ''}
      </div>
      <div class="form-entry-tabs-row">
        <button type="button" class="form-entry-tab-pill active" onclick="focusStepSection('${prefix}-step-1', this)">
          <span class="form-entry-tab-num">1</span><span>Customer Name &amp; Mobile</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('${prefix}-step-2', this)">
          <span class="form-entry-tab-num">2</span><span>Company &amp; Address</span>
        </button>
      </div>
      <form onsubmit="submitCustomerForm(event, '${existing.id || ''}', '${prefix}')">
        <div class="modal-body-scroll">
          <div class="steps-side-by-side-grid">
            <div class="step-card" id="${prefix}-step-1">
              <div class="step-banner"><span class="step-number-circle">1</span><span>Customer Name &amp; Contact</span></div>
              <div class="step-card-body">
                <div class="field-group"><label class="field-label">Customer Name</label><div class="input-box"><input type="text" id="${prefix}-name" placeholder="Customer Name" value="${existing.name || ''}" required /></div></div>
                <div class="field-group"><label class="field-label">Mobile Number</label><div class="input-box"><input type="tel" id="${prefix}-phone" placeholder="Mobile Number" value="${existing.phone || ''}" required /></div></div>
              </div>
            </div>
            <div class="step-card" id="${prefix}-step-2">
              <div class="step-banner purple"><span class="step-number-circle">2</span><span>Company &amp; Billing Address</span></div>
              <div class="step-card-body">
                <div class="field-group"><label class="field-label">Company Name</label><div class="input-box"><input type="text" id="${prefix}-company" placeholder="Company Name" value="${existing.companyName || ''}" /></div></div>
                <div class="field-group"><label class="field-label">Address</label><div class="input-box"><input type="text" id="${prefix}-address" placeholder="Address" value="${existing.address || ''}" /></div></div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer-bar">
          <button type="submit" class="btn-save-green">Save Customer</button>
          <button type="button" class="btn-cancel-outline" onclick="resetEditingStateAndFocusForm()">Clear / Reset</button>
        </div>
      </form>
    </div>
  `;
}

function renderCustomersSection() {
  const header = renderModuleHeader('Customer Data', 'Add Customer', 'openCustomerModal()');
  const editingObj = state.customers.find(c => c.id === state.editingCustomerId) || {};
  const inlineForm = buildCustomerFormHtml(editingObj, 'cu');
  if (state.customers.length === 0) {
    return header + inlineForm + `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved customer records yet. Save a booking or fill the side-by-side form above.</div>`;
  }
  return header + inlineForm + state.customers.map(c => `
    <div class="crm-white-card">
      <div class="card-header-line">
        <div class="card-title-group">
          <div class="blue-icon-tile">&#128101;</div>
          <div>
            <div class="card-main-heading">${c.name}</div>
            <div class="card-route-sub">${c.companyName || 'Individual Client'}</div>
          </div>
        </div>
        <span class="status-badge blue">${c.totalBookings || 1} Trips</span>
      </div>
      <div class="icy-summary-box" style="flex-direction:column; align-items:flex-start;">
        <div>Mobile Number: ${c.phone}</div>
        <div>Address: ${c.address || 'N/A'} • Total Billed: ${formatInr(c.totalBilled)}</div>
      </div>
      <div class="card-actions-row">
        <button class="btn-outlined" onclick="openCustomerModal('${c.id}')">&#9998; Edit Customer</button>
        <button class="btn-outlined danger" onclick="deleteCustomer('${c.id}')">&#128465; Delete</button>
      </div>
    </div>
  `).join('');
}

function renderUserRolesSection() {
  const header = renderModuleHeader('User Accounts & Access Roles', null, null);
  return header + `
    <div class="crm-white-card">
      <div class="card-header-line">
        <div class="card-title-group">
          <div class="blue-icon-tile">&#128100;</div>
          <div>
            <div class="card-main-heading">Administrator</div>
            <div class="card-route-sub" style="color:var(--primary-blue);">+91 ${state.activeMobile}</div>
            <div style="font-size:11.5px; color:var(--text-secondary);">Full Access: Dashboard View, Bookings, Invoices, GST Select &amp; Fleet</div>
          </div>
        </div>
        <span class="status-badge green">Active</span>
      </div>
    </div>
  `;
}

function renderReportsSection() {
  const header = renderModuleHeader('Reports & Export', 'Save Report PDF', 'window.print()');
  const valid = state.bookings.filter(b => b.tripStatus !== 'Cancelled');
  const totalRevenue = valid.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const tripExpenses = valid.reduce((s, b) => s + (Number(b.expenseAmount) || 0), 0);
  const vehExpenses = state.vehicles.reduce((s, v) => s + (Number(v.maintenanceCost) || 0), 0);
  const totalGst = valid.reduce((s, b) => s + (Number(b.gstAmount) || 0), 0);
  const netProfit = totalRevenue - (tripExpenses + vehExpenses) - totalGst;

  return header + `
    <div class="crm-white-card">
      <div class="card-main-heading" style="margin-bottom:10px;">Complete Revenue, Expenses &amp; Net Operating Profit Summary</div>
      <div class="icy-summary-box">
        <div>Gross Billed Revenue: ${formatInr(totalRevenue)}</div>
        <div>Combined Expenses: ${formatInr(tripExpenses + vehExpenses)}</div>
        <div>GST Collected: ${formatInr(totalGst)}</div>
        <div class="icy-total-text" style="color:var(--kpi-green-icon);">Net Profit: ${formatInr(netProfit)}</div>
      </div>
      <button class="btn-blue-filled" onclick="window.print()">&#128196; Print / Save Full Financial Report PDF</button>
    </div>
  `;
}

function selectSettingsGstTab(rate) {
  const input = document.getElementById('set-gst-slab');
  if (input) input.value = rate;
  const holder = document.getElementById('settings-gst-tabs-holder');
  if (holder) holder.innerHTML = renderGstSelectTabsHtml(rate, 'selectSettingsGstTab');
}

function renderSettingsSection() {
  const header = renderModuleHeader('System Settings & Tariff Control', null, null);
  const currentRate = Number(state.settings.defaultGstPercent) || 0;
  return header + `
    <div class="inline-webpage-form-card">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">AGENCY &amp; GST TARIFF CONFIGURATION</div>
          <div class="modal-title">System Settings &amp; GST Select Tab</div>
        </div>
      </div>
      <div class="form-entry-tabs-row">
        <button type="button" class="form-entry-tab-pill active" onclick="focusStepSection('settings-step-1', this)">
          <span class="form-entry-tab-num">1</span><span>Agency Details</span>
        </button>
        <button type="button" class="form-entry-tab-pill" onclick="focusStepSection('settings-step-2', this)">
          <span class="form-entry-tab-num">2</span><span>Default GST Select Tab</span>
        </button>
      </div>
      <form onsubmit="saveSystemSettings(event)">
        <div class="modal-body-scroll">
          <div class="steps-side-by-side-grid">
            <div class="step-card" id="settings-step-1">
              <div class="step-banner"><span class="step-number-circle">1</span><span>Agency Profile</span></div>
              <div class="step-card-body">
                <div class="field-group">
                  <label class="field-label">Travel Agency / Company Name</label>
                  <div class="input-box">
                    <input type="text" id="set-agency-name" value="${state.settings.agencyName || ''}" placeholder="Enter Agency Name" />
                  </div>
                </div>
                <div class="field-group">
                  <label class="field-label">Company GSTIN</label>
                  <div class="input-box">
                    <input type="text" id="set-agency-gstin" value="${state.settings.agencyGstin || ''}" placeholder="Enter GSTIN" />
                  </div>
                </div>
              </div>
            </div>
            <div class="step-card" id="settings-step-2">
              <div class="step-banner purple"><span class="step-number-circle">2</span><span>Default GST Select Tab</span></div>
              <div class="step-card-body">
                <div id="settings-gst-tabs-holder" class="field-group full-span">
                  ${renderGstSelectTabsHtml(currentRate, 'selectSettingsGstTab')}
                </div>
                <div class="field-group full-span">
                  <label class="field-label">Passenger Transport GST % (0, 5, 12, or 18)</label>
                  <div class="input-box">
                    <input type="number" id="set-gst-slab" value="${currentRate}" min="0" max="18" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer-bar">
          <button type="submit" class="btn-save-green">Save Configuration</button>
          <button type="button" class="btn-outlined danger" style="justify-content:center; height:42px;" onclick="signOutMobile()">Sign Out (+91 ${state.activeMobile})</button>
        </div>
      </form>
    </div>
  `;
}

function saveSystemSettings(e) {
  e.preventDefault();
  state.settings.agencyName = document.getElementById('set-agency-name').value.trim();
  state.settings.agencyGstin = document.getElementById('set-agency-gstin').value.trim();
  state.settings.defaultGstPercent = Number(document.getElementById('set-gst-slab').value) || 0;
  state.activeFormGstRate = state.settings.defaultGstPercent;
  saveUserData();
  showStatusBanner('System settings & GST Select rate saved.');
}

/* ==========================================================================
   RIGHT-OF-SIDEBAR FORM ACTIVATION & SUBMISSIONS
   ========================================================================== */
function openModal(html) {
  document.getElementById('modal-container').innerHTML = html;
  document.getElementById('modal-backdrop').classList.add('open');
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.remove('open');
}

function openBookingModal(bookingId = null, isInvoiceForm = false) {
  closeModal();
  state.editingBookingId = bookingId;
  state.selectedSection = isInvoiceForm ? 'INVOICES_BILLING' : 'BOOKING_HISTORY';
  renderApp();
  const root = document.getElementById('bk-form-root');
  if (root) {
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const firstInput = document.getElementById('bk-customer');
    if (firstInput) firstInput.focus();
  }
}

function submitBookingForm(e, existingId, prefix = 'bk') {
  e.preventDefault();
  const base = Math.max(0, Number(document.getElementById(`${prefix}-base`).value) || 0);
  const toll = Math.max(0, Number(document.getElementById(`${prefix}-toll`).value) || 0);
  const parking = Math.max(0, Number(document.getElementById(`${prefix}-parking`).value) || 0);
  const gstPercent = Math.max(0, Number(document.getElementById(`${prefix}-gst-percent`)?.value) || 0);
  const gst = Math.max(0, Number(document.getElementById(`${prefix}-gst`).value) || 0);
  const total = base + toll + parking + gst;

  const payload = {
    id: existingId || ('bk_' + Date.now()),
    customerName: document.getElementById(`${prefix}-customer`).value.trim(),
    companyName: document.getElementById(`${prefix}-company`).value.trim(),
    customerPhone: document.getElementById(`${prefix}-phone`).value.trim(),
    tripDate: document.getElementById(`${prefix}-date`).value.trim(),
    pickupLocation: document.getElementById(`${prefix}-pickup`).value.trim(),
    dropLocation: document.getElementById(`${prefix}-drop`).value.trim(),
    distanceKm: Number(document.getElementById(`${prefix}-distance`).value) || 0,
    vehicleCategory: document.getElementById(`${prefix}-category`).value,
    vehicleModel: document.getElementById(`${prefix}-veh-model`).value.trim(),
    vehicleNumber: document.getElementById(`${prefix}-veh-no`).value.trim(),
    driverName: document.getElementById(`${prefix}-driver`).value.trim(),
    driverPhone: document.getElementById(`${prefix}-driver-phone`).value.trim(),
    baseAmount: base,
    tollCharges: toll,
    parkingCharges: parking,
    gstPercent: gstPercent,
    gstAmount: gst,
    totalAmount: total,
    expenseAmount: Number(document.getElementById(`${prefix}-expense`).value) || 0,
    paymentStatus: document.getElementById(`${prefix}-pay-status`).value,
    paymentChannel: document.getElementById(`${prefix}-pay-channel`).value,
    tripStatus: 'Active'
  };

  if (existingId) {
    state.bookings = state.bookings.map(b => b.id === existingId ? payload : b);
  } else {
    state.bookings.unshift(payload);
  }

  // Auto-sync Customer Data
  if (payload.customerName) {
    const existingCust = state.customers.find(c => c.name.toLowerCase() === payload.customerName.toLowerCase() || (payload.customerPhone && c.phone === payload.customerPhone));
    if (existingCust) {
      existingCust.totalBookings = (Number(existingCust.totalBookings) || 1) + (existingId ? 0 : 1);
      existingCust.totalBilled = (Number(existingCust.totalBilled) || 0) + total;
    } else {
      state.customers.unshift({
        id: 'cust_' + Date.now(),
        name: payload.customerName,
        companyName: payload.companyName,
        phone: payload.customerPhone,
        address: `${payload.pickupLocation} → ${payload.dropLocation}`,
        totalBookings: 1,
        totalBilled: total
      });
    }
  }

  state.editingBookingId = null;
  saveUserData();
  closeModal();
  renderApp();
  showStatusBanner(`Saved booking for ${payload.customerName} (${formatInr(total)}) with ${gstPercent}% GST`);
}

function toggleBookingPayment(id) {
  state.bookings = state.bookings.map(b => b.id === id ? { ...b, paymentStatus: b.paymentStatus === 'Paid' ? 'Pending' : 'Paid' } : b);
  saveUserData();
  renderApp();
}

function setBookingStatus(id, status) {
  state.bookings = state.bookings.map(b => b.id === id ? { ...b, tripStatus: status } : b);
  saveUserData();
  renderApp();
}

function deleteBooking(id) {
  state.bookings = state.bookings.filter(b => b.id !== id);
  saveUserData();
  renderApp();
}

function openVehicleModal(vehId = null, isMaint = false) {
  closeModal();
  state.editingVehicleId = vehId;
  state.selectedVehicleTab = isMaint ? 1 : 0;
  state.selectedSection = 'VEHICLES_MAINTENANCE';
  renderApp();
  const root = document.getElementById('vh-form-root');
  if (root) {
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const firstInput = document.getElementById('vh-reg');
    if (firstInput) firstInput.focus();
  }
}

function submitVehicleForm(e, existingId, prefix = 'vh') {
  e.preventDefault();
  const payload = {
    id: existingId || ('vh_' + Date.now()),
    registrationNumber: document.getElementById(`${prefix}-reg`).value.trim(),
    modelName: document.getElementById(`${prefix}-model`).value.trim(),
    manufacturingYear: document.getElementById(`${prefix}-year`).value.trim(),
    category: document.getElementById(`${prefix}-category`).value,
    presentRunningKilometers: Number(document.getElementById(`${prefix}-run-km`).value) || 0,
    serviceDate: document.getElementById(`${prefix}-srv-date`).value.trim(),
    serviceKilometers: Number(document.getElementById(`${prefix}-srv-km`).value) || 0,
    nextServiceDate: document.getElementById(`${prefix}-next-date`).value.trim(),
    nextServiceKilometers: Number(document.getElementById(`${prefix}-next-km`).value) || 0,
    maintenanceCost: Number(document.getElementById(`${prefix}-cost`).value) || 0,
    insuranceDetails: document.getElementById(`${prefix}-ins`).value.trim(),
    insuranceExpiryDate: document.getElementById(`${prefix}-ins-exp`).value.trim(),
    fitnessExpiryDate: document.getElementById(`${prefix}-fit-exp`).value.trim(),
    pollutionExpiryDate: document.getElementById(`${prefix}-pol-exp`).value.trim(),
    partsChanged: document.getElementById(`${prefix}-next-note`).value.trim(),
    status: 'Available'
  };

  if (existingId) {
    state.vehicles = state.vehicles.map(v => v.id === existingId ? payload : v);
  } else {
    state.vehicles.unshift(payload);
  }
  state.editingVehicleId = null;
  saveUserData();
  closeModal();
  renderApp();
  showStatusBanner(`Saved vehicle ${payload.registrationNumber}`);
}

function deleteVehicle(id) {
  state.vehicles = state.vehicles.filter(v => v.id !== id);
  saveUserData();
  renderApp();
}

function openDriverModal(drvId = null) {
  closeModal();
  state.editingDriverId = drvId;
  state.selectedSection = 'DRIVER_ROSTER';
  renderApp();
  const root = document.getElementById('dr-form-root');
  if (root) {
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const firstInput = document.getElementById('dr-name');
    if (firstInput) firstInput.focus();
  }
}

function submitDriverForm(e, existingId, prefix = 'dr') {
  e.preventDefault();
  const payload = {
    id: existingId || ('drv_' + Date.now()),
    name: document.getElementById(`${prefix}-name`).value.trim(),
    phone: document.getElementById(`${prefix}-phone`).value.trim(),
    address: document.getElementById(`${prefix}-address`).value.trim(),
    licenseNumber: document.getElementById(`${prefix}-lic`).value.trim(),
    aadharNumber: document.getElementById(`${prefix}-aadhar`).value.trim(),
    assignedVehicle: document.getElementById(`${prefix}-veh`).value.trim(),
    vehicleCategory: 'Sedan',
    status: 'Available'
  };
  if (existingId) {
    state.drivers = state.drivers.map(d => d.id === existingId ? payload : d);
  } else {
    state.drivers.unshift(payload);
  }
  state.editingDriverId = null;
  saveUserData();
  closeModal();
  renderApp();
}

function deleteDriver(id) {
  state.drivers = state.drivers.filter(d => d.id !== id);
  saveUserData();
  renderApp();
}

function openLeadModal() {
  closeModal();
  state.selectedSection = 'LEADS';
  renderApp();
  const root = document.getElementById('ld-form-root');
  if (root) {
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const firstInput = document.getElementById('ld-name');
    if (firstInput) firstInput.focus();
  }
}

function submitLeadForm(e, prefix = 'ld') {
  e.preventDefault();
  state.leads.unshift({
    id: 'ld_' + Date.now(),
    clientName: document.getElementById(`${prefix}-name`).value.trim(),
    clientPhone: document.getElementById(`${prefix}-phone`).value.trim(),
    routeSummary: document.getElementById(`${prefix}-route`).value.trim(),
    quotedAmount: Number(document.getElementById(`${prefix}-quote`).value) || 0,
    source: document.getElementById(`${prefix}-source`).value.trim(),
    preferredCategory: 'Sedan',
    status: 'New'
  });
  saveUserData();
  closeModal();
  renderApp();
}

function convertLeadToBooking(leadId) {
  const lead = state.leads.find(l => l.id === leadId);
  if (!lead) return;
  lead.status = 'Converted';
  state.bookings.unshift({
    id: 'bk_' + Date.now(),
    customerName: lead.clientName,
    companyName: '',
    customerPhone: lead.clientPhone,
    pickupLocation: lead.routeSummary.split(' to ')[0] || lead.routeSummary,
    dropLocation: lead.routeSummary.split(' to ')[1] || lead.routeSummary,
    vehicleCategory: lead.preferredCategory || 'Sedan',
    vehicleModel: '',
    vehicleNumber: '',
    driverName: '',
    driverPhone: '',
    baseAmount: lead.quotedAmount,
    tollCharges: 0,
    parkingCharges: 0,
    gstPercent: 0,
    gstAmount: 0,
    totalAmount: lead.quotedAmount,
    expenseAmount: 0,
    distanceKm: 0,
    paymentStatus: 'Pending',
    paymentChannel: 'UPI',
    tripStatus: 'Active',
    tripDate: todayDdMmYyyy()
  });
  saveUserData();
  renderApp();
  showStatusBanner(`Converted lead "${lead.clientName}" to Booking!`);
}

function deleteLead(id) {
  state.leads = state.leads.filter(l => l.id !== id);
  saveUserData();
  renderApp();
}

function openCustomerModal(custId = null) {
  closeModal();
  state.editingCustomerId = custId;
  state.selectedSection = 'CUSTOMERS_ACCOUNTS';
  renderApp();
  const root = document.getElementById('cu-form-root');
  if (root) {
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const firstInput = document.getElementById('cu-name');
    if (firstInput) firstInput.focus();
  }
}

function submitCustomerForm(e, existingId, prefix = 'cu') {
  e.preventDefault();
  const payload = {
    id: existingId || ('cust_' + Date.now()),
    name: document.getElementById(`${prefix}-name`).value.trim(),
    companyName: document.getElementById(`${prefix}-company`).value.trim(),
    phone: document.getElementById(`${prefix}-phone`).value.trim(),
    address: document.getElementById(`${prefix}-address`).value.trim(),
    totalBookings: 1,
    totalBilled: 0
  };
  if (existingId) {
    state.customers = state.customers.map(c => c.id === existingId ? { ...c, ...payload } : c);
  } else {
    state.customers.unshift(payload);
  }
  state.editingCustomerId = null;
  saveUserData();
  closeModal();
  renderApp();
}

function deleteCustomer(id) {
  state.customers = state.customers.filter(c => c.id !== id);
  saveUserData();
  renderApp();
}

function openInvoicePreviewModal(bookingId) {
  const b = state.bookings.find(x => x.id === bookingId);
  if (!b) return;
  openModal(`
    <div class="modal-wave-header">
      <div>
        <div class="modal-badge-pill">PRINTABLE TAX INVOICE PDF</div>
        <div class="modal-title">Invoice — ${b.customerName}</div>
      </div>
      <button class="back-white-btn" onclick="closeModal()">&#10005;</button>
    </div>
    <div class="modal-body-scroll">
      <div class="crm-white-card">
        <div style="border-bottom:2px solid var(--primary-blue); padding-bottom:10px; margin-bottom:10px;">
          <div style="font-size:16px; color:var(--primary-blue);">${state.settings.agencyName || 'FleetCRM Travel Agency'}</div>
          <div style="font-size:11.5px; color:var(--text-secondary);">GSTIN: ${state.settings.agencyGstin || 'Unregistered'} • Date: ${b.tripDate}</div>
        </div>
        <div class="meta-info-list">
          <div>Customer: ${b.customerName} (${b.customerPhone})</div>
          <div>Route: ${b.pickupLocation} → ${b.dropLocation}</div>
          <div>Vehicle: ${b.vehicleCategory} • ${b.vehicleModel} (${b.vehicleNumber})</div>
          <div>Driver: ${b.driverName} (${b.driverPhone})</div>
        </div>
        <div class="icy-summary-box" style="flex-direction:column; align-items:stretch;">
          <div style="display:flex; justify-content:space-between;"><span>Base Taxi Fare:</span><span>${formatInr(b.baseAmount)}</span></div>
          <div style="display:flex; justify-content:space-between;"><span>Tollgate &amp; Fastag:</span><span>${formatInr(b.tollCharges)}</span></div>
          <div style="display:flex; justify-content:space-between;"><span>Parking Charges:</span><span>${formatInr(b.parkingCharges)}</span></div>
          <div style="display:flex; justify-content:space-between;"><span>GST Tax (${b.gstPercent || 0}%):</span><span>${formatInr(b.gstAmount)}</span></div>
          <hr style="border:none; border-top:1px solid var(--card-border); margin:6px 0;" />
          <div style="display:flex; justify-content:space-between; font-size:15px;"><span>Grand Total (${b.paymentStatus}):</span><span>${formatInr(b.totalAmount)}</span></div>
        </div>
      </div>
    </div>
    <div class="modal-footer-bar">
      <button type="button" class="btn-save-green" onclick="window.print()">&#128196; Print / Save Invoice PDF</button>
      <button type="button" class="btn-cancel-outline" onclick="closeModal()">Close</button>
    </div>
  `);
}

/* Initialize Session on Page Load */
window.addEventListener('DOMContentLoaded', () => {
  const savedSession = localStorage.getItem(STORAGE_KEYS.SESSION);
  const accounts = getAccounts();
  if (savedSession && accounts[savedSession]) {
    completeMobileLogin(savedSession);
  } else {
    const hasAnyAccount = Object.keys(accounts).length > 0;
    switchAuthTab(hasAnyAccount ? 'login' : 'register');
  }
});
