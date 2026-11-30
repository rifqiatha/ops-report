/**
 * Sinkronisasi Laporan Pekerjaan OPS Report <-> Google Sheets.
 *
 * Pasang pada spreadsheet "Laporan Harian" yang memiliki kolom:
 * Bulan | Tanggal | Kategori | Judul | Detail Permasalahan | Solusi.
 * Ganti SHARED_TOKEN dengan token yang sama persis dengan yang disimpan pada
 * menu Laporan Pekerjaan di OPS Report, lalu deploy sebagai Web App /exec.
 */
const SHARED_TOKEN = 'GANTI_DENGAN_TOKEN_RAHASIA_YANG_PANJANG';
const HEADERS = ['Bulan', 'Tanggal', 'Kategori', 'Judul', 'Detail Permasalahan', 'Solusi'];

function doGet(e) {
  // Menekan Jalankan dari editor tidak menyediakan parameter URL/token.
  // Gunakan testConnection untuk pengujian manual di Apps Script.
  try {
    if (!e || !e.parameter) {
      return output_({ ok:false, manual:true, message:'doGet hanya dipanggil dari URL Web App. Untuk tes dari editor, pilih fungsi testConnection lalu klik Jalankan.' });
    }
    assertToken_(e.parameter.token);
    const rows = readWorkRows_();
    return output_({ ok:true, rows:rows, updatedAt:new Date().toISOString() }, e.parameter.callback);
  } catch (error) {
    // JSON/JSONP tetap dikembalikan saat token/deployment salah supaya OPS
    // Report dapat menampilkan alasan yang jelas, bukan halaman error HTML.
    return output_({ ok:false, message:String(error && error.message || 'Permintaan tidak dapat diproses.') }, e && e.parameter && e.parameter.callback);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.parameter && e.parameter.payload) || '{}');
    assertToken_(body.token);
    const result = upsertWorkRows_(body.rows || []);
    return output_({ ok:true, ...result, updatedAt:new Date().toISOString() });
  } catch (error) {
    return output_({ ok:false, message:String(error && error.message || 'Permintaan tidak dapat diproses.') });
  }
}

function testConnection() {
  const rows = readWorkRows_();
  console.log(`Koneksi berhasil: ${rows.length} laporan pekerjaan.`);
  return { ok:true, rows:rows.length };
}

function findHeader_(sheet) {
  const limit = Math.min(sheet.getLastRow(), 25);
  if (!limit) return null;
  const values = sheet.getRange(1,1,limit,Math.max(6, sheet.getLastColumn())).getDisplayValues();
  for (let row = 0; row < values.length; row += 1) {
    const headers = values[row].map(normal_);
    const date = headers.findIndex(value => value === 'tanggal');
    const title = headers.findIndex(value => value === 'judul');
    if (date >= 0 && title >= 0) return { row:row + 1, headers:headers };
  }
  return null;
}

function readWorkRows_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const output = [];
  const seen = new Set();
  book.getSheets().forEach(sheet => {
    const header = findHeader_(sheet);
    if (!header) return;
    const last = sheet.getLastRow();
    if (last <= header.row) return;
    const display = sheet.getRange(header.row + 1, 1, last - header.row, Math.max(6, sheet.getLastColumn())).getDisplayValues();
    const values = sheet.getRange(header.row + 1, 1, last - header.row, Math.max(6, sheet.getLastColumn())).getValues();
    const index = key => header.headers.indexOf(key);
    const dateIndex = index('tanggal'), categoryIndex = index('kategori'), titleIndex = index('judul');
    const detailIndex = index('detailpermasalahan'), solutionIndex = index('solusi');
    display.forEach((row, i) => {
      const date = formatDate_(values[i][dateIndex] || row[dateIndex]);
      const title = String(row[titleIndex] || '').trim();
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(date) || !title) return;
      const record = { date:date, category:String(row[categoryIndex] || 'Lain-lain').trim() || 'Lain-lain', title:title, detail:String(row[detailIndex] || '—').trim() || '—', solution:String(row[solutionIndex] || '—').trim() || '—', sheet:sheet.getName() };
      // Tab Index dan tab per tahun memuat arsip yang sama. Hilangkan hanya
      // duplikasi identik agar jumlah yang dikirim tidak membuat data lokal
      // tampak ganda, tanpa membuang pekerjaan berbeda pada tanggal yang sama.
      const key = [record.date,record.category,record.title,record.detail,record.solution].join('|');
      if (seen.has(key)) return;
      seen.add(key);
      output.push(record);
    });
  });
  return output;
}

