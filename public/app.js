/* ==========================================================================
   FleetCRM Complete Web Application Logic (app.js)
   - Only Mobile Number + Password Login & Registration (No Email Login)
   - Left Sidebar is ALWAYS visible on the left; selecting any New Form keeps
     the form on the RIGHT SIDE of the sidebar
   - In all website forms, Details Entry Tabs and input fields are placed SIDE BY SIDE
   - Download option available in ALL forms and on all saved records
   - Invoice format in website matches the exact Royal-Blue Taxi Tax Invoice
     format available in the Android app (INV-2026-1001-XX, SAC 996412,
     Amount in Indian Words, Billed To Passenger & Trip/Vehicle/Driver boxes,
     Sub Total / GST / Grand Total, and Authorized Signatory)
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

/* ==========================================================================
   ANDROID APP INVOICE HELPERS (buildInvoiceNumber, formatRsDecimal, amountToIndianWords)
   ========================================================================== */
function buildInvoiceNumber(booking) {
  const rawId = String(booking?.id || '');
  const digits = rawId.replace(/\D/g, '').slice(-2);
  let twoDigit = digits.length === 2 ? digits : '';
  if (!twoDigit) {
    const name = String(booking?.customerName || 'Client');
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = ((hash << 5) - hash) + name.charCodeAt(i);
      hash |= 0;
    }
    twoDigit = String(((Math.abs(hash) & 0x7FFF) % 89) + 10);
  }
  return `INV-2026-1001-${twoDigit}`;
}

function formatRsDecimal(amount) {
  const num = Math.round(Number(amount) || 0);
  return 'Rs. ' + num.toLocaleString('en-IN') + '.00';
}

function amountToIndianWords(amount) {
  const num = Math.floor(Number(amount) || 0);
  if (num <= 0) return 'Rupees Zero Only';
  const units = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
  ];

  function twoDigitsToWords(n) {
    if (n < 20) return units[n];
    const t = tens[Math.floor(n / 10)];
    const u = units[n % 10];
    return u ? `${t} ${u}` : t;
  }

  let rem = num;
  const parts = [];
  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  const hundred = Math.floor(rem / 100);
  const lastTwo = rem % 100;

  if (crore > 0) parts.push(`${twoDigitsToWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${units[hundred]} Hundred`);
  if (lastTwo > 0) parts.push(twoDigitsToWords(lastTwo));

  return `Rupees ${parts.join(' ')} Only`;
}

function getTaxiInvoiceLogoSvg() {
  return `
    <svg width="48" height="48" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" rx="12" fill="#1D63B8"/>
      <rect x="22" y="12" width="20" height="7" rx="3" fill="#F5B014"/>
      <path d="M12 34 L18 21 H46 L52 34 V47 C52 49 50 51 48 51 H45 C43 51 41 49 41 47 V45 H23 V47 C23 49 21 51 19 51 H16 C14 51 12 49 12 47 Z" fill="#FFFFFF"/>
      <path d="M19 24 L15 32 H49 L45 24 Z" fill="#1D63B8"/>
      <circle cx="19" cy="39" r="3.5" fill="#F5B014"/>
      <circle cx="45" cy="39" r="3.5" fill="#F5B014"/>
      <rect x="27" y="37" width="10" height="4" rx="2" fill="#1D63B8"/>
    </svg>
  `;
}

/* ==========================================================================
   EXACT ANDROID APP ROYAL-BLUE TAXI TAX INVOICE HTML GENERATOR
   ========================================================================== */
function renderAndroidInvoiceSheetHtml(b) {
  const invoiceNo = buildInvoiceNumber(b);
  const displayAgency = (state.settings.agencyName || '').trim() || 'APEX CABS';
  const displayGstin = (state.settings.agencyGstin || '').trim() || '37ABCDE1234F1Z5';
  const displayPhone = (b.driverPhone || b.customerPhone || '+91 7670868036').trim();
  const rawCity = (b.pickupLocation || 'Vijayawada').trim();
  const displayCity = rawCity.includes(',') ? rawCity : `${rawCity}, Andhra Pradesh`;
  const formattedDate = b.tripDate || todayDdMmYyyy();

  const baseAmount = Math.max(0, Number(b.baseAmount) || 0);
  const tollCharges = Math.max(0, Number(b.tollCharges) || 0);
  const parkingCharges = Math.max(0, Number(b.parkingCharges) || 0);
  const gstAmount = Math.max(0, Number(b.gstAmount) || 0);
  const subTotal = baseAmount + tollCharges + parkingCharges;
  const totalAmount = Number(b.totalAmount) || (subTotal + gstAmount);
  const hasGst = gstAmount > 0;
  const effectiveGstRate = b.gstPercent !== undefined
    ? Number(b.gstPercent)
    : (hasGst && baseAmount > 0 ? Math.max(1, Math.round((gstAmount * 100) / baseAmount)) : 0);

  const pickupUpper = (b.pickupLocation || 'PICKUP').toUpperCase();
  const dropUpper = (b.dropLocation || 'DROP').toUpperCase();
  const distKm = Number(b.distanceKm) || 0;
  const vehicleLabel = (b.vehicleModel || b.vehicleCategory || 'Sedan').trim();
  const regNo = (b.vehicleNumber || 'N/A').trim();
  const driverLabel = (b.driverName || 'N/A').trim();
  const payStatusUpper = String(b.paymentStatus || 'Paid').toUpperCase();
  const payChannel = b.paymentChannel || 'UPI';
  const isPaid = payStatusUpper === 'PAID';

  const parkingRowHtml = parkingCharges > 0 ? `
    <tr>
      <td style="text-align:center; width:44px; color:#475569;">3</td>
      <td>
        <div class="ati-desc-main">Parking &amp; Entry Charges</div>
        <div class="ati-desc-sub">Airport and terminal parking fee</div>
      </td>
      <td style="text-align:center; width:90px; color:#475569;">996412</td>
      <td style="text-align:right; width:130px; font-weight:800;">${formatRsDecimal(parkingCharges)}</td>
    </tr>
  ` : '';

  return `
    <div class="android-tax-invoice-sheet" id="printable-android-invoice">
      <!-- 1. Top Royal-Blue Rounded Header Banner -->
      <div class="ati-header-banner">
        <div class="ati-header-left">
          <div class="ati-logo-box">
            ${getTaxiInvoiceLogoSvg()}
          </div>
          <div>
            <div class="ati-agency-name">${displayAgency.toUpperCase()}</div>
            <div class="ati-agency-sub">${displayCity}</div>
            <div class="ati-agency-sub">Ph: ${displayPhone} &nbsp;|&nbsp; GSTIN: ${displayGstin}</div>
          </div>
        </div>
        <div class="ati-header-right">
          <span class="ati-yellow-badge">TAX INVOICE</span>
          <div class="ati-inv-no">${invoiceNo}</div>
          <div class="ati-inv-date">Date: ${formattedDate}</div>
        </div>
      </div>

      <!-- 2. Two Side-by-Side Rounded Info Boxes -->
      <div class="ati-info-grid">
        <div class="ati-info-box">
          <div class="ati-info-box-label">BILLED TO (PASSENGER)</div>
          <div class="ati-info-primary">${b.customerName || 'Passenger'}</div>
          <div class="ati-info-secondary">Mobile: ${b.customerPhone || 'N/A'}</div>
          <div class="ati-info-secondary">${b.companyName || b.pickupLocation || 'N/A'}</div>
        </div>
        <div class="ati-info-box">
          <div class="ati-info-box-label">TRIP, VEHICLE &amp; DRIVER DETAILS</div>
          <div class="ati-info-primary">${pickupUpper} &nbsp;--&gt;&nbsp; ${dropUpper} (${distKm} KM)</div>
          <div class="ati-info-secondary" style="color:#0F172A;">Vehicle: ${vehicleLabel} &nbsp;|&nbsp; Reg No: ${regNo}</div>
          <div class="ati-info-secondary">Driver: ${driverLabel} &nbsp;|&nbsp; Package: One Way</div>
        </div>
      </div>

      <!-- 3. Fare Particulars Table -->
      <div class="ati-table-wrap">
        <table class="ati-table">
          <thead>
            <tr>
              <th style="text-align:center; width:44px;">S.NO</th>
              <th>FARE PARTICULARS / DESCRIPTION</th>
              <th style="text-align:center; width:90px;">SAC CODE</th>
              <th style="text-align:right; width:130px;">AMOUNT (INR)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center; width:44px; color:#475569;">1</td>
              <td>
                <div class="ati-desc-main">Base Taxi Fare (One Way)</div>
                <div class="ati-desc-sub">Route: ${pickupUpper} to ${dropUpper} (${distKm} KM)</div>
              </td>
              <td style="text-align:center; width:90px; color:#475569;">996412</td>
              <td style="text-align:right; width:130px; font-weight:800;">${formatRsDecimal(baseAmount)}</td>
            </tr>
            <tr>
              <td style="text-align:center; width:44px; color:#475569;">2</td>
              <td>
                <div class="ati-desc-main">Tollgate &amp; Fastag Charges</div>
                <div class="ati-desc-sub">Highway and expressway toll plaza fee</div>
              </td>
              <td style="text-align:center; width:90px; color:#475569;">996412</td>
              <td style="text-align:right; width:130px; font-weight:800;">${formatRsDecimal(tollCharges)}</td>
            </tr>
            ${parkingRowHtml}
          </tbody>
        </table>
      </div>

      <!-- 4. Bottom Summary Section (Words Box on Left, SubTotal/GST/GrandTotal on Right) -->
      <div class="ati-summary-grid">
        <div class="ati-words-box">
          <div class="ati-words-title">TOTAL AMOUNT IN WORDS</div>
          <div class="ati-words-value">${amountToIndianWords(totalAmount)}</div>
          <div class="ati-pay-status" style="color:${isPaid ? '#16A34A' : '#D97706'};">
            Payment Status: ${payStatusUpper} (${payChannel})
          </div>
        </div>
        <div class="ati-totals-col">
          <div class="ati-total-row">
            <span>Sub Total:</span>
            <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(subTotal)}</span>
          </div>
          <div class="ati-total-row" style="font-size:10.5px; color:#64748B;">
            <span>GST (${effectiveGstRate}%):</span>
            <span>${formatRsDecimal(gstAmount)}</span>
          </div>
          <div class="ati-grand-total-bar">
            <span>GRAND TOTAL</span>
            <span>${formatRsDecimal(totalAmount)}</span>
          </div>
        </div>
      </div>

      <!-- 5. Footer & Authorized Signatory -->
      <div class="ati-footer-row">
        <div>
          <div style="font-size:11px; font-weight:800; color:#0F172A;">Thank you for riding with ${displayAgency}!</div>
          <div style="font-size:9.5px; color:#64748B; margin-top:2px;">This is a computer-generated tax invoice and does not require a physical seal.</div>
        </div>
        <div class="ati-signatory-box">
          <div style="font-size:11px; font-weight:800; color:#0F172A;">${b.driverName || displayAgency}</div>
          <div class="ati-signatory-line"></div>
          <div style="font-size:9.5px; color:#64748B;">Authorized Signatory</div>
        </div>
      </div>
    </div>
  `;
}

/* ==========================================================================
   UNIVERSAL STANDALONE DOCUMENT DOWNLOADER (FOR INVOICES & ALL FORMS)
   ========================================================================== */
