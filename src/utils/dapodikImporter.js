import * as XLSX from 'xlsx';

/**
 * Parses a Dapodik "Daftar Peserta Didik" Excel (.xlsx/.xls/.csv) file
 * into normalized student records grouped by Rombel Saat Ini.
 */
export async function parseDapodikExcelFile(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName =
    workbook.SheetNames.find((n) => n.toLowerCase().includes('peserta didik')) ||
    workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  // Locate header row containing "Nama" and "NISN" or "Rombel"
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(20, matrix.length); i++) {
    const rowStr = matrix[i].map((c) => String(c).trim().toLowerCase());
    if (rowStr.includes('nama') && (rowStr.includes('nisn') || rowStr.includes('nipd'))) {
      headerRowIdx = i;
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      'Header kolom Dapodik (Nama, NISN, NIPD, Rombel Saat Ini) tidak ditemukan pada sheet Excel.'
    );
  }

  const headerRow = matrix[headerRowIdx].map((c) => String(c).trim().toLowerCase());
  const subHeaderRow = (matrix[headerRowIdx + 1] || []).map((c) => String(c).trim().toLowerCase());

  const findCol = (keywords) => {
    for (const kw of keywords) {
      const idx = headerRow.findIndex((h) => h.includes(kw));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const colNama = findCol(['nama']);
  const colNipd = findCol(['nipd', 'nis']);
  const colJk = findCol(['jk']);
  const colNisn = findCol(['nisn']);
  const colTmp = findCol(['tempat lahir']);
  const colTgl = findCol(['tanggal lahir']);
  const colNik = findCol(['nik']);
  const colAgama = findCol(['agama']);
  const colAlamat = findCol(['alamat']);
  const colHp = findCol(['hp', 'telepon']);
  const colEmail = findCol(['e-mail', 'email']);
  const colRombel = findCol(['rombel saat ini', 'rombel', 'kelas']);
  const colSekolahAsal = findCol(['sekolah asal']);
  const colBb = findCol(['berat badan']);
  const colTb = findCol(['tinggi badan']);

  // Ayah / Ibu / Wali subcolumns
  const ayahStart = headerRow.findIndex((h) => h.includes('data ayah'));
  const ibuStart = headerRow.findIndex((h) => h.includes('data ibu'));
  const waliStart = headerRow.findIndex((h) => h.includes('data wali'));

  const students = [];
  const dataStartIdx = subHeaderRow.some((s) => s === 'nama') ? headerRowIdx + 2 : headerRowIdx + 1;

  for (let r = dataStartIdx; r < matrix.length; r++) {
    const row = matrix[r];
    const nama = String(row[colNama] || '').trim();
    if (!nama) continue;

    const rombel = String(row[colRombel] || 'Kelas 1A').trim() || 'Kelas 1A';
    const nisn = String(row[colNisn] || '').trim();
    const nipd = String(row[colNipd] || '').trim();

    students.push({
      id: nisn ? `siswa-${nisn}` : `siswa-imp-${r}`,
      no: students.length + 1,
      nama: nama.toUpperCase(),
      nis: nipd,
      nipd,
      nisn,
      jk: String(row[colJk] || '').trim().toUpperCase(),
      classId: rombel,
      tempatLahir: String(row[colTmp] || '').trim(),
      tanggalLahir: String(row[colTgl] || '').trim(),
      nik: String(row[colNik] || '').trim(),
      agama: String(row[colAgama] || 'Islam').trim(),
      alamat: String(row[colAlamat] || '').trim(),
      hp: String(row[colHp] || '').trim(),
      email: String(row[colEmail] || '').trim(),
      ayah: {
        nama: ayahStart !== -1 ? String(row[ayahStart] || '').trim() : '',
        pekerjaan: ayahStart !== -1 ? String(row[ayahStart + 3] || '').trim() : '',
      },
      ibu: {
        nama: ibuStart !== -1 ? String(row[ibuStart] || '').trim() : '',
        pekerjaan: ibuStart !== -1 ? String(row[ibuStart + 3] || '').trim() : '',
      },
      wali: {
        nama: waliStart !== -1 ? String(row[waliStart] || '').trim() : '',
      },
      sekolahAsal: colSekolahAsal !== -1 ? String(row[colSekolahAsal] || '').trim() : '',
      beratBadan: colBb !== -1 && Number(row[colBb]) ? Number(row[colBb]) : null,
      tinggiBadan: colTb !== -1 && Number(row[colTb]) ? Number(row[colTb]) : null,
    });
  }

  return students;
}
