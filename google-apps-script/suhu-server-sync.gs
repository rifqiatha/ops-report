/**
 * Sinkronisasi OPS Report <-> Google Sheets.
 *
 * 1. Buka spreadsheet yang akan digunakan, lalu Extensions > Apps Script.
 * 2. Ganti seluruh isi Code.gs dengan file ini.
 * 3. Ubah SHARED_TOKEN menjadi kata sandi panjang milik Anda.
 * 4. Deploy > New deployment > Web app; Execute as: Me;
 *    Who has access: Anyone with the link. Salin URL yang berakhiran /exec.
 * 5. Masukkan URL dan token tersebut pada menu "Sinkronisasi Google Sheets"
 *    di OPS Report.
 */
const SHEET_NAME = 'Suhu Server';
const SHARED_TOKEN = 'GANTI_DENGAN_TOKEN_RAHASIA_YANG_PANJANG';
const HEADERS = ['Tanggal','Ruang','Jam','Suhu','Kelembaban','Status','Paraf'];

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

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  if (sheet.getRange(1,1,1,HEADERS.length).getValues()[0].join('|') !== HEADERS.join('|')) {
    sheet.getRange(1,1,1,HEADERS.length).setValues([HEADERS]);
  }
  sheet.setFrozenRows(1);
  return sheet;
}

function readRows_() {
  const sheet = sheet_();
  if (sheet.getLastRow() < 2) return [];
  return sheet.getRange(2,1,sheet.getLastRow()-1,HEADERS.length).getValues()
    .filter(row => row[0] && row[1])
    .map(row => ({date:formatDate_(row[0]), room:String(row[1]), time:String(row[2]||''), temperature:String(row[3]||''), humidity:String(row[4]||''), status:String(row[5]||'Normal'), paraf:String(row[6]||'')}));
}

function upsertRows_(rows) {
  const sheet = sheet_();
  const current = readRows_();
  const index = new Map(current.map((row, i) => [`${row.date}|${row.room}`, i + 2]));
  let written = 0;
  rows.forEach(row => {
    if (!row || !row.date || !row.room) return;
    const values = [[String(row.date),String(row.room),String(row.time||''),String(row.temperature||''),String(row.humidity||''),String(row.status||'Normal'),String(row.paraf||'')]];
    const found = index.get(`${row.date}|${row.room}`);
    if (found) sheet.getRange(found,1,1,HEADERS.length).setValues(values);
    else sheet.getRange(sheet.getLastRow()+1,1,1,HEADERS.length).setValues(values);
    written++;
  });
  sheet.autoResizeColumns(1, HEADERS.length);
  return {written};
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
