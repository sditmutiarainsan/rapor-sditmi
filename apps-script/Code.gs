/**
 * Code.gs — Router Utama Web App Database E-Rapor SDIT Mutiara Insan
 *
 * Susunan 6 File di Google Apps Script Editor:
 *   1. Code.gs            -> Entry Point doGet & doPost
 *   2. 01_Config.gs       -> Konstanta, Auth API Secret & Sanitasi
 *   3. 02_Setup.gs        -> Perakitan Otomatis 11 Tab Sheets & 4 Folder Drive (setupDatabase)
 *   4. 03_SheetsSync.gs   -> Penyimpanan JSON DB & Sinkronisasi Tab Terbaca
 *   5. 04_DriveService.gs -> Upload PDF Rapor, Arsip ZIP, Aset & Snapshot Backup Drive
 *   6. 05_MailService.gs  -> Kirim & Verifikasi Kode Reset Password via Email
 */

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'ping';
    const reqSecret = (e && e.parameter && e.parameter.secret) || '';
    if (!authorizeRequest(reqSecret)) {
      return jsonResponse({ ok: false, error: 'Akses ditolak: API Secret tidak valid.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureDatabaseInitialized_(ss);

    if (action === 'ping') {
      let driveFolderUrl = '';
      try {
        driveFolderUrl = ensureDriveTree_().root.getUrl();
      } catch (err) {
        driveFolderUrl = '';
      }
      return jsonResponse({
        ok: true,
        schemaVersion: ERAPOR_CONFIG.SCHEMA_VERSION,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        driveFolderUrl: driveFolderUrl,
        hasSecretConfigured: Boolean(
          PropertiesService.getScriptProperties().getProperty('ERAPOR_API_SECRET')
        ),
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'setupDatabase') {
      return jsonResponse(setupDatabase());
    }

    if (action === 'getAllData') {
      const parsed = readFullJsonDb_(ss);
      return jsonResponse({
        ok: true,
        data: parsed,
        timestamp: new Date().toISOString(),
      });
    }

    return jsonResponse({ ok: false, error: 'Action GET tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!authorizeRequest(body.secret)) {
      return jsonResponse({ ok: false, error: 'Akses ditolak: API Secret tidak valid.' });
    }

    const action = body.action;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureDatabaseInitialized_(ss);

    if (action === 'setupDatabase') {
      return jsonResponse(setupDatabase());
    }

    if (action === 'saveAllData' || action === 'updateDatabase') {
      const payload = body.payload;
      if (!payload || !Array.isArray(payload.students) || !payload.periodData) {
        return jsonResponse({ ok: false, error: 'Payload data E-Rapor tidak valid.' });
      }
      const lock = LockService.getScriptLock();
      lock.waitLock(ERAPOR_CONFIG.LOCK_TIMEOUT_MS);
      try {
        writeFullJsonDb_(ss, payload);
        syncReadableSheets(ss, payload);
        appendSyncLog_(
          ss,
          body.isAutoSave ? 'autoSave30s' : 'overwriteUpdate',
          (payload.students || []).length,
          (payload.users || []).length,
          'Diperbarui (Menimpa Database & Backup Drive)'
        );
      } finally {
        lock.releaseLock();
      }

      return jsonResponse({
        ok: true,
        message: 'Database Google Sheets & Drive berhasil diperbarui (ditimpa di file yang sama).',
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'saveRaporPdfToDrive') {
      return jsonResponse(handleSaveRaporPdfToDrive_(body));
    }

    if (action === 'saveArchiveFileToDrive') {
      return jsonResponse(handleSaveArchiveFileToDrive_(body));
    }

    if (action === 'saveSchoolAssetToDrive') {
      return jsonResponse(handleSaveAssetToDrive_(body));
    }

    if (action === 'sendPasswordResetEmail') {
      return jsonResponse(handleSendPasswordResetEmail_(body));
    }

    if (action === 'verifyResetCode') {
      return jsonResponse(handleVerifyResetCode_(body));
    }

    return jsonResponse({ ok: false, error: 'Action POST tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}
