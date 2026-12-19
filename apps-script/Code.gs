/**
 * Google Apps Script Backend untuk E-Rapor SDIT Mutiara Insan
 * Mendukung:
 * 1. Google Sheets Database (JSON State + Auto-Sync Sheet Leger STS/SAS & Absensi)
 * 2. Google Drive PDF Archiver (Simpan Rapor PDF per Siswa & Periode ke Folder Drive)
 * 3. Keamanan Opsional: Set Script Property ERAPOR_API_SECRET untuk mengunci akses API
 *
 * Cara Deploy:
 * 1. Buka Google Sheets -> Extensions -> Apps Script
 * 2. Tempel kode ini ke Code.gs dan simpan
 * 3. (Direkomendasikan saat Live) Project Settings -> Script Properties -> tambah ERAPOR_API_SECRET
 * 4. Klik Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
 * 5. Salin Web App URL (dan API Secret bila diisi) ke halaman Pengaturan & Cloud.
 */

const DB_SHEET_NAME = '_ERAPOR_JSON_DB';
const DRIVE_ROOT_FOLDER = 'E-Rapor SDIT Mutiara Insan';

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function authorizeRequest(secretFromReq) {
  const configured = PropertiesService.getScriptProperties().getProperty('ERAPOR_API_SECRET');
  if (!configured) return true; // Jika belum diset, izinkan agar setup awal mudah
  return String(secretFromReq || '') === String(configured);
}

function safeSheetCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const s = String(val);
  // Cegah Formula Injection pada Google Sheets/Excel
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function sanitizeDriveFileName(name) {
  return String(name || 'Rapor.pdf')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\.\.+/g, '.')
    .slice(0, 120);
}

