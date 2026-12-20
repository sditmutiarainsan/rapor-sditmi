import * as XLSX from 'xlsx';
import { calcSubjectResult, roundNum, toNumberOrNull } from './raporCalculations.js';
import { buildWorkbookWithDropdownsBuffer } from './raporTemplatesHelper.js';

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

/**
 * Export per-subject Excel template containing Petunjuk row, exact Headers,
 * per-TP Formatif & Sumatif columns, UTS/STS, UAS/SAS, and Excel 0-100 validation triggers.
 */
export async function exportMapelTemplateXlsx({ classId, subjectConfig, students, gradesMap }) {
  const babs = subjectConfig.babs || [];
  const includeFormatif = subjectConfig.includeFormatif !== false;
  const wTpFmt = subjectConfig.bobotTp?.formatif ?? 50;
  const wTpSum = subjectConfig.bobotTp?.sumatif ?? 50;
  const allTps = babs.flatMap((b) =>
    (b.tps || []).map((t) => ({ ...t, babNama: b.nama, capaianBab: b.capaianBab || '' }))
  );

  const tpHeaders = includeFormatif
    ? allTps.flatMap((t) => [`${t.kode} (Formatif)`, `${t.kode} (Sumatif)`])
    : allTps.map((t) => `${t.kode} (Sumatif)`);

  const tpSubHeaders = includeFormatif
    ? allTps.flatMap((t) => [
        `${t.babNama} • Fmt (${wTpFmt}%): ${t.deskripsi || '-'}`,
        `[Terkunci - Isi via /anabut] ${t.babNama} • Sum (${wTpSum}%)`,
      ])
    : allTps.map((t) => `[Terkunci - Isi via /anabut] ${t.babNama} • Sumatif 100%`);

  // Sheet 1: INPUT_NILAI
  const petunjukRow = [
    `PETUNJUK PENGISIAN (${subjectConfig.nama} • ${classId}): Isi nilai 0-100 pada kolom Formatif TP, UTS/STS, dan UAS/SAS. Kolom [Terkunci - Isi via /anabut] otomatis disinkronkan dari menu /anabut.`,
  ];
  const headerRow1 = ['NO', 'NIS', 'NISN', 'NAMA SISWA', ...tpHeaders, 'UTS / STS', 'UAS / SAS'];
  const headerRow2 = [
    '-',
    '-',
    '-',
    'Keterangan (Jangan ubah baris ke-2)',
    ...tpSubHeaders,
    `Bobot ${subjectConfig.bobot?.sts ?? 20}%`,
    `Bobot ${subjectConfig.bobot?.sas ?? 20}%`,
  ];

  const dataRows = students.map((st) => {
    const g = gradesMap?.[st.id]?.[subjectConfig.kode] || {};
    const tpCells = includeFormatif
      ? allTps.flatMap((t) => [
          g.tpFormatifScores?.[t.id] ?? g.tpScores?.[t.id] ?? '',
          g.tpSumatifScores?.[t.id] ?? '',
        ])
      : allTps.map((t) => g.tpSumatifScores?.[t.id] ?? g.tpScores?.[t.id] ?? '');

    return [st.no, st.nis || '', st.nisn || '', st.nama, ...tpCells, g.sts ?? '', g.sas ?? ''];
  });

  const wsInput = XLSX.utils.aoa_to_sheet([petunjukRow, headerRow1, headerRow2, ...dataRows]);
  wsInput['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 14 },
    { wch: 30 },
    ...tpHeaders.map(() => ({ wch: 18 })),
    { wch: 12 },
    { wch: 12 },
  ];

  // Sheet 2: STRUKTUR_BOBOT
  const infoRows = [
    ['TEMPLATE NILAI MATA PELAJARAN', subjectConfig.nama],
    ['Kelas', classId],
    ['Kode Mapel', subjectConfig.kode],
    ['KKM', subjectConfig.kkm],
    ['Bobot Rata-Rata TP (%)', subjectConfig.bobot?.formatif ?? 60],
    ['Bobot UTS / STS (%)', subjectConfig.bobot?.sts ?? 20],
    ['Bobot UAS / SAS (%)', subjectConfig.bobot?.sas ?? 20],
    ['Libatkan Formatif pada TP', includeFormatif ? 'Ya' : 'Tidak (100% Sumatif TP)'],
    ['Bobot Formatif TP (%)', includeFormatif ? wTpFmt : 0],
    ['Bobot Sumatif TP (%)', includeFormatif ? wTpSum : 100],
    [],
    ['JUDUL BAB', 'CAPAIAN BAB', 'KODE TP', 'DESKRIPSI TUJUAN PEMBELAJARAN'],
    ...allTps.map((t) => [t.babNama, t.capaianBab || '-', t.kode, t.deskripsi || '-']),
  ];
  const wsInfo = XLSX.utils.aoa_to_sheet(infoRows);
  wsInfo['!cols'] = [{ wch: 22 }, { wch: 42 }, { wch: 14 }, { wch: 54 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsInput, 'INPUT_NILAI');
  XLSX.utils.book_append_sheet(wb, wsInfo, 'STRUKTUR_BOBOT');

  const lastRow = Math.max(dataRows.length + 3, 4);
  const lastScoreCol = colIndexToLetter(3 + tpHeaders.length + 2);
  const bytes = await buildWorkbookWithDropdownsBuffer(wb, {
    0: [
      {
        sqref: `E4:${lastScoreCol}${lastRow}`,
        validationType: 'decimal',
        min: 0,
        max: 100,
        errorStyle: 'warning',
        promptTitle: 'Rentang Nilai (0-100)',
        prompt: 'Ketik nilai angka 0 s/d 100 (kolom Sumatif TP tetap diisi dari /anabut)',
      },
    ],
  });

  const safeClass = classId.replace(/\s+/g, '_');
  const safeSubj = subjectConfig.kode.replace(/[^a-zA-Z0-9]+/g, '_');
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Template_Nilai_${safeSubj}_${safeClass}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Parse uploaded Excel template/sheet and map scores back to students,
 * tpFormatifScores, tpSumatifScores, sts, and sas.
 */
export async function importMapelGradesXlsx(file, { students, subjectConfig }) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toUpperCase().includes('INPUT')) || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

  let headerIdx = -1;
  for (let i = 0; i < Math.min(10, matrix.length); i++) {
    const lower = matrix[i].map((c) => String(c).trim().toLowerCase());
    if (lower.some((h) => h.includes('nama')) && lower.some((h) => h.includes('nis') || h.includes('tp'))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) {
    throw new Error('Header kolom template (NAMA SISWA, TP, UTS/STS, UAS/SAS) tidak ditemukan.');
  }

  const headers = matrix[headerIdx].map((c) => String(c).trim());
  const lowerHeaders = headers.map((h) => h.toLowerCase());

  const colNis = lowerHeaders.findIndex((h) => h === 'nis' || h === 'nipd');
  const colNisn = lowerHeaders.findIndex((h) => h === 'nisn');
  const colNama = lowerHeaders.findIndex((h) => h.includes('nama'));
  const colSts = lowerHeaders.findIndex((h) => h.includes('uts') || h.includes('sts'));
  const colSas = lowerHeaders.findIndex((h) => h.includes('uas') || h.includes('sas'));

  const allTps = (subjectConfig.babs || []).flatMap((b) => b.tps || []);
  const tpFmtColMap = [];
  const tpSumColMap = [];

  allTps.forEach((tp) => {
    const kodeL = tp.kode.toLowerCase();
    const fmtIdx = lowerHeaders.findIndex(
      (h) => h === `${kodeL} (formatif)` || h === `${kodeL} (fmt)` || h === `${kodeL} formatif`
    );
    const sumIdx = lowerHeaders.findIndex(
      (h) => h === `${kodeL} (sumatif)` || h === `${kodeL} (sum)` || h === `${kodeL} sumatif`
    );
    const legacyIdx = lowerHeaders.findIndex((h) => h === kodeL || h === tp.id.toLowerCase());

    if (fmtIdx !== -1) tpFmtColMap.push({ colIdx: fmtIdx, tpId: tp.id });
    if (sumIdx !== -1) tpSumColMap.push({ colIdx: sumIdx, tpId: tp.id });
    else if (legacyIdx !== -1 && fmtIdx === -1) {
      tpSumColMap.push({ colIdx: legacyIdx, tpId: tp.id });
    }
  });

  const byNisn = new Map(students.filter((s) => s.nisn).map((s) => [String(s.nisn).trim(), s]));
  const byNis = new Map(students.filter((s) => s.nis).map((s) => [String(s.nis).trim(), s]));
  const byNama = new Map(students.map((s) => [s.nama.trim().toLowerCase(), s]));

  const clampScore = (raw) => {
    const n = toNumberOrNull(raw);
    if (n === null) return undefined;
    return Math.min(100, Math.max(0, roundNum(n, 2)));
  };

  const updates = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const namaRaw = colNama !== -1 ? String(row[colNama] || '').trim() : '';
    if (!namaRaw || namaRaw.toLowerCase().includes('keterangan')) continue;

    const nisnRaw = colNisn !== -1 ? String(row[colNisn] || '').trim() : '';
    const nisRaw = colNis !== -1 ? String(row[colNis] || '').trim() : '';

    const matchedStudent =
      (nisnRaw && byNisn.get(nisnRaw)) ||
      (nisRaw && byNis.get(nisRaw)) ||
      byNama.get(namaRaw.toLowerCase());

    if (!matchedStudent) continue;

    const tpFormatifScores = {};
    tpFmtColMap.forEach(({ colIdx, tpId }) => {
      const val = clampScore(row[colIdx]);
      if (val !== undefined) tpFormatifScores[tpId] = val;
    });

    // Sumatif TP dikunci di Rapor dan hanya diisi melalui /anabut -> tidak ditimpa dari Excel Rapor
    const sts = colSts !== -1 ? clampScore(row[colSts]) : undefined;
    const sas = colSas !== -1 ? clampScore(row[colSas]) : undefined;

    updates.push({
      studentId: matchedStudent.id,
      tpFormatifScores,
      sts,
      sas,
    });
  }

  return { updates, matchedCount: updates.length };
}

