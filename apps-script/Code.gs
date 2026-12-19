/**
 * Code.gs — Router Web App Utama E-Rapor SDIT Mutiara Insan
 * File terstruktur dalam folder apps-script/:
 *   1. 01_Config.gs       -> Konstanta, Auth API Secret, & Sanitasi
 *   2. 02_Setup.gs        -> Setup Otomatis 8 Sheet & Folder Google Drive
 *   3. 03_SheetsSync.gs   -> Penyimpanan JSON DB & 6 Sheet Terformat (Pengaturan, Siswa, Guru, Nilai, Absensi, Anabut)
 *   4. 04_DriveService.gs -> Upload Rapor PDF, Arsip ZIP & Aset Logo/Foto ke Drive
 *   5. 05_MailService.gs  -> Kirim OTP Reset Password via Email
 *   6. Code.gs            -> Entry Point doGet & doPost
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
      return jsonResponse({ ok: true, data: parsed });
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

    if (action === 'saveAllData') {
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
          body.isAutoSave ? 'autoSave30s' : 'manualSave',
          (payload.students || []).length,
          (payload.users || []).length,
          'Sukses'
        );
      } finally {
        lock.releaseLock();
      }

      return jsonResponse({
        ok: true,
        message: 'Seluruh pengaturan & data rapor tersimpan ke Google Sheets.',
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
