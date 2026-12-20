/**
 * 04_DriveService.gs — Manajemen Folder & Pembaruan File In-Place di Google Drive
 * Menyimpan ID Folder & ID File Database di ScriptProperties agar selalu menimpa/memperbarui
 * folder dan file yang sama (tidak pernah membuat folder atau file duplikat baru).
 */

function getDriveIdsStore_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty('ERAPOR_DRIVE_IDS');
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveDriveIdsStore_(obj) {
  try {
    PropertiesService.getScriptProperties().setProperty('ERAPOR_DRIVE_IDS', JSON.stringify(obj));
  } catch (e) {
    // abaikan jika gagal simpan properti
  }
}

function resolveFolder_(parent, savedId, name) {
  if (savedId) {
    try {
      const f = DriveApp.getFolderById(savedId);
      if (f && !f.isTrashed()) return f;
    } catch (e) {
      // ID lama tidak ditemukan, cari berdasarkan nama
    }
  }
  const iter = parent.getFoldersByName(name);
  if (iter.hasNext()) {
    return iter.next();
  }
  return parent.createFolder(name);
}

function getOrCreateFolder(parent, name) {
  const iter = parent.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent.createFolder(name);
}

function ensureDriveTree_() {
  const ids = getDriveIdsStore_();
  const root = resolveFolder_(DriveApp.getRootFolder(), ids.rootId, ERAPOR_CONFIG.DRIVE_ROOT_FOLDER);
  const raporPdf = resolveFolder_(root, ids.raporId, ERAPOR_CONFIG.DRIVE_SUBFOLDERS.RAPOR_PDF);
  const arsipZip = resolveFolder_(root, ids.zipId, ERAPOR_CONFIG.DRIVE_SUBFOLDERS.ARSIP_ZIP);
  const assetSekolah = resolveFolder_(root, ids.assetId, ERAPOR_CONFIG.DRIVE_SUBFOLDERS.ASSET_SEKOLAH);
  const backupDb = resolveFolder_(root, ids.backupId, ERAPOR_CONFIG.DRIVE_SUBFOLDERS.BACKUP_DB);

  const nextIds = {
    rootId: root.getId(),
    raporId: raporPdf.getId(),
    zipId: arsipZip.getId(),
    assetId: assetSekolah.getId(),
    backupId: backupDb.getId(),
    backupFileId: ids.backupFileId || '',
  };
  saveDriveIdsStore_(nextIds);

  return { root, raporPdf, arsipZip, assetSekolah, backupDb };
}

/**
 * Menimpa file binary (PDF/ZIP/Gambar) pada folder yang sama:
 * jika sudah ada file bernama sama, file lama ditimpa (Advance Drive API jika aktif)
 * atau diganti langsung pada folder yang sama tanpa membuat folder baru.
 */
function overwriteFileInFolder_(folder, blob) {
  const fileName = blob.getName();
  const existing = folder.getFilesByName(fileName);
  let targetFile = null;
  const duplicates = [];
  while (existing.hasNext()) {
    const f = existing.next();
    if (!f.isTrashed()) {
      if (!targetFile) targetFile = f;
      else duplicates.push(f);
    }
  }
  duplicates.forEach(function (d) {
    d.setTrashed(true);
  });

  if (targetFile && typeof Drive !== 'undefined' && Drive.Files && Drive.Files.update) {
    try {
      Drive.Files.update({ title: fileName, mimeType: blob.getContentType() }, targetFile.getId(), blob);
      return DriveApp.getFileById(targetFile.getId());
    } catch (e) {
      // fallback ke replace standar bila Advanced Drive tidak diaktifkan
    }
  }
  if (targetFile) {
    targetFile.setTrashed(true);
  }
  return folder.createFile(blob);
}

/**
 * Memperbarui snapshot database JSON secara IN-PLACE dengan File.setContent(jsonStr).
 * Menimpa isi file erapor_database_latest.json yang sama tanpa membuat file baru maupun memenuhi Trash.
 */
function writeDriveJsonBackup_(jsonStr) {
  const tree = ensureDriveTree_();
  const ids = getDriveIdsStore_();

  let targetFile = null;
  if (ids.backupFileId) {
    try {
      const f = DriveApp.getFileById(ids.backupFileId);
      if (f && !f.isTrashed()) targetFile = f;
    } catch (e) {
      targetFile = null;
    }
  }

  if (!targetFile) {
    const iter = tree.backupDb.getFilesByName(ERAPOR_CONFIG.DRIVE_BACKUP_FILE);
    while (iter.hasNext()) {
      const f = iter.next();
      if (!f.isTrashed()) {
        if (!targetFile) targetFile = f;
        else f.setTrashed(true);
      }
    }
  }

  if (targetFile) {
    targetFile.setContent(jsonStr);
  } else {
    targetFile = tree.backupDb.createFile(
      ERAPOR_CONFIG.DRIVE_BACKUP_FILE,
      jsonStr,
      'application/json'
    );
  }

  ids.backupFileId = targetFile.getId();
  saveDriveIdsStore_(ids);
  return targetFile;
}

function readDriveJsonBackup_() {
  const tree = ensureDriveTree_();
  const ids = getDriveIdsStore_();
  if (ids.backupFileId) {
    try {
      const f = DriveApp.getFileById(ids.backupFileId);
      if (f && !f.isTrashed()) {
        const txt = f.getBlob().getDataAsString('UTF-8');
        if (txt) return JSON.parse(txt);
      }
    } catch (e) {
      // lanjut cari via nama
    }
  }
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
    String(body.kelas || 'Umum').indexOf('Kelas') === 0 ? body.kelas : 'Kelas ' + (body.kelas || 'Umum')
  );
  const kelasFolder = getOrCreateFolder(taFolder, kelasName);
  const periodFolder = getOrCreateFolder(kelasFolder, sanitizeDriveFileName(body.periode || 'SAS'));

  const cleanHtml = sanitizePdfHtml(body.htmlContent || '<p>Rapor</p>');
  const safeName = sanitizeDriveFileName(body.fileName || 'Rapor.pdf');
  const htmlOutput = HtmlService.createHtmlOutput(cleanHtml);
  const pdfBlob = htmlOutput.getAs('application/pdf').setName(safeName);

  const file = overwriteFileInFolder_(periodFolder, pdfBlob);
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

  const file = overwriteFileInFolder_(kelasFolder, blob);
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

  const file = overwriteFileInFolder_(tree.assetSekolah, blob);
  return {
    ok: true,
    fileId: file.getId(),
    fileUrl: file.getUrl(),
    folderUrl: tree.assetSekolah.getUrl(),
  };
}
