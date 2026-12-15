// Company-Wise Cloud Storage Monitoring & Analytics Engine
// Measures actual database record byte sizes and deduplicated uploaded files/PDFs per company_id.
// Zero estimated/mock sizes; zero double-counting of files or database records.

import crypto from 'node:crypto';

export function measureUtf8Bytes(value) {
  if (value === null || value === undefined) return 0;
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  return Buffer.byteLength(str, 'utf8');
}

export function getCurrentYearMonth(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getPreviousYearMonth(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1));
  return getCurrentYearMonth(d);
}

export function normalizeYearMonth(rawDate) {
  const s = String(rawDate || '').trim();
  if (!s) return getCurrentYearMonth();
  // YYYY-MM-DD or YYYY-MM...
  const isoMatch = s.match(/^(\d{4})-(\d{2})/);
  if (isoMatch) {
    const yr = Number(isoMatch[1]);
    const mo = Number(isoMatch[2]);
    if (yr >= 2000 && yr <= 2100 && mo >= 1 && mo <= 12) {
      return `${isoMatch[1]}-${isoMatch[2]}`;
    }
  }
  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
  if (dmyMatch) {
    const yr = Number(dmyMatch[3]);
    const mo = Number(dmyMatch[2]);
    if (yr >= 2000 && yr <= 2100 && mo >= 1 && mo <= 12) {
      return `${dmyMatch[3]}-${dmyMatch[2]}`;
    }
  }
  const parsed = new Date(s.replace(' ', 'T'));
  if (!Number.isNaN(parsed.getTime())) {
    return getCurrentYearMonth(parsed);
  }
  return getCurrentYearMonth();
}

export function classifyFileCategory(explicitCategory, mimeType, fileName) {
  const cat = String(explicitCategory || '').trim().toLowerCase();
  const mime = String(mimeType || '').trim().toLowerCase();
  const name = String(fileName || '').trim().toLowerCase();

  if (cat === 'pdf' || mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    cat === 'document' ||
    cat === 'doc' ||
    cat === 'documents' ||
    /\.(docx?|xlsx?|csv|txt|rtf|odt|ods|ppt|pptx)$/.test(name) ||
    mime.includes('word') ||
    mime.includes('excel') ||
    mime.includes('spreadsheet') ||
    mime.includes('document') ||
    mime.startsWith('text/')
  ) {
    return 'document';
  }
  return 'other';
}