/**
 * Export full detailed per-subject Rekap with Judul Bab, Capaian Bab, Nilai TP (Fmt/Sum/Nilai),
 * Rata-Rata TP, UTS/STS, UAS/SAS, and exact weighted multiplier contributions to Excel (.xlsx).
 */
export function exportMapelRekapXlsx({
  classId,
  subjectConfig,
  legerRows,
  gradesMap,
  predikatRules,
  deskripsiMode = 'tp',
}) {
  const babs = subjectConfig.babs || [];
  const allTps = babs.flatMap((b) => (b.tps || []).map((t) => ({ ...t, babNama: b.nama })));

  const wTpRapor = subjectConfig.bobot?.formatif ?? 60;
  const wSts = subjectConfig.bobot?.sts ?? 20;
  const wSas = subjectConfig.bobot?.sas ?? 20;

  const headers = [
    'NO',
    'NIS',
    'NAMA SISWA',
    ...allTps.map((t) => `${t.babNama} - ${t.kode} (Nilai TP)`),
    ...babs.map((b) => `NA ${b.nama}`),
    'RATA-RATA TP',
    `BOBOT TP (${wTpRapor}%)`,
    'UTS / STS',
    `BOBOT UTS/STS (${wSts}%)`,
    'UAS / SAS',
    `BOBOT UAS/SAS (${wSas}%)`,
    'NILAI AKHIR RAPOR',
    'PREDIKAT',
    `STATUS (KKM ${subjectConfig.kkm})`,
    `DESKRIPSI (${deskripsiMode === 'bab' ? 'CAPAIAN BAB' : 'CAPAIAN TP'})`,
  ];

  const rows = legerRows.map(({ student }) => {
    const raw = gradesMap?.[student.id]?.[subjectConfig.kode] || {};
    const res = calcSubjectResult(raw, subjectConfig, predikatRules, deskripsiMode);

    const kTp = res.rataRataTP !== null ? roundNum(res.rataRataTP * (wTpRapor / 100), 2) : 0;
    const kSts = res.sts !== null ? roundNum(res.sts * (wSts / 100), 2) : 0;
    const kSas = res.sas !== null ? roundNum(res.sas * (wSas / 100), 2) : 0;

    return [
      student.no,
      student.nis || '',
      student.nama,
      ...allTps.map((t) => res.tpResults?.[t.id]?.nilai ?? ''),
      ...babs.map((b) => res.babResults?.[b.id]?.na ?? ''),
      res.rataRataTP ?? '',
      res.rataRataTP !== null ? kTp : '',
      res.sts ?? '',
      res.sts !== null ? kSts : '',
      res.sas ?? '',
      res.sas !== null ? kSas : '',
      res.nilaiRaporSAS ?? '',
      res.predikatSAS?.huruf || '-',
      res.ketSAS,
      [res.deskripsiTertinggi, res.deskripsiTerendah].filter(Boolean).join(' '),
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'REKAP_MAPEL');

  const safeClass = classId.replace(/\s+/g, '_');
  const safeSubj = subjectConfig.kode.replace(/[^a-zA-Z0-9]+/g, '_');
  XLSX.writeFile(wb, `Rekap_Lengkap_${safeSubj}_${safeClass}.xlsx`);
}
