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

function doGet(e) {
  assertToken_(e.parameter.token);
  const data = readRows_();
  return output_({ok:true, rows:data, updatedAt:new Date().toISOString()}, e.parameter.callback);
}

function doPost(e) {
  const body = JSON.parse(e.parameter.payload || '{}');
  assertToken_(body.token);
  const result = upsertRows_(body.rows || []);
  return output_({ok:true, ...result, updatedAt:new Date().toISOString()});
}

function readRows_() {
  return monthlySheets_().flatMap(sheet => {
    const last = sheet.getLastRow();
    if (last < 4) return [];
    const display = sheet.getRange(4,1,last-3,9).getDisplayValues();
    const room = roomName_(sheet.getRange('A1').getDisplayValue());
    return display.filter(row => /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(row[1])).map(row => {
      const reason = String(row[3] || '').trim();
      const leave = reason && !row[4] && !row[5] && /izin|cuti/i.test(reason);
      return {date:formatDate_(row[1]),room,time:leave?'':String(row[3]||''),temperature:leave?'':String(row[4]||''),humidity:leave?'':String(row[5]||''),status:leave?reason:(String(row[6]||'').trim()||'Normal'),paraf:String(row[8]||''),sheet:sheet.getName()};
    });
  });
}

function upsertRows_(rows) {
  let written = 0, skipped = 0;
  rows.forEach(row => {
    if (!row || !row.date || !row.room) return;
    const target = findMonthlyRow_(row.date,row.room);
    if (!target) { skipped++; return; }
    const {sheet,rowIndex} = target, leave = /izin|cuti/i.test(String(row.status||''));
    const dataRange = sheet.getRange(rowIndex,4,1,3);
    dataRange.breakApart();
    if (leave) {
      dataRange.merge().setValue(String(row.status));
      sheet.getRange(rowIndex,1,1,9).setBackground('#fff200');
      sheet.getRange(rowIndex,7,1,2).clearContent();
    } else {
      dataRange.setValues([[String(row.time||''),String(row.temperature||''),String(row.humidity||'')]]);
      sheet.getRange(rowIndex,7).setValue(String(row.status||'Normal'));
      sheet.getRange(rowIndex,8).clearContent();
    }
    written++;
  });
  return {written, skipped};
}

function monthlySheets_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets().filter(sheet =>
    /^Pengecekan Bulanan Suhu Ruang Server/i.test(sheet.getRange('A1').getDisplayValue()));
}

function roomName_(title) {
  const match = String(title||'').match(/\(([^)]+)\)/);
  return (match ? match[1] : 'Lantai 5').replace(/\s*-\s*/g,' ').trim();
}

function findMonthlyRow_(date, room) {
  return monthlySheets_().map(sheet => {
    if (roomName_(sheet.getRange('A1').getDisplayValue()) !== String(room).trim()) return null;
    const last = sheet.getLastRow();
    if (last < 4) return null;
    const dates = sheet.getRange(4,2,last-3,1).getDisplayValues().flat();
    const found = dates.findIndex(value => formatDate_(value) === formatDate_(date));
    return found < 0 ? null : {sheet,rowIndex:found+4};
  }).find(Boolean);
}

function formatDate_(value) {
  return value instanceof Date ? Utilities.formatDate(value, Session.getScriptTimeZone(), 'dd/MM/yyyy') : String(value);
}

function assertToken_(token) {
  if (!SHARED_TOKEN || SHARED_TOKEN.indexOf('GANTI_') === 0 || token !== SHARED_TOKEN) throw new Error('Token tidak valid.');
}

function output_(payload, callback) {
  const json = JSON.stringify(payload);
  return ContentService.createTextOutput(callback ? `${callback}(${json})` : json)
    .setMimeType(callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
}
