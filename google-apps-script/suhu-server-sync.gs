/**
 * Sinkronisasi OPS Report <-> Google Sheets.
 *
 * Sumber data: seluruh tab bulanan dengan judul A1 "Pengecekan Bulanan Suhu
 * Ruang Server (...)". Data dibaca dari baris 4, kolom A:I, sehingga format
 * dan data yang sudah ada di spreadsheet tetap digunakan.
 *
 * 1. Buka spreadsheet yang akan digunakan, lalu Extensions > Apps Script.
 * 2. Ganti seluruh isi Code.gs dengan file ini.
 * 3. Ubah SHARED_TOKEN menjadi kata sandi panjang milik Anda.
 * 4. Deploy > New deployment > Web app; Execute as: Me;
 *    Who has access: Anyone with the link. Salin URL yang berakhiran /exec.
 * 5. Masukkan URL dan token tersebut pada menu "Sinkronisasi Google Sheets"
 *    di OPS Report.
 */
const SHARED_TOKEN = 'GANTI_DENGAN_TOKEN_RAHASIA_YANG_PANJANG';
const CALENDAR_REPAIR_VERSION = 'calendar-2026-v5';

/* File ini dipasang pada MASING-MASING spreadsheet (Lantai 5 dan R.610).
   Karena itu tiap Web App hanya membaca file tempat script tersebut terikat.
   Aplikasi OPS Report kemudian menggabungkan kedua responsnya. */
let monthlySheetCache_ = null;

function doGet(e) {
  // `e` hanya tersedia ketika URL Web App dipanggil. Menekan tombol Jalankan
  // dari editor Apps Script tidak mengirim parameter apa pun.
  if (!e || !e.parameter) {
    return output_({
      ok: false,
      manual: true,
      message: 'doGet tidak dijalankan dari editor. Gunakan testConnection untuk tes manual, atau panggil URL Web App dengan token.'
    });
  }
  assertToken_(e.parameter.token);
  migrateLegacySyncSheet_();
  ensureCalendarRepair_();
  const data = readRows_();
  return output_({ok:true, rows:data, updatedAt:new Date().toISOString()}, e.parameter.callback);
}

function doPost(e) {
  if (!e || !e.parameter) {
    return output_({ok:false, manual:true, message:'doPost hanya menerima request dari OPS Report.'});
  }
  const body = JSON.parse(e.parameter.payload || '{}');
  assertToken_(body.token);
  migrateLegacySyncSheet_();
  ensureCalendarRepair_();
  const result = upsertRows_(body.rows || []);
  return output_({ok:true, ...result, updatedAt:new Date().toISOString()});
}

// Pilih fungsi ini lalu klik Jalankan bila ingin memeriksa akses spreadsheet
// dari editor. Hasil jumlah baris dapat dilihat di Log eksekusi.
function testConnection() {
  const rows = readRows_();
  const rooms = [...new Set(rows.map(row => row.room))].join(', ');
  console.log(`Koneksi berhasil: ${rows.length} baris (${rooms || 'tanpa data'}).`);
  return {ok:true, rows:rows.length, rooms};
}

// Jalankan fungsi ini sekali dari editor Apps Script setelah memperbarui kode
// untuk merapikan seluruh tab lama. Fungsi ini aman dijalankan berulang kali.
function repairMonthlyCalendar() {
  const result = repairCalendarRows_();
  PropertiesService.getDocumentProperties().setProperty('OPS_CALENDAR_REPAIR_VERSION', CALENDAR_REPAIR_VERSION);
  SpreadsheetApp.flush();
  console.log(`Template dirapikan: ${result.repaired} baris kalender dan ${result.leave} baris izin/cuti.`);
  return result;
}

function ensureCalendarRepair_() {
  const properties = PropertiesService.getDocumentProperties();
  if (properties.getProperty('OPS_CALENDAR_REPAIR_VERSION') === CALENDAR_REPAIR_VERSION) return {repaired:0, leave:0};
  const result = repairCalendarRows_();
  properties.setProperty('OPS_CALENDAR_REPAIR_VERSION', CALENDAR_REPAIR_VERSION);
  return result;
}

