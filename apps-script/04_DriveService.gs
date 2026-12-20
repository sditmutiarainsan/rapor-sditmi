/**
 * 04_DriveService.gs — Manajemen Folder, Arsip PDF/ZIP/Aset & Backup JSON di Google Drive
 */

function getOrCreateFolder(parent, name) {
  const iter = parent.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent.createFolder(name);
}

function ensureDriveTree_() {
  const root = getOrCreateFolder(DriveApp.getRootFolder(), ERAPOR_CONFIG.DRIVE_ROOT_FOLDER);
  const raporPdf = getOrCreateFolder(root, ERAPOR_CONFIG.DRIVE_SUBFOLDERS.RAPOR_PDF);
  const arsipZip = getOrCreateFolder(root, ERAPOR_CONFIG.DRIVE_SUBFOLDERS.ARSIP_ZIP);
  const assetSekolah = getOrCreateFolder(root, ERAPOR_CONFIG.DRIVE_SUBFOLDERS.ASSET_SEKOLAH);
  const backupDb = getOrCreateFolder(root, ERAPOR_CONFIG.DRIVE_SUBFOLDERS.BACKUP_DB);
  return { root, raporPdf, arsipZip, assetSekolah, backupDb };
}

function replaceFileInFolder_(folder, blob) {
  const existing = folder.getFilesByName(blob.getName());
  while (existing.hasNext()) {
    existing.next().setTrashed(true);
  }
  return folder.createFile(blob);
}

function writeDriveJsonBackup_(jsonStr) {
  const tree = ensureDriveTree_();
  const blob = Utilities.newBlob(jsonStr, 'application/json', ERAPOR_CONFIG.DRIVE_BACKUP_FILE);
  return replaceFileInFolder_(tree.backupDb, blob);
}

function readDriveJsonBackup_() {
  const tree = ensureDriveTree_();
  const iter = tree.backupDb.getFilesByName(ERAPOR_CONFIG.DRIVE_BACKUP_FILE);
  if (!iter.hasNext()) return null;
  const content = iter.next().getBlob().getDataAsString('UTF-8');
  return content ? JSON.parse(content) : null;
}

function handleSaveRaporPdfToDrive_(body) {
  const tree = ensureDriveTree_();
  const taFolder = getOrCreateFolder(
    tree.raporPdf,
    sanitizeDriveFileName('TA_' + (body.tahunAkademik || 'Aktif'))
  );
  const kelasName = sanitizeDriveFileName(
    String(body.kelas || '1A').indexOf('Kelas') === 0 ? body.kelas : 'Kelas ' + (body.kelas || '1A')
  );
  const kelasFolder = getOrCreateFolder(taFolder, kelasName);
  const periodFolder = getOrCreateFolder(kelasFolder, sanitizeDriveFileName(body.periode || 'SAS'));

  const cleanHtml = sanitizePdfHtml(body.htmlContent || '<p>Rapor</p>');
  const safeName = sanitizeDriveFileName(body.fileName || 'Rapor.pdf');
  const htmlOutput = HtmlService.createHtmlOutput(cleanHtml);
  const pdfBlob = htmlOutput.getAs('application/pdf').setName(safeName);

  const file = replaceFileInFolder_(periodFolder, pdfBlob);
  return {
    ok: true,
    fileId: file.getId(),
    fileUrl: file.getUrl(),
    folderUrl: periodFolder.getUrl(),
  };
}

function handleSaveArchiveFileToDrive_(body) {
  if (!body.base64Data) {
    return { ok: false, error: 'Data file arsip kosong.' };
  }
  const tree = ensureDriveTree_();
  const kelasFolder = getOrCreateFolder(tree.arsipZip, sanitizeDriveFileName(body.kelas || 'Umum'));
  const safeName = sanitizeDriveFileName(body.fileName || 'Arsip_Penilaian.zip');
  const bytes = Utilities.base64Decode(body.base64Data);
  const blob = Utilities.newBlob(bytes, body.mimeType || 'application/zip', safeName);

  const file = replaceFileInFolder_(kelasFolder, blob);
  return {
    ok: true,
    fileId: file.getId(),
    fileUrl: file.getUrl(),
    folderUrl: kelasFolder.getUrl(),
  };
}

function handleSaveAssetToDrive_(body) {
  if (!body.base64Data) {
    return { ok: false, error: 'Data gambar aset kosong.' };
  }
  const tree = ensureDriveTree_();
  const safeName = sanitizeDriveFileName(body.fileName || 'asset_sekolah.png');
  const rawBase64 = String(body.base64Data).replace(/^data:[^;]+;base64,/, '');
  const bytes = Utilities.base64Decode(rawBase64);
  const blob = Utilities.newBlob(bytes, body.mimeType || 'image/png', safeName);

  const file = replaceFileInFolder_(tree.assetSekolah, blob);
  return {
    ok: true,
    fileId: file.getId(),
    fileUrl: file.getUrl(),
    folderUrl: tree.assetSekolah.getUrl(),
  };
}
