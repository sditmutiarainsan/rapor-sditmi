import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import {
  MONTHS_GANJIL,
  MONTHS_GENAP,
  toNumberOrNull,
} from './raporCalculations.js';

function colIndexToLetter(colIdx) {
  let temp = colIdx + 1;
  let letter = '';
  while (temp > 0) {
    const rem = (temp - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    temp = Math.floor((temp - 1) / 26);
  }
  return letter;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Inject native OOXML <dataValidations> dropdowns into a SheetJS workbook (.xlsx)
 * so Excel / Google Sheets / LibreOffice display interactive dropdown selectors.
 */
export async function buildWorkbookWithDropdownsBuffer(wb, sheetValidations = {}) {
  const rawBuf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const zip = await JSZip.loadAsync(rawBuf);

  const entries = Object.entries(sheetValidations);
  for (const [sheetIdxStr, validations] of entries) {
    if (!validations || validations.length === 0) continue;
    const sheetPath = `xl/worksheets/sheet${Number(sheetIdxStr) + 1}.xml`;
    const fileObj = zip.file(sheetPath);
    if (!fileObj) continue;

    let xml = await fileObj.async('string');
    const validItems = validations.filter((v) => {
      if (!v.sqref) return false;
      if (v.formula1Ref) return true;
      if (v.validationType === 'whole' || v.validationType === 'decimal') return true;
      if (!Array.isArray(v.values) || v.values.length === 0) return false;
      const joined = v.values.join(',');
      return joined.length <= 245;
    });
    if (validItems.length === 0) continue;

    const dvTags = validItems
      .map((v) => {
        const dvType = v.validationType || 'list';
        const errStyle = v.errorStyle || 'stop';
        const promptAttr = v.prompt
          ? ` promptTitle="${escapeXml(v.promptTitle || 'Panduan Isi')}" prompt="${escapeXml(v.prompt)}"`
          : '';
        if (dvType === 'whole' || dvType === 'decimal') {
          const minVal = v.min ?? 0;
          const maxVal = v.max ?? 100;
          return `<dataValidation type="${dvType}" operator="between" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorStyle="${errStyle}"${promptAttr} sqref="${v.sqref}"><formula1>${minVal}</formula1><formula2>${maxVal}</formula2></dataValidation>`;
        }
        const formulaBody = v.formula1Ref
          ? escapeXml(v.formula1Ref)
          : escapeXml(`"${v.values.join(',')}"`);
        return `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorStyle="${errStyle}"${promptAttr} sqref="${v.sqref}"><formula1>${formulaBody}</formula1></dataValidation>`;
      })
      .join('');

    const dvBlock = `<dataValidations count="${validItems.length}">${dvTags}</dataValidations>`;

    if (xml.includes('<pageMargins')) {
      xml = xml.replace('<pageMargins', `${dvBlock}<pageMargins`);
    } else if (xml.includes('<pageSetup')) {
      xml = xml.replace('<pageSetup', `${dvBlock}<pageSetup`);
    } else {
      xml = xml.replace('</worksheet>', `${dvBlock}</worksheet>`);
    }

    zip.file(sheetPath, xml);
  }

  return zip.generateAsync({ type: 'uint8array' });
}

async function downloadWorkbookWithDropdowns(wb, fileName, sheetValidations = {}) {
  const bytes = await buildWorkbookWithDropdownsBuffer(wb, sheetValidations);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

function findCol(lowerHeaders, candidates) {
  for (const cand of candidates) {
    const idx = lowerHeaders.findIndex((h) => h === cand || h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

function findHeaderRowIndex(matrix, requiredCandidates = ['nama']) {
  for (let i = 0; i < Math.min(10, matrix.length); i++) {
    const firstCell = String(matrix[i]?.[0] || '').trim().toUpperCase();
    if (firstCell.startsWith('PETUNJUK')) continue;
    const lh = (matrix[i] || []).map((c) => String(c || '').trim().toLowerCase());
    if (requiredCandidates.every((kw) => lh.some((h) => h === kw || h.includes(kw)))) {
      return i;
    }
  }
  return 0;
}

function buildStudentMatcher(students) {
  const byNisn = new Map(students.filter((s) => s.nisn).map((s) => [String(s.nisn).trim(), s]));
  const byNis = new Map(students.filter((s) => s.nis).map((s) => [String(s.nis).trim(), s]));
  const byNama = new Map(students.map((s) => [s.nama.trim().toLowerCase(), s]));
  return (nisnRaw, nisRaw, namaRaw) =>
    (nisnRaw && byNisn.get(String(nisnRaw).trim())) ||
    (nisRaw && byNis.get(String(nisRaw).trim())) ||
    (namaRaw && byNama.get(String(namaRaw).trim().toLowerCase())) ||
    null;
}

/**
 * 1. Template Database Siswa (dengan Petunjuk Pengisian, Header Jelas & Dropdown JK / Agama / Rombel)
 */
export async function exportSiswaTemplateXlsx({ students = [], classes = [], classId = '' }) {
  const petunjuk = [
    'PETUNJUK PENGISIAN: Jangan ubah judul kolom di baris ke-2. Isi Nama, NIPD/NISN, pilih JK (L/P), Agama, serta Rombel Saat Ini (kelas otomatis dibuat bila belum ada).',
  ];
  const headers = [
    'No',
    'Nama',
    'NIPD',
    'NISN',
    'JK',
    'Tempat Lahir',
    'Tanggal Lahir',
    'NIK',
    'Agama',
    'Alamat',
    'HP',
    'Nama Ayah',
    'Pekerjaan Ayah',
    'Nama Ibu',
    'Pekerjaan Ibu',
    'Sekolah Asal',
    'Rombel Saat Ini',
  ];

  const defaultClass = classId || classes[0]?.id || 'Kelas 1A';
  const source = classId ? students.filter((s) => s.classId === classId) : students;
  const rows =
    source.length > 0
      ? source.map((st, idx) => [
          st.no || idx + 1,
          st.nama,
          st.nis || '',
          st.nisn || '',
          st.jk || 'L',
          st.tempatLahir || '',
          st.tanggalLahir || '',
          st.nik || '',
          st.agama || 'Islam',
          st.alamat || '',
          st.hp || '',
          st.ayah?.nama || '',
          st.ayah?.pekerjaan || '',
          st.ibu?.nama || '',
          st.ibu?.pekerjaan || '',
          st.sekolahAsal || '',
          st.classId || defaultClass,
        ])
      : [
          [
            1,
            'Contoh Nama Siswa',
            '72026999',
            '0123456789',
            'L',
            'Bekasi',
            '2019-05-12',
            '',
            'Islam',
            'Perum Villa Mutiara',
            '08123456789',
            'Nama Ayah',
            'Karyawan',
            'Nama Ibu',
            'Ibu Rumah Tangga',
            'TK Mutiara',
            defaultClass,
          ],
        ];

  const ws = XLSX.utils.aoa_to_sheet([petunjuk, headers, ...rows]);
  ws['!cols'] = headers.map((_, i) => ({ wch: i === 1 || i === 9 ? 28 : 17 }));

  const classOptions = classes.length
    ? classes.map((c) => c.id)
    : Array.from(new Set(students.map((s) => s.classId).filter(Boolean)));
  const wsGuide = XLSX.utils.aoa_to_sheet([
    ['PANDUAN KOLOM TEMPLATE DATA SISWA E-RAPOR'],
    ['KOLOM', 'KETERANGAN / ATURAN PENGISIAN'],
    ['Nama', 'Wajib diisi nama lengkap peserta didik.'],
    ['NIPD / NISN', 'Nomor induk siswa / NISN resmi (dipakai mencocokkan nilai & akun orang tua).'],
    ['JK', 'Dropdown: pilih L (Laki-laki) atau P (Perempuan).'],
    ['Tanggal Lahir', 'Format disarankan YYYY-MM-DD (mis. 2019-05-12).'],
    ['Agama', 'Dropdown: Islam, Kristen, Katolik, Hindu, Buddha, Konghucu.'],
    ['Rombel Saat Ini', 'Nama kelas siswa (mis. Kelas 1A). Jika belum ada di sistem, kelas otomatis terbuat saat diimpor.'],
    [],
    ['DAFTAR KELAS TERSEDIA SAAT INI'],
    ...(classOptions.length ? classOptions.map((c) => [c]) : [['(Belum ada kelas, isi nama kelas baru di kolom Rombel Saat Ini)']]),
  ]);
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 70 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DATA_SISWA');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'PANDUAN_SISWA');

  const maxRow = Math.max(rows.length + 30, 60);
  const validations = [
    { sqref: `E3:E${maxRow}`, values: ['L', 'P'], promptTitle: 'Jenis Kelamin', prompt: 'Pilih L atau P' },
    {
      sqref: `I3:I${maxRow}`,
      values: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'],
      errorStyle: 'information',
      promptTitle: 'Agama',
      prompt: 'Pilih agama dari daftar atau ketik manual',
    },
  ];
  if (classOptions.length > 0) {
    const joined = classOptions.join(',');
    validations.push(
      joined.length <= 245
        ? {
            sqref: `Q3:Q${maxRow}`,
            values: classOptions,
            errorStyle: 'information',
            promptTitle: 'Rombel Saat Ini',
            prompt: 'Pilih rombel yang ada atau ketik kelas baru',
          }
        : {
            sqref: `Q3:Q${maxRow}`,
            formula1Ref: `PANDUAN_SISWA!$A$11:$A$${10 + classOptions.length}`,
            errorStyle: 'information',
            promptTitle: 'Rombel Saat Ini',
            prompt: 'Pilih rombel dari daftar atau ketik kelas baru',
          }
    );
  }

  await downloadWorkbookWithDropdowns(
    wb,
    `Template_Siswa_SDIT_MI${classId ? '_' + classId.replace(/\s+/g, '_') : ''}.xlsx`,
    { 0: validations }
  );
}

/**
 * 2. Template & Import Kehadiran Bulanan (dengan Petunjuk, Header & Validasi Angka 0-31)
 */
export async function exportAbsensiTemplateXlsx({ classId, students, absensiMap, semester = 'Ganjil' }) {
  const months = semester === 'Genap' ? MONTHS_GENAP : MONTHS_GANJIL;
  const petunjuk = [
    `PETUNJUK PENGISIAN (${classId || 'Kelas'} - Semester ${semester}): Isi angka bulat jumlah hari Sakit (S), Izin (I), dan Alpha (A) pada baris siswa. Jangan ubah kolom NO, NIS, NISN, atau header baris ke-2.`,
  ];
  const header1 = [
    'NO',
    'NIS',
    'NISN',
    'NAMA SISWA',
    ...months.flatMap((m) => [`${m} - S`, `${m} - I`, `${m} - A`]),
  ];
  const rows = students.map((st) => {
    const ab = absensiMap?.[st.id] || {};
    return [
      st.no,
      st.nis || '',
      st.nisn || '',
      st.nama,
      ...months.flatMap((m) => [ab[m]?.s ?? 0, ab[m]?.i ?? 0, ab[m]?.a ?? 0]),
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([petunjuk, header1, ...rows]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 14 },
    { wch: 30 },
    ...months.flatMap(() => [{ wch: 12 }, { wch: 12 }, { wch: 12 }]),
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'KEHADIRAN');

  const lastRow = Math.max(rows.length + 2, 3);
  const lastCol = colIndexToLetter(3 + months.length * 3);
  await downloadWorkbookWithDropdowns(
    wb,
    `Template_Kehadiran_${semester}_${(classId || 'Kelas').replace(/\s+/g, '_')}.xlsx`,
    {
      0: [
        {
          sqref: `E3:${lastCol}${lastRow}`,
          validationType: 'whole',
          min: 0,
          max: 31,
          errorStyle: 'warning',
          promptTitle: 'Jumlah Hari (S/I/A)',
          prompt: 'Masukkan angka bulat 0 s/d 31 hari dalam satu bulan',
        },
      ],
    }
  );
}

export async function importAbsensiXlsx(file, { students, semester = 'Ganjil' }) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (matrix.length < 2) throw new Error('File kehadiran kosong.');

  const headerIdx = findHeaderRowIndex(matrix, ['nama']);
  const lowerHeaders = matrix[headerIdx].map((c) => String(c).trim().toLowerCase());
  const colNis = findCol(lowerHeaders, ['nis', 'nipd']);
  const colNisn = findCol(lowerHeaders, ['nisn']);
  const colNama = findCol(lowerHeaders, ['nama']);
  if (colNama === -1) throw new Error('Kolom NAMA SISWA tidak ditemukan.');

  const months = semester === 'Genap' ? MONTHS_GENAP : MONTHS_GANJIL;
  const colMap = [];
  months.forEach((m) => {
    const ml = m.toLowerCase();
    ['s', 'i', 'a'].forEach((f) => {
      const idx = lowerHeaders.findIndex((h) => h === `${ml} - ${f}` || h === `${ml}_${f}`);
      if (idx !== -1) colMap.push({ colIdx: idx, month: m, field: f });
    });
  });

  const matchStudent = buildStudentMatcher(students);
  const updates = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const st = matchStudent(
      colNisn !== -1 ? row[colNisn] : '',
      colNis !== -1 ? row[colNis] : '',
      row[colNama]
    );
    if (!st) continue;
    const monthsPatch = {};
    colMap.forEach(({ colIdx, month, field }) => {
      const val = Math.max(0, parseInt(row[colIdx] || '0', 10) || 0);
      if (!monthsPatch[month]) monthsPatch[month] = {};
      monthsPatch[month][field] = val;
    });
    updates.push({ studentId: st.id, monthsPatch });
  }
  return { updates, matchedCount: updates.length };
}

/**
 * 3. Template & Import Ekstrakurikuler (dengan Petunjuk, Header, Dropdown YA/TIDAK & Validasi Nilai)
 */
export async function exportEkskulTemplateXlsx({
  classId,
  students,
  ekskul,
  ekskulDataMap,
  subPeriode = 'SAS',
}) {
  const petunjuk = [
    `PETUNJUK PENGISIAN (${ekskul.nama} • ${classId} • ${subPeriode}): Pilih AKTIF = YA / TIDAK pada dropdown kolom E, lalu isi JML PERTEMUAN, S/I/A, dan Nilai 0-100.`,
  ];
  const headers = [
    'NO',
    'NIS',
    'NISN',
    'NAMA SISWA',
    'AKTIF (YA/TIDAK)',
    'JML PERTEMUAN',
    'S',
    'I',
    'A',
    'NILAI PRAKTIK',
    'NILAI PARTISIPASI',
    'NILAI SIKAP',
  ];
  const rows = students.map((st) => {
    const entry = ekskulDataMap?.[st.id]?.[subPeriode]?.[ekskul.id] || {};
    return [
      st.no,
      st.nis || '',
      st.nisn || '',
      st.nama,
      entry.aktif ? 'YA' : 'TIDAK',
      entry.totalPertemuan ?? 12,
      entry.s ?? 0,
      entry.i ?? 0,
      entry.a ?? 0,
      entry.nilai?.praktik ?? '',
      entry.nilai?.partisipasi ?? '',
      entry.nilai?.sikap ?? '',
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([petunjuk, headers, ...rows]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 14 },
    { wch: 28 },
    { wch: 18 },
    { wch: 15 },
    { wch: 6 },
    { wch: 6 },
    { wch: 6 },
    { wch: 15 },
    { wch: 17 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'EKSKUL');

  const lastRow = Math.max(rows.length + 2, 3);
  await downloadWorkbookWithDropdowns(
    wb,
    `Template_Ekskul_${ekskul.nama.replace(/\s+/g, '_')}_${subPeriode}_${(classId || 'Kelas').replace(/\s+/g, '_')}.xlsx`,
    {
      0: [
        {
          sqref: `E3:E${lastRow}`,
          values: ['YA', 'TIDAK'],
          promptTitle: 'Keaktifan Ekskul',
          prompt: 'Pilih YA (mengikuti) atau TIDAK',
        },
        {
          sqref: `F3:I${lastRow}`,
          validationType: 'whole',
          min: 0,
          max: 100,
          errorStyle: 'warning',
          promptTitle: 'Kehadiran Ekskul',
          prompt: 'Isi angka bulat jumlah pertemuan / S / I / A',
        },
        {
          sqref: `J3:L${lastRow}`,
          validationType: 'decimal',
          min: 0,
          max: 100,
          errorStyle: 'warning',
          promptTitle: 'Skor Nilai (0-100)',
          prompt: 'Isi nilai angka 0 s/d 100',
        },
      ],
    }
  );
}

export async function importEkskulXlsx(file, { students }) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (matrix.length < 2) throw new Error('File ekstrakurikuler kosong.');

  const headerIdx = findHeaderRowIndex(matrix, ['nama']);
  const lh = matrix[headerIdx].map((c) => String(c).trim().toLowerCase());
  const colNis = findCol(lh, ['nis']);
  const colNisn = findCol(lh, ['nisn']);
  const colNama = findCol(lh, ['nama']);
  const colAktif = findCol(lh, ['aktif']);
  const colPert = findCol(lh, ['pertemuan']);
  const colS = lh.findIndex((h) => h === 's');
  const colI = lh.findIndex((h) => h === 'i');
  const colA = lh.findIndex((h) => h === 'a');
  const colPrak = findCol(lh, ['praktik']);
  const colPart = findCol(lh, ['partisipasi']);
  const colSikap = findCol(lh, ['sikap']);

  const matchStudent = buildStudentMatcher(students);
  const updates = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const st = matchStudent(
      colNisn !== -1 ? row[colNisn] : '',
      colNis !== -1 ? row[colNis] : '',
      colNama !== -1 ? row[colNama] : ''
    );
    if (!st) continue;
    const aktifStr = colAktif !== -1 ? String(row[colAktif] || '').trim().toUpperCase() : 'TIDAK';
    const aktif = aktifStr === 'YA' || aktifStr === '1' || aktifStr === 'TRUE' || aktifStr === 'AKTIF';
    updates.push({
      studentId: st.id,
      patch: {
        aktif,
        totalPertemuan: colPert !== -1 ? Number(row[colPert]) || 12 : 12,
        s: colS !== -1 ? Number(row[colS]) || 0 : 0,
        i: colI !== -1 ? Number(row[colI]) || 0 : 0,
        a: colA !== -1 ? Number(row[colA]) || 0 : 0,
        nilai: {
          praktik: colPrak !== -1 ? toNumberOrNull(row[colPrak]) ?? '' : '',
          partisipasi: colPart !== -1 ? toNumberOrNull(row[colPart]) ?? '' : '',
          sikap: colSikap !== -1 ? toNumberOrNull(row[colSikap]) ?? '' : '',
        },
      },
    });
  }
  return { updates, matchedCount: updates.length };
}

/**
 * 4. Template & Import Profil Lulusan (dengan Petunjuk, Header, Panduan Rubrik & Dropdown 1,2,3,4)
 */
export async function exportProfilTemplateXlsx({
  classId,
  students,
  profilRubrik,
  profilNilaiMap,
}) {
  const petunjuk = [
    `PETUNJUK PENGISIAN (${classId || 'Kelas'}): Pilih angka skor 1 s/d 4 pada dropdown kolom dimensi. Jangan ubah header baris ke-2.`,
  ];
  const headers = ['NO', 'NIS', 'NISN', 'NAMA SISWA', ...profilRubrik.map((d) => d.dimensi || d.nama)];
  const infoRow = ['-', '-', '-', 'Pilih dropdown 1 s/d 4 pada setiap dimensi', ...profilRubrik.map(() => '1 - 4')];
  const rows = students.map((st) => {
    const pn = profilNilaiMap?.[st.id] || {};
    return [st.no, st.nis || '', st.nisn || '', st.nama, ...profilRubrik.map((d) => pn[d.id] ?? 3)];
  });

  const ws = XLSX.utils.aoa_to_sheet([petunjuk, headers, infoRow, ...rows]);
  ws['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 14 }, { wch: 28 }, ...profilRubrik.map(() => ({ wch: 22 }))];

  const wsRubrik = XLSX.utils.aoa_to_sheet([
    ['PANDUAN SKOR RUBRIK PROFIL LULUSAN'],
    ['DIMENSI', 'ASPEK', 'SKOR 4 (Sangat Baik)', 'SKOR 3 (Baik)', 'SKOR 2 (Cukup)', 'SKOR 1 (Kurang)'],
    ...profilRubrik.map((d) => [
      d.dimensi || d.nama || '',
      d.aspek || '',
      d.rubrik?.['4']?.deskripsi || 'Sangat Baik',
      d.rubrik?.['3']?.deskripsi || 'Baik',
      d.rubrik?.['2']?.deskripsi || 'Cukup',
      d.rubrik?.['1']?.deskripsi || 'Kurang',
    ]),
  ]);
  wsRubrik['!cols'] = [{ wch: 26 }, { wch: 32 }, { wch: 30 }, { wch: 30 }, { wch: 30 }, { wch: 30 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'PROFIL_LULUSAN');
  XLSX.utils.book_append_sheet(wb, wsRubrik, 'PANDUAN_RUBRIK');

  const lastRow = Math.max(rows.length + 3, 4);
  const lastCol = colIndexToLetter(3 + Math.max(1, profilRubrik.length));
  await downloadWorkbookWithDropdowns(
    wb,
    `Template_Profil_Lulusan_${(classId || 'Kelas').replace(/\s+/g, '_')}.xlsx`,
    {
      0: [
        {
          sqref: `E4:${lastCol}${lastRow}`,
          values: ['1', '2', '3', '4'],
          promptTitle: 'Skor Dimensi',
          prompt: '1=Kurang, 2=Cukup, 3=Baik, 4=Sangat Baik',
        },
      ],
    }
  );
}

export async function importProfilXlsx(file, { students, profilRubrik }) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (matrix.length < 2) throw new Error('File profil kosong.');

  const headerIdx = findHeaderRowIndex(matrix, ['nama']);
  const lh = matrix[headerIdx].map((c) => String(c).trim().toLowerCase());
  const colNis = findCol(lh, ['nis']);
  const colNisn = findCol(lh, ['nisn']);
  const colNama = findCol(lh, ['nama']);

  const dimCols = profilRubrik
    .map((d) => {
      const label = (d.dimensi || d.nama || '').toLowerCase();
      return {
        dimId: d.id,
        colIdx: lh.findIndex((h) => h === label || h === d.id.toLowerCase()),
      };
    })
    .filter((x) => x.colIdx !== -1);

  const matchStudent = buildStudentMatcher(students);
  const updates = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const namaStr = colNama !== -1 ? String(row[colNama] || '').trim() : '';
    if (!namaStr || namaStr.toLowerCase().includes('pilih dropdown') || namaStr.toLowerCase().includes('isi angka')) {
      continue;
    }
    const st = matchStudent(colNisn !== -1 ? row[colNisn] : '', colNis !== -1 ? row[colNis] : '', namaStr);
    if (!st) continue;
    const scores = {};
    dimCols.forEach(({ dimId, colIdx }) => {
      const n = Number(row[colIdx]);
      if (Number.isFinite(n) && n >= 1 && n <= 4) scores[dimId] = Math.round(n);
    });
    updates.push({ studentId: st.id, scores });
  }
  return { updates, matchedCount: updates.length };
}

/**
 * 5. Build Anabut Template Workbook + Native Excel Dropdowns:
 *    - Row 2 (JENIS SOAL): Dropdown PG, ISIAN, URAIAN (mengubah jenis soal langsung dari Excel!)
 *    - Row 3 (TP TERKAIT): Dropdown kode TP mapel (mengubah posisi TP nomor soal dari Excel!)
 *    - Row 5+ (JAWABAN SISWA): Dropdown B, HB, S (dengan errorStyle='information' agar skor angka tetap bisa diketik!)
 */
export async function buildAnabutTemplateBuffer({ classId, subjectConfig, session, students }) {
  const items = session?.items || [];
  const allTps = (subjectConfig?.babs || []).flatMap((b) => b.tps || []);
  const tpCodes = allTps.map((t) => t.kode);
  const pts = session?.pointsConfig || {};

  const row1 = ['NO', 'NIS', 'NISN', 'NAMA SISWA', ...items.map((it) => `NO_${it.no}`)];
  const row2 = [
    '-',
    '-',
    '-',
    'JENIS SOAL (Dropdown: PG / ISIAN / URAIAN)',
    ...items.map((it) => it.type || 'PG'),
  ];
  const row3 = [
    '-',
    '-',
    '-',
    'TP TERKAIT (Dropdown Kode TP)',
    ...items.map((it) => allTps.find((t) => t.id === it.tpId)?.kode || tpCodes[0] || '-'),
  ];
  const row4 = [
    '-',
    '-',
    '-',
    'JAWABAN (Pilih B / HB / S atau ketik poin)',
    ...items.map((it) => {
      const c = pts[it.type] || { benar: 1, salah: 0 };
      return c.hampirBenar !== null && c.hampirBenar !== undefined
        ? `B:${c.benar} HB:${c.hampirBenar} S:${c.salah}`
        : `B:${c.benar} S:${c.salah}`;
    }),
  ];

  const dataRows = students.map((st) => {
    const resp = session?.responses?.[st.id] || {};
    return [st.no, st.nis || '', st.nisn || '', st.nama, ...items.map((it) => resp[it.id] ?? '')];
  });

  const wsInput = XLSX.utils.aoa_to_sheet([row1, row2, row3, row4, ...dataRows]);
  wsInput['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 14 }, { wch: 34 }, ...items.map(() => ({ wch: 13 }))];

  const wsRef = XLSX.utils.aoa_to_sheet([
    ['KATEGORI JENIS SOAL BAKU ANABUT', 'POIN BENAR (B)', 'POIN HAMPIR BENAR (HB)', 'POIN SALAH (S)'],
    ['PG (Pilihan Ganda)', pts.PG?.benar ?? 1, '-', pts.PG?.salah ?? 0],
    ['ISIAN (Isian Singkat)', pts.ISIAN?.benar ?? 2, '-', pts.ISIAN?.salah ?? 0.5],
    ['URAIAN (Essai)', pts.URAIAN?.benar ?? 3, pts.URAIAN?.hampirBenar ?? 2.5, pts.URAIAN?.salah ?? 1],
    [],
    ['KODE TP', 'JUDUL BAB', 'DESKRIPSI TUJUAN PEMBELAJARAN'],
    ...(subjectConfig?.babs || []).flatMap((b) =>
      (b.tps || []).map((t) => [t.kode, b.nama, t.deskripsi || '-'])
    ),
  ]);
  wsRef['!cols'] = [{ wch: 24 }, { wch: 18 }, { wch: 48 }, { wch: 16 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsInput, 'ANABUT_INPUT');
  XLSX.utils.book_append_sheet(wb, wsRef, 'REFERENSI_SOAL_TP');

  const validations = [];
  if (items.length > 0) {
    const firstItemCol = colIndexToLetter(4); // E
    const lastItemCol = colIndexToLetter(3 + items.length);
    const lastStudentRow = Math.max(4 + students.length, 5);

    // Row 2: Dropdown PG, ISIAN, URAIAN for all item columns
    validations.push({
      sqref: `${firstItemCol}2:${lastItemCol}2`,
      values: ['PG', 'ISIAN', 'URAIAN'],
      errorStyle: 'stop',
      promptTitle: 'Jenis Soal',
      prompt: 'Pilih PG, ISIAN, atau URAIAN',
    });

    // Row 3: Dropdown active TP codes for all item columns
    if (tpCodes.length > 0) {
      const joinedTps = tpCodes.join(',');
      validations.push(
        joinedTps.length <= 245
          ? {
              sqref: `${firstItemCol}3:${lastItemCol}3`,
              values: tpCodes,
              errorStyle: 'stop',
              promptTitle: 'Kode TP',
              prompt: 'Pilih TP untuk nomor soal ini',
            }
          : {
              sqref: `${firstItemCol}3:${lastItemCol}3`,
              formula1Ref: `REFERENSI_SOAL_TP!$A$7:$A$${6 + tpCodes.length}`,
              errorStyle: 'stop',
              promptTitle: 'Kode TP',
              prompt: 'Pilih TP dari daftar referensi',
            }
      );
    }

    // Row 5+: Dropdown B / HB / S (information errorStyle allows custom numeric scores too!)
    items.forEach((it, idx) => {
      const colL = colIndexToLetter(4 + idx);
      validations.push({
        sqref: `${colL}5:${colL}${lastStudentRow}`,
        values: it.type === 'URAIAN' ? ['B', 'HB', 'S'] : ['B', 'S'],
        errorStyle: 'information',
        promptTitle: 'Skor / Status',
        prompt: 'Pilih B / HB / S atau ketik angka poin langsung',
      });
    });
  }

  return buildWorkbookWithDropdownsBuffer(wb, { 0: validations });
}

export async function exportAnabutTemplateXlsx({ classId, subjectConfig, session, students }) {
  const bytes = await buildAnabutTemplateBuffer({ classId, subjectConfig, session, students });
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Template_Anabut_${session?.kind || 'UH'}_${subjectConfig?.kode || 'MAPEL'}_${classId.replace(/\s+/g, '_')}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importAnabutXlsx(fileOrBuffer, { students, items = [], subjectConfig }) {
  const buf =
    fileOrBuffer instanceof ArrayBuffer || ArrayBuffer.isView(fileOrBuffer)
      ? fileOrBuffer
      : await fileOrBuffer.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

  let headerIdx = -1;
  for (let i = 0; i < Math.min(8, matrix.length); i++) {
    const lh = matrix[i].map((c) => String(c).trim().toLowerCase());
    if (lh.some((h) => h.includes('nama')) && lh.some((h) => h.startsWith('no_'))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) {
    throw new Error('Header kolom template Anabut (NAMA SISWA, NO_1, NO_2, ...) tidak ditemukan.');
  }

  const lh = matrix[headerIdx].map((c) => String(c).trim().toLowerCase());
  const colNis = findCol(lh, ['nis']);
  const colNisn = findCol(lh, ['nisn']);
  const colNama = findCol(lh, ['nama']);

  const allTps = (subjectConfig?.babs || []).flatMap((b) => b.tps || []);
  const tpByKode = new Map(allTps.map((t) => [t.kode.trim().toLowerCase(), t.id]));

  // Locate optional trigger rows (JENIS SOAL & TP TERKAIT)
  let jenisRowIdx = -1;
  let tpRowIdx = -1;
  for (let r = headerIdx + 1; r < Math.min(headerIdx + 5, matrix.length); r++) {
    const lbl = colNama !== -1 ? String(matrix[r][colNama] || '').trim().toLowerCase() : '';
    if (lbl.includes('jenis soal') || lbl.includes('jenis & tp')) jenisRowIdx = r;
    if (lbl.includes('tp terkait')) tpRowIdx = r;
  }

  // Parse item columns & update item types / TP mappings if modified in Excel dropdowns
  const itemCols = items
    .map((it) => ({
      itemId: it.id,
      colIdx: lh.findIndex((h) => h === `no_${it.no}` || h === String(it.no)),
    }))
    .filter((x) => x.colIdx !== -1);

  const updatedItems = items.map((it) => {
    const found = itemCols.find((c) => c.itemId === it.id);
    if (!found) return it;
    let nextType = it.type;
    let nextTpId = it.tpId;

    if (jenisRowIdx !== -1) {
      const rawJenis = String(matrix[jenisRowIdx][found.colIdx] || '').trim().toUpperCase();
      const firstToken = rawJenis.split('|')[0].trim();
      if (firstToken === 'PG' || firstToken === 'ISIAN' || firstToken === 'URAIAN') {
        nextType = firstToken;
      }
      if (rawJenis.includes('|') && tpRowIdx === -1) {
        const tpTok = rawJenis.split('|')[1].trim().toLowerCase();
        if (tpByKode.has(tpTok)) nextTpId = tpByKode.get(tpTok);
      }
    }
    if (tpRowIdx !== -1) {
      const rawTp = String(matrix[tpRowIdx][found.colIdx] || '').trim().toLowerCase();
      if (tpByKode.has(rawTp)) nextTpId = tpByKode.get(rawTp);
    }

    return { ...it, type: nextType, tpId: nextTpId };
  });

  const matchStudent = buildStudentMatcher(students);
  const responsesPatch = {};
  let matchedCount = 0;

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const namaStr = colNama !== -1 ? String(row[colNama] || '').trim() : '';
    const lowerNama = namaStr.toLowerCase();
    if (
      !namaStr ||
      lowerNama.includes('jenis soal') ||
      lowerNama.includes('tp terkait') ||
      lowerNama.includes('jawaban (pilih') ||
      lowerNama.includes('bobot / skor') ||
      lowerNama.includes('jenis & tp') ||
      lowerNama.includes('isi b /')
    ) {
      continue;
    }
    const st = matchStudent(colNisn !== -1 ? row[colNisn] : '', colNis !== -1 ? row[colNis] : '', namaStr);
    if (!st) continue;
    matchedCount += 1;
    const stMap = {};
    itemCols.forEach(({ itemId, colIdx }) => {
      const val = row[colIdx];
      if (val !== '' && val !== null && val !== undefined) {
        stMap[itemId] = typeof val === 'string' ? val.trim().toUpperCase() : val;
      }
    });
    responsesPatch[st.id] = stMap;
  }
  return { responsesPatch, matchedCount, updatedItems };
}
