/**
 * 02_Setup.gs — Perakitan Otomatis Seluruh Sheet Database & Folder Google Drive
 * Cukup jalankan fungsi setupDatabase() satu kali di editor Apps Script.
 */

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('E-Rapor SDIT MI')
      .addItem('1. Setup Database & Folder Drive', 'runSetupFromMenu')
      .addItem('2. Atur API Secret (Opsional)', 'promptApiSecretFromMenu')
      .addToUi();
  } catch (e) {
    // Abaikan di luar konteks UI Spreadsheet
  }
}

function runSetupFromMenu() {
  const res = setupDatabase();
  SpreadsheetApp.getUi().alert(
    'Setup Database & Google Drive Berhasil!\n\n' +
      'Spreadsheet: ' +
      res.spreadsheetName +
      '\nTab Database Siap: ' +
      res.sheetsReady.length +
      ' sheet\nFolder Drive: ' +
      (res.driveFolderUrl || '(Siap)')
  );
}

function promptApiSecretFromMenu() {
  const ui = SpreadsheetApp.getUi();
  const prompt = ui.prompt(
    'Atur API Secret E-Rapor',
    'Masukkan sandi rahasia API (samakan dengan VITE_GAS_SECRET di Cloudflare, atau kosongkan untuk tanpa secret):',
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
 * Jalankan fungsi ini satu kali di Apps Script untuk merakit seluruh:
 * - Tab Database Google Sheets (11 tab terstruktur + 1 tab sistem JSON)
 * - Folder Google Drive (Root + 01_Rapor_PDF, 02_Arsip_ZIP_Penilaian, 03_Asset_Sekolah, 04_Backup_Database)
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  initHeaderIfEmpty_(ss, ERAPOR_CONFIG.SETTINGS_SHEET_NAME, ['KATEGORI', 'KUNCI_PENGATURAN', 'NILAI']);
  initHeaderIfEmpty_(ss, 'AKUN_PENGGUNA', [
    'ID',
    'ROLE',
    'STATUS',
    'USERNAME',
    'EMAIL',
    'NAMA',
    'JABATAN',
    'KELAS_DITUGASKAN',
    'MAPEL_DITUGASKAN',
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
  initHeaderIfEmpty_(ss, 'CAPAIAN_BAB_TP', [
    'ROMBEL',
    'KODE_MAPEL',
    'MAPEL',
    'NAMA_BAB',
    'CAPAIAN_BAB',
    'DAFTAR_TP',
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
  initHeaderIfEmpty_(ss, 'REKAP_EKSKUL_PROFIL', [
    'ROMBEL',
    'NO',
    'NAMA SISWA',
    'EKSTRAKURIKULER',
    'PROFIL_LULUSAN',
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
  initHeaderIfEmpty_(ss, 'ARSIP_VERIFIKASI_RAPOR', [
    'SISWA_ID',
    'NAMA_SISWA',
    'ROMBEL',
    'PERIODE',
    'ACC_WALI',
    'TGL_ACC_WALI',
    'ACC_KEPSEK',
    'TGL_ACC_KEPSEK',
    'TOKEN_VERIFIKASI',
  ]);
  initHeaderIfEmpty_(ss, ERAPOR_CONFIG.LOG_SHEET_NAME, [
    'WAKTU_SYNC',
    'AKSI',
    'JUMLAH_SISWA',
    'JUMLAH_AKUN',
    'STATUS',
  ]);

  const dbSheet = initHeaderIfEmpty_(ss, ERAPOR_CONFIG.DB_SHEET_NAME, ['JSON_CHUNK', 'METADATA_SYNC']);
  try {
    if (ss.getSheets().length > 1 && !dbSheet.isSheetHidden()) {
      dbSheet.hideSheet();
    }
  } catch (e) {
    // Biarkan tetap terlihat jika tidak bisa disembunyikan
  }

  // Hapus sheet bawaan kosong "Sheet1" jika sudah ada tab lain
  try {
    const defaultSheet = ss.getSheetByName('Sheet1');
    if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
      ss.deleteSheet(defaultSheet);
    }
  } catch (e) {
    // Abaikan
  }

  let driveInfo = { rootUrl: '', raporUrl: '', zipUrl: '', assetUrl: '', backupUrl: '' };
  try {
    const tree = ensureDriveTree_();
    driveInfo = {
      rootUrl: tree.root.getUrl(),
      raporUrl: tree.raporPdf.getUrl(),
      zipUrl: tree.arsipZip.getUrl(),
      assetUrl: tree.assetSekolah.getUrl(),
      backupUrl: tree.backupDb.getUrl(),
    };
  } catch (e) {
    // Abaikan jika izin Drive belum disetujui
  }

  appendSyncLog_(ss, 'setupDatabase', 0, 0, 'Database Sheets & Folder Drive Siap');

  return {
    ok: true,
    schemaVersion: ERAPOR_CONFIG.SCHEMA_VERSION,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    sheetsReady: [
      ERAPOR_CONFIG.SETTINGS_SHEET_NAME,
      'AKUN_PENGGUNA',
      'DATA_SISWA',
      'GURU_DAN_KELAS',
      'CAPAIAN_BAB_TP',
      'REKAP_NILAI',
      'REKAP_ABSENSI',
      'REKAP_EKSKUL_PROFIL',
      'REKAP_ANABUT',
      'ARSIP_VERIFIKASI_RAPOR',
      ERAPOR_CONFIG.LOG_SHEET_NAME,
      ERAPOR_CONFIG.DB_SHEET_NAME,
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
