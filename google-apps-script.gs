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
 * Sheet yang dibuat otomatis:
 * - "Siswa"     : Email | Nama | Kelas | Absen | Progress | TerakhirUpdate | Password | GuruEmail | KelasId | AktivitasTerakhir | Token
 * - "Guru"      : Email | Nama | Password | Token | Dibuat | TerakhirLogin
 * - "Kelas"     : Id | Nama | Deskripsi | GuruEmail | Dibuat
 * - "Aktivitas" : Waktu | Email | Nama | GuruEmail | KelasId | Aksi | Detail
 */

var SHEET_SISWA = "Siswa";
var SISWA_HEADERS = ["Email", "Nama", "Kelas", "Absen", "Progress", "TerakhirUpdate", "Password", "GuruEmail", "KelasId", "AktivitasTerakhir", "Token"];

var SHEET_GURU = "Guru";
var GURU_HEADERS = ["Email", "Nama", "Password", "Token", "Dibuat", "TerakhirLogin"];

var SHEET_KELAS = "Kelas";
var KELAS_HEADERS = ["Id", "Nama", "Deskripsi", "GuruEmail", "Dibuat"];

var SHEET_AKTIVITAS = "Aktivitas";
var AKTIVITAS_HEADERS = ["Waktu", "Email", "Nama", "GuruEmail", "KelasId", "Aksi", "Detail"];

var PASSWORD_SALT = "modul-scratch::";
var MAX_AKTIVITAS = 5000;
var PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

function getSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    return sheet;
  }
  var current = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  var mismatch = false;
  for (var i = 0; i < headers.length; i++) {
    if (String(current[i] || "") !== headers[i]) { mismatch = true; break; }
  }
  if (mismatch) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normEmail_(v) {
  return String(v || "").trim().toLowerCase();
}

function hash_(password) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, PASSWORD_SALT + String(password || ""));
  var out = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    out += (b < 16 ? "0" : "") + b.toString(16);
  }
  return out;
}

function newToken_() {
  return Utilities.getUuid().replace(/-/g, "");
}

function findRowByValue_(sheet, col, value) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  var target = String(value || "").trim().toLowerCase();
  if (!target) return -1;
  var values = sheet.getRange(2, col, lastRow - 1, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || "").trim().toLowerCase() === target) return i + 2;
  }
  return -1;
}

function readRow_(sheet, row, width) {
  return sheet.getRange(row, 1, 1, width).getValues()[0];
}

function parseProgress_(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function studentPublic_(data) {
  return {
    email: String(data[0] || ""),
    nama: String(data[1] || ""),
    kelas: String(data[2] || ""),
    absen: String(data[3] || ""),
    guruEmail: String(data[7] || ""),
    kelasId: String(data[8] || "")
  };
}

function logActivity_(email, nama, guruEmail, kelasId, aksi, detail) {
  var sheet = getSheet_(SHEET_AKTIVITAS, AKTIVITAS_HEADERS);
  sheet.appendRow([new Date(), email || "", nama || "", guruEmail || "", kelasId || "", aksi || "", detail || ""]);
  var last = sheet.getLastRow();
  if (last > MAX_AKTIVITAS + 1) {
    sheet.deleteRows(2, last - MAX_AKTIVITAS - 1);
  }
}

function doGet() {
  return json_({ ok: true, message: "Modul Scratch Level 1 API aktif." });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action;
    switch (action) {
      case "get": return studentGet_(body);
      case "register": return studentRegister_(body);
      case "studentResume": return studentResume_(body);
      case "save": return studentSave_(body);
      case "log": return studentLog_(body);
      case "teacherRegister": return teacherRegister_(body);
      case "teacherLogin": return teacherLogin_(body);
      case "teacherResume": return teacherResume_(body);
      case "listClasses": return listClasses_(body);
      case "createClass": return createClass_(body);
      case "listStudents": return listStudents_(body);
      case "createStudent": return createStudent_(body);
      case "resetStudentPassword": return resetStudentPassword_(body);
      case "deleteStudent": return deleteStudent_(body);
      case "getStudentDetail": return getStudentDetail_(body);
      case "listActivities": return listActivities_(body);
      default: return json_({ ok: false, message: "Aksi tidak dikenal." });
    }
  } catch (err) {
    return json_({ ok: false, message: "Kesalahan server: " + err.message });
  }
}

/* =========================================================
   MURID
   ========================================================= */

