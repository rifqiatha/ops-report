/**
 * Sinkronisasi Checklist Internet dan Speedtest OPS Report <-> Google Sheets.
 *
 * Pasang file INI SAJA sebagai script TERIKAT pada spreadsheet Checklist
 * Internet. Jangan digabung dengan laporan-pekerjaan-sync.gs atau
 * suhu-server-sync.gs: setiap spreadsheet memakai project dan deployment Web
 * App sendiri karena hanya boleh ada satu fungsi doGet pada satu project.
 *
 * Atur CHECKLIST_INTERNET_TOKEN sama dengan token di aplikasi, kemudian deploy
 * sebagai Web App dengan akses "Siapa saja" dan gunakan URL /exec.
 *
 * Pembaca ini memahami dua format sumber:
 * - Checklist: Tanggal | Lokasi/Ruangan | Kegiatan | Jam | Status | Keterangan | Paraf
 * - Speedtest: Tanggal | Lokasi/Ruangan | Jam pagi | Speedtest pagi |
 *              Jam siang | Speedtest siang | Status | Keterangan | Paraf
 */
const CHECKLIST_INTERNET_TOKEN = 'GANTI_DENGAN_TOKEN_RAHASIA_YANG_PANJANG';
const CHECKLIST_INTERNET_VERSION = '2026-11-24';

function doGet(e) {
  try {
    const params = e && e.parameter || {};
    assertToken_(params.token);
    return response_({
      ok:true,
      service:'checklist_internet',
      version:CHECKLIST_INTERNET_VERSION,
      rows:readInternetRows_(),
      updatedAt:new Date().toISOString()
    }, params.callback);
  } catch (error) {
    return response_({ ok:false, message:String(error && error.message || 'Permintaan tidak dapat diproses.') }, e && e.parameter && e.parameter.callback);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.parameter && e.parameter.payload) || '{}');
    assertToken_(body.token);
    return response_({ ok:true, ...upsertInternetRows_(body.rows || []), updatedAt:new Date().toISOString() });
  } catch (error) {
    return response_({ ok:false, message:String(error && error.message || 'Permintaan tidak dapat diproses.') });
  }
}

function testConnection() {
  const rows = readInternetRows_();
  console.log(`Koneksi berhasil: ${rows.length} catatan internet.`);
  return { ok:true, rows:rows.length };
}

function readInternetRows_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const output = [];
  book.getSheets().forEach(sheet => {
    const header = findHeader_(sheet);
    if (!header) return;
    const last = sheet.getLastRow();
    if (last <= header.row) return;
    const width = Math.max(8, sheet.getLastColumn());
    const display = sheet.getRange(header.row + 1, 1, last - header.row, width).getDisplayValues();
    const values = sheet.getRange(header.row + 1, 1, last - header.row, width).getValues();
    display.forEach((row, offset) => {
      const normalized = rowFromSheet_(header.headers, row, values[offset], sheet.getName(), header.row + offset + 1);
      if (normalized) output.push(normalized);
    });
  });
  return output;
}

function findHeader_(sheet) {
  const limit = Math.min(sheet.getLastRow(), 25);
  if (!limit) return null;
  const values = sheet.getRange(1, 1, limit, Math.max(8, sheet.getLastColumn())).getDisplayValues();
  for (let i = 0; i < values.length; i += 1) {
    const headers = values[i].map(normal_);
    if (headers.includes('tanggal') && headers.some(value => ['kegiatan','speedtest','kecepatan','bandwidth'].some(name => value === name || value.indexOf(name) === 0))) return { row:i + 1, headers:headers };
  }
  return null;
}

function indexes_(headers, names) { return headers.map((value, index) => names.some(name => value === name || value.indexOf(name) === 0) ? index : -1).filter(index => index >= 0); }
function first_(headers, names) { const all = indexes_(headers, names); return all.length ? all[0] : -1; }
function cell_(row, index, fallback) { return index >= 0 ? String(row[index] || '').trim() : fallback; }