function upsertWorkRows_(rows) {
  const sheet = destinationSheet_();
  const header = ensureHeader_(sheet);
  const existing = readExisting_(sheet, header);
  let written = 0, skipped = 0;
  rows.forEach(raw => {
    const row = normalizeRow_(raw);
    if (!row) { skipped += 1; return; }
    const key = [row.date, row.category, row.title].join('|');
    const values = [[monthLabel_(row.date), dateValue_(row.date), row.category, row.title, row.detail, row.solution]];
    const target = existing.get(key);
    if (target) sheet.getRange(target, 1, 1, 6).setValues(values);
    else { sheet.getRange(sheet.getLastRow() + 1, 1, 1, 6).setValues(values); existing.set(key, sheet.getLastRow()); }
    written += 1;
  });
  sheet.getRange(header.row, 1, 1, 6).setFontWeight('bold').setBackground('#c9c9c9').setHorizontalAlignment('center');
  sheet.getRange(header.row + 1, 2, Math.max(1, sheet.getLastRow() - header.row), 1).setNumberFormat('d mmm yyyy');
  sheet.autoResizeColumns(1, 6);
  return { written:written, skipped:skipped, sheet:sheet.getName() };
}

function destinationSheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const currentYear = String(new Date().getFullYear());
  return book.getSheetByName(currentYear) || book.getSheets().find(sheet => findHeader_(sheet)) || book.insertSheet(currentYear);
}

function ensureHeader_(sheet) {
  const found = findHeader_(sheet);
  if (found) return found;
  sheet.getRange(1,1,1,6).setValues([HEADERS]);
  return { row:1, headers:HEADERS.map(normal_) };
}

function readExisting_(sheet, header) {
  const records = new Map(), last = sheet.getLastRow();
  if (last <= header.row) return records;
  const values = sheet.getRange(header.row + 1, 1, last - header.row, 6).getValues();
  values.forEach((row, index) => {
    const date = formatDate_(row[1]), category = String(row[2] || '').trim(), title = String(row[3] || '').trim();
    if (date && title) records.set([date, category, title].join('|'), header.row + index + 1);
  });
  return records;
}

function normalizeRow_(row) {
  const date = formatDate_(row && row.date);
  const title = String(row && row.title || '').trim();
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(date) || !title) return null;
  return { date:date, category:String(row.category || 'Lain-lain').trim() || 'Lain-lain', title:title, detail:String(row.detail || '—').trim() || '—', solution:String(row.solution || '—').trim() || '—' };
}

function dateValue_(value) { const parts = value.split('/').map(Number); return new Date(parts[2], parts[1] - 1, parts[0]); }
function monthLabel_(value) { const months=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']; const parts=value.split('/').map(Number); return `${months[parts[1]-1]}${String(parts[2]).slice(-2)}`; }
function formatDate_(value) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  const text = String(value || '').trim();
  const numeric = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (numeric) return `${numeric[1].padStart(2,'0')}/${numeric[2].padStart(2,'0')}/${numeric[3]}`;
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return `${iso[3].padStart(2,'0')}/${iso[2].padStart(2,'0')}/${iso[1]}`;
  const named = text.match(/^(\d{1,2})\s+(Jan(?:uari)?|Feb(?:ruari)?|Mar(?:et)?|Apr(?:il)?|Mei|May|Jun(?:i)?|Jul(?:i)?|Agu(?:stus)?|Aug(?:ust)?|Sep(?:tember)?|Okt(?:ober)?|Oct(?:ober)?|Nov(?:ember)?|Des(?:ember)?|Dec(?:ember)?)\.?\s+(\d{4})$/i);
  if (!named) return '';
  const months = {jan:1,januari:1,feb:2,februari:2,mar:3,maret:3,apr:4,april:4,mei:5,may:5,jun:6,juni:6,jul:7,juli:7,agu:8,agustus:8,aug:8,august:8,sep:9,september:9,okt:10,oktober:10,oct:10,october:10,nov:11,november:11,des:12,desember:12,dec:12,december:12};
  const month = months[named[2].toLowerCase()];
  return month ? `${named[1].padStart(2,'0')}/${String(month).padStart(2,'0')}/${named[3]}` : '';
}
function normal_(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function assertToken_(token) { if (!SHARED_TOKEN || SHARED_TOKEN.indexOf('GANTI_') === 0 || token !== SHARED_TOKEN) throw new Error('Token tidak valid.'); }
function output_(payload, callback) { const json=JSON.stringify(payload); return ContentService.createTextOutput(callback ? `${callback}(${json})` : json).setMimeType(callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON); }