function studentGet_(body) {
  var email = normEmail_(body.email);
  if (!email) return json_({ ok: false, message: "Email atau username wajib diisi." });
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var row = findRowByValue_(sheet, 1, email);
  if (row === -1) return json_({ found: false });
  var data = readRow_(sheet, row, SISWA_HEADERS.length);
  var stored = String(data[6] || "");
  if (stored && hash_(body.password || "") !== stored) {
    return json_({ ok: false, message: "Password salah." });
  }
  var token = newToken_();
  sheet.getRange(row, 11).setValue(token);
  sheet.getRange(row, 10).setValue("Login");
  logActivity_(data[0], data[1], data[7], data[8], "Login", "Masuk ke aplikasi");
  return json_({
    found: true,
    ok: true,
    token: token,
    student: studentPublic_(data),
    progress: parseProgress_(data[4])
  });
}

function studentRegister_(body) {
  var email = normEmail_(body.email);
  var nama = String(body.nama || "").trim();
  var kelas = String(body.kelas || "").trim();
  var absen = String(body.absen || "").trim();
  if (!email || !nama || !kelas || !absen) {
    return json_({ ok: false, message: "Email, nama, kelas, dan absen wajib diisi." });
  }
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  if (findRowByValue_(sheet, 1, email) !== -1) {
    return json_({ ok: false, message: "Email sudah terdaftar. Silakan gunakan menu Login." });
  }
  var token = newToken_();
  sheet.appendRow([email, nama, kelas, absen, "", new Date(), "", "", "", "", token]);
  logActivity_(email, nama, "", "", "Daftar", "Mendaftar akun mandiri");
  return json_({
    ok: true,
    token: token,
    student: { email: email, nama: nama, kelas: kelas, absen: absen, guruEmail: "", kelasId: "" },
    progress: null
  });
}

function studentResume_(body) {
  var token = String(body.token || "");
  if (!token) return json_({ ok: false, message: "Sesi tidak valid." });
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var row = findRowByValue_(sheet, 11, token);
  if (row === -1) return json_({ ok: false, message: "Sesi tidak valid." });
  var data = readRow_(sheet, row, SISWA_HEADERS.length);
  return json_({ ok: true, student: studentPublic_(data), progress: parseProgress_(data[4]) });
}

function studentSave_(body) {
  var token = String(body.token || "");
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var row = findRowByValue_(sheet, 11, token);
  if (row === -1) return json_({ ok: false, message: "Sesi tidak valid. Silakan login ulang." });
  sheet.getRange(row, 5).setValue(JSON.stringify(body.progress || {}));
  sheet.getRange(row, 6).setValue(new Date());
  return json_({ ok: true });
}

function studentLog_(body) {
  var token = String(body.token || "");
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var row = findRowByValue_(sheet, 11, token);
  if (row === -1) return json_({ ok: false, message: "Sesi tidak valid." });
  var data = readRow_(sheet, row, SISWA_HEADERS.length);
  logActivity_(data[0], data[1], data[7], data[8], body.aksi, body.detail);
  sheet.getRange(row, 10).setValue(String(body.aksi || ""));
  return json_({ ok: true });
}

/* =========================================================
   GURU
   ========================================================= */

function teacherRegister_(body) {
  var email = normEmail_(body.email);
  var nama = String(body.nama || "").trim();
  var password = String(body.password || "");
  if (!email || !nama || !password) {
    return json_({ ok: false, message: "Email, nama, dan password wajib diisi." });
  }
  if (password.length < 6) {
    return json_({ ok: false, message: "Password minimal 6 karakter." });
  }
  var sheet = getSheet_(SHEET_GURU, GURU_HEADERS);
  if (findRowByValue_(sheet, 1, email) !== -1) {
    return json_({ ok: false, message: "Email guru sudah terdaftar. Silakan login." });
  }
  var token = newToken_();
  sheet.appendRow([email, nama, hash_(password), token, new Date(), new Date()]);
  return json_({ ok: true, token: token, teacher: { email: email, nama: nama } });
}

function teacherLogin_(body) {
  var email = normEmail_(body.email);
  var password = String(body.password || "");
  if (!email || !password) return json_({ ok: false, message: "Email dan password wajib diisi." });
  var sheet = getSheet_(SHEET_GURU, GURU_HEADERS);
  var row = findRowByValue_(sheet, 1, email);
  if (row === -1) return json_({ ok: false, message: "Email guru belum terdaftar." });
  var data = readRow_(sheet, row, GURU_HEADERS.length);
  if (hash_(password) !== String(data[2] || "")) {
    return json_({ ok: false, message: "Password salah." });
  }
  var token = newToken_();
  sheet.getRange(row, 4).setValue(token);
  sheet.getRange(row, 6).setValue(new Date());
  return json_({ ok: true, token: token, teacher: { email: String(data[0]), nama: String(data[1]) } });
}

