/**
 * Backend Google Sheets untuk Modul Scratch Level 1.
 *
 * Cara pakai singkat (detail di INSTRUCTIONS.md):
 * 1. Buat Google Spreadsheet baru, beri nama bebas.
 * 2. Menu Extensions > Apps Script, tempel seluruh isi file ini ke Code.gs.
 * 3. Deploy > New deployment > Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Salin URL Web App (berakhiran /exec) ke konstanta SHEETS_API_URL di index.html.
 *
 * Sheet "Siswa" dibuat otomatis dengan kolom:
 * Email | Nama | Kelas | Absen | Progress | TerakhirUpdate
 */

var SHEET_NAME = "Siswa";
var HEADERS = ["Email", "Nama", "Kelas", "Absen", "Progress", "TerakhirUpdate"];

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function findRow_(sheet, email) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  var emails = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < emails.length; i++) {
    if (String(emails[i][0]).trim().toLowerCase() === email) return i + 2;
  }
  return -1;
}

function parseProgress_(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function doGet() {
  return json_({ ok: true, message: "Modul Scratch Level 1 API aktif." });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action;
    var email = String(body.email || "").trim().toLowerCase();
    if (!email) return json_({ ok: false, message: "Email wajib diisi." });

    var sheet = getSheet_();
    var row = findRow_(sheet, email);

    if (action === "get") {
      if (row === -1) return json_({ found: false });
      var data = sheet.getRange(row, 1, 1, HEADERS.length).getValues()[0];
      return json_({
        found: true,
        student: {
          email: data[0],
          nama: data[1],
          kelas: data[2],
          absen: data[3]
        },
        progress: parseProgress_(data[4])
      });
    }

    if (action === "register") {
      if (row !== -1) {
        return json_({ ok: false, message: "Email sudah terdaftar. Silakan gunakan menu Login." });
      }
      var nama = String(body.nama || "").trim();
      var kelas = String(body.kelas || "").trim();
      var absen = String(body.absen || "").trim();
      if (!nama || !kelas || !absen) {
        return json_({ ok: false, message: "Email, nama, kelas, dan absen wajib diisi." });
      }
      sheet.appendRow([email, nama, kelas, absen, "", new Date()]);
      return json_({
        ok: true,
        student: { email: email, nama: nama, kelas: kelas, absen: absen },
        progress: null
      });
    }

    if (action === "save") {
      if (row === -1) {
        return json_({ ok: false, message: "Email belum terdaftar." });
      }
      sheet.getRange(row, 5).setValue(JSON.stringify(body.progress || {}));
      sheet.getRange(row, 6).setValue(new Date());
      return json_({ ok: true });
    }

    return json_({ ok: false, message: "Aksi tidak dikenal." });
  } catch (err) {
    return json_({ ok: false, message: "Kesalahan server: " + err.message });
  }
}
