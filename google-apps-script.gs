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
 * - "Siswa"     : Email | Nama | Kelas | Absen | Progress | TerakhirUpdate | Password | GuruEmail | KelasId | AktivitasTerakhir | Token | Foto | Deskripsi
 * - "Guru"      : Email | Nama | Password | Token | Dibuat | TerakhirLogin | Foto | Deskripsi
 * - "Kelas"     : Id | Nama | Deskripsi | GuruEmail | Dibuat | Kelas
 * - "Aktivitas" : Waktu | Email | Nama | GuruEmail | KelasId | Aksi | Detail
 * - "Chat"      : Waktu | Email | Nama | Role | Pesan (riwayat otomatis dihapus setelah 30 hari)
 *
 * Password disimpan sebagai hash SHA-256 bersalt (format: sha256$salt$hash).
 * Hash lama tanpa salt tetap didukung dan otomatis di-upgrade saat login berhasil.
 */

var API_VERSION = "2.2";

var SHEET_SISWA = "Siswa";
var SISWA_HEADERS = ["Email", "Nama", "Kelas", "Absen", "Progress", "TerakhirUpdate", "Password", "GuruEmail", "KelasId", "AktivitasTerakhir", "Token", "Foto", "Deskripsi"];

var SHEET_GURU = "Guru";
var GURU_HEADERS = ["Email", "Nama", "Password", "Token", "Dibuat", "TerakhirLogin", "Foto", "Deskripsi"];

var SHEET_KELAS = "Kelas";
var KELAS_HEADERS = ["Id", "Nama", "Deskripsi", "GuruEmail", "Dibuat", "Kelas"];
var CLASS_OPTIONS = ["7A", "7B", "8A", "8B", "9A", "9B", "9C", "9D", "9E", "9F", "9G", "9H", "9I", "9J", "9K"];

var SHEET_AKTIVITAS = "Aktivitas";
var AKTIVITAS_HEADERS = ["Waktu", "Email", "Nama", "GuruEmail", "KelasId", "Aksi", "Detail"];

var SHEET_CHAT = "Chat";
var CHAT_HEADERS = ["Waktu", "Email", "Nama", "Role", "Pesan"];

var PASSWORD_SALT = "modul-scratch::";
var MAX_AKTIVITAS = 5000;
var PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
var CHAT_RETENTION_DAYS = 30;
var MAX_CHAT_MESSAGES = 200;
var MAX_CHAT_LENGTH = 1000;
var MAX_FOTO_LENGTH = 45000;
var MAX_DESKRIPSI_LENGTH = 300;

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

function hashWithSalt_(password, salt) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ":" + String(password || ""));
  var out = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    out += (b < 16 ? "0" : "") + b.toString(16);
  }
  return out;
}

function hashPassword_(password) {
  var salt = Utilities.getUuid().replace(/-/g, "");
  return "sha256$" + salt + "$" + hashWithSalt_(password, salt);
}

function verifyPassword_(password, stored) {
  stored = String(stored || "");
  if (!stored) return false;
  if (stored.indexOf("sha256$") === 0) {
    var parts = stored.split("$");
    if (parts.length !== 3) return false;
    return hashWithSalt_(password, parts[1]) === parts[2];
  }
  return hash_(password) === stored;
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
    kelasId: String(data[8] || ""),
    hasPassword: !!String(data[6] || ""),
    foto: String(data[11] || ""),
    deskripsi: String(data[12] || "")
  };
}