function teacherResume_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  return json_({ ok: true, teacher: { email: t.email, nama: t.nama } });
}

function authTeacher_(body) {
  var token = String(body.token || "");
  if (!token) return null;
  var sheet = getSheet_(SHEET_GURU, GURU_HEADERS);
  var row = findRowByValue_(sheet, 4, token);
  if (row === -1) return null;
  var data = readRow_(sheet, row, GURU_HEADERS.length);
  return { sheet: sheet, row: row, email: normEmail_(data[0]), nama: String(data[1] || "") };
}

function listClasses_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  var kelasSheet = getSheet_(SHEET_KELAS, KELAS_HEADERS);
  var rows = kelasSheet.getLastRow() > 1
    ? kelasSheet.getRange(2, 1, kelasSheet.getLastRow() - 1, KELAS_HEADERS.length).getValues()
    : [];
  var siswaSheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var siswaRows = siswaSheet.getLastRow() > 1
    ? siswaSheet.getRange(2, 1, siswaSheet.getLastRow() - 1, SISWA_HEADERS.length).getValues()
    : [];
  var counts = {};
  siswaRows.forEach(function (r) {
    if (normEmail_(r[7]) === t.email) {
      var kid = String(r[8] || "");
      counts[kid] = (counts[kid] || 0) + 1;
    }
  });
  var classes = [];
  rows.forEach(function (r) {
    if (normEmail_(r[3]) !== t.email) return;
    var id = String(r[0] || "");
    classes.push({
      id: id,
      nama: String(r[1] || ""),
      deskripsi: String(r[2] || ""),
      dibuat: r[4] || "",
      jumlahMurid: counts[id] || 0
    });
  });
  return json_({ ok: true, classes: classes });
}

function createClass_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  var nama = String(body.nama || "").trim();
  var deskripsi = String(body.deskripsi || "").trim();
  if (!nama) return json_({ ok: false, message: "Nama kelas wajib diisi." });
  var sheet = getSheet_(SHEET_KELAS, KELAS_HEADERS);
  var id = "K" + newToken_().slice(0, 8);
  sheet.appendRow([id, nama, deskripsi, t.email, new Date()]);
  return json_({ ok: true, kelas: { id: id, nama: nama, deskripsi: deskripsi, jumlahMurid: 0 } });
}

function findClass_(guruEmail, kelasId) {
  var sheet = getSheet_(SHEET_KELAS, KELAS_HEADERS);
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var rows = sheet.getRange(2, 1, last - 1, KELAS_HEADERS.length).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(kelasId) && normEmail_(rows[i][3]) === guruEmail) {
      return { id: String(rows[i][0]), nama: String(rows[i][1] || ""), deskripsi: String(rows[i][2] || "") };
    }
  }
  return null;
}

function generateUsername_(sheet, nama) {
  var base = String(nama || "murid").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!base) base = "murid";
  base = base.slice(0, 12);
  var candidate = base;
  var n = 1;
  while (findRowByValue_(sheet, 1, candidate) !== -1) {
    n++;
    candidate = base + n;
  }
  return candidate;
}

function generatePassword_() {
  var out = "";
  for (var i = 0; i < 6; i++) {
    out += PASSWORD_CHARS.charAt(Math.floor(Math.random() * PASSWORD_CHARS.length));
  }
  return out;
}

function createStudent_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  var kelasId = String(body.kelasId || "");
  var nama = String(body.nama || "").trim();
  var absen = String(body.absen || "").trim();
  if (!kelasId || !nama) return json_({ ok: false, message: "Kelas dan nama murid wajib diisi." });
  var kelas = findClass_(t.email, kelasId);
  if (!kelas) return json_({ ok: false, message: "Kelas tidak ditemukan." });

  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var username = String(body.username || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  if (!username) username = generateUsername_(sheet, nama);
  if (findRowByValue_(sheet, 1, username) !== -1) {
    return json_({ ok: false, message: "Username \"" + username + "\" sudah dipakai. Gunakan username lain." });
  }
  var password = String(body.password || "").trim();
  if (!password) password = generatePassword_();
  if (password.length < 4) return json_({ ok: false, message: "Password minimal 4 karakter." });

  sheet.appendRow([username, nama, kelas.nama, absen, "", new Date(), hash_(password), t.email, kelasId, "", ""]);
  logActivity_(username, nama, t.email, kelasId, "Akun dibuat", "Akun murid dibuat oleh guru " + t.nama);
  return json_({
    ok: true,
    student: { email: username, nama: nama, kelas: kelas.nama, absen: absen, password: password, kelasId: kelasId }
  });
}