function triggerStandaloneDocDownload(fileName, docTitle, innerBodyHtml) {
  const standaloneHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${docTitle}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-weight: 700; }
    body { background: #F1F5F9; padding: 24px; color: #0F172A; }
    .top-print-bar { max-width: 820px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; background: #0B1120; color: #FFF; padding: 10px 16px; border-radius: 10px; }
    .top-print-btn { background: #16A34A; color: #FFF; border: none; border-radius: 8px; padding: 8px 16px; font-size: 13px; cursor: pointer; font-weight: 800; }
    .android-tax-invoice-sheet { background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 14px; padding: 20px; color: #0F172A; max-width: 820px; margin: 0 auto; box-shadow: 0 6px 20px rgba(15,23,42,0.08); }
    .ati-header-banner { background: #1D63B8; border-radius: 10px; padding: 14px 16px; color: #FFFFFF; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    .ati-header-left { display: flex; align-items: center; gap: 12px; }
    .ati-logo-box { width: 56px; height: 56px; border-radius: 10px; background: #FFFFFF; display: flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 3px; }
    .ati-agency-name { font-size: 17px; font-weight: 800; color: #FFFFFF; }
    .ati-agency-sub { font-size: 11px; color: #DBEAFE; margin-top: 2px; }
    .ati-header-right { text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
    .ati-yellow-badge { background: #F5B014; color: #0F172A; font-size: 10px; font-weight: 800; padding: 3px 10px; border-radius: 5px; }
    .ati-inv-no { font-size: 13px; font-weight: 800; color: #FFFFFF; }
    .ati-inv-date { font-size: 10.5px; color: #DBEAFE; }
    .ati-info-grid { display: grid; grid-template-columns: 0.95fr 1.15fr; gap: 10px; margin-bottom: 12px; }
    .ati-info-box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 11px 12px; }
    .ati-info-box-label { font-size: 9.5px; font-weight: 800; color: #1D63B8; margin-bottom: 4px; }
    .ati-info-primary { font-size: 13px; font-weight: 800; color: #0F172A; margin-bottom: 3px; }
    .ati-info-secondary { font-size: 11px; color: #475569; margin-bottom: 2px; }
    .ati-table-wrap { border: 1px solid #E2E8F0; border-radius: 7px; overflow: hidden; margin-bottom: 12px; }
    .ati-table { width: 100%; border-collapse: collapse; }
    .ati-table thead tr { background: #1D63B8; color: #FFFFFF; }
    .ati-table th { font-size: 9.5px; font-weight: 800; padding: 8px 10px; text-align: left; }
    .ati-table td { padding: 9px 10px; border-top: 1px solid #E2E8F0; font-size: 11.5px; color: #0F172A; }
    .ati-table tbody tr:nth-child(even) { background: #F8FAFC; }
    .ati-desc-main { font-size: 11.5px; font-weight: 800; color: #0F172A; }
    .ati-desc-sub { font-size: 9.5px; color: #64748B; margin-top: 2px; }
    .ati-summary-grid { display: grid; grid-template-columns: 1.15fr 0.95fr; gap: 12px; align-items: start; margin-bottom: 14px; }
    .ati-words-box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 11px 12px; }
    .ati-words-title { font-size: 9.5px; font-weight: 800; color: #64748B; margin-bottom: 4px; }
    .ati-words-value { font-size: 11.5px; font-style: italic; font-weight: 800; color: #0F172A; margin-bottom: 6px; }
    .ati-pay-status { font-size: 10.5px; font-weight: 800; }
    .ati-totals-col { display: flex; flex-direction: column; gap: 6px; }
    .ati-total-row { display: flex; justify-content: space-between; font-size: 11.5px; color: #475569; padding: 0 4px; }
    .ati-grand-total-bar { background: #1D63B8; color: #FFFFFF; border-radius: 6px; padding: 9px 12px; display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 800; }
    .ati-footer-row { border-top: 1px solid #E2E8F0; padding-top: 12px; display: flex; justify-content: space-between; align-items: flex-end; }
    .ati-signatory-box { text-align: center; min-width: 140px; }
    .ati-signatory-line { border-top: 1px solid #94A3B8; margin: 4px 0; }
    @media print { .top-print-bar { display: none !important; } body { background: #FFF; padding: 0; } .android-tax-invoice-sheet { border: none; box-shadow: none; } }
  </style>
</head>
<body>
  <div class="top-print-bar">
    <span>${docTitle}</span>
    <button class="top-print-btn" onclick="window.print()">&#128424; Print / Save as PDF</button>
  </div>
  ${innerBodyHtml}
</body>
</html>`;

  const blob = new Blob([standaloneHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.html') ? fileName : `${fileName}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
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
  const totalBookingsCount = state.bookings.length;
  const completedBookingsCount = state.bookings.filter(b => b.tripStatus === 'Completed').length;
  const canceledTripsCount = state.bookings.filter(b => b.tripStatus === 'Cancelled').length;
  const valid = state.bookings.filter(b => b.tripStatus !== 'Cancelled');
  const today = todayDdMmYyyy();
  const todaysRevenue = valid
    .filter(b => b.tripDate === today && b.paymentStatus === 'Paid')
    .reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const monthlyRevenue = valid
    .filter(b => b.paymentStatus === 'Paid')
    .reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const totalRevenue = valid.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const pendingRevenue = valid
    .filter(b => b.paymentStatus !== 'Paid')
    .reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const totalGst = valid.reduce((s, b) => s + (Number(b.gstAmount) || 0), 0);
  const tripExpenses = valid.reduce((s, b) => s + (Number(b.expenseAmount) || 0), 0);
  const maintExpenses = state.vehicles.reduce((s, v) => s + (Number(v.maintenanceCost) || 0), 0);
  const totalExpenses = tripExpenses + maintExpenses;
  const netProfit = totalRevenue - totalExpenses - totalGst;

  const kpis = [
    { title: 'Leads', value: state.leads.length, sub: 'Inquiries pipeline', badge: 'Leads →', section: 'LEADS', grad: 'linear-gradient(135deg,#D97706,#F59E0B,#FBBF24)', icon: '&#128222;' },
    { title: 'Totals Bookings', value: totalBookingsCount, sub: 'Saved bookings', badge: 'Open →', section: 'BOOKING_HISTORY', grad: 'linear-gradient(135deg,#0058DF,#008BF8,#0EA5E9)', icon: '&#128197;' },
    { title: 'Completed Bookings', value: completedBookingsCount, sub: 'Finished trips', badge: 'Completed →', section: 'BOOKING_HISTORY', grad: 'linear-gradient(135deg,#128822,#28BC29,#3BD52A)', icon: '&#9989;' },
    { title: 'Canceled Trips', value: canceledTripsCount, sub: 'Cancelled bookings', badge: 'Canceled →', section: 'BOOKING_HISTORY', grad: 'linear-gradient(135deg,#C8194E,#EE426B,#FF6E8E)', icon: '&#10060;' },
    { title: 'Total Drivers', value: state.drivers.length, sub: 'Active drivers', badge: 'Drivers →', section: 'DRIVER_ROSTER', grad: 'linear-gradient(135deg,#5A14D1,#833CE2,#A265F2)', icon: '&#129706;' },
    { title: 'Total Vehicles', value: state.vehicles.length, sub: 'Registered vehicles', badge: 'Fleet →', section: 'VEHICLES_MAINTENANCE', grad: 'linear-gradient(135deg,#E56700,#F69608,#FFC115)', icon: '&#128663;' },
    { title: 'Total Customers', value: state.customers.length, sub: 'Saved clients', badge: 'Customers →', section: 'CUSTOMERS_ACCOUNTS', grad: 'linear-gradient(135deg,#007590,#00A8C6,#05D2E8)', icon: '&#128101;' },
    { title: 'todays Revenue', value: formatInr(todaysRevenue), sub: today, badge: 'Revenue →', section: 'REPORTS_EXPORT', grad: 'linear-gradient(135deg,#005AE0,#00A0FA,#0EC3FF)', icon: '&#128176;' },
    { title: 'Monthly Revenue', value: formatInr(monthlyRevenue), sub: 'Collected inflows', badge: 'Monthly →', section: 'REPORTS_EXPORT', grad: 'linear-gradient(135deg,#6512D6,#9338EA,#B661F8)', icon: '&#128200;' },
    { title: 'Pending Payment', value: formatInr(pendingRevenue), sub: 'Receivables', badge: 'Collect →', section: 'INVOICES_BILLING', grad: 'linear-gradient(135deg,#E53A24,#F55D3B,#FF8258)', icon: '&#9203;' },
    { title: 'Net Proft', value: formatInr(netProfit), sub: 'After expenses & GST', badge: 'Profit →', section: 'REPORTS_EXPORT', grad: 'linear-gradient(135deg,#0D9B5C,#10B981,#34D399)', icon: '&#128184;' },
    { title: 'Gst Details', value: formatInr(totalGst), sub: 'Tax (' + (state.settings.defaultGstPercent || 0) + '% Slab)', badge: 'GST Tab →', section: 'GST_TAX', grad: 'linear-gradient(135deg,#158228,#2AB034,#42CF47)', icon: '&#37;' }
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
            <button class="btn-outlined" style="padding:4px 8px; font-size:10.5px;" onclick="openInvoicePreviewModal('${b.id}')">&#11015; Invoice</button>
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
   2. CAB BOOKING FORM (MATCHING UPLOADED SCREENSHOT) + BOOKING HISTORY & INVOICES
   ========================================================================== */
const CAB_OPTIONS = [
  { category: 'Sedan', label: 'Sedan Cab - Swift Dzire / Amaze / Aura', model: 'Swift Dzire / Amaze / Aura', perKm: 14, hr4: 1200, hr8: 2200, hr10: 2700, hr12: 3200, dayPkg: 3500 },
  { category: 'Compact SUVs', label: 'Compact SUV - Ertiga / Carens / Marazzo', model: 'Maruti Ertiga / Kia Carens', perKm: 18, hr4: 1600, hr8: 2800, hr10: 3400, hr12: 4000, dayPkg: 4500 },
  { category: 'SUVs', label: 'SUV Cab - Innova Crysta / Hycross / Fortuner', model: 'Toyota Innova Crysta', perKm: 22, hr4: 2200, hr8: 3800, hr10: 4600, hr12: 5400, dayPkg: 6000 },
  { category: 'Tourist Travellers', label: 'Tourist Traveller - Tempo Traveller (12/17 Seater)', model: 'Force Tempo Traveller', perKm: 28, hr4: 3000, hr8: 5200, hr10: 6400, hr12: 7500, dayPkg: 8500 }
];

function buildBookingFormFieldsHtml(existing = {}, isInvoiceForm = false, prefix = 'bk') {
  const currentRate = existing.gstPercent !== undefined ? Number(existing.gstPercent) : 0;
  const initDist = Number(existing.distanceKm) || 0;
  const initBase = Number(existing.baseAmount) || 0;
  const initToll = Number(existing.tollCharges) || 0;
  const initParking = Number(existing.parkingCharges) || 0;
  const initSubTotal = initBase + initToll + initParking;
  const initGst = existing.gstAmount !== undefined ? Number(existing.gstAmount) : Math.round((initSubTotal * currentRate) / 100);
  const initTotal = initSubTotal + initGst;
  const activeTripPkg = existing.tripPackage || 'Only Drop';
  const isManualFare = existing.fareMode === 'manual' || (initBase > 0 && initDist === 0);

  const cabSelectOptions = CAB_OPTIONS.map(c => `
    <option value="${c.category}" ${existing.vehicleCategory === c.category ? 'selected' : ''}>${c.label}</option>
  `).join('');

  const driverSelectOptions = [
    `<option value="">-- Auto Assign Available Driver --</option>`,
    ...state.drivers.map(d => `<option value="${d.name}" data-phone="${d.phone || ''}" ${existing.driverName === d.name ? 'selected' : ''}>${d.name}${d.assignedVehicle ? ' (' + d.assignedVehicle + ')' : ''}</option>`)
  ].join('');

  const tripOptionPill = (pkgValue, labelText) => {
    const isAct = activeTripPkg === pkgValue;
    return `
      <button type="button" class="cbf-radio-pill ${isAct ? 'active' : ''}" data-pkg="${pkgValue}" onclick="selectCabTripPackage('${prefix}', '${pkgValue}')">
        <span class="cbf-radio-dot"></span>
        <span>${labelText}</span>
      </button>
    `;
  };

  return `
    <div class="cab-booking-dark-card" id="${prefix}-form-root">
      <!-- Top Header -->
      <div class="cbf-header-row">
        <div>
          <div class="cbf-title-line">
            <span class="cbf-taxi-badge">&#128662;</span>
            <span>${existing.id ? 'Edit Cab Booking Form' : 'Cab Booking Form'}</span>
          </div>
          <div class="cbf-subtitle">Book cabs for riders, select rental packages, and dispatch designated drivers instantly.</div>
        </div>
        <div class="cbf-header-btns">
          <button type="button" class="cbf-back-btn" onclick="downloadFormEntry('booking', '${prefix}')">&#11015; Download Invoice / Form</button>
          <button type="button" class="cbf-back-btn" onclick="scrollToBookingHistoryCards()">&#8592; Back to Booking History</button>
        </div>
      </div>

      <form onsubmit="submitBookingForm(event, '${existing.id || ''}', '${prefix}')">
        <input type="hidden" id="${prefix}-trip-package" value="${activeTripPkg}" />
        <input type="hidden" id="${prefix}-fare-mode" value="${isManualFare ? 'manual' : 'auto'}" />
        <input type="hidden" id="${prefix}-gst" value="${initGst}" />

        <!-- Row 1: Select Cab & Pickup Date -->
        <div class="cbf-grid-2">
          <div>
            <label class="cbf-label">Select Cab</label>
            <div class="cbf-input-wrap">
              <span class="cbf-icon">&#128663;</span>
              <select id="${prefix}-category" onchange="onCabSelectionChange('${prefix}')">
                ${cabSelectOptions}
              </select>
            </div>
          </div>
          <div>
            <label class="cbf-label">Pickup Date</label>
            <div class="cbf-input-wrap">
              <span class="cbf-icon">&#128197;</span>
              <input type="text" id="${prefix}-date" placeholder="DD-MM-YYYY" value="${existing.tripDate || todayDdMmYyyy()}" required />
              <span class="cbf-icon" style="margin-right:0; margin-left:6px;">&#128197;</span>
            </div>
          </div>
        </div>

        <!-- Row 2: Full Name & Phone Number -->
        <div class="cbf-grid-2">
          <div>
            <label class="cbf-label">Full Name</label>
            <div class="cbf-input-wrap">
              <span class="cbf-icon">&#128100;</span>
              <input type="text" id="${prefix}-customer" placeholder="Enter rider full name" value="${existing.customerName || ''}" required />
            </div>
          </div>
          <div>
            <label class="cbf-label">Phone Number</label>
            <div class="cbf-input-wrap">
              <span class="cbf-icon">&#128222;</span>
              <input type="tel" id="${prefix}-phone" placeholder="Enter rider phone number" value="${existing.customerPhone || ''}" required />
            </div>
          </div>
        </div>

        <!-- Row 3: Pickup Location & Drop-off Location -->
        <div class="cbf-grid-2">
          <div>
            <label class="cbf-label">Pickup Location</label>
            <div class="cbf-input-wrap">
              <span class="cbf-icon green">&#128205;</span>
              <input type="text" id="${prefix}-pickup" placeholder="Where should we pick?" value="${existing.pickupLocation || ''}" required />
            </div>
          </div>
          <div>
            <label class="cbf-label">Drop-off Location</label>
            <div class="cbf-input-wrap">
              <span class="cbf-icon red">&#10148;</span>
              <input type="text" id="${prefix}-drop" placeholder="Where are you heading?" value="${existing.dropLocation || ''}" required />
            </div>
          </div>
        </div>

        <!-- Row 4: Trip Details (Only Drop | Round Trip) -->
        <div class="cbf-row" id="${prefix}-pkg-group">
          <label class="cbf-label">Trip Details</label>
          <div class="cbf-grid-2" style="margin-bottom:0;">
            ${tripOptionPill('Only Drop', 'Only Drop')}
            ${tripOptionPill('Round Trip', 'Round Trip')}
          </div>
        </div>

        <!-- Row 5: Hourly Rental (4 Hours | 8 Hours | 10 Hours | 12 Hours) -->
        <div class="cbf-row">
          <label class="cbf-label">Hourly Rental</label>
          <div class="cbf-grid-4">
            ${tripOptionPill('4 Hours Rental', '4 Hours Rental')}
            ${tripOptionPill('8 Hours Rental', '8 Hours Rental')}
            ${tripOptionPill('10 Hours Rental', '10 Hours Rental')}
            ${tripOptionPill('12 Hours Rental', '12 Hours Rental')}
          </div>
        </div>

        <!-- Row 6: Day Package | Assign Driver | GST Billing Option -->
        <div class="cbf-grid-3">
          <div>
            <label class="cbf-label">Day Package</label>
            ${tripOptionPill('Day Package', 'Day Package')}
          </div>
          <div>
            <label class="cbf-label">Assign Driver</label>
            <div class="cbf-input-wrap">
              <span class="cbf-icon">&#9784;</span>
              <select id="${prefix}-driver" onchange="onDriverSelectionChange('${prefix}')">
                ${driverSelectOptions}
              </select>
            </div>
          </div>
          <div>
            <label class="cbf-label">GST Billing Option</label>
            <div class="cbf-input-wrap">
              <select id="${prefix}-gst-percent" onchange="recalcBookingGst('${prefix}')">
                <option value="0" ${currentRate === 0 ? 'selected' : ''}>Without GST (0%)</option>
                <option value="5" ${currentRate === 5 ? 'selected' : ''}>With GST (5%)</option>
                <option value="12" ${currentRate === 12 ? 'selected' : ''}>With GST (12%)</option>
                <option value="18" ${currentRate === 18 ? 'selected' : ''}>With GST (18%)</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Row 7: Customer GST Details Tab -->
        <div class="cbf-row">
          <label class="cbf-label">Customer GST Details Tab</label>
          <button type="button" class="cbf-cust-gst-btn" onclick="toggleCustomerGstDrawer('${prefix}')">
            <span>&#43;</span>
            <span>Customer GST Details</span>
          </button>

          <div id="${prefix}-cust-gst-drawer" class="cbf-cust-gst-drawer" style="display:${existing.companyName ? 'block' : 'none'};">
            <div class="cbf-grid-3" style="margin-bottom:10px;">
              <div>
                <label class="cbf-label">Company / Billing Name</label>
                <div class="cbf-input-wrap">
                  <span class="cbf-icon">&#127970;</span>
                  <input type="text" id="${prefix}-company" placeholder="Enter company name for GST" value="${existing.companyName || ''}" />
                </div>
              </div>
              <div>
                <label class="cbf-label">Vehicle Model</label>
                <div class="cbf-input-wrap">
                  <span class="cbf-icon">&#128663;</span>
                  <input type="text" id="${prefix}-veh-model" placeholder="Swift Dzire / Innova" value="${existing.vehicleModel || CAB_OPTIONS[0].model}" />
                </div>
              </div>
              <div>
                <label class="cbf-label">Vehicle Reg. No.</label>
                <div class="cbf-input-wrap">
                  <span class="cbf-icon">&#128661;</span>
                  <input type="text" id="${prefix}-veh-no" placeholder="e.g. AP39Y8820" value="${existing.vehicleNumber || ''}" />
                </div>
              </div>
            </div>
            <div class="cbf-grid-4">
              <div>
                <label class="cbf-label">Toll &amp; Fastag (₹)</label>
                <div class="cbf-input-wrap">
                  <span class="cbf-icon">&#8377;</span>
                  <input type="number" id="${prefix}-toll" placeholder="0" value="${existing.tollCharges || ''}" oninput="recalcBookingGst('${prefix}')" />
                </div>
              </div>
              <div>
                <label class="cbf-label">Parking Fee (₹)</label>
                <div class="cbf-input-wrap">
                  <span class="cbf-icon">&#8377;</span>
                  <input type="number" id="${prefix}-parking" placeholder="0" value="${existing.parkingCharges || ''}" oninput="recalcBookingGst('${prefix}')" />
                </div>
              </div>
              <div>
                <label class="cbf-label">Payment Status</label>
                <div class="cbf-input-wrap">
                  <select id="${prefix}-pay-status">
                    <option value="Paid" ${existing.paymentStatus === 'Paid' ? 'selected' : ''}>Paid</option>
                    <option value="Pending" ${existing.paymentStatus === 'Pending' ? 'selected' : ''}>Pending</option>
                  </select>
                </div>
              </div>
              <div>
                <label class="cbf-label">Payment Channel</label>
                <div class="cbf-input-wrap">
                  <select id="${prefix}-pay-channel">
                    ${['UPI', 'Cash', 'Bank Transfer', 'Corporate Credit'].map(ch => `<option value="${ch}" ${existing.paymentChannel === ch ? 'selected' : ''}>${ch}</option>`).join('')}
                  </select>
                </div>
              </div>
            </div>
            <input type="hidden" id="${prefix}-driver-phone" value="${existing.driverPhone || ''}" />
            <input type="hidden" id="${prefix}-expense" value="${existing.expenseAmount || 0}" />
          </div>
        </div>

        <!-- Row 8: Auto Fare Mode | Estimated Distance (Km) | Manual Fare Mode -->
        <div class="cbf-grid-3">
          <div>
            <label class="cbf-label green">&#129518; Auto Fare Mode</label>
            <button type="button" id="${prefix}-btn-fare-auto" class="cbf-radio-pill ${!isManualFare ? 'active' : ''}" onclick="setCabFareMode('${prefix}', 'auto')">
              <span class="cbf-radio-dot"></span>
              <span>&#128202; Auto Calculate</span>
            </button>
          </div>
          <div>
            <label class="cbf-label cyan">&#128739; Estimated Distance (Km)</label>
            <div class="cbf-input-wrap cyan-border">
              <span class="cbf-icon cyan">&#128205;</span>
              <input type="number" step="0.1" id="${prefix}-distance" placeholder="0" value="${initDist}" oninput="recalcBookingGst('${prefix}')" />
              <span class="cbf-suffix-tag">KM</span>
            </div>
          </div>
          <div>
            <label class="cbf-label amber">&#9998; Manual Fare Mode</label>
            <button type="button" id="${prefix}-btn-fare-manual" class="cbf-radio-pill ${isManualFare ? 'active' : ''}" onclick="setCabFareMode('${prefix}', 'manual')">
              <span class="cbf-radio-dot"></span>
              <span>&#128176; Manual Fare Input</span>
            </button>
          </div>
        </div>

        <!-- Manual Base Fare Input Box (Shown when Manual Fare Mode is active, kept in DOM for submission) -->
        <div id="${prefix}-manual-fare-box" class="cbf-row" style="display:${isManualFare ? 'block' : 'none'};">
          <label class="cbf-label amber">&#128176; Enter Manual Base Fare (₹)</label>
          <div class="cbf-input-wrap" style="border-color:#F5B014;">
            <span class="cbf-icon" style="color:#F5B014;">&#8377;</span>
            <input type="number" id="${prefix}-base" placeholder="Enter custom base fare in ₹" value="${initBase}" oninput="recalcBookingGst('${prefix}')" />
          </div>
        </div>

        <!-- Row 9: 4-Column Dark Summary Metrics Box -->
        <div class="cbf-summary-box" id="${prefix}-live-total-box">
          <div class="cbf-sum-col">
            <div class="cbf-sum-label">Est. Distance</div>
            <div class="cbf-sum-val" id="${prefix}-sum-dist">${initDist.toFixed(1)} km</div>
          </div>
          <div class="cbf-sum-col center">
            <div class="cbf-sum-label">Subtotal (Without GST)</div>
            <div class="cbf-sum-val" id="${prefix}-sum-sub">${formatRsDecimal(initSubTotal)}</div>
          </div>
          <div class="cbf-sum-col center">
            <div class="cbf-sum-label" id="${prefix}-sum-gst-label">GST (${currentRate}%)</div>
            <div class="cbf-sum-val cyan" id="${prefix}-sum-gst">${formatRsDecimal(initGst)} (${currentRate}%)</div>
          </div>
          <div class="cbf-sum-col right">
            <div class="cbf-sum-label" id="${prefix}-sum-total-label">${currentRate > 0 ? 'Est. Total Fare (Incl. GST)' : 'Est. Total Fare (No GST)'}</div>
            <div class="cbf-sum-val gold" id="${prefix}-sum-total">${formatRsDecimal(initTotal)}</div>
          </div>
        </div>

        <!-- Row 10: Note & Standard Billing Status Bar -->
        <div class="cbf-note-bar">
          <span class="cbf-note-left">&#9432; <strong>Note:</strong> Tolls and parking charges are extra.</span>
          <span class="cbf-note-right" id="${prefix}-billing-mode-tag">&#9881; ${currentRate > 0 ? `Tax Invoice Billing (${currentRate}% GST)` : 'Standard Billing (No Tax)'}</span>
        </div>

        <!-- Row 11: Bottom Action Bar -->
        <div class="cbf-bottom-actions">
          <button type="submit" class="cbf-submit-yellow-btn">
            <span>&#10004;</span>
            <span>${existing.id ? 'Update Ride &amp; Dispatch Driver' : 'Book Ride &amp; Dispatch Driver'}</span>
          </button>
          <button type="button" class="cbf-reset-btn" onclick="resetEditingStateAndFocusForm()">
            <span>&#8635;</span>
            <span>Reset</span>
          </button>
        </div>
      </form>
    </div>
  `;
}

function scrollToBookingHistoryCards() {
  const listEl = document.getElementById('booking-history-cards-anchor');
  if (listEl) {
    listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    selectSection('BOOKING_HISTORY');
  }
}

function toggleCustomerGstDrawer(prefix) {
  const drawer = document.getElementById(`${prefix}-cust-gst-drawer`);
  if (!drawer) return;
  drawer.style.display = drawer.style.display === 'none' ? 'block' : 'none';
}

function onCabSelectionChange(prefix) {
  const cat = document.getElementById(`${prefix}-category`)?.value || 'Sedan';
  const match = CAB_OPTIONS.find(c => c.category === cat);
  const modelEl = document.getElementById(`${prefix}-veh-model`);
  if (match && modelEl) {
    modelEl.value = match.model;
  }
  recalcBookingGst(prefix);
}

function onDriverSelectionChange(prefix) {
  const sel = document.getElementById(`${prefix}-driver`);
  if (!sel) return;
  const opt = sel.options[sel.selectedIndex];
  const phone = opt?.getAttribute('data-phone') || '';
  const phoneEl = document.getElementById(`${prefix}-driver-phone`);
  if (phoneEl && phone) phoneEl.value = phone;
}

function selectCabTripPackage(prefix, pkgValue) {
  const pkgInput = document.getElementById(`${prefix}-trip-package`);
  if (pkgInput) pkgInput.value = pkgValue;
  const root = document.getElementById(`${prefix}-form-root`);
  if (root) {
    root.querySelectorAll('[data-pkg]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-pkg') === pkgValue);
    });
  }
  recalcBookingGst(prefix);
}

function setCabFareMode(prefix, mode) {
  const modeInput = document.getElementById(`${prefix}-fare-mode`);
  if (modeInput) modeInput.value = mode;
  const autoBtn = document.getElementById(`${prefix}-btn-fare-auto`);
  const manualBtn = document.getElementById(`${prefix}-btn-fare-manual`);
  const manualBox = document.getElementById(`${prefix}-manual-fare-box`);
  if (autoBtn) autoBtn.classList.toggle('active', mode === 'auto');
  if (manualBtn) manualBtn.classList.toggle('active', mode === 'manual');
  if (manualBox) manualBox.style.display = mode === 'manual' ? 'block' : 'none';
  if (mode === 'manual') {
    const baseInput = document.getElementById(`${prefix}-base`);
    if (baseInput) baseInput.focus();
  }
  recalcBookingGst(prefix);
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
  if (pctEl) pctEl.value = String(rate);
  recalcBookingGst(prefix);
}

function recalcBookingGst(prefix) {
  const cat = document.getElementById(`${prefix}-category`)?.value || 'Sedan';
  const cabSpec = CAB_OPTIONS.find(c => c.category === cat) || CAB_OPTIONS[0];
  const pkg = document.getElementById(`${prefix}-trip-package`)?.value || 'Only Drop';
  const fareMode = document.getElementById(`${prefix}-fare-mode`)?.value || 'auto';
  const dist = Math.max(0, Number(document.getElementById(`${prefix}-distance`)?.value) || 0);
  const toll = Math.max(0, Number(document.getElementById(`${prefix}-toll`)?.value) || 0);
  const parking = Math.max(0, Number(document.getElementById(`${prefix}-parking`)?.value) || 0);
  const rate = Math.max(0, Number(document.getElementById(`${prefix}-gst-percent`)?.value) || 0);

  let base = Math.max(0, Number(document.getElementById(`${prefix}-base`)?.value) || 0);
  if (fareMode === 'auto') {
    if (pkg === '4 Hours Rental') base = cabSpec.hr4 + (dist > 40 ? Math.round((dist - 40) * cabSpec.perKm) : 0);
    else if (pkg === '8 Hours Rental') base = cabSpec.hr8 + (dist > 80 ? Math.round((dist - 80) * cabSpec.perKm) : 0);
    else if (pkg === '10 Hours Rental') base = cabSpec.hr10 + (dist > 100 ? Math.round((dist - 100) * cabSpec.perKm) : 0);
    else if (pkg === '12 Hours Rental') base = cabSpec.hr12 + (dist > 120 ? Math.round((dist - 120) * cabSpec.perKm) : 0);
    else if (pkg === 'Day Package') base = cabSpec.dayPkg + (dist > 250 ? Math.round((dist - 250) * cabSpec.perKm) : 0);
    else if (pkg === 'Round Trip') base = Math.round(dist * cabSpec.perKm * 1.85);
    else base = Math.round(dist * cabSpec.perKm);

    const baseInput = document.getElementById(`${prefix}-base`);
    if (baseInput) baseInput.value = base;
  }

  const subTotal = base + toll + parking;
  const gst = Math.round((subTotal * rate) / 100);
  const gstInput = document.getElementById(`${prefix}-gst`);
  if (gstInput) gstInput.value = gst;
  updateLiveTotalDisplay(prefix, dist, subTotal, gst, rate);
}

function recalcBookingTotalManual(prefix) {
  recalcBookingGst(prefix);
}

function updateLiveTotalDisplay(prefix, dist, subTotal, gst, rate) {
  const total = subTotal + gst;
  const distEl = document.getElementById(`${prefix}-sum-dist`);
  const subEl = document.getElementById(`${prefix}-sum-sub`);
  const gstLabelEl = document.getElementById(`${prefix}-sum-gst-label`);
  const gstEl = document.getElementById(`${prefix}-sum-gst`);
  const totalLabelEl = document.getElementById(`${prefix}-sum-total-label`);
  const totalEl = document.getElementById(`${prefix}-sum-total`);
  const billingTagEl = document.getElementById(`${prefix}-billing-mode-tag`);

  if (distEl) distEl.textContent = `${Number(dist || 0).toFixed(1)} km`;
  if (subEl) subEl.textContent = formatRsDecimal(subTotal);
  if (gstLabelEl) gstLabelEl.textContent = `GST (${rate}%)`;
  if (gstEl) gstEl.textContent = `${formatRsDecimal(gst)} (${rate}%)`;
  if (totalLabelEl) totalLabelEl.textContent = rate > 0 ? 'Est. Total Fare (Incl. GST)' : 'Est. Total Fare (No GST)';
  if (totalEl) totalEl.textContent = formatRsDecimal(total);
  if (billingTagEl) {
    billingTagEl.innerHTML = `&#9881; ${rate > 0 ? `Tax Invoice Billing (${rate}% GST)` : 'Standard Billing (No Tax)'}`;
  }
}

function renderBookingHistorySection() {
  const header = renderModuleHeader('Booking History', 'New Booking', 'openBookingModal()');
  const editingObj = state.bookings.find(b => b.id === state.editingBookingId) || {};
  const inlineForm = buildBookingFormFieldsHtml(editingObj, false, 'bk');
  const historyList = state.bookings.length === 0
    ? `<div id="booking-history-cards-anchor" class="crm-white-card" style="text-align:center; padding:20px;">No saved bookings yet. Fill the Cab Booking Form above to book a ride &amp; dispatch a driver.</div>`
    : `<div id="booking-history-cards-anchor">` + state.bookings.map(b => `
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
          <div class="meta-info-item"><span class="icon">&#128100;</span>Driver: ${b.driverName || 'Auto Assigned'} ${b.driverPhone ? '(' + b.driverPhone + ')' : ''}</div>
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
          <button class="btn-blue-filled" onclick="openInvoicePreviewModal('${b.id}')">&#128196; View Tax Invoice</button>
          <button class="btn-outlined" onclick="downloadBookingInvoiceDoc('${b.id}')">&#11015; Download Invoice</button>
          <button class="btn-outlined" onclick="openBookingModal('${b.id}')">&#9998; Edit Details</button>
          ${b.tripStatus !== 'Completed' ? `<button class="btn-outlined" onclick="setBookingStatus('${b.id}','Completed')">&#10003; Complete</button>` : ''}
          <button class="btn-outlined danger" onclick="deleteBooking('${b.id}')">&#128465; Delete</button>
        </div>
      </div>
    `).join('') + `</div>`;
  return header + inlineForm + historyList;
}

function renderInvoicesSection() {
  const header = renderModuleHeader('Invoices History', 'Generate New Invoice', 'openBookingModal(null, true)');
  const editingObj = state.bookings.find(b => b.id === state.editingBookingId) || {};
  const inlineForm = buildBookingFormFieldsHtml(editingObj, true, 'bk');
  if (state.bookings.length === 0) {
    return header + inlineForm + `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved invoices yet. Fill the Invoice Form above to create or download one.</div>`;
  }
  return header + inlineForm + state.bookings.map(b => `
    <div class="crm-white-card">
      <div style="margin-bottom:10px;">
        ${renderAndroidInvoiceSheetHtml(b)}
      </div>
      <div class="card-actions-row">
        <button class="btn-blue-filled" onclick="openInvoicePreviewModal('${b.id}')">&#128196; Open / Print Tax Invoice</button>
        <button class="btn-outlined" onclick="downloadBookingInvoiceDoc('${b.id}')">&#11015; Download Invoice File</button>
        <button class="btn-outlined" onclick="openBookingModal('${b.id}', true)">&#9998; Edit Invoice / Toll / GST</button>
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
  const header = renderModuleHeader('GST Select & Tax Details', 'Download GST Details', 'downloadGstStatementDoc()');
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
          <div style="text-align:right; display:flex; align-items:center; gap:8px;">
            <div>
              <span class="status-badge blue">GST ${b.gstPercent || 0}%: ${formatInr(b.gstAmount)}</span>
              <div style="font-size:11.5px; margin-top:3px;">Total: ${formatInr(b.totalAmount)}</div>
            </div>
            <button class="btn-outlined" style="padding:4px 8px; font-size:10.5px;" onclick="downloadBookingInvoiceDoc('${b.id}')">&#11015; Invoice</button>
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
        <button type="button" class="module-primary-action-btn" onclick="downloadGstStatementDoc()">&#11015; Download GST Statement</button>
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
      <div class="modal-footer-bar">
        <button type="button" class="btn-download-blue" onclick="downloadGstStatementDoc()">&#11015; Download GST Tax Details Statement</button>
        <button type="button" class="btn-save-green" onclick="window.print()">&#128424; Print GST Statement PDF</button>
      </div>
    </div>
  `;
}

/* ==========================================================================
   3. VEHICLES MAINTENANCE (SIDE-BY-SIDE TABS, NEXT SERVICE NOTE AT END & DOWNLOAD)
   ========================================================================== */
function buildVehicleFormHtml(existing = {}, isMaint = false, prefix = 'vh') {
  return `
    <div class="inline-webpage-form-card" id="${prefix}-form-root">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">${isMaint ? 'VEHICLE MAINTENANCE FORM' : 'VEHICLE REGISTRY FORM'}</div>
          <div class="modal-title">${existing.id ? 'Edit Vehicle (Side-by-Side Tabs)' : (isMaint ? 'Add Vehicle Maintenance' : 'Add Vehicle & Documents')}</div>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <button type="button" class="module-primary-action-btn" onclick="downloadFormEntry('vehicle', '${prefix}')">&#11015; Download Vehicle Form</button>
          ${existing.id ? `<button type="button" class="module-primary-action-btn" onclick="resetEditingStateAndFocusForm()">&#43; New Blank Vehicle</button>` : ''}
        </div>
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
          <button type="submit" class="btn-save-green">&#128190; Save Vehicle Record</button>
          <button type="button" class="btn-download-blue" onclick="downloadFormEntry('vehicle', '${prefix}')">&#11015; Download Vehicle Form</button>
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
            <button class="btn-blue-filled" onclick="downloadSingleVehicleDoc('${v.id}')">&#11015; Download Vehicle Sheet</button>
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
            <button class="btn-blue-filled" onclick="downloadSingleVehicleDoc('${v.id}')">&#11015; Download Maintenance Sheet</button>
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
        <button type="button" class="module-primary-action-btn" onclick="downloadFormEntry('lead', '${prefix}')">&#11015; Download Lead Form</button>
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
          <button type="submit" class="btn-save-green">&#128190; Save Lead</button>
          <button type="button" class="btn-download-blue" onclick="downloadFormEntry('lead', '${prefix}')">&#11015; Download Lead Quote</button>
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
    return header + inlineForm + `<div class="crm-white-card" style="text-align:center; padding:20px;">No saved travel leads yet. Fill the side-by-side form above to add or download a lead.</div>`;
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
        <button class="btn-blue-filled" onclick="downloadSingleLeadDoc('${l.id}')">&#11015; Download Lead Quote</button>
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
        <div style="display:flex; gap:8px; align-items:center;">
          <button type="button" class="module-primary-action-btn" onclick="downloadFormEntry('driver', '${prefix}')">&#11015; Download Driver Form</button>
          ${existing.id ? `<button type="button" class="module-primary-action-btn" onclick="resetEditingStateAndFocusForm()">&#43; New Blank Driver</button>` : ''}
        </div>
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
          <button type="submit" class="btn-save-green">&#128190; Save Driver</button>
          <button type="button" class="btn-download-blue" onclick="downloadFormEntry('driver', '${prefix}')">&#11015; Download Driver Form</button>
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
        <button class="btn-blue-filled" onclick="downloadSingleDriverDoc('${d.id}')">&#11015; Download Driver Sheet</button>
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
          <div style="display:flex; gap:8px;">
            <button class="btn-blue-filled" onclick="downloadSingleTripExpenseDoc('${b.id}')">&#11015; Download Expense Sheet</button>
            <button class="btn-outlined" onclick="openBookingModal('${b.id}')">&#9998; Edit Expenses</button>
          </div>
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
        <div style="display:flex; gap:8px; align-items:center;">
          <button type="button" class="module-primary-action-btn" onclick="downloadFormEntry('customer', '${prefix}')">&#11015; Download Customer Form</button>
          ${existing.id ? `<button type="button" class="module-primary-action-btn" onclick="resetEditingStateAndFocusForm()">&#43; New Blank Customer</button>` : ''}
        </div>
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
          <button type="submit" class="btn-save-green">&#128190; Save Customer</button>
          <button type="button" class="btn-download-blue" onclick="downloadFormEntry('customer', '${prefix}')">&#11015; Download Customer Form</button>
          <button type="button" class="btn-cancel-outline" onclick="resetEditingStateAndFocusForm()">Clear / Reset</button>
        </div>
      </form>
    </div>
  `;
}

function renderCustomersSection() {
  const header = renderModuleHeader('Customer Data', 'Download All Customers PDF', 'downloadCustomerDataDoc(null)');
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
        <button class="btn-blue-filled" onclick="downloadCustomerDataDoc('${c.id}')">&#11015; Download Customer PDF</button>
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
  const header = renderModuleHeader('Reports & Export', 'Download Full Report', "downloadFinancialReportDoc('ALL')");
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
      <div class="card-actions-row">
        <button class="btn-blue-filled" onclick="downloadFinancialReportDoc('ALL')">&#11015; Download Complete Report</button>
        <button class="btn-outlined" onclick="downloadFinancialReportDoc('REVENUE')">&#11015; Download Revenue Report</button>
        <button class="btn-outlined" onclick="downloadFinancialReportDoc('EXPENSES')">&#11015; Download Expenses Report</button>
        <button class="btn-outlined" onclick="downloadFinancialReportDoc('PROFITS')">&#11015; Download Profits Report</button>
      </div>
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
  const header = renderModuleHeader('System Settings & Tariff Control', 'Download Settings', "downloadFormEntry('settings')");
  const currentRate = Number(state.settings.defaultGstPercent) || 0;
  return header + `
    <div class="inline-webpage-form-card">
      <div class="modal-wave-header">
        <div>
          <div class="modal-badge-pill">AGENCY &amp; GST TARIFF CONFIGURATION</div>
          <div class="modal-title">System Settings &amp; GST Select Tab</div>
        </div>
        <button type="button" class="module-primary-action-btn" onclick="downloadFormEntry('settings')">&#11015; Download Settings Form</button>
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
          <button type="submit" class="btn-save-green">&#128190; Save Configuration</button>
          <button type="button" class="btn-download-blue" onclick="downloadFormEntry('settings')">&#11015; Download Settings Sheet</button>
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
   DOWNLOAD HANDLERS FOR ALL FORMS & ANDROID-FORMAT DOCUMENTS
   ========================================================================== */
function collectBookingDraftFromDom(prefix = 'bk') {
  recalcBookingGst(prefix);
  const base = Math.max(0, Number(document.getElementById(`${prefix}-base`)?.value) || 0);
  const toll = Math.max(0, Number(document.getElementById(`${prefix}-toll`)?.value) || 0);
  const parking = Math.max(0, Number(document.getElementById(`${prefix}-parking`)?.value) || 0);
  const gstPercent = Math.max(0, Number(document.getElementById(`${prefix}-gst-percent`)?.value) || 0);
  const gst = Math.max(0, Number(document.getElementById(`${prefix}-gst`)?.value) || Math.round((base * gstPercent) / 100));
  const total = base + toll + parking + gst;

  let driverName = document.getElementById(`${prefix}-driver`)?.value.trim() || '';
  let driverPhone = document.getElementById(`${prefix}-driver-phone`)?.value.trim() || '';
  let vehNo = document.getElementById(`${prefix}-veh-no`)?.value.trim() || '';
  if (!driverName && state.drivers && state.drivers.length > 0) {
    const availDriver = state.drivers.find(d => d.status !== 'On Trip') || state.drivers[0];
    if (availDriver) {
      driverName = availDriver.name || '';
      driverPhone = driverPhone || availDriver.phone || '';
      vehNo = vehNo || availDriver.assignedVehicle || '';
    }
  }

  return {
    id: state.editingBookingId || ('bk_' + Date.now()),
    customerName: document.getElementById(`${prefix}-customer`)?.value.trim() || 'Passenger',
    companyName: document.getElementById(`${prefix}-company`)?.value.trim() || '',
    customerPhone: document.getElementById(`${prefix}-phone`)?.value.trim() || '',
    tripDate: document.getElementById(`${prefix}-date`)?.value.trim() || todayDdMmYyyy(),
    pickupLocation: document.getElementById(`${prefix}-pickup`)?.value.trim() || 'Vijayawada',
    dropLocation: document.getElementById(`${prefix}-drop`)?.value.trim() || 'Destination',
    tripPackage: document.getElementById(`${prefix}-trip-package`)?.value || 'Only Drop',
    fareMode: document.getElementById(`${prefix}-fare-mode`)?.value || 'auto',
    distanceKm: Number(document.getElementById(`${prefix}-distance`)?.value) || 0,
    vehicleCategory: document.getElementById(`${prefix}-category`)?.value || 'Sedan',
    vehicleModel: document.getElementById(`${prefix}-veh-model`)?.value.trim() || 'Swift Dzire / Amaze / Aura',
    vehicleNumber: vehNo,
    driverName: driverName,
    driverPhone: driverPhone,
    baseAmount: base,
    tollCharges: toll,
    parkingCharges: parking,
    gstPercent: gstPercent,
    gstAmount: gst,
    totalAmount: total,
    expenseAmount: Number(document.getElementById(`${prefix}-expense`)?.value) || 0,
    paymentStatus: document.getElementById(`${prefix}-pay-status`)?.value || 'Paid',
    paymentChannel: document.getElementById(`${prefix}-pay-channel`)?.value || 'UPI'
  };
}

function buildGenericAndroidSheetHtml(badgeText, docTitle, docSub, rowsArray, footerRightLabel = '') {
  const displayAgency = (state.settings.agencyName || '').trim() || 'APEX CABS';
  const displayGstin = (state.settings.agencyGstin || '').trim() || '37ABCDE1234F1Z5';
  const rowsHtml = rowsArray.map((r, i) => `
    <tr>
      <td style="text-align:center; width:48px; color:#475569;">${i + 1}</td>
      <td><div class="ati-desc-main">${r.label}</div></td>
      <td style="text-align:right; font-weight:800;">${r.value}</td>
    </tr>
  `).join('');

  return `
    <div class="android-tax-invoice-sheet">
      <div class="ati-header-banner">
        <div class="ati-header-left">
          <div class="ati-logo-box">${getTaxiInvoiceLogoSvg()}</div>
          <div>
            <div class="ati-agency-name">${displayAgency.toUpperCase()}</div>
            <div class="ati-agency-sub">GSTIN: ${displayGstin}</div>
            <div class="ati-agency-sub">${docSub}</div>
          </div>
        </div>
        <div class="ati-header-right">
          <span class="ati-yellow-badge">${badgeText}</span>
          <div class="ati-inv-no">${docTitle}</div>
          <div class="ati-inv-date">Date: ${todayDdMmYyyy()}</div>
        </div>
      </div>
      <div class="ati-table-wrap">
        <table class="ati-table">
          <thead>
            <tr>
              <th style="text-align:center; width:48px;">S.NO</th>
              <th>FIELD / PARTICULAR</th>
              <th style="text-align:right;">DETAILS / VALUE</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="ati-footer-row">
        <div>
          <div style="font-size:11px; font-weight:800; color:#0F172A;">Generated by ${displayAgency} Travel CRM</div>
          <div style="font-size:9.5px; color:#64748B; margin-top:2px;">Official computer-generated CRM record.</div>
        </div>
        <div class="ati-signatory-box">
          <div style="font-size:11px; font-weight:800; color:#0F172A;">${footerRightLabel || displayAgency}</div>
          <div class="ati-signatory-line"></div>
          <div style="font-size:9.5px; color:#64748B;">Authorized Signatory</div>
        </div>
      </div>
    </div>
  `;
}

function downloadFormEntry(formType, prefix = '') {
  if (formType === 'booking' || formType === 'invoice') {
    const draft = collectBookingDraftFromDom(prefix || 'bk');
    const invNo = buildInvoiceNumber(draft);
    const safeName = (draft.customerName || 'Client').replace(/[^a-zA-Z0-9_-]/g, '_');
    const sheetHtml = renderAndroidInvoiceSheetHtml(draft);
    triggerStandaloneDocDownload(`${invNo}_${safeName}.html`, `Tax Invoice ${invNo}`, sheetHtml);
    openPreviewSheetModal(`Invoice ${invNo} Ready`, sheetHtml, `${invNo}_${safeName}.html`);
    showStatusBanner(`Downloaded Invoice ${invNo} for ${draft.customerName}`);
    return;
  }

  if (formType === 'vehicle') {
    const p = prefix || 'vh';
    const reg = document.getElementById(`${p}-reg`)?.value.trim() || 'N/A';
    const model = document.getElementById(`${p}-model`)?.value.trim() || 'Vehicle';
    const rows = [
      { label: 'Registration Plate No.', value: reg },
      { label: 'Vehicle Make & Model', value: model },
      { label: 'Manufacturing Year', value: document.getElementById(`${p}-year`)?.value.trim() || 'N/A' },
      { label: 'Fleet Category', value: document.getElementById(`${p}-category`)?.value || 'Sedan' },
      { label: 'Running Odometer (KM)', value: (document.getElementById(`${p}-run-km`)?.value || '0') + ' KM' },
      { label: 'Present Service Date & KM', value: `${document.getElementById(`${p}-srv-date`)?.value || 'N/A'} (${document.getElementById(`${p}-srv-km`)?.value || '0'} KM)` },
      { label: 'Next Service Date & KM', value: `${document.getElementById(`${p}-next-date`)?.value || 'N/A'} (${document.getElementById(`${p}-next-km`)?.value || '0'} KM)` },
      { label: 'Service / Maintenance Cost', value: formatRsDecimal(document.getElementById(`${p}-cost`)?.value || 0) },
      { label: 'Insurance Details & Expiry', value: `${document.getElementById(`${p}-ins`)?.value || 'N/A'} (Exp: ${document.getElementById(`${p}-ins-exp`)?.value || 'N/A'})` },
      { label: 'Fitness & Pollution Expiry', value: `FC: ${document.getElementById(`${p}-fit-exp`)?.value || 'N/A'} | PUC: ${document.getElementById(`${p}-pol-exp`)?.value || 'N/A'}` },
      { label: 'Next Service Note', value: document.getElementById(`${p}-next-note`)?.value.trim() || 'None' }
    ];
    const sheetHtml = buildGenericAndroidSheetHtml('VEHICLE & MAINTENANCE', `${model} (${reg})`, 'Fleet Vehicle & Maintenance Record', rows);
    triggerStandaloneDocDownload(`Vehicle_${reg.replace(/[^a-zA-Z0-9]/g, '_')}.html`, `Vehicle Record - ${reg}`, sheetHtml);
    openPreviewSheetModal(`Vehicle Sheet — ${reg}`, sheetHtml, `Vehicle_${reg}.html`);
    return;
  }

  if (formType === 'lead') {
    const p = prefix || 'ld';
    const client = document.getElementById(`${p}-name`)?.value.trim() || 'Prospective Client';
    const quote = Number(document.getElementById(`${p}-quote`)?.value) || 0;
    const rows = [
      { label: 'Client Name', value: client },
      { label: 'Client Mobile Number', value: document.getElementById(`${p}-phone`)?.value.trim() || 'N/A' },
      { label: 'Itinerary Route Summary', value: document.getElementById(`${p}-route`)?.value.trim() || 'N/A' },
      { label: 'Lead Source', value: document.getElementById(`${p}-source`)?.value.trim() || 'Direct Call' },
      { label: 'Quoted Fare Amount', value: formatRsDecimal(quote) },
      { label: 'Amount in Words', value: amountToIndianWords(quote) }
    ];
    const sheetHtml = buildGenericAndroidSheetHtml('TRAVEL QUOTATION', `Lead — ${client}`, 'Travel Inquiry & Fare Quotation', rows);
    triggerStandaloneDocDownload(`Lead_Quote_${client.replace(/[^a-zA-Z0-9]/g, '_')}.html`, `Lead Quote - ${client}`, sheetHtml);
    openPreviewSheetModal(`Lead Quote — ${client}`, sheetHtml, `Lead_Quote_${client}.html`);
    return;
  }

  if (formType === 'driver') {
    const p = prefix || 'dr';
    const dName = document.getElementById(`${p}-name`)?.value.trim() || 'Driver';
    const rows = [
      { label: 'Driver Full Name', value: dName },
      { label: 'Mobile Number', value: document.getElementById(`${p}-phone`)?.value.trim() || 'N/A' },
      { label: 'Residential Address', value: document.getElementById(`${p}-address`)?.value.trim() || 'N/A' },
      { label: 'Driving License No.', value: document.getElementById(`${p}-lic`)?.value.trim() || 'N/A' },
      { label: 'Aadhar Card No.', value: document.getElementById(`${p}-aadhar`)?.value.trim() || 'N/A' },
      { label: 'Assigned Fleet Vehicle', value: document.getElementById(`${p}-veh`)?.value.trim() || 'Unassigned' }
    ];
    const sheetHtml = buildGenericAndroidSheetHtml('DRIVER ROSTER RECORD', dName, 'Driver Verification & Assignment Sheet', rows, dName);
    triggerStandaloneDocDownload(`Driver_${dName.replace(/[^a-zA-Z0-9]/g, '_')}.html`, `Driver Sheet - ${dName}`, sheetHtml);
    openPreviewSheetModal(`Driver Record — ${dName}`, sheetHtml, `Driver_${dName}.html`);
    return;
  }

  if (formType === 'customer') {
    const p = prefix || 'cu';
    const cName = document.getElementById(`${p}-name`)?.value.trim() || 'Customer';
    const rows = [
      { label: 'Customer Name', value: cName },
      { label: 'Mobile Number', value: document.getElementById(`${p}-phone`)?.value.trim() || 'N/A' },
      { label: 'Company Name', value: document.getElementById(`${p}-company`)?.value.trim() || 'N/A' },
      { label: 'Billing Address', value: document.getElementById(`${p}-address`)?.value.trim() || 'N/A' }
    ];
    const sheetHtml = buildGenericAndroidSheetHtml('CUSTOMER DATA PROFILE', cName, 'Saved Customer Account Profile', rows);
    triggerStandaloneDocDownload(`Customer_${cName.replace(/[^a-zA-Z0-9]/g, '_')}.html`, `Customer Profile - ${cName}`, sheetHtml);
    openPreviewSheetModal(`Customer Profile — ${cName}`, sheetHtml, `Customer_${cName}.html`);
    return;
  }

  if (formType === 'settings') {
    const aName = document.getElementById('set-agency-name')?.value.trim() || state.settings.agencyName || 'APEX CABS';
    const aGstin = document.getElementById('set-agency-gstin')?.value.trim() || state.settings.agencyGstin || '37ABCDE1234F1Z5';
    const aSlab = document.getElementById('set-gst-slab')?.value || state.settings.defaultGstPercent || 0;
    const rows = [
      { label: 'Travel Agency / Company Name', value: aName },
      { label: 'Company GSTIN', value: aGstin },
      { label: 'Default Passenger Transport GST Slab', value: `${aSlab}% GST` },
      { label: 'Registered Admin Mobile', value: `+91 ${state.activeMobile}` }
    ];
    const sheetHtml = buildGenericAndroidSheetHtml('SYSTEM CONFIGURATION', aName, 'Agency & GST Tariff Configuration', rows);
    triggerStandaloneDocDownload(`Agency_Settings_${aName.replace(/[^a-zA-Z0-9]/g, '_')}.html`, `Agency Settings - ${aName}`, sheetHtml);
    openPreviewSheetModal(`Agency Settings — ${aName}`, sheetHtml, `Agency_Settings.html`);
  }
}

function downloadBookingInvoiceDoc(bookingId) {
  const b = state.bookings.find(x => x.id === bookingId);
  if (!b) return;
  const invNo = buildInvoiceNumber(b);
  const safeName = (b.customerName || 'Client').replace(/[^a-zA-Z0-9_-]/g, '_');
  const sheetHtml = renderAndroidInvoiceSheetHtml(b);
  triggerStandaloneDocDownload(`${invNo}_${safeName}.html`, `Tax Invoice ${invNo}`, sheetHtml);
  showStatusBanner(`Downloaded Tax Invoice ${invNo} (${b.customerName})`);
}

function downloadSingleVehicleDoc(vehId) {
  const v = state.vehicles.find(x => x.id === vehId);
  if (!v) return;
  const rows = [
    { label: 'Registration Plate No.', value: v.registrationNumber || 'N/A' },
    { label: 'Vehicle Make & Model', value: v.modelName || 'N/A' },
    { label: 'Manufacturing Year', value: v.manufacturingYear || 'N/A' },
    { label: 'Fleet Category', value: v.category || 'Sedan' },
    { label: 'Present Running Odometer', value: `${v.presentRunningKilometers || 0} KM` },
    { label: 'Present Service Date & KM', value: `${v.serviceDate || 'N/A'} (${v.serviceKilometers || 0} KM)` },
    { label: 'Next Service Date & KM', value: `${v.nextServiceDate || 'N/A'} (${v.nextServiceKilometers || 0} KM)` },
    { label: 'Maintenance / Service Cost', value: formatRsDecimal(v.maintenanceCost || 0) },
    { label: 'Insurance Details & Expiry', value: `${v.insuranceDetails || 'N/A'} (Exp: ${v.insuranceExpiryDate || 'N/A'})` },
    { label: 'Fitness & Pollution Expiry', value: `FC: ${v.fitnessExpiryDate || 'N/A'} | PUC: ${v.pollutionExpiryDate || 'N/A'}` },
    { label: 'Next Service Note', value: v.partsChanged || 'Not specified' }
  ];
  const sheetHtml = buildGenericAndroidSheetHtml('VEHICLE & MAINTENANCE', `${v.modelName} (${v.registrationNumber})`, 'Fleet Vehicle & Service Record', rows);
  triggerStandaloneDocDownload(`Vehicle_${v.registrationNumber}.html`, `Vehicle - ${v.registrationNumber}`, sheetHtml);
  openPreviewSheetModal(`Vehicle Sheet — ${v.registrationNumber}`, sheetHtml, `Vehicle_${v.registrationNumber}.html`);
}

function downloadSingleLeadDoc(leadId) {
  const l = state.leads.find(x => x.id === leadId);
  if (!l) return;
  const rows = [
    { label: 'Client Name', value: l.clientName || 'N/A' },
    { label: 'Client Mobile', value: l.clientPhone || 'N/A' },
    { label: 'Route Summary', value: l.routeSummary || 'N/A' },
    { label: 'Lead Source & Status', value: `${l.source || 'Direct'} (${l.status || 'New'})` },
    { label: 'Quoted Fare', value: formatRsDecimal(l.quotedAmount || 0) },
    { label: 'Amount in Words', value: amountToIndianWords(l.quotedAmount || 0) }
  ];
  const sheetHtml = buildGenericAndroidSheetHtml('TRAVEL QUOTATION', `Lead — ${l.clientName}`, 'Prospective Traveler Quotation', rows);
  triggerStandaloneDocDownload(`Lead_Quote_${l.clientName.replace(/[^a-zA-Z0-9]/g, '_')}.html`, `Lead Quote - ${l.clientName}`, sheetHtml);
  openPreviewSheetModal(`Lead Quote — ${l.clientName}`, sheetHtml, `Lead_Quote_${l.clientName}.html`);
}

function downloadSingleDriverDoc(drvId) {
  const d = state.drivers.find(x => x.id === drvId);
  if (!d) return;
  const rows = [
    { label: 'Driver Full Name', value: d.name || 'N/A' },
    { label: 'Driver Mobile', value: d.phone || 'N/A' },
    { label: 'Residential Address', value: d.address || 'N/A' },
    { label: 'Driving License No.', value: d.licenseNumber || 'N/A' },
    { label: 'Aadhar Card No.', value: d.aadharNumber || 'N/A' },
    { label: 'Assigned Vehicle', value: `${d.assignedVehicle || 'Unassigned'} (${d.vehicleCategory || 'Sedan'})` },
    { label: 'Duty Status', value: d.status || 'Available' }
  ];
  const sheetHtml = buildGenericAndroidSheetHtml('DRIVER ROSTER RECORD', d.name, 'Driver Verification & Duty Roster', rows, d.name);
  triggerStandaloneDocDownload(`Driver_${d.name.replace(/[^a-zA-Z0-9]/g, '_')}.html`, `Driver - ${d.name}`, sheetHtml);
  openPreviewSheetModal(`Driver Sheet — ${d.name}`, sheetHtml, `Driver_${d.name}.html`);
}

function downloadSingleTripExpenseDoc(bookingId) {
  const b = state.bookings.find(x => x.id === bookingId);
  if (!b) return;
  const netProfit = (Number(b.totalAmount) || 0) - (Number(b.expenseAmount) || 0) - (Number(b.gstAmount) || 0);
  const rows = [
    { label: 'Customer & Trip Date', value: `${b.customerName} (${b.tripDate})` },
    { label: 'Route & Distance', value: `${b.pickupLocation} --> ${b.dropLocation} (${b.distanceKm || 0} KM)` },
    { label: 'Vehicle & Driver', value: `${b.vehicleModel || b.vehicleCategory} (${b.vehicleNumber || 'N/A'}) • Driver: ${b.driverName || 'N/A'}` },
    { label: 'Gross Billed Amount', value: formatRsDecimal(b.totalAmount || 0) },
    { label: 'Trip Operating Expenses', value: formatRsDecimal(b.expenseAmount || 0) },
    { label: 'GST Collected', value: formatRsDecimal(b.gstAmount || 0) },
    { label: 'Net Operating Profit', value: formatRsDecimal(netProfit) }
  ];
  const sheetHtml = buildGenericAndroidSheetHtml('TRIP EXPENSE LOG', `${b.pickupLocation} to ${b.dropLocation}`, 'Trip Operating Expense & Profitability Sheet', rows, b.driverName);
  triggerStandaloneDocDownload(`Trip_Expense_${b.id}.html`, `Trip Expense - ${b.customerName}`, sheetHtml);
  openPreviewSheetModal(`Trip Expense Sheet — ${b.customerName}`, sheetHtml, `Trip_Expense_${b.id}.html`);
}

function downloadGstStatementDoc() {
  const activeBookings = state.bookings.filter(b => b.tripStatus !== 'Cancelled');
  const taxableValue = activeBookings.reduce((s, b) => s + (Number(b.baseAmount) || 0), 0);
  const totalGst = activeBookings.reduce((s, b) => s + (Number(b.gstAmount) || 0), 0);
  const cgst = Math.round(totalGst / 2);
  const sgst = totalGst - cgst;
  const defaultSlab = Number(state.settings.defaultGstPercent) || 5;
  const displayAgency = (state.settings.agencyName || '').trim() || 'APEX CABS';
  const displayGstin = (state.settings.agencyGstin || '').trim() || '37ABCDE1234F1Z5';

  const recentRows = activeBookings.slice(0, 15).map((b, idx) => `
    <tr>
      <td style="text-align:center;">${idx + 1}</td>
      <td>${b.customerName}</td>
      <td>${b.tripDate}</td>
      <td style="text-align:right;">${formatRsDecimal(b.baseAmount)}</td>
      <td style="text-align:right; font-weight:800;">${formatRsDecimal(b.gstAmount)}</td>
    </tr>
  `).join('');

  const sheetHtml = `
    <div class="android-tax-invoice-sheet">
      <div class="ati-header-banner" style="background:#0B1120;">
        <div class="ati-header-left">
          <div class="ati-logo-box">${getTaxiInvoiceLogoSvg()}</div>
          <div>
            <div class="ati-agency-name">GST Tax Details Statement</div>
            <div class="ati-agency-sub">${displayAgency} &nbsp;•&nbsp; GSTIN: ${displayGstin}</div>
            <div class="ati-agency-sub">SAC Code: 996411 (Passenger Transport Services)</div>
          </div>
        </div>
        <div class="ati-header-right">
          <span class="ati-yellow-badge">GST STATEMENT</span>
          <div class="ati-inv-date">Date: ${todayDdMmYyyy()}</div>
        </div>
      </div>

      <div class="ati-info-box" style="margin-bottom:12px;">
        <div class="ati-info-box-label">GST TAX SUMMARY</div>
        <div class="ati-total-row" style="padding:6px 0; border-bottom:1px solid #E2E8F0;">
          <span>Total Taxable Passenger Fare Value</span>
          <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(taxableValue)}</span>
        </div>
        <div class="ati-total-row" style="padding:6px 0; border-bottom:1px solid #E2E8F0;">
          <span>Output CGST (${defaultSlab / 2}%)</span>
          <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(cgst)}</span>
        </div>
        <div class="ati-total-row" style="padding:6px 0; border-bottom:1px solid #E2E8F0;">
          <span>Output SGST (${defaultSlab / 2}%)</span>
          <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(sgst)}</span>
        </div>
        <div class="ati-total-row" style="padding:6px 0;">
          <span>Gross Output GST Collected</span>
          <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(totalGst)}</span>
        </div>
        <div style="background:#CCFBF1; border:1px solid #99F6E4; border-radius:8px; padding:10px 12px; margin-top:8px; display:flex; justify-content:space-between; align-items:center;">
          <span style="color:#0F172A; font-weight:800;">Collected Net GST</span>
          <span style="color:#0F766E; font-size:15px; font-weight:800;">${formatRsDecimal(totalGst)}</span>
        </div>
      </div>

      <div class="ati-table-wrap">
        <table class="ati-table">
          <thead>
            <tr style="background:#0B1120;">
              <th style="text-align:center; width:44px;">S.NO</th>
              <th>CUSTOMER</th>
              <th>DATE</th>
              <th style="text-align:right;">BASE FARE</th>
              <th style="text-align:right;">GST COLLECTED</th>
            </tr>
          </thead>
          <tbody>
            ${recentRows || '<tr><td colspan="5" style="text-align:center; padding:14px;">No GST bookings recorded yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  triggerStandaloneDocDownload('GST_Tax_Details_Statement.html', 'GST Tax Details Statement', sheetHtml);
  openPreviewSheetModal('GST Tax Details Statement', sheetHtml, 'GST_Tax_Details_Statement.html');
}

function downloadCustomerDataDoc(custId = null) {
  const selectedCustomer = custId ? state.customers.find(c => c.id === custId) : null;
  const targetCustomers = selectedCustomer ? [selectedCustomer] : state.customers;
  const displayAgency = (state.settings.agencyName || '').trim() || 'APEX CABS';
  const displayGstin = (state.settings.agencyGstin || '').trim() || '37ABCDE1234F1Z5';

  const rowsHtml = targetCustomers.map((c, idx) => `
    <tr>
      <td style="text-align:center;">${idx + 1}</td>
      <td><div class="ati-desc-main">${c.name}</div></td>
      <td>${c.phone || 'N/A'}</td>
      <td>${c.address || c.companyName || 'N/A'}</td>
      <td style="text-align:center;">${c.totalBookings || 1}</td>
      <td style="text-align:right; font-weight:800;">${formatRsDecimal(c.totalBilled || 0)}</td>
    </tr>
  `).join('');

  const docTitle = selectedCustomer ? `Customer Data Profile: ${selectedCustomer.name}` : 'Customers Data Report';
  const sheetHtml = `
    <div class="android-tax-invoice-sheet">
      <div class="ati-header-banner" style="background:#0B1120;">
        <div class="ati-header-left">
          <div class="ati-logo-box">${getTaxiInvoiceLogoSvg()}</div>
          <div>
            <div class="ati-agency-name">${docTitle}</div>
            <div class="ati-agency-sub">${displayAgency} &nbsp;•&nbsp; GSTIN: ${displayGstin}</div>
            <div class="ati-agency-sub">Total Saved Customers: ${targetCustomers.length} &nbsp;•&nbsp; Total Trips: ${targetCustomers.reduce((s, c) => s + (Number(c.totalBookings) || 1), 0)}</div>
          </div>
        </div>
        <div class="ati-header-right">
          <span class="ati-yellow-badge">CUSTOMER DATA PDF</span>
          <div class="ati-inv-date">Date: ${todayDdMmYyyy()}</div>
        </div>
      </div>
      <div class="ati-table-wrap">
        <table class="ati-table">
          <thead>
            <tr style="background:#0B1120;">
              <th style="text-align:center; width:44px;">S.NO</th>
              <th>CUSTOMER NAME</th>
              <th>MOBILE NUMBER</th>
              <th>ADDRESS / COMPANY</th>
              <th style="text-align:center;">TRIPS</th>
              <th style="text-align:right;">TOTAL BILLED</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="6" style="text-align:center; padding:14px;">No customer records found.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const fileName = selectedCustomer ? `Customer_Data_${selectedCustomer.name.replace(/[^a-zA-Z0-9]/g, '_')}.html` : 'Customers_Data_Report.html';
  triggerStandaloneDocDownload(fileName, docTitle, sheetHtml);
  openPreviewSheetModal(docTitle, sheetHtml, fileName);
}

function downloadFinancialReportDoc(reportType = 'ALL') {
  const validBookings = state.bookings.filter(b => b.tripStatus !== 'Cancelled');
  const totalRevenue = validBookings.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const paidRevenue = validBookings.filter(b => b.paymentStatus === 'Paid').reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const pendingRevenue = validBookings.filter(b => b.paymentStatus !== 'Paid').reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
  const tripExpenses = validBookings.reduce((s, b) => s + (Number(b.expenseAmount) || 0), 0);
  const maintenanceExpenses = state.vehicles.reduce((s, v) => s + (Number(v.maintenanceCost) || 0), 0);
  const totalExpenses = tripExpenses + maintenanceExpenses;
  const totalGst = validBookings.reduce((s, b) => s + (Number(b.gstAmount) || 0), 0);
  const netProfit = totalRevenue - totalExpenses - totalGst;

  const displayAgency = (state.settings.agencyName || '').trim() || 'APEX CABS';
  const displayGstin = (state.settings.agencyGstin || '').trim() || '37ABCDE1234F1Z5';
  const headerTitle = reportType === 'REVENUE'
    ? 'Revenue History Report'
    : reportType === 'EXPENSES'
    ? 'Expenses History Report'
    : reportType === 'PROFITS'
    ? 'Profits History Report'
    : 'Revenue, Expenses & Profits History Report';

  const ledgerRows = validBookings.map(b => {
    const tripProfit = (Number(b.totalAmount) || 0) - (Number(b.expenseAmount) || 0) - (Number(b.gstAmount) || 0);
    return `
      <tr>
        <td>${b.tripDate}</td>
        <td>${b.customerName} (${b.pickupLocation} → ${b.dropLocation})</td>
        <td style="text-align:right; font-weight:800;">${formatRsDecimal(b.totalAmount)}</td>
        <td style="text-align:right;">${formatRsDecimal(b.expenseAmount)}</td>
        <td style="text-align:right; font-weight:800; color:#15803D;">${formatRsDecimal(tripProfit)}</td>
      </tr>
    `;
  }).join('');

  const sheetHtml = `
    <div class="android-tax-invoice-sheet">
      <div class="ati-header-banner">
        <div class="ati-header-left">
          <div class="ati-logo-box">${getTaxiInvoiceLogoSvg()}</div>
          <div>
            <div class="ati-agency-name">${headerTitle}</div>
            <div class="ati-agency-sub">${displayAgency} &nbsp;|&nbsp; GSTIN: ${displayGstin}</div>
            <div class="ati-agency-sub">Saved Trips: ${validBookings.length} &nbsp;|&nbsp; Saved Vehicles: ${state.vehicles.length}</div>
          </div>
        </div>
        <div class="ati-header-right">
          <span class="ati-yellow-badge">FINANCIAL REPORT</span>
          <div class="ati-inv-date">Date: ${todayDdMmYyyy()}</div>
        </div>
      </div>

      <div class="ati-info-box" style="margin-bottom:12px;">
        <div class="ati-info-box-label">FINANCIAL HISTORY SUMMARY</div>
        <div class="ati-total-row" style="padding:6px 0; border-bottom:1px solid #E2E8F0;">
          <span>Total Gross Revenue (Paid: ${formatRsDecimal(paidRevenue)} | Pending: ${formatRsDecimal(pendingRevenue)})</span>
          <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(totalRevenue)}</span>
        </div>
        <div class="ati-total-row" style="padding:6px 0; border-bottom:1px solid #E2E8F0;">
          <span>Total Trip Operating Expenses (${validBookings.length} Trips)</span>
          <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(tripExpenses)}</span>
        </div>
        <div class="ati-total-row" style="padding:6px 0; border-bottom:1px solid #E2E8F0;">
          <span>Total Vehicle Maintenance Expenses (${state.vehicles.length} Vehicles)</span>
          <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(maintenanceExpenses)}</span>
        </div>
        <div class="ati-total-row" style="padding:6px 0; border-bottom:1px solid #E2E8F0;">
          <span>Combined Total Expenses (Trip + Maintenance)</span>
          <span style="color:#0F172A; font-weight:800;">${formatRsDecimal(totalExpenses)}</span>
        </div>
        <div class="ati-grand-total-bar" style="margin-top:8px;">
          <span>NET OPERATING PROFIT (Revenue - Expenses - GST)</span>
          <span>${formatRsDecimal(netProfit)}</span>
        </div>
      </div>

      <div class="ati-table-wrap">
        <table class="ati-table">
          <thead>
            <tr>
              <th>DATE</th>
              <th>CUSTOMER / ROUTE</th>
              <th style="text-align:right;">REVENUE</th>
              <th style="text-align:right;">EXPENSE</th>
              <th style="text-align:right;">PROFIT</th>
            </tr>
          </thead>
          <tbody>
            ${ledgerRows || '<tr><td colspan="5" style="text-align:center; padding:14px;">No trips recorded yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const fileName = `${headerTitle.replace(/[^a-zA-Z0-9]/g, '_')}.html`;
  triggerStandaloneDocDownload(fileName, headerTitle, sheetHtml);
  openPreviewSheetModal(headerTitle, sheetHtml, fileName);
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
  recalcBookingGst(prefix);
  const base = Math.max(0, Number(document.getElementById(`${prefix}-base`).value) || 0);
  const toll = Math.max(0, Number(document.getElementById(`${prefix}-toll`).value) || 0);
  const parking = Math.max(0, Number(document.getElementById(`${prefix}-parking`).value) || 0);
  const gstPercent = Math.max(0, Number(document.getElementById(`${prefix}-gst-percent`)?.value) || 0);
  const gst = Math.max(0, Number(document.getElementById(`${prefix}-gst`).value) || 0);
  const total = base + toll + parking + gst;

  let driverName = document.getElementById(`${prefix}-driver`).value.trim();
  let driverPhone = document.getElementById(`${prefix}-driver-phone`).value.trim();
  let vehNo = document.getElementById(`${prefix}-veh-no`).value.trim();
  if (!driverName && state.drivers && state.drivers.length > 0) {
    const availDriver = state.drivers.find(d => d.status !== 'On Trip') || state.drivers[0];
    if (availDriver) {
      driverName = availDriver.name || '';
      driverPhone = driverPhone || availDriver.phone || '';
      vehNo = vehNo || availDriver.assignedVehicle || '';
    }
  }

  const payload = {
    id: existingId || ('bk_' + Date.now()),
    customerName: document.getElementById(`${prefix}-customer`).value.trim(),
    companyName: document.getElementById(`${prefix}-company`).value.trim(),
    customerPhone: document.getElementById(`${prefix}-phone`).value.trim(),
    tripDate: document.getElementById(`${prefix}-date`).value.trim(),
    pickupLocation: document.getElementById(`${prefix}-pickup`).value.trim(),
    dropLocation: document.getElementById(`${prefix}-drop`).value.trim(),
    tripPackage: document.getElementById(`${prefix}-trip-package`)?.value || 'Only Drop',
    fareMode: document.getElementById(`${prefix}-fare-mode`)?.value || 'auto',
    distanceKm: Number(document.getElementById(`${prefix}-distance`).value) || 0,
    vehicleCategory: document.getElementById(`${prefix}-category`).value,
    vehicleModel: document.getElementById(`${prefix}-veh-model`).value.trim() || 'Swift Dzire / Amaze / Aura',
    vehicleNumber: vehNo,
    driverName: driverName,
    driverPhone: driverPhone,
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
  openInvoicePreviewModal(payload.id);
  showStatusBanner(`Saved booking & generated Tax Invoice for ${payload.customerName} (${formatInr(total)})`);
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

function openPreviewSheetModal(title, sheetHtml, downloadFileName) {
  window.__lastPreviewSheetHtml = sheetHtml;
  window.__lastPreviewFileName = downloadFileName || 'CRM_Document.html';
  window.__lastPreviewTitle = title || 'CRM Document';
  openModal(`
    <div class="modal-wave-header">
      <div>
        <div class="modal-badge-pill">ANDROID FORMAT PREVIEW &amp; DOWNLOAD READY</div>
        <div class="modal-title">${title}</div>
      </div>
      <button class="back-white-btn" onclick="closeModal()">&#10005;</button>
    </div>
    <div class="modal-body-scroll">
      ${sheetHtml}
    </div>
    <div class="modal-footer-bar">
      <button type="button" class="btn-save-green" onclick="triggerStandaloneDocDownload(window.__lastPreviewFileName, window.__lastPreviewTitle, window.__lastPreviewSheetHtml)">&#11015; Download File</button>
      <button type="button" class="btn-download-blue" onclick="window.print()">&#128424; Print / Save as PDF</button>
      <button type="button" class="btn-cancel-outline" onclick="closeModal()">Close</button>
    </div>
  `);
}

function openInvoicePreviewModal(bookingId) {
  const b = state.bookings.find(x => x.id === bookingId);
  if (!b) return;
  const invNo = buildInvoiceNumber(b);
  const hasGst = (Number(b.gstAmount) || 0) > 0;
  const sheetHtml = renderAndroidInvoiceSheetHtml(b);
  const safeName = (b.customerName || 'Client').replace(/[^a-zA-Z0-9_-]/g, '_');

  openModal(`
    <div class="modal-wave-header">
      <div>
        <div class="modal-badge-pill">${hasGst ? 'GST TAX INVOICE PDF READY' : 'TRIP INVOICE PDF READY'}</div>
        <div class="modal-title">Invoice ${invNo} Ready (PDF)</div>
      </div>
      <button class="back-white-btn" onclick="closeModal()">&#10005;</button>
    </div>
    <div class="modal-body-scroll">
      ${sheetHtml}
    </div>
    <div class="modal-footer-bar">
      <button type="button" class="btn-save-green" onclick="downloadBookingInvoiceDoc('${b.id}')">&#11015; Download / Save Invoice PDF</button>
      <button type="button" class="btn-download-blue" onclick="window.print()">&#128424; Print / Save as PDF</button>
      <button type="button" class="btn-cancel-outline" onclick="openBookingModal('${b.id}', true)">&#9998; Edit Invoice / Toll / GST</button>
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
