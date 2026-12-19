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

export async function pushDataToSheets(webAppUrl, appData, apiSecret = '') {
  if (!webAppUrl) throw new Error('URL Web App Google Apps Script belum diisi.');
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'saveAllData',
      secret: apiSecret || undefined,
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