export function buildContentFingerprint({ fileKey, fileName, sizeBytes, bookingRef, contentHash }) {
  const cleanHash = String(contentHash || '').trim();
  if (cleanHash) return cleanHash.slice(0, 128);
  return crypto
    .createHash('sha256')
    .update(`${fileKey}|${fileName}|${sizeBytes}|${bookingRef || ''}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Deduplicates file rows for a single company so the same file is never counted twice.
 * Primary key: file_key; secondary guard: identical (booking_ref, content_hash) when content_hash is present.
 */
function deduplicateCompanyFiles(fileRows) {
  const seenKeys = new Set();
  const seenContent = new Set();
  const unique = [];
  for (const row of fileRows) {
    const fk = String(row.file_key || `id:${row.id}`).trim();
    if (seenKeys.has(fk)) continue;
    const ch = String(row.content_hash || '').trim();
    const contentSig = ch ? `${row.booking_ref || ''}::${ch}` : '';
    if (contentSig && seenContent.has(contentSig)) continue;
    seenKeys.add(fk);
    if (contentSig) seenContent.add(contentSig);
    unique.push(row);
  }
  return unique;
}

/**
 * Computes actual SQLite database byte footprint for non-booking, non-customer company records
 * (company profile, subscriptions, payments, invoices, support tickets, notifications).
 */
function measureCompanyPlatformDbBytes(db, companyId) {
  const subs = db.prepare('SELECT * FROM subscriptions WHERE company_id = ?').all(companyId);
  const pays = db.prepare('SELECT * FROM payments WHERE company_id = ?').all(companyId);
  const invs = db.prepare('SELECT * FROM invoices WHERE company_id = ?').all(companyId);
  const tkts = db.prepare('SELECT * FROM support_tickets WHERE company_id = ?').all(companyId);
  const notifs = db.prepare('SELECT * FROM notifications WHERE company_id = ?').all(companyId);

  let total = 0;
  for (const list of [subs, pays, invs, tkts, notifs]) {
    for (const row of list) total += measureUtf8Bytes(row);
  }
  return total;
}

/**
 * Recalculates actual storage for a single company_id and updates company_storage_monthly_history.
 * Never estimates; measures exact database rows and deduplicated uploaded files.
 */
export function recalculateCompanyStorage(db, companyId) {
  const cid = Number(companyId);
  if (!Number.isFinite(cid) || cid <= 0) return null;

  const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(cid);
  if (!company) return null;

  // 1. Measure exact booking records (backfill data_size_bytes only for legacy rows missing byte length)
  const bookings = db.prepare(`
    SELECT id, company_id, booking_ref, customer_name, route, amount_inr, status, booking_date, data_size_bytes, created_month, created_at
    FROM company_bookings
    WHERE company_id = ?
    ORDER BY booking_date DESC, id DESC
  `).all(cid);

  const patchBookingStmt = db.prepare('UPDATE company_bookings SET data_size_bytes = ?, created_month = ? WHERE id = ? AND company_id = ?');
  let bookingDataBytes = 0;
  for (const bk of bookings) {
    let bytes = Math.max(0, Number(bk.data_size_bytes) || 0);
    const ym = bk.created_month && /^\d{4}-\d{2}$/.test(bk.created_month)
      ? bk.created_month
      : normalizeYearMonth(bk.booking_date || bk.created_at);
    if (bytes <= 0 || !bk.created_month) {
      if (bytes <= 0) {
        bytes = measureUtf8Bytes({
          booking_ref: bk.booking_ref,
          customer_name: bk.customer_name,
          route: bk.route,
          amount_inr: bk.amount_inr,
          status: bk.status,
          booking_date: bk.booking_date,
          created_at: bk.created_at
        });
      }
      patchBookingStmt.run(bytes, ym, bk.id, cid);
      bk.data_size_bytes = bytes;
      bk.created_month = ym;
    }
    bookingDataBytes += bytes;
  }

  // 2. Measure actual customer & tenant user records
  const tenantUsers = db.prepare(`
    SELECT id, company_id, name, email, mobile_number, role, status, last_login_at, created_at
    FROM users
    WHERE company_id = ?
  `).all(cid);
  const usersRowsBytes = tenantUsers.reduce((sum, u) => sum + measureUtf8Bytes(u), 0);
  const syncedCustomerBytes = Math.max(0, Number(company.customer_data_bytes) || 0);
  const customerDataBytes = syncedCustomerBytes + usersRowsBytes;
  const totalCustomers = Math.max(0, Number(company.customers_count) || 0);

  // 3. Deduplicated uploaded files & PDFs
  const rawFiles = db.prepare(`
    SELECT id, company_id, booking_ref, file_key, content_hash, file_name, file_category, mime_type, size_bytes, source, uploaded_at
    FROM company_storage_files
    WHERE company_id = ?
    ORDER BY uploaded_at DESC, id DESC
  `).all(cid);
  const uniqueFiles = deduplicateCompanyFiles(rawFiles);

  let pdfBytes = 0;
  let documentBytes = 0;
  let otherUploadedFileBytes = 0;
  let pdfCount = 0;
  let documentCount = 0;
  let otherFileCount = 0;

  for (const f of uniqueFiles) {
    const size = Math.max(0, Number(f.size_bytes) || 0);
    const cat = classifyFileCategory(f.file_category, f.mime_type, f.file_name);
    if (cat === 'pdf') {
      pdfBytes += size;
      pdfCount += 1;
    } else if (cat === 'document') {
      documentBytes += size;
      documentCount += 1;
    } else {
      otherUploadedFileBytes += size;
      otherFileCount += 1;
    }
  }

  // 4. Other operational DB bytes (profile, synced vehicles/drivers/leads/payments + Master Admin billing/tickets)
  const companyProfileBytes = measureUtf8Bytes({
    company_code: company.company_code,
    company_name: company.company_name,
    owner_name: company.owner_name,
    mobile_number: company.mobile_number,
    email_address: company.email_address,
    address: company.address,
    subscription_plan: company.subscription_plan
  });
  const otherDbBytes = Math.max(0, Number(company.other_db_bytes) || 0) + companyProfileBytes + measureCompanyPlatformDbBytes(db, cid);
  const otherFileStorageBytes = otherUploadedFileBytes + otherDbBytes;

  // Mutually exclusive total (zero double-counting)
  const totalStorageBytes = bookingDataBytes + customerDataBytes + pdfBytes + documentBytes + otherFileStorageBytes;
  const totalBookings = Math.max(bookings.length, Math.max(0, Number(company.bookings_count) || 0));
  const totalFilesCount = uniqueFiles.length;

  // 5. Build exact monthly activity buckets & persist monthly history
  const currentYm = getCurrentYearMonth();
  const prevYm = getPreviousYearMonth();
  const companyCreatedYm = normalizeYearMonth(company.created_at);

  const monthMap = new Map();
  const ensureMonth = (ym) => {
    if (!monthMap.has(ym)) {
      monthMap.set(ym, {
        year_month: ym,
        newBookingBytes: 0,
        newBookingsCount: 0,
        newPdfBytes: 0,
        newDocumentBytes: 0,
        newOtherFileBytes: 0,
        uploadedFilesCount: 0,
        uploadedPdfsCount: 0,
        uploadedDocsCount: 0
      });
    }
    return monthMap.get(ym);
  };

  ensureMonth(currentYm);
  ensureMonth(prevYm);
  ensureMonth(companyCreatedYm);

  for (const bk of bookings) {
    const ym = bk.created_month || normalizeYearMonth(bk.booking_date || bk.created_at);
    const bucket = ensureMonth(ym);
    bucket.newBookingBytes += Math.max(0, Number(bk.data_size_bytes) || 0);
    bucket.newBookingsCount += 1;
  }

  for (const f of uniqueFiles) {
    const ym = normalizeYearMonth(f.uploaded_at);
    const bucket = ensureMonth(ym);
    const size = Math.max(0, Number(f.size_bytes) || 0);
    const cat = classifyFileCategory(f.file_category, f.mime_type, f.file_name);
    bucket.uploadedFilesCount += 1;
    if (cat === 'pdf') {
      bucket.newPdfBytes += size;
      bucket.uploadedPdfsCount += 1;
    } else if (cat === 'document') {
      bucket.newDocumentBytes += size;
      bucket.uploadedDocsCount += 1;
    } else {
      bucket.newOtherFileBytes += size;
    }
  }

  const sortedMonths = Array.from(monthMap.keys()).sort();
  let cumBookingBytes = 0;
  let cumPdfBytes = 0;
  let cumDocBytes = 0;
  let cumOtherUploadedBytes = 0;
  let assignedBaseNonBooking = false;

  const upsertHistory = db.prepare(`
    INSERT INTO company_storage_monthly_history (
      company_id, year_month, booking_data_bytes, customer_data_bytes, pdf_bytes, document_bytes,
      other_file_bytes, total_storage_bytes, new_storage_added_bytes, new_bookings_count,
      uploaded_files_count, uploaded_pdfs_count, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(company_id, year_month) DO UPDATE SET
      booking_data_bytes = excluded.booking_data_bytes,
      customer_data_bytes = excluded.customer_data_bytes,
      pdf_bytes = excluded.pdf_bytes,
      document_bytes = excluded.document_bytes,
      other_file_bytes = excluded.other_file_bytes,
      total_storage_bytes = excluded.total_storage_bytes,
      new_storage_added_bytes = excluded.new_storage_added_bytes,
      new_bookings_count = excluded.new_bookings_count,
      uploaded_files_count = excluded.uploaded_files_count,
      uploaded_pdfs_count = excluded.uploaded_pdfs_count,
      updated_at = datetime('now')
  `);

  let currentMonthRow = null;
  let prevMonthRow = null;

  for (const ym of sortedMonths) {
    const b = monthMap.get(ym);
    cumBookingBytes += b.newBookingBytes;
    cumPdfBytes += b.newPdfBytes;
    cumDocBytes += b.newDocumentBytes;
    cumOtherUploadedBytes += b.newOtherFileBytes;

    let baseAddedThisMonth = 0;
    if (!assignedBaseNonBooking && ym >= companyCreatedYm) {
      assignedBaseNonBooking = true;
      baseAddedThisMonth = customerDataBytes + otherDbBytes;
    }

    const custSnap = assignedBaseNonBooking ? customerDataBytes : 0;
    const otherDbSnap = assignedBaseNonBooking ? otherDbBytes : 0;
    const snapBooking = ym === currentYm ? bookingDataBytes : cumBookingBytes;
    const snapPdf = ym === currentYm ? pdfBytes : cumPdfBytes;
    const snapDoc = ym === currentYm ? documentBytes : cumDocBytes;
    const snapOther = ym === currentYm ? otherFileStorageBytes : (cumOtherUploadedBytes + otherDbSnap);
    const snapTotal = snapBooking + custSnap + snapPdf + snapDoc + snapOther;
    const newAdded = b.newBookingBytes + b.newPdfBytes + b.newDocumentBytes + b.newOtherFileBytes + baseAddedThisMonth;

    upsertHistory.run(
      cid, ym, snapBooking, custSnap, snapPdf, snapDoc, snapOther, snapTotal,
      newAdded, b.newBookingsCount, b.uploadedFilesCount, b.uploadedPdfsCount
    );

    const histObj = {
      year_month: ym,
      booking_data_bytes: snapBooking,
      customer_data_bytes: custSnap,
      pdf_bytes: snapPdf,
      document_bytes: snapDoc,
      other_file_bytes: snapOther,
      total_storage_bytes: snapTotal,
      new_storage_added_bytes: newAdded,
      new_bookings_count: b.newBookingsCount,
      uploaded_files_count: b.uploadedFilesCount,
      uploaded_pdfs_count: b.uploadedPdfsCount,
      uploaded_docs_count: b.uploadedDocsCount
    };

    if (ym === currentYm) currentMonthRow = histObj;
    if (ym === prevYm) prevMonthRow = histObj;
  }

  // Current month vs previous month usage
  const currentMonthStorageBytes = currentMonthRow ? currentMonthRow.new_storage_added_bytes : 0;
  const previousMonthStorageBytes = prevMonthRow ? prevMonthRow.new_storage_added_bytes : 0;
  const monthlyGrowthBytes = currentMonthStorageBytes - previousMonthStorageBytes;
  const monthlyGrowthPct = previousMonthStorageBytes > 0
    ? Number(((monthlyGrowthBytes / previousMonthStorageBytes) * 100).toFixed(1))
    : (currentMonthStorageBytes > 0 ? 100 : 0);

  return {
    company_id: company.id,
    company_code: company.company_code,
    company_name: company.company_name,
    owner_name: company.owner_name,
    email_address: company.email_address,
    subscription_plan: company.subscription_plan,
    account_status: company.account_status,
    total_bookings: totalBookings,
    tracked_bookings_count: bookings.length,
    total_customers: totalCustomers,
    booking_data_bytes: bookingDataBytes,
    customer_data_bytes: customerDataBytes,
    pdf_bytes: pdfBytes,
    document_bytes: documentBytes,
    other_file_bytes: otherFileStorageBytes,
    total_storage_bytes: totalStorageBytes,
    current_month: currentYm,
    previous_month: prevYm,
    current_month_storage_bytes: currentMonthStorageBytes,
    previous_month_storage_bytes: previousMonthStorageBytes,
    new_storage_added_this_month_bytes: currentMonthStorageBytes,
    monthly_growth_bytes: monthlyGrowthBytes,
    monthly_growth_pct: monthlyGrowthPct,
    new_bookings_this_month: currentMonthRow ? currentMonthRow.new_bookings_count : 0,
    uploaded_files_this_month: currentMonthRow ? currentMonthRow.uploaded_files_count : 0,
    uploaded_pdfs_this_month: currentMonthRow ? currentMonthRow.uploaded_pdfs_count : 0,
    total_files_count: totalFilesCount,
    total_pdfs_count: pdfCount,
    total_documents_count: documentCount,
    total_other_files_count: otherFileCount
  };
}

/**
 * Syncs a company's deduplicated file manifest from Travel CRM (Web/Android).
 * When fullSync === true, removes files that were deleted in the CRM so storage decreases immediately.
 */
export function syncCompanyStorageFiles(db, companyId, incomingFiles, { fullSync = false } = {}) {
  const cid = Number(companyId);
  if (!Number.isFinite(cid) || cid <= 0) return;
  const list = Array.isArray(incomingFiles) ? incomingFiles.slice(0, 500) : [];

  const upsertFile = db.prepare(`
    INSERT INTO company_storage_files (
      company_id, booking_ref, file_key, content_hash, file_name, file_category, mime_type, size_bytes, source, uploaded_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(company_id, file_key) DO UPDATE SET
      booking_ref = excluded.booking_ref,
      content_hash = excluded.content_hash,
      file_name = excluded.file_name,
      file_category = excluded.file_category,
      mime_type = excluded.mime_type,
      size_bytes = excluded.size_bytes,
      source = excluded.source,
      uploaded_at = excluded.uploaded_at,
      updated_at = datetime('now')
  `);

  const activeKeys = new Set();
  const seenContentSigs = new Set();

  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const rawKey = String(raw.file_key || raw.id || '').trim().slice(0, 140);
    const fileName = String(raw.file_name || raw.name || 'file').trim().slice(0, 180);
    if (!rawKey || !fileName) continue;

    const sizeBytes = Math.max(0, Math.min(500 * 1024 * 1024, Math.round(Number(raw.size_bytes) || 0)));
    const rawBookingRef = String(raw.booking_ref || '').trim().slice(0, 80);
    const scopedBookingRef = rawBookingRef
      ? (rawBookingRef.startsWith(`C${cid}-`) ? rawBookingRef : `C${cid}-${rawBookingRef}`.slice(0, 80))
      : '';
    const mimeType = String(raw.mime_type || '').trim().slice(0, 100);
    const category = classifyFileCategory(raw.category || raw.file_category, mimeType, fileName);
    const contentHash = buildContentFingerprint({
      fileKey: rawKey,
      fileName,
      sizeBytes,
      bookingRef: scopedBookingRef,
      contentHash: raw.content_hash
    });

    // Guard against duplicate files inside the same payload
    const contentSig = `${scopedBookingRef}::${contentHash}`;
    if (seenContentSigs.has(contentSig)) continue;
    seenContentSigs.add(contentSig);

    const uploadedAt = String(raw.uploaded_at || '').trim().slice(0, 32) || new Date().toISOString().replace('T', ' ').slice(0, 19);
    const source = String(raw.source || 'crm_sync').trim().slice(0, 40);

    upsertFile.run(cid, scopedBookingRef, rawKey, contentHash, fileName, category, mimeType, sizeBytes, source, uploadedAt);
    activeKeys.add(rawKey);
  }

  if (fullSync) {
    const existing = db.prepare("SELECT id, file_key FROM company_storage_files WHERE company_id = ? AND source != 'master_admin_manual'").all(cid);
    const delStmt = db.prepare('DELETE FROM company_storage_files WHERE id = ? AND company_id = ?');
    for (const row of existing) {
      if (!activeKeys.has(row.file_key)) {
        delStmt.run(row.id, cid);
      }
    }
  }
}

/**
 * Master Admin Storage Overview: 6 summary cards + company-wise storage table + monthly/yearly trends.
 */
export function getPlatformStorageOverview(db, { search = '', sort = 'storage_desc', page = 1, pageSize = 10 } = {}) {
  const companies = db.prepare('SELECT id FROM companies ORDER BY id DESC').all();
  const summaries = [];

  for (const c of companies) {
    const s = recalculateCompanyStorage(db, c.id);
    if (s) summaries.push(s);
  }

  const totalRegisteredCompanies = summaries.length;
  const totalCloudStorageBytes = summaries.reduce((acc, s) => acc + s.total_storage_bytes, 0);
  const totalStorageThisMonthBytes = summaries.reduce((acc, s) => acc + s.current_month_storage_bytes, 0);
  const totalStoragePrevMonthBytes = summaries.reduce((acc, s) => acc + s.previous_month_storage_bytes, 0);
  const totalBookingsAcrossCompanies = summaries.reduce((acc, s) => acc + s.total_bookings, 0);
  const totalUploadedFiles = summaries.reduce((acc, s) => acc + s.total_files_count, 0);
  const totalUploadedPdfs = summaries.reduce((acc, s) => acc + s.total_pdfs_count, 0);

  // Average storage per booking (using actual booking data + booking-attached files across all tracked bookings)
  const bookingAttachedStats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM company_bookings) AS tracked_bookings,
      (SELECT COALESCE(SUM(data_size_bytes), 0) FROM company_bookings) AS total_booking_data_bytes,
      (SELECT COALESCE(SUM(size_bytes), 0) FROM company_storage_files WHERE booking_ref != '') AS total_booking_attached_bytes
  `).get();

  const trackedBookingsCount = Number(bookingAttachedStats?.tracked_bookings) || 0;
  const totalBookingAttributedBytes = (Number(bookingAttachedStats?.total_booking_data_bytes) || 0) +
    (Number(bookingAttachedStats?.total_booking_attached_bytes) || 0);
  const averageStoragePerBookingBytes = trackedBookingsCount > 0
    ? Math.round(totalBookingAttributedBytes / trackedBookingsCount)
    : (totalBookingsAcrossCompanies > 0 ? Math.round(totalCloudStorageBytes / totalBookingsAcrossCompanies) : 0);

  const monthlyGrowthBytes = totalStorageThisMonthBytes - totalStoragePrevMonthBytes;
  const monthlyGrowthPct = totalStoragePrevMonthBytes > 0
    ? Number(((monthlyGrowthBytes / totalStoragePrevMonthBytes) * 100).toFixed(1))
    : (totalStorageThisMonthBytes > 0 ? 100 : 0);

  // Filter & sort companies list
  const q = String(search || '').trim().toLowerCase();
  let filtered = summaries;
  if (q) {
    filtered = summaries.filter(s =>
      s.company_name.toLowerCase().includes(q) ||
      s.company_code.toLowerCase().includes(q) ||
      s.email_address.toLowerCase().includes(q)
    );
  }

  filtered = [...filtered].sort((a, b) => {
    if (sort === 'storage_asc') return a.total_storage_bytes - b.total_storage_bytes;
    if (sort === 'bookings_desc') return b.total_bookings - a.total_bookings;
    if (sort === 'month_desc') return b.current_month_storage_bytes - a.current_month_storage_bytes;
    if (sort === 'name_asc') return a.company_name.localeCompare(b.company_name);
    return b.total_storage_bytes - a.total_storage_bytes;
  });

  const safePageSize = Math.min(50, Math.max(1, Number(pageSize) || 10));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.min(totalPages, Math.max(1, Number(page) || 1));
  const offset = (safePage - 1) * safePageSize;

  // Platform-wide 12-month trend from company_storage_monthly_history
  const monthlyTrendRows = db.prepare(`
    SELECT
      year_month,
      COALESCE(SUM(total_storage_bytes), 0) AS total_storage_bytes,
      COALESCE(SUM(new_storage_added_bytes), 0) AS new_storage_added_bytes,
      COALESCE(SUM(new_bookings_count), 0) AS new_bookings_count,
      COALESCE(SUM(uploaded_files_count), 0) AS uploaded_files_count,
      COALESCE(SUM(uploaded_pdfs_count), 0) AS uploaded_pdfs_count
    FROM company_storage_monthly_history
    GROUP BY year_month
    ORDER BY year_month DESC
    LIMIT 12
  `).all().reverse();

  return {
    cards: {
      totalRegisteredCompanies,
      totalCloudStorageBytes,
      totalStorageThisMonthBytes,
      totalStoragePrevMonthBytes,
      monthlyGrowthBytes,
      monthlyGrowthPct,
      averageStoragePerBookingBytes,
      totalBookingsAcrossCompanies,
      trackedBookingsCount,
      totalUploadedFiles,
      totalUploadedPdfs
    },
    companies: filtered.slice(offset, offset + safePageSize),
    allCompaniesList: summaries.map(s => ({
      id: s.company_id,
      company_code: s.company_code,
      company_name: s.company_name,
      total_storage_bytes: s.total_storage_bytes
    })),
    monthlyTrend: monthlyTrendRows,
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages
  };
}

/**
 * Complete Company-Wise Storage Details + Individual Booking Storage + Monthly/Yearly Analytics.
 */
export function getCompanyStorageDetail(db, companyId, { bookingSearch = '', bookingPage = 1, bookingPageSize = 10 } = {}) {
  const summary = recalculateCompanyStorage(db, companyId);
  if (!summary) return null;

  const cid = Number(companyId);

  // Deduplicated files for this company
  const rawFiles = db.prepare(`
    SELECT id, booking_ref, file_key, content_hash, file_name, file_category, mime_type, size_bytes, source, uploaded_at
    FROM company_storage_files
    WHERE company_id = ?
    ORDER BY uploaded_at DESC, id DESC
  `).all(cid);
  const files = deduplicateCompanyFiles(rawFiles);

  // Group attached files by booking_ref (each file counted once)
  const filesByBooking = new Map();
  for (const f of files) {
    if (!f.booking_ref) continue;
    if (!filesByBooking.has(f.booking_ref)) {
      filesByBooking.set(f.booking_ref, { bytes: 0, count: 0, pdfCount: 0, docCount: 0, fileNames: [] });
    }
    const entry = filesByBooking.get(f.booking_ref);
    const sz = Math.max(0, Number(f.size_bytes) || 0);
    entry.bytes += sz;
    entry.count += 1;
    const cat = classifyFileCategory(f.file_category, f.mime_type, f.file_name);
    if (cat === 'pdf') entry.pdfCount += 1;
    else if (cat === 'document') entry.docCount += 1;
    entry.fileNames.push(f.file_name);
  }

  // Individual booking storage calculation
  const allBookings = db.prepare(`
    SELECT id, booking_ref, customer_name, route, amount_inr, status, booking_date, data_size_bytes, created_month, created_at
    FROM company_bookings
    WHERE company_id = ?
    ORDER BY booking_date DESC, id DESC
  `).all(cid);

  const bq = String(bookingSearch || '').trim().toLowerCase();
  const bookingItemsAll = allBookings
    .map(bk => {
      const dataBytes = Math.max(0, Number(bk.data_size_bytes) || 0);
      const att = filesByBooking.get(bk.booking_ref) || { bytes: 0, count: 0, pdfCount: 0, docCount: 0, fileNames: [] };
      const totalBytes = dataBytes + att.bytes;
      return {
        id: bk.id,
        booking_ref: bk.booking_ref,
        display_booking_id: bk.booking_ref.replace(new RegExp(`^C${cid}-`), ''),
        customer_name: bk.customer_name,
        route: bk.route,
        booking_date: bk.booking_date,
        status: bk.status,
        booking_data_bytes: dataBytes,
        attached_files_bytes: att.bytes,
        attached_files_count: att.count,
        attached_pdfs_count: att.pdfCount,
        attached_docs_count: att.docCount,
        total_booking_storage_bytes: totalBytes
      };
    })
    .filter(item => {
      if (!bq) return true;
      return item.display_booking_id.toLowerCase().includes(bq) ||
        item.booking_ref.toLowerCase().includes(bq) ||
        item.customer_name.toLowerCase().includes(bq) ||
        item.route.toLowerCase().includes(bq);
    });

  const safePageSize = Math.min(50, Math.max(1, Number(bookingPageSize) || 10));
  const bookingsTotal = bookingItemsAll.length;
  const bookingsTotalPages = Math.max(1, Math.ceil(bookingsTotal / safePageSize));
  const safePage = Math.min(bookingsTotalPages, Math.max(1, Number(bookingPage) || 1));
  const offset = (safePage - 1) * safePageSize;

  // Monthly history from persisted table
  const monthlyHistory = db.prepare(`
    SELECT
      year_month, booking_data_bytes, customer_data_bytes, pdf_bytes, document_bytes,
      other_file_bytes, total_storage_bytes, new_storage_added_bytes,
      new_bookings_count, uploaded_files_count, uploaded_pdfs_count
    FROM company_storage_monthly_history
    WHERE company_id = ?
    ORDER BY year_month DESC
    LIMIT 24
  `).all(cid);

  // Yearly rollup from monthly history
  const yearlyMap = new Map();
  for (const row of monthlyHistory) {
    const year = String(row.year_month || '').slice(0, 4);
    if (!year) continue;
    if (!yearlyMap.has(year)) {
      yearlyMap.set(year, {
        year,
        months_tracked: 0,
        peak_total_storage_bytes: 0,
        new_storage_added_bytes: 0,
        new_bookings_count: 0,
        uploaded_files_count: 0,
        uploaded_pdfs_count: 0
      });
    }
    const yr = yearlyMap.get(year);
    yr.months_tracked += 1;
    yr.peak_total_storage_bytes = Math.max(yr.peak_total_storage_bytes, Number(row.total_storage_bytes) || 0);
    yr.new_storage_added_bytes += Number(row.new_storage_added_bytes) || 0;
    yr.new_bookings_count += Number(row.new_bookings_count) || 0;
    yr.uploaded_files_count += Number(row.uploaded_files_count) || 0;
    yr.uploaded_pdfs_count += Number(row.uploaded_pdfs_count) || 0;
  }

  const allCompaniesList = db.prepare('SELECT id, company_code, company_name FROM companies ORDER BY company_name ASC').all();

  return {
    company: summary,
    breakdown: {
      booking_data_bytes: summary.booking_data_bytes,
      customer_data_bytes: summary.customer_data_bytes,
      pdf_bytes: summary.pdf_bytes,
      document_bytes: summary.document_bytes,
      other_file_bytes: summary.other_file_bytes,
      total_storage_bytes: summary.total_storage_bytes
    },
    monthlyAnalytics: {
      current_month: summary.current_month,
      previous_month: summary.previous_month,
      storage_used_this_month_bytes: summary.current_month_storage_bytes,
      new_storage_added_this_month_bytes: summary.new_storage_added_this_month_bytes,
      previous_month_storage_bytes: summary.previous_month_storage_bytes,
      total_storage_used_bytes: summary.total_storage_bytes,
      monthly_storage_growth_bytes: summary.monthly_growth_bytes,
      monthly_storage_growth_pct: summary.monthly_growth_pct,
      new_bookings_count: summary.new_bookings_this_month,
      uploaded_pdfs_and_docs_this_month: summary.uploaded_files_this_month,
      uploaded_pdfs_this_month: summary.uploaded_pdfs_this_month,
      total_files_count: summary.total_files_count,
      total_pdfs_count: summary.total_pdfs_count,
      total_documents_count: summary.total_documents_count
    },
    bookings: {
      items: bookingItemsAll.slice(offset, offset + safePageSize),
      total: bookingsTotal,
      page: safePage,
      pageSize: safePageSize,
      totalPages: bookingsTotalPages
    },
    monthlyHistory,
    yearlyHistory: Array.from(yearlyMap.values()).sort((a, b) => b.year.localeCompare(a.year)),
    files: files.slice(0, 100),
    allCompaniesList
  };
}

export function formatBytesReadable(bytes) {
  const b = Math.max(0, Number(bytes) || 0);
  if (b >= 1024 * 1024 * 1024) return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(2)} KB`;
  return `${b} B`;
}

/**
 * Generates Monthly or Yearly Storage Usage Reports for Master Admin (CSV / PDF export ready).
 */
export function getStorageUsageReport(db, { granularity = 'monthly', companyId = 'ALL', from = '', to = '' } = {}) {
  const allCompanyIds = db.prepare('SELECT id FROM companies').all();
  for (const c of allCompanyIds) {
    recalculateCompanyStorage(db, c.id);
  }

  const where = [];
  const params = [];
  if (companyId && companyId !== 'ALL' && Number(companyId) > 0) {
    where.push('h.company_id = ?');
    params.push(Number(companyId));
  }
  if (from) {
    where.push('h.year_month >= ?');
    params.push(String(from).slice(0, 7));
  }
  if (to) {
    where.push('h.year_month <= ?');
    params.push(String(to).slice(0, 7));
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  if (granularity === 'yearly') {
    const rows = db.prepare(`
      SELECT
        substr(h.year_month, 1, 4) AS period_year,
        c.company_code,
        c.company_name,
        MAX(h.total_storage_bytes) AS total_storage_bytes,
        SUM(h.new_storage_added_bytes) AS new_storage_added_bytes,
        SUM(h.new_bookings_count) AS new_bookings_count,
        SUM(h.uploaded_files_count) AS uploaded_files_count,
        SUM(h.uploaded_pdfs_count) AS uploaded_pdfs_count
      FROM company_storage_monthly_history h
      JOIN companies c ON c.id = h.company_id
      ${whereSql}
      GROUP BY period_year, h.company_id
      ORDER BY period_year DESC, total_storage_bytes DESC
    `).all(...params);

    return {
      granularity: 'yearly',
      title: 'Yearly Cloud Storage Usage Report',
      columns: [
        'Year', 'Company ID', 'Company Name', 'Peak Total Storage',
        'New Storage Added (Year)', 'New Bookings', 'Uploaded Files', 'Uploaded PDFs'
      ],
      rows: rows.map(r => [
        r.period_year,
        r.company_code,
        r.company_name,
        formatBytesReadable(r.total_storage_bytes),
        formatBytesReadable(r.new_storage_added_bytes),
        Number(r.new_bookings_count) || 0,
        Number(r.uploaded_files_count) || 0,
        Number(r.uploaded_pdfs_count) || 0
      ]),
      rawRows: rows
    };
  }

  const rows = db.prepare(`
    SELECT
      h.year_month,
      c.company_code,
      c.company_name,
      h.booking_data_bytes,
      h.customer_data_bytes,
      h.pdf_bytes,
      h.document_bytes,
      h.other_file_bytes,
      h.total_storage_bytes,
      h.new_storage_added_bytes,
      h.new_bookings_count,
      h.uploaded_files_count,
      h.uploaded_pdfs_count
    FROM company_storage_monthly_history h
    JOIN companies c ON c.id = h.company_id
    ${whereSql}
    ORDER BY h.year_month DESC, h.total_storage_bytes DESC
  `).all(...params);

  return {
    granularity: 'monthly',
    title: 'Monthly Cloud Storage Usage Report',
    columns: [
      'Month', 'Company ID', 'Company Name', 'New Storage Added', 'Total Storage Used',
      'Booking Data', 'Customer Data', 'PDF Storage', 'Document Storage', 'Other Storage',
      'New Bookings', 'Uploaded Files & PDFs'
    ],
    rows: rows.map(r => [
      r.year_month,
      r.company_code,
      r.company_name,
      formatBytesReadable(r.new_storage_added_bytes),
      formatBytesReadable(r.total_storage_bytes),
      formatBytesReadable(r.booking_data_bytes),
      formatBytesReadable(r.customer_data_bytes),
      formatBytesReadable(r.pdf_bytes),
      formatBytesReadable(r.document_bytes),
      formatBytesReadable(r.other_file_bytes),
      Number(r.new_bookings_count) || 0,
      `${Number(r.uploaded_files_count) || 0} (${Number(r.uploaded_pdfs_count) || 0} PDFs)`
    ]),
    rawRows: rows
  };
}