function listStudents_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  var kelasId = String(body.kelasId || "");
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var last = sheet.getLastRow();
  var rows = last > 1 ? sheet.getRange(2, 1, last - 1, SISWA_HEADERS.length).getValues() : [];
  var students = [];
  rows.forEach(function (r) {
    if (normEmail_(r[7]) !== t.email) return;
    if (kelasId && String(r[8] || "") !== kelasId) return;
    students.push({
      email: String(r[0] || ""),
      nama: String(r[1] || ""),
      kelas: String(r[2] || ""),
      absen: String(r[3] || ""),
      progress: parseProgress_(r[4]),
      terakhirUpdate: r[5] || "",
      kelasId: String(r[8] || ""),
      aktivitasTerakhir: r[9] || ""
    });
  });
  return json_({ ok: true, students: students });
}

function resetStudentPassword_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  var email = normEmail_(body.email);
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var row = findRowByValue_(sheet, 1, email);
  if (row === -1) return json_({ ok: false, message: "Murid tidak ditemukan." });
  var data = readRow_(sheet, row, SISWA_HEADERS.length);
  if (normEmail_(data[7]) !== t.email) return json_({ ok: false, message: "Murid ini bukan milik Anda." });
  var password = generatePassword_();
  sheet.getRange(row, 7).setValue(hash_(password));
  sheet.getRange(row, 11).setValue("");
  logActivity_(data[0], data[1], t.email, data[8], "Password direset", "Password direset oleh guru");
  return json_({ ok: true, password: password, nama: String(data[1] || ""), kelas: String(data[2] || "") });
}

function deleteStudent_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  var email = normEmail_(body.email);
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var row = findRowByValue_(sheet, 1, email);
  if (row === -1) return json_({ ok: false, message: "Murid tidak ditemukan." });
  var data = readRow_(sheet, row, SISWA_HEADERS.length);
  if (normEmail_(data[7]) !== t.email) return json_({ ok: false, message: "Murid ini bukan milik Anda." });
  sheet.deleteRow(row);
  logActivity_(data[0], data[1], t.email, data[8], "Akun dihapus", "Akun murid dihapus oleh guru");
  return json_({ ok: true });
}

function getStudentDetail_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  var email = normEmail_(body.email);
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var row = findRowByValue_(sheet, 1, email);
  if (row === -1) return json_({ ok: false, message: "Murid tidak ditemukan." });
  var data = readRow_(sheet, row, SISWA_HEADERS.length);
  if (normEmail_(data[7]) !== t.email) return json_({ ok: false, message: "Murid ini bukan milik Anda." });
  return json_({
    ok: true,
    student: studentPublic_(data),
    progress: parseProgress_(data[4]),
    activities: readActivities_(t.email, String(data[8] || ""), String(data[0] || ""), 50)
  });
}

function getKelasNames_(guruEmail) {
  var sheet = getSheet_(SHEET_KELAS, KELAS_HEADERS);
  var last = sheet.getLastRow();
  var map = {};
  if (last < 2) return map;
  var rows = sheet.getRange(2, 1, last - 1, KELAS_HEADERS.length).getValues();
  rows.forEach(function (r) {
    if (normEmail_(r[3]) === guruEmail) map[String(r[0])] = String(r[1] || "");
  });
  return map;
}

function readActivities_(guruEmail, kelasId, email, limit) {
  var sheet = getSheet_(SHEET_AKTIVITAS, AKTIVITAS_HEADERS);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var rows = sheet.getRange(2, 1, last - 1, AKTIVITAS_HEADERS.length).getValues();
  var kelasNames = getKelasNames_(guruEmail);
  var out = [];
  for (var i = rows.length - 1; i >= 0 && out.length < limit; i--) {
    var r = rows[i];
    if (normEmail_(r[3]) !== guruEmail) continue;
    if (kelasId && String(r[4] || "") !== kelasId) continue;
    if (email && normEmail_(r[1]) !== email) continue;
    out.push({
      waktu: r[0] || "",
      email: String(r[1] || ""),
      nama: String(r[2] || ""),
      kelasId: String(r[4] || ""),
      kelas: kelasNames[String(r[4] || "")] || "",
      aksi: String(r[5] || ""),
      detail: String(r[6] || "")
    });
  }
  return out;
}

function listActivities_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  var limit = Number(body.limit) || 200;
  if (limit > 500) limit = 500;
  var activities = readActivities_(t.email, String(body.kelasId || ""), normEmail_(body.email), limit);
  return json_({ ok: true, activities: activities });
}
