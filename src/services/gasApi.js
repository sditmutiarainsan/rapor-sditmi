/**
 * Google Apps Script + Google Sheets + Google Drive integration client.
 * Uses text/plain content type on POST to avoid CORS preflight failures
 * against Google Apps Script Web App endpoints.
 */

export async function testGasConnection(webAppUrl, apiSecret = '') {
  if (!webAppUrl) throw new Error('URL Web App Google Apps Script belum diisi.');
  const url = new URL(webAppUrl);
  url.searchParams.set('action', 'ping');
  if (apiSecret) url.searchParams.set('secret', apiSecret);

  const res = await fetch(url.toString(), { method: 'GET' });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal menghubungi Apps Script.`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Respon Apps Script tidak valid.');
  return data;
}

export async function pullDataFromSheets(webAppUrl, apiSecret = '') {
  if (!webAppUrl) throw new Error('URL Web App Google Apps Script belum diisi.');
  const url = new URL(webAppUrl);
  url.searchParams.set('action', 'getAllData');
  if (apiSecret) url.searchParams.set('secret', apiSecret);

  const res = await fetch(url.toString(), { method: 'GET' });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal mengambil data dari Google Sheets.`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal membaca data Google Sheets.');
  return json.data;
}

export async function triggerGasSetupDatabase(webAppUrl, apiSecret = '') {
  if (!webAppUrl) throw new Error('URL Web App Google Apps Script belum diisi.');
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'setupDatabase',
      secret: apiSecret || undefined,
      timestamp: new Date().toISOString(),
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal menjalankan setup database Sheets & Drive.`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal menjalankan setup database Sheets & Drive.');
  return json;
}

export async function pushDataToSheets(
  webAppUrl,
  appData,
  apiSecret = '',
  { isAutoSave = false, keepalive = false } = {}
) {
  if (!webAppUrl) throw new Error('URL Web App Google Apps Script (VITE_GAS_URL) belum dikonfigurasi.');
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    keepalive: Boolean(keepalive),
    body: JSON.stringify({
      action: 'saveAllData',
      secret: apiSecret || undefined,
      isAutoSave: Boolean(isAutoSave),
      payload: appData,
      timestamp: new Date().toISOString(),
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal menyimpan data ke Google Sheets.`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal menyimpan data ke Google Sheets.');
  return json;
}

export async function archiveRaporPdfToDrive(
  webAppUrl,
  { fileName, htmlContent, studentName, nis, periode, kelas, tahunAkademik },
  apiSecret = ''
) {
  if (!webAppUrl) throw new Error('URL Web App Google Apps Script belum diisi.');
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'saveRaporPdfToDrive',
      secret: apiSecret || undefined,
      fileName,
      htmlContent,
      studentName,
      nis,
      periode,
      kelas,
      tahunAkademik,
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal mengunggah PDF Rapor ke Google Drive.`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal membuat PDF di Google Drive.');
  return json;
}

export async function archiveZipFileToDrive(
  webAppUrl,
  { fileName, base64Data, mimeType = 'application/zip', kelas = 'Umum' },
  apiSecret = ''
) {
  if (!webAppUrl) throw new Error('URL Web App Google Apps Script belum diisi.');
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'saveArchiveFileToDrive',
      secret: apiSecret || undefined,
      fileName,
      base64Data,
      mimeType,
      kelas,
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal menyimpan ZIP ke Google Drive.`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal mengunggah arsip ZIP ke Google Drive.');
  return json;
}

export async function requestPasswordResetEmail(
  webAppUrl,
  { email, nama, schoolName },
  apiSecret = ''
) {
  if (!webAppUrl) throw new Error('Backend Google Apps Script belum terhubung.');
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'sendPasswordResetEmail',
      secret: apiSecret || undefined,
      email,
      nama,
      schoolName,
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal mengirim email reset password.`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal mengirim email reset password.');
  return json;
}

export async function verifyPasswordResetCode(
  webAppUrl,
  { email, code },
  apiSecret = ''
) {
  if (!webAppUrl) throw new Error('Backend Google Apps Script belum terhubung.');
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'verifyResetCode',
      secret: apiSecret || undefined,
      email,
      code,
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal memverifikasi kode reset.`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Kode reset tidak valid.');
  return json;
}
