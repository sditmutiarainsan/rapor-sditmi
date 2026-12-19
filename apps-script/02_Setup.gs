/**
 * 02_Setup.gs — Setup Database Google Sheets & Struktur Folder Google Drive
 * Dapat dijalankan otomatis saat inisialisasi atau manual via menu "E-Rapor SDIT MI" di Spreadsheet.
 */

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('E-Rapor SDIT MI')
      .addItem('1. Setup Database & Folder Drive', 'runSetupFromMenu')
      .addItem('2. Atur API Secret (Opsional)', 'promptApiSecretFromMenu')
      .addToUi();
  } catch (e) {
    // Abaikan jika dijalankan di luar konteks UI Spreadsheet
  }
}

function runSetupFromMenu() {
  const res = setupDatabase();
  SpreadsheetApp.getUi().alert(
    'Setup Berhasil!\n\n' +
      'Spreadsheet: ' +
      res.spreadsheetName +
      '\nSheet Disiapkan: ' +
      res.sheetsReady.join(', ') +
      '\nFolder Drive: ' +
      (res.driveFolderUrl || '(Siap)')
  );
}

function promptApiSecretFromMenu() {
  const ui = SpreadsheetApp.getUi();
  const prompt = ui.prompt(
    'Atur API Secret E-Rapor',
    'Masukkan sandi rahasia API (kosongkan untuk menonaktifkan):',
    ui.ButtonSet.OK_CANCEL
  );
  if (prompt.getSelectedButton() === ui.Button.OK) {
    const val = prompt.getResponseText().trim();
    if (val) {
      PropertiesService.getScriptProperties().setProperty('ERAPOR_API_SECRET', val);
      ui.alert('ERAPOR_API_SECRET berhasil disimpan.');
    } else {
      PropertiesService.getScriptProperties().deleteProperty('ERAPOR_API_SECRET');
      ui.alert('ERAPOR_API_SECRET dihapus.');
    }
  }
}

function getOrCreateSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function initHeaderIfEmpty_(ss, sheetName, headers) {
  const sheet = getOrCreateSheet(ss, sheetName);
  if (sheet.getLastRow() === 0 && headers && headers.length > 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    const hdrRange = sheet.getRange(1, 1, 1, headers.length);
    hdrRange.setFontWeight('bold');
    hdrRange.setBackground('#14261C');
    hdrRange.setFontColor('#FFFFFF');
  }
  return sheet;
}

/**
 * Setup seluruh tab database Google Sheets dan seluruh folder Google Drive sekaligus.
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  initHeaderIfEmpty_(ss, ERAPOR_CONFIG.DB_SHEET_NAME, ['JSON_CHUNK', 'METADATA_SYNC']);
  initHeaderIfEmpty_(ss, ERAPOR_CONFIG.SETTINGS_SHEET_NAME, [
    'KATEGORI',
    'KUNCI_PENGATURAN',
    'NILAI',
  ]);
  initHeaderIfEmpty_(ss, 'DATA_SISWA', [
    'NO',
    'ROMBEL',
    'STATUS',
    'NISN',
    'NIPD/NIS',
    'NAMA SISWA',
    'JK',
    'TEMPAT LAHIR',
    'TGL LAHIR',
    'SEKOLAH ASAL',
  ]);
  initHeaderIfEmpty_(ss, 'GURU_DAN_KELAS', [
    'JENIS',
    'ROMBEL / MAPEL',
    'NAMA PETUGAS',
    'USERNAME',
    'EMAIL',
    'KETERANGAN',
  ]);
  initHeaderIfEmpty_(ss, 'REKAP_NILAI', ['ROMBEL', 'NO', 'NIS', 'NAMA SISWA']);
  initHeaderIfEmpty_(ss, 'REKAP_ABSENSI', [
    'ROMBEL',
    'NO',
    'NAMA SISWA',
    'SAKIT (S)',
    'IZIN (I)',
    'ALPHA (A)',
  ]);
  initHeaderIfEmpty_(ss, 'REKAP_ANABUT', [
    'KEY SESI',
    'KELAS',
    'MAPEL',
    'JENIS',
    'JUMLAH SOAL',
    'TP TERPETA',
    'SKALA MIN-MAX',
  ]);
  initHeaderIfEmpty_(ss, ERAPOR_CONFIG.LOG_SHEET_NAME, [
    'WAKTU_SYNC',
    'AKSI',
    'JUMLAH_SISWA',
    'JUMLAH_AKUN',
    'STATUS',
  ]);

  let driveInfo = { rootUrl: '', raporUrl: '', zipUrl: '', assetUrl: '' };
  try {
    const tree = ensureDriveTree_();
    driveInfo = {
      rootUrl: tree.root.getUrl(),
      raporUrl: tree.raporPdf.getUrl(),
      zipUrl: tree.arsipZip.getUrl(),
      assetUrl: tree.assetSekolah.getUrl(),
    };
  } catch (e) {
    // Tetap lanjut jika scope Drive belum diotorisasi
  }

  appendSyncLog_(ss, 'setupDatabase', 0, 0, 'Database & Folder Drive Siap');

  return {
    ok: true,
    schemaVersion: ERAPOR_CONFIG.SCHEMA_VERSION,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    sheetsReady: [
      ERAPOR_CONFIG.DB_SHEET_NAME,
      ERAPOR_CONFIG.SETTINGS_SHEET_NAME,
      'DATA_SISWA',
      'GURU_DAN_KELAS',
      'REKAP_NILAI',
      'REKAP_ABSENSI',
      'REKAP_ANABUT',
      ERAPOR_CONFIG.LOG_SHEET_NAME,
    ],
    driveFolderUrl: driveInfo.rootUrl,
    driveFolders: driveInfo,
    timestamp: new Date().toISOString(),
  };
}

function ensureDatabaseInitialized_(ss) {
  if (!ss.getSheetByName(ERAPOR_CONFIG.DB_SHEET_NAME) || !ss.getSheetByName(ERAPOR_CONFIG.SETTINGS_SHEET_NAME)) {
    setupDatabase();
  }
}

function appendSyncLog_(ss, aksi, jumlahSiswa, jumlahAkun, statusText) {
  try {
    const logSheet = initHeaderIfEmpty_(ss, ERAPOR_CONFIG.LOG_SHEET_NAME, [
      'WAKTU_SYNC',
      'AKSI',
      'JUMLAH_SISWA',
      'JUMLAH_AKUN',
      'STATUS',
    ]);
    logSheet.appendRow([
      new Date().toISOString(),
      safeSheetCell(aksi),
      Number(jumlahSiswa || 0),
      Number(jumlahAkun || 0),
      safeSheetCell(statusText || 'OK'),
    ]);
  } catch (e) {
    // silent log error
  }
}
