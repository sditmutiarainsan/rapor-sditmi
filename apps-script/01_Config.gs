/**
 * 01_Config.gs — Konfigurasi Database Google Sheets & Google Drive
 * Proyek: E-Rapor SDIT Mutiara Insan
 */

const ERAPOR_CONFIG = {
  SCHEMA_VERSION: '3.0',
  DB_SHEET_NAME: '_ERAPOR_JSON_DB',
  SETTINGS_SHEET_NAME: 'PENGATURAN_SEKOLAH',
  LOG_SHEET_NAME: 'LOG_SYNC',
  DRIVE_ROOT_FOLDER: 'E-Rapor SDIT Mutiara Insan',
  DRIVE_BACKUP_FILE: 'erapor_database_latest.json',
  DRIVE_SUBFOLDERS: {
    RAPOR_PDF: '01_Rapor_PDF',
    ARSIP_ZIP: '02_Arsip_ZIP_Penilaian',
    ASSET_SEKOLAH: '03_Asset_Sekolah',
    BACKUP_DB: '04_Backup_Database',
  },
  LOCK_TIMEOUT_MS: 20000,
};

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function authorizeRequest(secretFromReq) {
  const configured = PropertiesService.getScriptProperties().getProperty('ERAPOR_API_SECRET');
  if (!configured) return true;
  return String(secretFromReq || '') === String(configured);
}

function safeSheetCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const s = String(val);
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function sanitizeDriveFileName(name) {
  return String(name || 'Dokumen.pdf')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\.\.+/g, '.')
    .slice(0, 120);
}

function sanitizePdfHtml(html) {
  return String(html || '<p>Rapor</p>')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}