function rowFromSheet_(headers, display, values, sheet, rowNumber) {
  const dateIndex = first_(headers, ['tanggal','date']);
  const date = formatDate_(dateIndex >= 0 ? values[dateIndex] || display[dateIndex] : '');
  if (!date) return null;
  const activityIndex = first_(headers, ['kegiatan','aktivitas','pemeriksaan']);
  const speedIndexes = indexes_(headers, ['speedtest','kecepatan','download','bandwidth']);
  const timeIndexes = indexes_(headers, ['jam','waktu']);
  const type = speedIndexes.length >= 1 || /speedtest|bandwidth/i.test(sheet) ? 'speedtest' : 'checklist';
  const area = cell_(display, first_(headers, ['lokasi','ruangan','area','tempat']), /lantai\s*2/i.test(sheet) ? 'Lantai 2' : 'Lantai 5') || 'Lantai 5';
  const status = cell_(display, first_(headers, ['status','kondisi']), 'Up') || 'Up';
  const notes = cell_(display, first_(headers, ['keterangan','catatan','detail']), '');
  const paraf = cell_(display, first_(headers, ['paraf','inisial']), '');
  const sourceKey = `${sheet}:${rowNumber}`;
  if (type === 'speedtest') {
    const morningTime = cell_(display, timeIndexes[0] == null ? -1 : timeIndexes[0], '');
    const afternoonTime = cell_(display, timeIndexes[1] == null ? -1 : timeIndexes[1], '');
    const morningSpeed = cell_(display, speedIndexes[0] == null ? -1 : speedIndexes[0], '');
    const afternoonSpeed = cell_(display, speedIndexes[1] == null ? -1 : speedIndexes[1], '');
    if (!morningTime && !afternoonTime && !morningSpeed && !afternoonSpeed) return null;
    return { type:type, date:date, area:area, morningTime:morningTime, morningSpeed:morningSpeed, afternoonTime:afternoonTime, afternoonSpeed:afternoonSpeed, status:status, notes:notes, paraf:paraf, sourceKey:sourceKey };
  }
  const activity = cell_(display, activityIndex, 'Pengecekan internet');
  const time = cell_(display, timeIndexes[0] == null ? -1 : timeIndexes[0], '');
  return { type:type, date:date, area:area, activity:activity, time:time, status:status, notes:notes, paraf:paraf, sourceKey:sourceKey };
}

function upsertInternetRows_(rows) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let written = 0, skipped = 0;
  rows.forEach(raw => {
    const row = normalizeRow_(raw);
    if (!row) { skipped += 1; return; }
    const name = row.type === 'speedtest' ? 'Speedtest Internet' : 'Checklist Internet';
    const sheet = book.getSheetByName(name) || book.insertSheet(name);
    if (!sheet.getLastRow()) sheet.appendRow(row.type === 'speedtest' ? ['Tanggal','Lokasi','Jam Pagi','Speedtest Pagi','Jam Siang','Speedtest Siang','Status','Keterangan','Paraf'] : ['Tanggal','Lokasi','Kegiatan','Jam','Status','Keterangan','Paraf']);
    sheet.appendRow(row.type === 'speedtest' ? [dateValue_(row.date),row.area,row.morningTime,row.morningSpeed,row.afternoonTime,row.afternoonSpeed,row.status,row.notes,row.paraf] : [dateValue_(row.date),row.area,row.activity,row.time,row.status,row.notes,row.paraf]);
    written += 1;
  });
  return { written:written, skipped:skipped };
}

function normalizeRow_(row) {
  const type = row && row.type === 'speedtest' ? 'speedtest' : 'checklist';
  const date = formatDate_(row && row.date);
  if (!date) return null;
  const base = { type:type, date:date, area:String(row.area || 'Lantai 5').trim() || 'Lantai 5', status:String(row.status || 'Up').trim() || 'Up', notes:String(row.notes || '').trim(), paraf:String(row.paraf || '').trim() };
  return type === 'speedtest' ? { ...base, morningTime:String(row.morningTime || '').trim(), morningSpeed:String(row.morningSpeed || '').trim(), afternoonTime:String(row.afternoonTime || '').trim(), afternoonSpeed:String(row.afternoonSpeed || '').trim() } : { ...base, activity:String(row.activity || 'Pengecekan internet').trim(), time:String(row.time || '').trim() };
}

function formatDate_(value) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const text = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}` : '';
}
function dateValue_(value) { const parts = value.split('-').map(Number); return new Date(parts[0], parts[1] - 1, parts[2]); }
function normal_(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function assertToken_(token) { if (!CHECKLIST_INTERNET_TOKEN || CHECKLIST_INTERNET_TOKEN.indexOf('GANTI_') === 0 || token !== CHECKLIST_INTERNET_TOKEN) throw new Error('Token tidak valid.'); }
function response_(payload, callback) { const json = JSON.stringify(payload); return ContentService.createTextOutput(callback ? `${callback}(${json})` : json).setMimeType(callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON); }