function teacherPublic_(data) {
  return {
    email: String(data[0] || ""),
    nama: String(data[1] || ""),
    foto: String(data[6] || ""),
    deskripsi: String(data[7] || "")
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
      case "ping": return json_({ ok: true, version: API_VERSION });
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
      case "getRanking": return getRanking_(body);
      case "updateAccount": return updateAccount_(body);
      case "changePassword": return changePassword_(body);
      case "deleteAccount": return deleteAccount_(body);
      case "getChat": return getChat_(body);
      case "sendChat": return sendChat_(body);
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
  var password = String(body.password || "");
  if (stored) {
    if (!verifyPassword_(password, stored)) {
      return json_({ ok: false, message: "Password salah." });
    }
    if (stored.indexOf("sha256$") !== 0) {
      sheet.getRange(row, 7).setValue(hashPassword_(password));
    }
  } else if (password) {
    // Akun lama tanpa password: password pertama yang dipakai saat login disimpan sebagai hash.
    sheet.getRange(row, 7).setValue(hashPassword_(password));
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
  var password = String(body.password || "");
  if (!email || !nama || !kelas || !absen) {
    return json_({ ok: false, message: "Email, nama, kelas, dan absen wajib diisi." });
  }
  if (!password || password.length < 6) {
    return json_({ ok: false, message: "Password minimal 6 karakter." });
  }
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  if (findRowByValue_(sheet, 1, email) !== -1) {
    return json_({ ok: false, message: "Email sudah terdaftar. Silakan gunakan menu Login." });
  }
  var token = newToken_();
  sheet.appendRow([email, nama, kelas, absen, "", new Date(), hashPassword_(password), "", "", "", token, "", ""]);
  logActivity_(email, nama, "", "", "Daftar", "Mendaftar akun mandiri");
  return json_({
    ok: true,
    token: token,
    student: { email: email, nama: nama, kelas: kelas, absen: absen, guruEmail: "", kelasId: "", hasPassword: true, foto: "", deskripsi: "" },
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
  sheet.appendRow([email, nama, hashPassword_(password), token, new Date(), new Date(), "", ""]);
  return json_({ ok: true, token: token, teacher: { email: email, nama: nama, foto: "", deskripsi: "" } });
}

function teacherLogin_(body) {
  var email = normEmail_(body.email);
  var password = String(body.password || "");
  if (!email || !password) return json_({ ok: false, message: "Email dan password wajib diisi." });
  var sheet = getSheet_(SHEET_GURU, GURU_HEADERS);
  var row = findRowByValue_(sheet, 1, email);
  if (row === -1) return json_({ ok: false, message: "Email guru belum terdaftar." });
  var data = readRow_(sheet, row, GURU_HEADERS.length);
  var stored = String(data[2] || "");
  if (!verifyPassword_(password, stored)) {
    return json_({ ok: false, message: "Password salah." });
  }
  if (stored.indexOf("sha256$") !== 0) {
    sheet.getRange(row, 3).setValue(hashPassword_(password));
  }
  var token = newToken_();
  sheet.getRange(row, 4).setValue(token);
  sheet.getRange(row, 6).setValue(new Date());
  return json_({ ok: true, token: token, teacher: teacherPublic_(data) });
}

function teacherResume_(body) {
  var t = authTeacher_(body);
  if (!t) return json_({ ok: false, message: "Sesi guru tidak valid." });
  return json_({ ok: true, teacher: teacherPublic_(t.data) });
}

function authTeacher_(body) {
  var token = String(body.token || "");
  if (!token) return null;
  var sheet = getSheet_(SHEET_GURU, GURU_HEADERS);
  var row = findRowByValue_(sheet, 4, token);
  if (row === -1) return null;
  var data = readRow_(sheet, row, GURU_HEADERS.length);
  return { role: "teacher", sheet: sheet, row: row, data: data, email: normEmail_(data[0]), nama: String(data[1] || "") };
}

function authStudent_(body) {
  var token = String(body.token || "");
  if (!token) return null;
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var row = findRowByValue_(sheet, 11, token);
  if (row === -1) return null;
  var data = readRow_(sheet, row, SISWA_HEADERS.length);
  return {
    role: "student",
    sheet: sheet,
    row: row,
    data: data,
    email: String(data[0] || ""),
    nama: String(data[1] || ""),
    kelas: String(data[2] || ""),
    absen: String(data[3] || ""),
    guruEmail: String(data[7] || ""),
    kelasId: String(data[8] || "")
  };
}

function authByRole_(body) {
  var role = String(body.role || "").toLowerCase();
  if (role === "teacher") return authTeacher_(body);
  if (role === "student") return authStudent_(body);
  return authTeacher_(body) || authStudent_(body);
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
      kelas: String(r[5] || ""),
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
  var kelas = String(body.kelas || "").trim().toUpperCase();
  if (!nama) return json_({ ok: false, message: "Nama kelas wajib diisi." });
  if (!kelas) return json_({ ok: false, message: "Kelas wajib dipilih." });
  if (CLASS_OPTIONS.indexOf(kelas) === -1) return json_({ ok: false, message: "Kelas tidak valid." });
  var sheet = getSheet_(SHEET_KELAS, KELAS_HEADERS);
  var id = "K" + newToken_().slice(0, 8);
  sheet.appendRow([id, nama, deskripsi, t.email, new Date(), kelas]);
  return json_({ ok: true, kelas: { id: id, nama: nama, deskripsi: deskripsi, kelas: kelas, jumlahMurid: 0 } });
}

function findClass_(guruEmail, kelasId) {
  var sheet = getSheet_(SHEET_KELAS, KELAS_HEADERS);
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var rows = sheet.getRange(2, 1, last - 1, KELAS_HEADERS.length).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(kelasId) && normEmail_(rows[i][3]) === guruEmail) {
      return { id: String(rows[i][0]), nama: String(rows[i][1] || ""), deskripsi: String(rows[i][2] || ""), kelas: String(rows[i][5] || "") };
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

  var kelasLabel = kelas.kelas || kelas.nama;
  sheet.appendRow([username, nama, kelasLabel, absen, "", new Date(), hashPassword_(password), t.email, kelasId, "", "", "", ""]);
  logActivity_(username, nama, t.email, kelasId, "Akun dibuat", "Akun murid dibuat oleh guru " + t.nama);
  return json_({
    ok: true,
    student: { email: username, nama: nama, kelas: kelasLabel, absen: absen, password: password, kelasId: kelasId }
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
      aktivitasTerakhir: r[9] || "",
      foto: String(r[11] || ""),
      deskripsi: String(r[12] || "")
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
  sheet.getRange(row, 7).setValue(hashPassword_(password));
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

/* =========================================================
   RANKING & PENGATURAN AKUN
   ========================================================= */

function progressScore_(raw) {
  var p = parseProgress_(raw);
  if (!p || !p.progress || typeof p.progress !== "object") {
    return { done: 0, total: 0, pct: 0 };
  }
  var done = 0;
  var total = 0;
  Object.keys(p.progress).forEach(function (key) {
    var mp = p.progress[key];
    if (!mp) return;
    ["exercises", "checklist", "practice"].forEach(function (kind) {
      var arr = mp[kind];
      if (Array.isArray(arr)) {
        total += arr.length;
        done += arr.filter(Boolean).length;
      }
    });
    if (Array.isArray(mp.literacy)) {
      total += mp.literacy.length;
      done += mp.literacy.filter(function (v) { return v !== null && v !== undefined; }).length;
    }
  });
  return { done: done, total: total, pct: total ? Math.round((done / total) * 100) : 0 };
}

function rubricScore_(raw) {
  var p = parseProgress_(raw);
  if (!p || !p.rubric || typeof p.rubric !== "object") return 0;
  var total = 0;
  Object.keys(p.rubric).forEach(function (key) {
    var v = Number(p.rubric[key]);
    if (v >= 1 && v <= 4) total += v;
  });
  return total;
}

function getRanking_(body) {
  var auth = authByRole_(body);
  if (!auth) return json_({ ok: false, message: "Sesi tidak valid. Silakan login ulang." });
  var sheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var last = sheet.getLastRow();
  var rows = last > 1 ? sheet.getRange(2, 1, last - 1, SISWA_HEADERS.length).getValues() : [];
  var isTeacher = auth.role === "teacher";
  var list = [];
  var maxTotal = 0;
  rows.forEach(function (r) {
    if (isTeacher && normEmail_(r[7]) !== auth.email) return;
    var score = progressScore_(r[4]);
    if (score.total > maxTotal) maxTotal = score.total;
    list.push({
      email: String(r[0] || ""),
      nama: String(r[1] || ""),
      role: "Siswa",
      kelas: String(r[2] || ""),
      absen: String(r[3] || ""),
      done: score.done,
      total: score.total,
      rubric: rubricScore_(r[4]),
      terakhirUpdate: r[5] || "",
      foto: String(r[11] || ""),
      deskripsi: String(r[12] || ""),
      isMe: !isTeacher && normEmail_(r[0]) === normEmail_(auth.email)
    });
  });
  list.forEach(function (item) {
    item.pct = maxTotal ? Math.round((item.done / maxTotal) * 100) : 0;
  });
  list.sort(function (a, b) {
    if (b.pct !== a.pct) return b.pct - a.pct;
    if (b.done !== a.done) return b.done - a.done;
    if (b.rubric !== a.rubric) return b.rubric - a.rubric;
    return a.nama.localeCompare(b.nama, "id");
  });

  var guruSheet = getSheet_(SHEET_GURU, GURU_HEADERS);
  var guruLast = guruSheet.getLastRow();
  var guruRows = guruLast > 1 ? guruSheet.getRange(2, 1, guruLast - 1, GURU_HEADERS.length).getValues() : [];
  var teachers = [];
  guruRows.forEach(function (r) {
    var email = String(r[0] || "");
    if (!email) return;
    teachers.push({
      email: email,
      nama: String(r[1] || ""),
      role: "Guru",
      kelas: "",
      absen: "",
      done: 0,
      total: maxTotal,
      rubric: 0,
      pct: 0,
      terakhirUpdate: r[5] || "",
      foto: String(r[6] || ""),
      deskripsi: String(r[7] || ""),
      isMe: isTeacher && normEmail_(email) === normEmail_(auth.email)
    });
  });
  teachers.sort(function (a, b) { return a.nama.localeCompare(b.nama, "id"); });

  var ranking = list.concat(teachers).map(function (item, i) {
    return {
      rank: i + 1,
      nama: item.nama,
      email: item.email,
      role: item.role,
      kelas: item.kelas,
      absen: item.absen,
      pct: item.pct,
      done: item.done,
      total: maxTotal,
      rubric: item.rubric,
      terakhirUpdate: item.terakhirUpdate,
      foto: item.foto,
      deskripsi: item.deskripsi,
      isMe: item.isMe
    };
  });
  var myRank = null;
  if (!isTeacher) {
    for (var i = 0; i < ranking.length; i++) {
      if (ranking[i].isMe) { myRank = ranking[i].rank; break; }
    }
  }
  return json_({ ok: true, role: auth.role, ranking: ranking, myRank: myRank });
}

function cleanProfileFields_(body) {
  var foto = String(body.foto || "").trim();
  var deskripsi = String(body.deskripsi || "").trim();
  if (foto.length > MAX_FOTO_LENGTH) {
    return { error: "Gambar profil terlalu besar. Gunakan gambar di bawah 30 KB atau tempel URL gambar." };
  }
  if (foto && !/^(https?:\/\/|data:image\/)/i.test(foto)) {
    return { error: "Gambar profil harus berupa URL http(s) atau data gambar." };
  }
  if (deskripsi.length > MAX_DESKRIPSI_LENGTH) {
    return { error: "Deskripsi profil maksimal " + MAX_DESKRIPSI_LENGTH + " karakter." };
  }
  return { foto: foto, deskripsi: deskripsi };
}

function updateAccount_(body) {
  var auth = authByRole_(body);
  if (!auth) return json_({ ok: false, message: "Sesi tidak valid. Silakan login ulang." });
  var nama = String(body.nama || "").trim();
  if (!nama) return json_({ ok: false, message: "Nama wajib diisi." });
  var profile = cleanProfileFields_(body);
  if (profile.error) return json_({ ok: false, message: profile.error });

  if (auth.role === "teacher") {
    auth.sheet.getRange(auth.row, 2).setValue(nama);
    auth.sheet.getRange(auth.row, 7).setValue(profile.foto);
    auth.sheet.getRange(auth.row, 8).setValue(profile.deskripsi);
    var teacherData = readRow_(auth.sheet, auth.row, GURU_HEADERS.length);
    return json_({ ok: true, teacher: teacherPublic_(teacherData) });
  }

  var kelas = String(body.kelas || "").trim();
  var absen = String(body.absen || "").trim();
  if (!kelas || !absen) {
    return json_({ ok: false, message: "Nama, kelas, dan absen wajib diisi." });
  }
  auth.sheet.getRange(auth.row, 2).setValue(nama);
  auth.sheet.getRange(auth.row, 3).setValue(kelas);
  auth.sheet.getRange(auth.row, 4).setValue(absen);
  auth.sheet.getRange(auth.row, 12).setValue(profile.foto);
  auth.sheet.getRange(auth.row, 13).setValue(profile.deskripsi);
  var data = readRow_(auth.sheet, auth.row, SISWA_HEADERS.length);
  return json_({ ok: true, student: studentPublic_(data) });
}

function changePassword_(body) {
  var auth = authByRole_(body);
  if (!auth) return json_({ ok: false, message: "Sesi tidak valid. Silakan login ulang." });
  var currentPassword = String(body.currentPassword || "");
  var newPassword = String(body.newPassword || "");
  if (!newPassword || newPassword.length < 6) {
    return json_({ ok: false, message: "Password baru minimal 6 karakter." });
  }
  var passwordCol = auth.role === "teacher" ? 3 : 7;
  var stored = String(readRow_(auth.sheet, auth.row, auth.role === "teacher" ? GURU_HEADERS.length : SISWA_HEADERS.length)[passwordCol - 1] || "");
  if (stored && !verifyPassword_(currentPassword, stored)) {
    return json_({ ok: false, message: "Password saat ini salah." });
  }
  auth.sheet.getRange(auth.row, passwordCol).setValue(hashPassword_(newPassword));
  if (auth.role === "student") {
    logActivity_(auth.email, auth.nama, auth.guruEmail, auth.kelasId, "Password diubah", "Password akun diubah sendiri");
  }
  return json_({ ok: true, message: "Password berhasil diubah." });
}

function deleteAccount_(body) {
  var auth = authByRole_(body);
  if (!auth) return json_({ ok: false, message: "Sesi tidak valid. Silakan login ulang." });
  var email = normEmail_(body.email);
  if (!email) return json_({ ok: false, message: "Ketik email akun untuk konfirmasi." });
  if (email !== normEmail_(auth.email)) {
    return json_({ ok: false, message: "Email tidak sesuai dengan akun yang sedang login." });
  }
  if (auth.role === "student") {
    logActivity_(auth.email, auth.nama, auth.guruEmail, auth.kelasId, "Akun dihapus", "Akun murid dihapus sendiri");
  }
  auth.sheet.deleteRow(auth.row);
  return json_({ ok: true, message: "Akun berhasil dihapus." });
}

/* =========================================================
   PUBLIC CHAT
   ========================================================= */

function introDone_(raw) {
  var p = parseProgress_(raw);
  if (!p || !p.progress || typeof p.progress !== "object") return false;
  var intro = p.progress.intro;
  if (!intro) return false;
  var exercises = Array.isArray(intro.exercises) ? intro.exercises : [];
  var checklist = Array.isArray(intro.checklist) ? intro.checklist : [];
  if (!exercises.length || !checklist.length) return false;
  return exercises.every(Boolean) && checklist.every(Boolean);
}

function chatLocked_(auth) {
  if (auth.role !== "student") return false;
  return !introDone_(auth.data[4]);
}

function pruneChat_(sheet) {
  var last = sheet.getLastRow();
  if (last < 2) return;
  var cutoff = new Date().getTime() - CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  var rows = sheet.getRange(2, 1, last - 1, 1).getValues();
  var toDelete = [];
  for (var i = 0; i < rows.length; i++) {
    var t = rows[i][0];
    var ms = t instanceof Date ? t.getTime() : new Date(t).getTime();
    if (!isNaN(ms) && ms < cutoff) toDelete.push(i + 2);
  }
  for (var j = toDelete.length - 1; j >= 0; j--) {
    sheet.deleteRow(toDelete[j]);
  }
}

function chatProfileMap_() {
  var map = {};
  var siswaSheet = getSheet_(SHEET_SISWA, SISWA_HEADERS);
  var siswaLast = siswaSheet.getLastRow();
  if (siswaLast > 1) {
    var siswaRows = siswaSheet.getRange(2, 1, siswaLast - 1, SISWA_HEADERS.length).getValues();
    siswaRows.forEach(function (r) {
      map[normEmail_(r[0])] = {
        nama: String(r[1] || ""),
        role: "Siswa",
        foto: String(r[11] || ""),
        deskripsi: String(r[12] || "")
      };
    });
  }
  var guruSheet = getSheet_(SHEET_GURU, GURU_HEADERS);
  var guruLast = guruSheet.getLastRow();
  if (guruLast > 1) {
    var guruRows = guruSheet.getRange(2, 1, guruLast - 1, GURU_HEADERS.length).getValues();
    guruRows.forEach(function (r) {
      map[normEmail_(r[0])] = {
        nama: String(r[1] || ""),
        role: "Guru",
        foto: String(r[6] || ""),
        deskripsi: String(r[7] || "")
      };
    });
  }
  return map;
}

function getChat_(body) {
  var auth = authByRole_(body);
  if (!auth) return json_({ ok: false, message: "Sesi tidak valid. Silakan login ulang." });
  var sheet = getSheet_(SHEET_CHAT, CHAT_HEADERS);
  pruneChat_(sheet);
  var last = sheet.getLastRow();
  var rows = last > 1 ? sheet.getRange(2, 1, last - 1, CHAT_HEADERS.length).getValues() : [];
  var profiles = chatProfileMap_();
  var start = Math.max(0, rows.length - MAX_CHAT_MESSAGES);
  var messages = [];
  for (var i = start; i < rows.length; i++) {
    var r = rows[i];
    var email = normEmail_(r[1]);
    var profile = profiles[email];
    var deleted = !profile;
    messages.push({
      waktu: r[0] || "",
      email: email,
      nama: deleted ? "Deleted Account" : (profile.nama || String(r[2] || "")),
      role: deleted ? String(r[3] || "") : profile.role,
      foto: deleted ? "" : profile.foto,
      deskripsi: deleted ? "" : profile.deskripsi,
      pesan: String(r[4] || ""),
      deleted: deleted,
      isMe: email === normEmail_(auth.email)
    });
  }
  return json_({
    ok: true,
    locked: chatLocked_(auth),
    retentionDays: CHAT_RETENTION_DAYS,
    messages: messages
  });
}

function sendChat_(body) {
  var auth = authByRole_(body);
  if (!auth) return json_({ ok: false, message: "Sesi tidak valid. Silakan login ulang." });
  if (chatLocked_(auth)) {
    return json_({
      ok: false,
      locked: true,
      message: "Public chat terkunci. Selesaikan materi Intro terlebih dahulu untuk bisa ikut chat."
    });
  }
  var pesan = String(body.pesan || "").trim();
  if (!pesan) return json_({ ok: false, message: "Pesan tidak boleh kosong." });
  if (pesan.length > MAX_CHAT_LENGTH) {
    return json_({ ok: false, message: "Pesan maksimal " + MAX_CHAT_LENGTH + " karakter." });
  }
  var sheet = getSheet_(SHEET_CHAT, CHAT_HEADERS);
  pruneChat_(sheet);
  var roleLabel = auth.role === "teacher" ? "Guru" : "Siswa";
  sheet.appendRow([new Date(), auth.email, auth.nama, roleLabel, pesan]);
  var profile = auth.role === "teacher"
    ? { nama: auth.nama, role: "Guru", foto: String(auth.data[6] || ""), deskripsi: String(auth.data[7] || "") }
    : { nama: auth.nama, role: "Siswa", foto: String(auth.data[11] || ""), deskripsi: String(auth.data[12] || "") };
  return json_({
    ok: true,
    message: {
      waktu: new Date(),
      email: auth.email,
      nama: profile.nama,
      role: profile.role,
      foto: profile.foto,
      deskripsi: profile.deskripsi,
      pesan: pesan,
      deleted: false,
      isMe: true
    }
  });
}