function sanitizePdfHtml(html) {
  return String(html || '<p>Rapor</p>')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function getOrCreateSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function getOrCreateFolder(parent, name) {
  const iter = parent.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent.createFolder(name);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'ping';
    const reqSecret = (e && e.parameter && e.parameter.secret) || '';
    if (!authorizeRequest(reqSecret)) {
      return jsonResponse({ ok: false, error: 'Akses ditolak: API Secret tidak valid.' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      let driveFolderUrl = '';
      try {
        driveFolderUrl = getOrCreateFolder(DriveApp.getRootFolder(), DRIVE_ROOT_FOLDER).getUrl();
      } catch (e) {
        driveFolderUrl = '';
      }
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        driveFolderUrl: driveFolderUrl,
        hasSecretConfigured: Boolean(
          PropertiesService.getScriptProperties().getProperty('ERAPOR_API_SECRET')
        ),
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'getAllData') {
      const dbSheet = ss.getSheetByName(DB_SHEET_NAME);
      if (!dbSheet) {
        return jsonResponse({ ok: true, data: null });
      }
      const lastRow = dbSheet.getLastRow();
      if (lastRow < 1) {
        return jsonResponse({ ok: true, data: null });
      }
      const chunks = dbSheet.getRange(1, 1, lastRow, 1).getValues().map(function (r) {
        return r[0];
      });
      const rawJson = chunks.join('');
      const parsed = rawJson ? JSON.parse(rawJson) : null;
      return jsonResponse({ ok: true, data: parsed });
    }

    return jsonResponse({ ok: false, error: 'Action GET tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (!authorizeRequest(body.secret)) {
      return jsonResponse({ ok: false, error: 'Akses ditolak: API Secret tidak valid.' });
    }
    const action = body.action;
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'saveAllData') {
      const payload = body.payload;
      if (!payload || !Array.isArray(payload.students) || !payload.periodData) {
        return jsonResponse({ ok: false, error: 'Payload data E-Rapor tidak valid.' });
      }
      const lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        const jsonStr = JSON.stringify(payload);

        // Simpan JSON terpecah per 45.000 karakter agar aman dari batas 50.000 karakter/sel Sheets
        const dbSheet = getOrCreateSheet(ss, DB_SHEET_NAME);
        dbSheet.clearContents();
        const chunkSize = 45000;
        const rows = [];
        for (let i = 0; i < jsonStr.length; i += chunkSize) {
          rows.push([jsonStr.substring(i, i + chunkSize)]);
        }
        if (rows.length > 0) {
          dbSheet.getRange(1, 1, rows.length, 1).setValues(rows);
        }
        dbSheet.getRange(1, 2).setValue('Updated: ' + new Date().toISOString());

        // Sinkronkan juga ke sheet manusiawi agar mudah dilihat di Google Sheets
        syncReadableSheets(ss, payload);
      } finally {
        lock.releaseLock();
      }

      return jsonResponse({
        ok: true,
        message: 'Data rapor tersimpan ke Google Sheets.',
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'saveRaporPdfToDrive') {
      const rootFolder = getOrCreateFolder(DriveApp.getRootFolder(), DRIVE_ROOT_FOLDER);
      const taFolder = getOrCreateFolder(rootFolder, sanitizeDriveFileName('TA_' + (body.tahunAkademik || 'Aktif')));
      const kelasName = sanitizeDriveFileName(
        String(body.kelas || '1A').indexOf('Kelas') === 0 ? body.kelas : 'Kelas ' + (body.kelas || '1A')
      );
      const kelasFolder = getOrCreateFolder(taFolder, kelasName);
      const periodFolder = getOrCreateFolder(kelasFolder, sanitizeDriveFileName(body.periode || 'SAS'));

      const cleanHtml = sanitizePdfHtml(body.htmlContent || '<p>Rapor</p>');
      const safeName = sanitizeDriveFileName(body.fileName || 'Rapor.pdf');
      const htmlOutput = HtmlService.createHtmlOutput(cleanHtml);
      const pdfBlob = htmlOutput.getAs('application/pdf').setName(safeName);

      // Hapus file lama dengan nama sama jika sudah ada agar tidak menumpuk
      const existing = periodFolder.getFilesByName(pdfBlob.getName());
      while (existing.hasNext()) {
        existing.next().setTrashed(true);
      }

      const file = periodFolder.createFile(pdfBlob);
      return jsonResponse({
        ok: true,
        fileId: file.getId(),
        fileUrl: file.getUrl(),
        folderUrl: periodFolder.getUrl(),
      });
    }

    if (action === 'saveArchiveFileToDrive') {
      if (!body.base64Data) {
        return jsonResponse({ ok: false, error: 'Data file arsip kosong.' });
      }
      const rootFolder = getOrCreateFolder(DriveApp.getRootFolder(), DRIVE_ROOT_FOLDER);
      const arsipRoot = getOrCreateFolder(rootFolder, 'Arsip_ZIP_Penilaian');
      const kelasFolder = getOrCreateFolder(arsipRoot, sanitizeDriveFileName(body.kelas || 'Umum'));
      const safeName = sanitizeDriveFileName(body.fileName || 'Arsip_Penilaian.zip');
      const bytes = Utilities.base64Decode(body.base64Data);
      const blob = Utilities.newBlob(bytes, body.mimeType || 'application/zip', safeName);

      const existingZip = kelasFolder.getFilesByName(safeName);
      while (existingZip.hasNext()) {
        existingZip.next().setTrashed(true);
      }

      const file = kelasFolder.createFile(blob);
      return jsonResponse({
        ok: true,
        fileId: file.getId(),
        fileUrl: file.getUrl(),
        folderUrl: kelasFolder.getUrl(),
      });
    }

    if (action === 'sendPasswordResetEmail') {
      const targetEmail = String(body.email || '').trim().toLowerCase();
      if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        return jsonResponse({ ok: false, error: 'Alamat email pengguna tidak valid atau belum terdaftar.' });
      }
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      const payloadReset = JSON.stringify({
        code: otpCode,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });
      PropertiesService.getScriptProperties().setProperty('RESET_' + targetEmail, payloadReset);

      const schoolName = String(body.schoolName || 'SDIT Mutiara Insan');
      const userName = String(body.nama || 'Pengguna');
      const subject = '[E-Rapor ' + schoolName + '] Kode Reset Password Akun Anda';
      const plainBody =
        'Halo ' + userName + ',\n\n' +
        'Berikut kode verifikasi untuk mereset password akun E-Rapor Anda:\n' +
        'KODE RESET: ' + otpCode + '\n\n' +
        'Kode ini berlaku selama 15 menit. Jika Anda tidak meminta reset password, abaikan email ini atau hubungi Admin sekolah.';
      const htmlBody =
        '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">' +
        '<h2 style="color:#14261C;margin-top:0;">Reset Password E-Rapor ' + sanitizePdfHtml(schoolName) + '</h2>' +
        '<p>Halo <b>' + sanitizePdfHtml(userName) + '</b>,</p>' +
        '<p>Gunakan kode verifikasi berikut untuk mengatur ulang password akun Anda:</p>' +
        '<div style="font-size:26px;font-weight:800;letter-spacing:6px;background:#EFF4EE;color:#14261C;padding:14px 20px;border-radius:10px;text-align:center;margin:16px 0;">' +
        otpCode +
        '</div>' +
        '<p style="font-size:12px;color:#475569;">Kode berlaku 15 menit. Jika mengalami kendala, hubungi Admin Sekolah atau Wali Kelas.</p>' +
        '</div>';

      MailApp.sendEmail({
        to: targetEmail,
        subject: subject,
        body: plainBody,
        htmlBody: htmlBody,
      });

      return jsonResponse({
        ok: true,
        message: 'Kode reset password dikirim ke email ' + targetEmail,
      });
    }

    if (action === 'verifyResetCode') {
      const targetEmail = String(body.email || '').trim().toLowerCase();
      const inputCode = String(body.code || '').trim();
      const raw = PropertiesService.getScriptProperties().getProperty('RESET_' + targetEmail);
      if (!raw) {
        return jsonResponse({ ok: false, error: 'Kode reset tidak ditemukan atau sudah digunakan.' });
      }
      const parsed = JSON.parse(raw);
      if (Date.now() > Number(parsed.expiresAt || 0)) {
        PropertiesService.getScriptProperties().deleteProperty('RESET_' + targetEmail);
        return jsonResponse({ ok: false, error: 'Kode reset sudah kedaluwarsa (>15 menit). Kirim ulang kode baru.' });
      }
      if (String(parsed.code) !== inputCode) {
        return jsonResponse({ ok: false, error: 'Kode verifikasi tidak cocok.' });
      }
      PropertiesService.getScriptProperties().deleteProperty('RESET_' + targetEmail);
      return jsonResponse({ ok: true, message: 'Kode reset valid.' });
    }

    return jsonResponse({ ok: false, error: 'Action POST tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function writeTableToSheet(ss, sheetName, rows) {
  const sheet = getOrCreateSheet(ss, sheetName);
  sheet.clearContents();
  if (!rows || rows.length === 0 || rows[0].length === 0) return;
  sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, rows[0].length).setFontWeight('bold');
}

function syncReadableSheets(ss, data) {
  if (!data || !Array.isArray(data.students)) return;

  // 1. Sheet DATA_SISWA (Seluruh Rombel + Status Keaktifan & Sekolah Asal)
  const siswaRows = [
    ['NO', 'ROMBEL', 'STATUS', 'NISN', 'NIPD/NIS', 'NAMA SISWA', 'JK', 'TEMPAT LAHIR', 'TGL LAHIR', 'SEKOLAH ASAL'],
  ];
  data.students.forEach(function (st) {
    const statusText =
      st.status === 'nonaktif'
        ? 'Tidak Aktif (' + (st.statusReason || 'Lainnya') + (st.statusNote ? ' - ' + st.statusNote : '') + ')'
        : 'Aktif';
    siswaRows.push([
      safeSheetCell(st.no),
      safeSheetCell(st.classId || ''),
      safeSheetCell(statusText),
      safeSheetCell(st.nisn || ''),
      safeSheetCell(st.nis || st.nipd || ''),
      safeSheetCell(st.nama || ''),
      safeSheetCell(st.jk || '-'),
      safeSheetCell(st.tempatLahir || ''),
      safeSheetCell(st.tanggalLahir || ''),
      safeSheetCell(st.sekolahAsal || ''),
    ]);
  });
  writeTableToSheet(ss, 'DATA_SISWA', siswaRows);

  // 2. Sheet GURU_DAN_KELAS (Mapping Rombel, Wali Kelas, & Guru Mapel)
  const userMap = {};
  (data.users || []).forEach(function (u) {
    userMap[u.id] = u;
  });
  const mapRows = [['JENIS', 'ROMBEL / MAPEL', 'NAMA PETUGAS', 'JABATAN / FASE']];
  (data.classes || []).forEach(function (c) {
    const wali = userMap[c.waliKelasId];
    mapRows.push([
      'Wali Kelas',
      safeSheetCell(c.nama || c.id),
      safeSheetCell(wali ? wali.nama : '(Belum dipetakan)'),
      safeSheetCell('Fase ' + (c.fase || '-')),
    ]);
  });
  (data.masterSubjects || []).forEach(function (m) {
    const gm = userMap[m.guruMapelId];
    if (m.ownerType === 'guru_mapel' || gm) {
      mapRows.push([
        'Guru Mapel',
        safeSheetCell(m.kode + ' - ' + m.nama),
        safeSheetCell(gm ? gm.nama : '(Belum dipetakan)'),
        safeSheetCell((m.assignedClasses || []).join(', ') || 'Semua Rombel'),
      ]);
    }
  });
  writeTableToSheet(ss, 'GURU_DAN_KELAS', mapRows);

  // 3. Sheet REKAP_NILAI (Periode Aktif)
  const ap = data.academicPeriod || { tahunAkademik: '2026/2027', semester: 'Ganjil' };
  const periodKey = ap.tahunAkademik + '__' + ap.semester;
  const pStore = (data.periodData && data.periodData[periodKey]) || {};
  const subjects = data.masterSubjects || [];

  const headers = ['ROMBEL', 'NO', 'NIS', 'NAMA SISWA'];
  subjects.forEach(function (subj) {
    headers.push(subj.kode + ' (STS)');
    headers.push(subj.kode + ' (SAS)');
  });
  const rekapRows = [headers];
  data.students.forEach(function (st) {
    if (st.status === 'nonaktif') return;
    const row = [
      safeSheetCell(st.classId || ''),
      safeSheetCell(st.no),
      safeSheetCell(st.nis || ''),
      safeSheetCell(st.nama),
    ];
    const stGrades = (pStore.grades && pStore.grades[st.id]) || {};
    subjects.forEach(function (subj) {
      const g = stGrades[subj.kode] || {};
      row.push(g.sts !== null && g.sts !== undefined ? g.sts : '');
      row.push(g.sas !== null && g.sas !== undefined ? g.sas : '');
    });
    rekapRows.push(row);
  });
  writeTableToSheet(ss, 'REKAP_NILAI', rekapRows);

  // 4. Sheet REKAP_ABSENSI (Periode Aktif)
  const months =
    ap.semester === 'Genap'
      ? ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni']
      : ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const absRows = [['ROMBEL', 'NO', 'NAMA SISWA', 'SAKIT (S)', 'IZIN (I)', 'ALPHA (A)']];
  data.students.forEach(function (st) {
    if (st.status === 'nonaktif') return;
    const stAbs = (pStore.absensi && pStore.absensi[st.id]) || {};
    let s = 0;
    let i = 0;
    let a = 0;
    months.forEach(function (m) {
      const en = stAbs[m] || {};
      s += Number(en.s) || 0;
      i += Number(en.i) || 0;
      a += Number(en.a) || 0;
    });
    absRows.push([safeSheetCell(st.classId || ''), safeSheetCell(st.no), safeSheetCell(st.nama), s, i, a]);
  });
  writeTableToSheet(ss, 'REKAP_ABSENSI', absRows);

  // 5. Sheet REKAP_ANABUT (Ringkasan Analisis Butir Soal Periode Aktif)
  const anabutMap = pStore.anabut || {};
  const anabutKeys = Object.keys(anabutMap);
  const aRows = [['KEY SESI', 'KELAS', 'MAPEL', 'JENIS', 'JUMLAH SOAL', 'TP TERPETA', 'SKALA MIN-MAX']];
  anabutKeys.forEach(function (k) {
    const sess = anabutMap[k] || {};
    const items = sess.items || [];
    aRows.push([
      safeSheetCell(k),
      safeSheetCell(sess.classId || ''),
      safeSheetCell(sess.subjectKode || ''),
      safeSheetCell(sess.kind || 'UH'),
      items.length,
      safeSheetCell((sess.selectedTpIds || []).join(', ')),
      safeSheetCell(
        sess.useScale === false ? '0 - 100 (PAP Murni)' : (sess.scaleMin || 65) + ' - ' + (sess.scaleMax || 100)
      ),
    ]);
  });
  writeTableToSheet(ss, 'REKAP_ANABUT', aRows);
}
