/**
 * 02_Setup.gs — Perakitan & Pembaruan Struktur Database Sheets & Folder Google Drive
 * Menimpa/memperbarui struktur di file & folder yang sama (tidak membuat folder/file ganda).
 */

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('E-Rapor SDIT MI')
      .addItem('1. Setup / Perbarui Database & Drive', 'runSetupFromMenu')
      .addItem('2. Atur API Secret (Opsional)', 'promptApiSecretFromMenu')
      .addToUi();
  } catch (e) {
    // Abaikan di luar konteks UI Spreadsheet
  }
}

function runSetupFromMenu() {
  const res = setupDatabase();
  SpreadsheetApp.getUi().alert(
    'Setup / Pembaruan Database & Drive Berhasil!\n\n' +
      'Spreadsheet: ' +
      res.spreadsheetName +
      '\nTab Database Disinkronkan: ' +
      res.sheetsReady.length +
      ' sheet (menimpa header di tab yang sama)\nFolder Drive (Tetap Sama / Tidak Ganda): ' +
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

/**
 * Membuat sheet jika belum ada, atau memperbarui/menimpa header baris ke-1 secara langsung
 * tanpa menghapus data maupun membuat tab baru.
 */
function syncHeaderInPlace_(ss, sheetName, headers) {
  const sheet = getOrCreateSheet(ss, sheetName);
  if (headers && headers.length > 0) {
    const hdrRange = sheet.getRange(1, 1, 1, headers.length);
    hdrRange.setValues([headers]);
    sheet.setFrozenRows(1);
    hdrRange.setFontWeight('bold');
    hdrRange.setBackground('#14261C');
    hdrRange.setFontColor('#FFFFFF');
  }
  return sheet;
}

/**
 * Jalankan fungsi ini untuk merakit pertama kali ATAU memperbarui struktur database
 * (menimpa struktur di Spreadsheet & folder Drive yang sama, tanpa menduplikasi file/folder).
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  syncHeaderInPlace_(ss, ERAPOR_CONFIG.SETTINGS_SHEET_NAME, ['KATEGORI', 'KUNCI_PENGATURAN', 'NILAI']);
  syncHeaderInPlace_(ss, 'AKUN_PENGGUNA', [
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
  syncHeaderInPlace_(ss, 'DATA_SISWA', [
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
  syncHeaderInPlace_(ss, 'GURU_DAN_KELAS', [
    'JENIS',
    'ROMBEL / MAPEL',
    'NAMA PETUGAS',
    'USERNAME',
    'EMAIL',
    'KETERANGAN',
  ]);
  syncHeaderInPlace_(ss, 'CAPAIAN_BAB_TP', [
    'ROMBEL',
    'KODE_MAPEL',
    'MAPEL',
    'NAMA_BAB',
    'CAPAIAN_BAB',
    'DAFTAR_TP',
  ]);
  syncHeaderInPlace_(ss, 'REKAP_NILAI', ['ROMBEL', 'NO', 'NIS', 'NAMA SISWA']);
  syncHeaderInPlace_(ss, 'REKAP_ABSENSI', [
    'ROMBEL',
    'NO',
    'NAMA SISWA',
    'SAKIT (S)',
    'IZIN (I)',
    'ALPHA (A)',
  ]);
  syncHeaderInPlace_(ss, 'REKAP_EKSKUL_PROFIL', [
    'ROMBEL',
    'NO',
    'NAMA SISWA',
    'EKSTRAKURIKULER',
    'PROFIL_LULUSAN',
  ]);
  syncHeaderInPlace_(ss, 'REKAP_ANABUT', [
    'KEY SESI',
    'KELAS',
    'MAPEL',
    'JENIS',
    'JUMLAH SOAL',
    'TP TERPETA',
    'SKALA MIN-MAX',
  ]);
  syncHeaderInPlace_(ss, 'ARSIP_VERIFIKASI_RAPOR', [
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
  syncHeaderInPlace_(ss, ERAPOR_CONFIG.LOG_SHEET_NAME, [
    'WAKTU_SYNC',
    'AKSI',
    'JUMLAH_SISWA',
    'JUMLAH_AKUN',
    'STATUS',
  ]);

  const dbSheet = syncHeaderInPlace_(ss, ERAPOR_CONFIG.DB_SHEET_NAME, ['JSON_CHUNK', 'METADATA_SYNC']);
  try {
    if (ss.getSheets().length > 1 && !dbSheet.isSheetHidden()) {
      dbSheet.hideSheet();
    }
  } catch (e) {
    // Abaikan jika tidak bisa disembunyikan
  }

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

  appendSyncLog_(ss, 'setupDatabase', 0, 0, 'Struktur Sheets & Folder Drive Diperbarui (In-Place)');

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
    const logSheet = syncHeaderInPlace_(ss, ERAPOR_CONFIG.LOG_SHEET_NAME, [
      'WAKTU_SYNC',
      'AKSI',
      'JUMLAH_SISWA',
      'JUMLAH_AKUN',
      'STATUS',
    ]);
    // Pertahankan maksimal 200 log terbaru agar spreadsheet tetap ringan
    const maxLogs = 200;
    const lastRow = logSheet.getLastRow();
    if (lastRow > maxLogs + 1) {
      logSheet.deleteRows(2, lastRow - (maxLogs + 1));
    }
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