function readRows_() {
  return monthlySheets_().flatMap(source => {
    const { sheet, room } = source;
    const last = sheet.getLastRow();
    if (last < 4) return [];
    const range = sheet.getRange(4,1,last-3,9);
    const display = range.getDisplayValues();
    const values = range.getValues();
    return display.map((row,index) => ({row,index,date:formatDate_(values[index][1] || row[1],sheet.getName())})).filter(item => /^\d{2}\/\d{2}\/\d{4}$/.test(item.date)).map(({row,index,date}) => {
      const reason = String(row[3] || '').trim();
      const calendar = calendarMark_(date);
      const manualMark = reason && !row[4] && !row[5] && /izin|cuti|libur|tanggal merah/i.test(reason);
      const markedDay = Boolean(calendar) || manualMark;
      const status = calendar ? calendar.status : (manualMark ? reason : (String(row[6]||'').trim()||'Normal'));
      return {date,room,time:markedDay?'':String(row[3]||''),temperature:markedDay?'':String(row[4]||''),humidity:markedDay?'':String(row[5]||''),status,paraf:markedDay?'':String(row[8]||''),sheet:sheet.getName()};
    });
  });
}

function upsertRows_(rows) {
  let written = 0, skipped = 0;
  rows.forEach(row => {
    if (!row || !row.date || !row.room) return;
    const target = findMonthlyRow_(row.date,row.room);
    if (!target) { skipped++; return; }
    const {sheet,rowIndex} = target;
    const calendar = calendarMark_(row.date);
    const status = calendar ? calendar.status : String(row.status||'').trim();
    const leave = calendar ? calendar.kind === 'leave' : /izin|cuti/i.test(status);
    const holiday = calendar ? calendar.kind === 'holiday' : /libur|tanggal merah/i.test(status);
    const dataRange = sheet.getRange(rowIndex,4,1,3);
    breakMergedCellsInRow_(sheet,rowIndex);
    if (leave || holiday) {
      dataRange.merge().setValue(status || (leave ? 'IZIN / CUTI' : 'TANGGAL MERAH / LIBUR')).setFontWeight('bold');
      sheet.getRange(rowIndex,1,1,9).setBackground(holiday ? '#ff2020' : '#fff200');
      sheet.getRange(rowIndex,7,1,3).clearContent();
    } else {
      restoreTemplateRowColor_(sheet,rowIndex,row.date);
      dataRange.setFontWeight('normal').setValues([[String(row.time||''),String(row.temperature||''),String(row.humidity||'')]]);
      sheet.getRange(rowIndex,7).setValue(String(row.status||'Normal'));
      sheet.getRange(rowIndex,8).clearContent();
      // Data URL gambar tidak pernah ditulis sebagai teks ke spreadsheet.
      // Kolom paraf dibiarkan mengikuti gambar/paraf yang sudah ada di template.
      if (!isWorkDay_(row.date)) sheet.getRange(rowIndex,9).clearContent();
    }
    written++;
  });
  return {written, skipped};
}

function monthlySheets_() {
  if (monthlySheetCache_) return monthlySheetCache_;
  const book = SpreadsheetApp.getActiveSpreadsheet();
  monthlySheetCache_ = book.getSheets()
    .filter(sheet => /^Pengecekan Bulanan Suhu Ruang Server/i.test(sheet.getRange('A1').getDisplayValue()))
    .map(sheet => ({ sheet, room: roomName_(sheet.getRange('A1').getDisplayValue()) }));
  if (!monthlySheetCache_.length) {
    throw new Error('Tab bulanan tidak ditemukan. Pastikan sel A1 diawali "Pengecekan Bulanan Suhu Ruang Server".');
  }
  return monthlySheetCache_;
}

function roomName_(title) {
  const match = String(title||'').match(/\(([^)]+)\)/);
  return (match ? match[1] : 'Lantai 5').replace(/\s*-\s*/g,' ').trim();
}

function findMonthlyRow_(date, room) {
  return monthlySheets_().map(source => {
    const sheet = source.sheet;
    if (normaliseRoom_(source.room) !== normaliseRoom_(room)) return null;
    const last = sheet.getLastRow();
    if (last < 4) return null;
    const dateRange = sheet.getRange(4,2,last-3,1);
    const displays = dateRange.getDisplayValues().flat();
    const values = dateRange.getValues().flat();
    const found = displays.findIndex((value,index) => formatDate_(values[index] || value,sheet.getName()) === formatDate_(date));
    return found < 0 ? null : {sheet,rowIndex:found+4};
  }).find(Boolean);
}

function normaliseRoom_(value) {
  return String(value||'').toLowerCase()
    .replace(/ruang|lantai/g,'')
    .replace(/[^a-z0-9]/g,'')
    .trim();
}

function isWorkDay_(date) {
  if (calendarMark_(date)) return false;
  const parts = formatDate_(date).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!parts) return true;
  const day = new Date(Number(parts[3]),Number(parts[2])-1,Number(parts[1])).getDay();
  return day !== 0 && day !== 6;
}

function restoreTemplateRowColor_(sheet,rowIndex,date) {
  const calendar = calendarMark_(date);
  const color = calendar ? (calendar.kind === 'leave' ? '#fff200' : '#ff2020') : (isWorkDay_(date) ? '#ffffff' : '#ff0000');
  sheet.getRange(rowIndex,1,1,9).setBackground(color);
}

/* Template lama tidak selalu menggabungkan tepat D:F; sebagian baris pernah
   digabung sampai kolom lain. `Range.breakApart()` hanya boleh dipanggil pada
   SELURUH rentang gabungan, jadi cari dahulu setiap gabungan yang menyentuh
   baris ini lalu pisahkan rentang penuhnya. */
function breakMergedCellsInRow_(sheet,rowIndex) {
  sheet.getDataRange().getMergedRanges()
    .filter(range => range.getRow() <= rowIndex && range.getLastRow() >= rowIndex)
    .forEach(range => range.breakApart());
}

/* SKB Tiga Menteri 2026. Kalender ini mencegah teks "Normal" lama muncul
   pada tanggal merah, walaupun template spreadsheet sebelumnya sudah terisi. */
function calendarMark_(date) {
  const key = formatDate_(date).split('/').reverse().join('-');
  const publicHolidays = {
    '2026-01-01':'Tahun Baru 2026 Masehi', '2026-01-16':'Isra Mikraj Nabi Muhammad SAW',
    '2026-02-17':'Tahun Baru Imlek 2577 Kongzili', '2026-03-19':'Hari Suci Nyepi',
    '2026-03-21':'Hari Raya Idulfitri 1447 H', '2026-03-22':'Hari Raya Idulfitri 1447 H',
    '2026-04-03':'Wafat Yesus Kristus', '2026-04-05':'Kebangkitan Yesus Kristus (Paskah)',
    '2026-05-01':'Hari Buruh Internasional', '2026-05-14':'Kenaikan Yesus Kristus',
    '2026-05-27':'Hari Raya Iduladha 1447 H', '2026-05-31':'Hari Raya Waisak 2570 BE',
    '2026-06-01':'Hari Lahir Pancasila', '2026-06-16':'1 Muharam Tahun Baru Islam 1448 H',
    '2026-08-17':'Proklamasi Kemerdekaan RI', '2026-08-25':'Maulid Nabi Muhammad SAW',
    '2026-12-25':'Kelahiran Yesus Kristus'
  };
  const collectiveLeave = {
    '2026-02-16':'Tahun Baru Imlek 2577 Kongzili', '2026-03-18':'Hari Suci Nyepi',
    '2026-03-20':'Hari Raya Idulfitri 1447 H', '2026-03-23':'Hari Raya Idulfitri 1447 H',
    '2026-03-24':'Hari Raya Idulfitri 1447 H', '2026-05-15':'Kenaikan Yesus Kristus',
    '2026-05-28':'Hari Raya Iduladha 1447 H', '2026-12-24':'Kelahiran Yesus Kristus'
  };
  if (publicHolidays[key]) return {kind:'holiday', reason:publicHolidays[key], status:calendarLabel_(publicHolidays[key])};
  if (collectiveLeave[key]) return {kind:'leave', reason:collectiveLeave[key], status:calendarLabel_(collectiveLeave[key])};
  return null;
}

// Label kalender ditampilkan ringkas pada Suhu, Absensi, dan Lemburan.
// Warna baris sudah membedakan libur nasional (merah) dan cuti bersama
// (kuning), sehingga awalan tersebut tidak perlu ditulis kembali.
function calendarLabel_(reason) {
  const label = String(reason||'').trim().replace(/Hari Raya Waisak\s+2570\s+BE/i,'Hari Raya Waisak 2570');
  return label.toUpperCase();
}

function repairCalendarRows_() {
  let repaired = 0, leave = 0;
  monthlySheets_().forEach(({sheet}) => {
    const last = sheet.getLastRow();
    if (last < 4) return;
    const dates = sheet.getRange(4,2,last-3,1).getValues().flat();
    const display = sheet.getRange(4,4,last-3,3).getDisplayValues();
    dates.forEach((value,index) => {
      const rowIndex = index + 4, date = formatDate_(value,sheet.getName());
      const calendar = calendarMark_(date), reason = String(display[index][0]||'').trim();
      const manualLeave = reason && /izin|cuti/i.test(reason);
      if (!calendar && !manualLeave) return;
      const dataRange = sheet.getRange(rowIndex,4,1,3), fullRow = sheet.getRange(rowIndex,1,1,9);
      breakMergedCellsInRow_(sheet,rowIndex);
      if (calendar?.kind === 'holiday') {
        // Hari libur nasional dicetak merah dengan alasan yang jelas. Teks
        // sengaja dibuat tebal agar tetap terbaca pada pratinjau/cetak.
        dataRange.merge().setValue(calendar.status).setFontWeight('bold');
        fullRow.setBackground('#ff2020');
        sheet.getRange(rowIndex,7,1,3).clearContent();
        repaired++;
      } else {
        const label = calendar ? calendar.status : reason;
        dataRange.merge().setValue(label).setFontWeight('bold');
        fullRow.setBackground('#fff200');
        sheet.getRange(rowIndex,7,1,3).clearContent();
        leave++;
      }
    });
  });
  return {repaired, leave};
}

/*
 * Versi sinkronisasi lama pernah membuat tab mentah "Suhu Server" dengan
 * kolom Tanggal, Ruangan, Jam, Suhu, Kelembaban, Status, Paraf. Pindahkan
 * isinya ke baris yang sesuai pada template bulanan. Tab mentah hanya
 * disembunyikan bila seluruh baris berhasil dipindahkan; data lama tetap aman.
 */
function migrateLegacySyncSheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const legacy = book.getSheetByName('Suhu Server');
  if (!legacy || legacy.isSheetHidden() || legacy.getLastRow() < 2) return;
  const headers = legacy.getRange(1,1,1,Math.min(7,legacy.getLastColumn())).getDisplayValues()[0]
    .map(value => String(value).trim().toLowerCase());
  if (headers[0] !== 'tanggal' || headers[1] !== 'ruangan' || headers[2] !== 'jam') return;
  const values = legacy.getRange(2,1,legacy.getLastRow()-1,Math.min(7,legacy.getLastColumn())).getDisplayValues();
  const rows = values.filter(row => row[0] && row[1]).map(row => ({
    date:row[0], room:row[1], time:row[2]||'', temperature:row[3]||'',
    humidity:row[4]||'', status:row[5]||'Normal', paraf:''
  }));
  if (!rows.length) return;
  const result = upsertRows_(rows);
  if (result.written === rows.length) legacy.hideSheet();
}

function formatDate_(value, sheetName) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  const text = String(value||'').trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return `${iso[3].padStart(2,'0')}/${iso[2].padStart(2,'0')}/${iso[1]}`;
  const named = text.match(/^(\d{1,2})\s+(Jan(?:uari)?|Feb(?:ruari)?|Mar(?:et)?|Apr(?:il)?|Mei|May|Jun(?:i)?|Jul(?:i)?|Agu(?:stus)?|Aug(?:ust)?|Sep(?:tember)?|Okt(?:ober)?|Oct(?:ober)?|Nov(?:ember)?|Des(?:ember)?|Dec(?:ember)?)\.?\s+(\d{4})$/i);
  if (named) {
    const months = {jan:1,januari:1,feb:2,februari:2,mar:3,maret:3,apr:4,april:4,mei:5,may:5,jun:6,juni:6,jul:7,juli:7,agu:8,agustus:8,aug:8,august:8,sep:9,september:9,okt:10,oktober:10,oct:10,october:10,nov:11,november:11,des:12,desember:12,dec:12,december:12};
    const month = months[named[2].toLowerCase()];
    if (month) return `${named[1].padStart(2,'0')}/${String(month).padStart(2,'0')}/${named[3]}`;
  }
  const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return text;
  let [,first,second,year] = match;
  const expectedMonth = monthFromSheet_(sheetName);
  // Tab lama dapat memakai MM/DD/YYYY; gunakan bulan tab sebagai penentu bila ambigu.
  if (Number(first) > 12 || (expectedMonth && Number(second) === expectedMonth)) return `${first.padStart(2,'0')}/${second.padStart(2,'0')}/${year}`;
  if (Number(second) > 12 || (expectedMonth && Number(first) === expectedMonth)) return `${second.padStart(2,'0')}/${first.padStart(2,'0')}/${year}`;
  return `${first.padStart(2,'0')}/${second.padStart(2,'0')}/${year}`;
}

function monthFromSheet_(sheetName) {
  const key = String(sheetName||'').toLowerCase().replace(/[^a-z]/g,'').slice(0,3);
  return {jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12}[key] || 0;
}

function assertToken_(token) {
  if (!SHARED_TOKEN || SHARED_TOKEN.indexOf('GANTI_') === 0 || token !== SHARED_TOKEN) throw new Error('Token tidak valid.');
}

function output_(payload, callback) {
  const json = JSON.stringify(payload);
  return ContentService.createTextOutput(callback ? `${callback}(${json})` : json)
    .setMimeType(callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
}
