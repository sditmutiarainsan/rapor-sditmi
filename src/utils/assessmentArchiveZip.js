import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import JSZip from 'jszip';
import {
  MONTHS_GANJIL,
  MONTHS_GENAP,
  toNumberOrNull,
  formatScore,
  roundNum,
  calcClassLeger,
  resolveEffectiveSubjectConfig,
} from './raporCalculations.js';
import {
  calcAnabutSummary,
  createDefaultPointsConfig,
} from './anabutCalculations.js';

export function sanitizeZipName(str) {
  return String(str || 'file')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 72);
}

function hasAnySubjectScore(subjKode, students = [], gradesMap = {}) {
  return students.some((st) => {
    const g = gradesMap?.[st.id]?.[subjKode];
    if (!g) return false;
    if (toNumberOrNull(g.sts) !== null || toNumberOrNull(g.sas) !== null) return true;
    const maps = [g.tpScores, g.tpFormatifScores, g.tpSumatifScores, g.uhScores];
    return maps.some(
      (m) => m && Object.values(m).some((v) => toNumberOrNull(v) !== null)
    );
  });
}

function hasAnyAnabutEntry(session, students = []) {
  if (!session || !Array.isArray(session.items) || session.items.length === 0) return false;
  return students.some((st) => {
    const stResp = session.responses?.[st.id];
    if (!stResp) return false;
    return session.items.some((it) => {
      const val = stResp[it.id];
      return val !== null && val !== undefined && String(val).trim() !== '';
    });
  });
}

function hasAnyAbsensiEntry(students = [], absensiMap = {}, semester = 'Ganjil') {
  const months = semester === 'Genap' ? MONTHS_GENAP : MONTHS_GANJIL;
  return students.some((st) =>
    months.some((m) => {
      const entry = absensiMap?.[st.id]?.[m];
      return entry && ((Number(entry.s) || 0) > 0 || (Number(entry.i) || 0) > 0 || (Number(entry.a) || 0) > 0);
    })
  );
}

function hasAnyEkskulEntry(students = [], ekskulDataMap = {}, subPeriode = 'SAS') {
  return students.some((st) => {
    const bucket = ekskulDataMap?.[st.id]?.[subPeriode] || {};
    return Object.values(bucket).some(
      (ek) =>
        ek &&
        (ek.nilai !== undefined && ek.nilai !== null && ek.nilai !== '' ||
          Number(ek.hadir) > 0)
    );
  });
}

function hasAnyProfilEntry(students = [], profilNilaiMap = {}) {
  return students.some((st) => {
    const p = profilNilaiMap?.[st.id];
    return p && Object.keys(p).length > 0;
  });
}

function drawSchoolBanner(doc, school = {}, title = '', subtitle = '') {
  const pageW = doc.internal.pageSize.getWidth();
  let y = 11;

  if (typeof school?.kopUrl === 'string' && school.kopUrl.startsWith('data:image/')) {
    try {
      const fmt = school.kopUrl.includes('image/png') ? 'PNG' : 'JPEG';
      const imgW = Math.min(pageW - 24, 182);
      const imgH = 22;
      doc.addImage(school.kopUrl, fmt, (pageW - imgW) / 2, y, imgW, imgH);
      y += imgH + 4;
    } catch {
      y += 2;
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 62, 50);
    doc.text(String(school?.nama || 'SDIT MUTIARA INSAN').toUpperCase(), pageW / 2, y + 4, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(String(school?.alamat || ''), pageW / 2, y + 9, { align: 'center' });
    doc.setDrawColor(17, 62, 50);
    doc.setLineWidth(0.5);
    doc.line(12, y + 12, pageW - 12, y + 12);
    y += 16;
  }

  if (title) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(17, 28, 24);
    doc.text(title, pageW / 2, y + 3, { align: 'center' });
    y += 5;
  }
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(subtitle, pageW / 2, y + 3, { align: 'center' });
    y += 6;
  }
  return y + 1;
}

export function buildRaporSiswaPdfBytes({
  school,
  currentClass,
  waliName,
  subjects,
  row,
  effectiveAcademic,
  activeSubPeriode = 'SAS',
  approval = {},
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { student } = row;
  const isSTS = activeSubPeriode === 'STS';
  const semText = effectiveAcademic.semester === 'Genap' ? 'II (Dua)' : 'I (Satu)';
  const subTitle = isSTS
    ? `SUMATIF TENGAH SEMESTER ${String(effectiveAcademic.semester || '').toUpperCase()}`
    : `SUMATIF AKHIR SEMESTER ${String(effectiveAcademic.semester || '').toUpperCase()}`;

  let y = drawSchoolBanner(doc, school, 'LAPORAN HASIL BELAJAR PESERTA DIDIK', subTitle);

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 1.2, textColor: [17, 28, 24] },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: 'bold' },
      1: { cellWidth: 66 },
      2: { cellWidth: 26, fontStyle: 'bold' },
      3: { cellWidth: 68 },
    },
    body: [
      ['Nama', `: ${student.nama}`, 'Kelas', `: ${String(currentClass.nama || '').replace('Kelas ', '')}`],
      ['NIS / NISN', `: ${student.nis || '-'} / ${student.nisn || '-'}`, 'Fase', `: ${currentClass.fase || '-'}`],
      ['Sekolah', `: ${school?.nama || '-'}`, 'Semester', `: ${semText}`],
      ['Alamat', `: ${school?.alamat || '-'}`, 'Tahun Ajaran', `: ${effectiveAcademic.tahunAkademik}`],
    ],
  });

  y = doc.lastAutoTable.finalY + 3;

  const avg = isSTS ? row.avgSTS : row.avgSAS;
  const pred = isSTS ? row.predikatSTS : row.predikatSAS;
  const gradeBody = subjects.map((subj, idx) => {
    const res = row.subjectResults?.[subj.kode] || {};
    const val = isSTS ? res.sts : res.nilaiRaporSAS;
    const desc = isSTS
      ? res.ketSTS || '-'
      : [res.deskripsiTertinggi, res.deskripsiTerendah].filter(Boolean).join('\n\n');
    return [String(idx + 1), subj.nama, formatScore(val, isSTS ? 1 : 2), desc || '-'];
  });

  gradeBody.push([
    { content: 'Nilai Rata-Rata', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [246, 246, 242] } },
    { content: formatScore(avg, 2), styles: { fontStyle: 'bold', halign: 'center', fillColor: [246, 246, 242] } },
    { content: pred?.label || '-', styles: { fillColor: [246, 246, 242] } },
  ]);
  gradeBody.push([
    { content: 'Predikat', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [246, 246, 242] } },
    { content: pred?.huruf || '-', styles: { fontStyle: 'bold', halign: 'center', fillColor: [246, 246, 242] } },
    { content: '', styles: { fillColor: [246, 246, 242] } },
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2, valign: 'top' },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold' },
    head: [['No', 'Mata Pelajaran', 'Nilai Akhir', isSTS ? 'Keterangan' : 'Capaian Kompetensi / Keterangan']],
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 46, fontStyle: 'bold' },
      2: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 110 },
    },
    body: gradeBody,
  });

  y = doc.lastAutoTable.finalY + 4;

  // Profil Lulusan
  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8, cellPadding: 2.2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold' },
    head: [['Profil Lulusan']],
    body: [[row.profilNarasi || '-']],
  });

  y = doc.lastAutoTable.finalY + 4;

  // Ekstrakurikuler
  const ekskuls = isSTS ? row.ekskulSTS : row.ekskulSAS;
  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8, cellPadding: 1.8, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold' },
    head: [['No', 'Ekstrakurikuler', 'Nilai', 'Kehadiran (%)']],
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 112 },
      2: { cellWidth: 32, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 32, halign: 'center' },
    },
    body: (ekskuls || []).map((ek, idx) => [
      String(idx + 1),
      ek.nama,
      ek.nilaiRapor || '-',
      ek.kehadiranPersen === '-' ? '-' : `${ek.kehadiranPersen}%`,
    ]),
  });

  y = doc.lastAutoTable.finalY + 4;

  // Ketidakhadiran & Catatan
  const abs = isSTS ? row.absensiSummary.triwulan1 : row.absensiSummary.triwulan2;
  const catatan = isSTS ? row.catatanSTS : row.catatanSAS;
  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold' },
    head: [['Ketidakhadiran', 'Hari', 'Catatan Wali Kelas']],
    columnStyles: {
      0: { cellWidth: 44 },
      1: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 122 },
    },
    body: [
      ['Sakit', `${abs.s} hari`, { content: catatan || '-', rowSpan: 3, styles: { valign: 'middle' } }],
      ['Izin', `${abs.i} hari`],
      ['Tanpa Keterangan', `${abs.a} hari`],
    ],
  });

  y = doc.lastAutoTable.finalY + 6;
  if (y > 245) {
    doc.addPage();
    y = 18;
  }

  const tanggalRapor = isSTS ? effectiveAcademic.tanggalRaporSTS : effectiveAcademic.tanggalRaporSAS;
  const pageW = doc.internal.pageSize.getWidth();
  const waliToken = approval?.wali?.approved ? `[TTD Elektronik: ${approval.wali.token}]` : '(Belum ACC)';
  const kepsekToken = approval?.kepsek?.approved ? `[TTD Elektronik: ${approval.kepsek.token}]` : '(Belum ACC)';

  doc.setFontSize(8.5);
  doc.setTextColor(17, 28, 24);
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', 42, y, { align: 'center' });
  doc.text('Orang Tua / Wali Murid,', 42, y + 4.5, { align: 'center' });
  doc.text('( ........................................ )', 42, y + 22, { align: 'center' });

  doc.text(String(tanggalRapor || 'Cibitung'), pageW - 44, y, { align: 'center' });
  doc.text('Wali Kelas,', pageW - 44, y + 4.5, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setTextColor(21, 128, 61);
  doc.text(waliToken, pageW - 44, y + 14, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(17, 28, 24);
  doc.text(approval?.wali?.approvedBy || waliName || '-', pageW - 44, y + 22, { align: 'center' });

  const yKep = y + 30;
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', pageW / 2, yKep, { align: 'center' });
  doc.text(`Kepala ${school?.nama || 'Sekolah'},`, pageW / 2, yKep + 4.5, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setTextColor(21, 128, 61);
  doc.text(kepsekToken, pageW / 2, yKep + 13, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(17, 28, 24);
  doc.text(approval?.kepsek?.approvedBy || school?.kepalaSekolah || 'Kepala Sekolah', pageW / 2, yKep + 20, {
    align: 'center',
  });

  return doc.output('arraybuffer');
}

export function buildMapelRekapPdfBytes({
  school,
  classId,
  subjectConfig,
  legerRows,
  gradesMap,
  effectiveAcademic,
  waliName = '',
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const babs = subjectConfig?.babs || [];
  const allTps = babs.flatMap((b) => (b.tps || []).map((t) => ({ ...t, babNama: b.nama })));
  const wRapor = subjectConfig?.bobot || { formatif: 60, sts: 20, sas: 20 };

  let y = drawSchoolBanner(
    doc,
    school,
    `REKAP NILAI ${String(subjectConfig.nama || subjectConfig.kode).toUpperCase()} (${subjectConfig.kode}) — ${classId}`,
    `TA ${effectiveAcademic.tahunAkademik} • Smt ${effectiveAcademic.semester} • KKM ${subjectConfig.kkm} • Bobot: TP ${wRapor.formatif}% / STS ${wRapor.sts}% / SAS ${wRapor.sas}%`
  );

  // Student grade table
  const tpHeaders = allTps.map((t) => t.kode);
  const head = [['No', 'Nama Peserta Didik', ...tpHeaders, 'Rata TP', 'UTS/STS', 'UAS/SAS', 'NA Rapor', 'Pred', 'Ket']];
  const body = legerRows.map((row) => {
    const res = row.subjectResults?.[subjectConfig.kode] || {};
    const raw = gradesMap?.[row.student.id]?.[subjectConfig.kode] || {};
    const tpCells = allTps.map((tp) => {
      const val = res.tpResults?.[tp.id]?.nilai ?? raw.tpScores?.[tp.id];
      return val !== null && val !== undefined ? formatScore(val, 1) : '-';
    });
    return [
      String(row.student.no),
      row.student.nama,
      ...tpCells,
      formatScore(res.rataRataTP, 2),
      formatScore(res.sts, 1),
      formatScore(res.sas, 1),
      formatScore(res.nilaiRaporSAS, 2),
      res.predikatSAS?.huruf || '-',
      res.ketSAS || '-',
    ];
  });

  const colCount = head[0].length;
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    styles: {
      fontSize: colCount > 16 ? 6.5 : 7.5,
      cellPadding: 1.5,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 46, fontStyle: 'bold' },
    },
    head,
    body,
  });

  // BAB & TP reference below
  if (allTps.length > 0) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 5,
      margin: { left: 10, right: 10 },
      styles: { fontSize: 7.5, cellPadding: 1.6, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [239, 245, 251], textColor: [17, 28, 24], fontStyle: 'bold' },
      head: [['BAB', 'Kode TP', 'Deskripsi Tujuan Pembelajaran']],
      columnStyles: { 0: { cellWidth: 28 }, 1: { cellWidth: 22, fontStyle: 'bold' } },
      body: allTps.map((t) => [t.babNama, t.kode, t.deskripsi || '-']),
    });
  }

  if (waliName) {
    const endY = doc.lastAutoTable.finalY + 8;
    if (endY < 195) {
      doc.setFontSize(8);
      doc.text(`Guru Pengampu / Wali Kelas: ${waliName}`, 285, endY, { align: 'right' });
    }
  }

  return doc.output('arraybuffer');
}

export function buildAnabutPdfBytes({
  school,
  classId,
  subjectConfig,
  kind,
  session,
  students,
  effectiveAcademic,
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pointsConfig = session.pointsConfig || createDefaultPointsConfig();
  const scaleMin = session.scaleMin ?? 65;
  const scaleMax = session.scaleMax ?? 100;
  const useScale = session.useScale !== false;

  const summary = calcAnabutSummary({
    items: session.items || [],
    pointsConfig,
    responses: session.responses || {},
    students,
    scaleMin,
    scaleMax,
    useScale,
  });

  const allTps = (subjectConfig?.babs || []).flatMap((b) => b.tps || []);
  const tpLabel = (tpId) => allTps.find((t) => t.id === tpId)?.kode || '-';
  const items = session.items || [];

  const yStart = drawSchoolBanner(
    doc,
    school,
    `ANALISIS BUTIR SOAL (ANABUT ${kind}) — ${subjectConfig?.nama || subjectConfig?.kode} (${classId})`,
    `TA ${effectiveAcademic.tahunAkademik} • Smt ${effectiveAcademic.semester} • Skala PAP: ${
      useScale ? `${scaleMin}–${scaleMax}` : 'Murni 0–100%'
    } • Jumlah Butir: ${items.length}`
  );

  // Student score matrix
  const tpCols = kind === 'UH' ? summary.tpMeta : [];
  const head = [
    [
      'No',
      'Nama Peserta Didik',
      ...items.map((it) => `#${it.no}\n(${it.type})`),
      'Raw',
      'PAP%',
      'Skor',
      ...tpCols.map((m) => tpLabel(m.tpId)),
    ],
  ];

  const body = students.map((st) => {
    const res = summary.studentResults[st.id] || {};
    const itemCells = items.map((it) => {
      const v = session.responses?.[st.id]?.[it.id];
      return v !== undefined && v !== null && v !== '' ? String(v) : '-';
    });
    const tpScoreCells = tpCols.map((m) => {
      const sc = res.perTp?.[m.tpId]?.finalScore;
      return sc !== null && sc !== undefined ? formatScore(sc, 1) : '-';
    });
    return [
      String(st.no),
      st.nama,
      ...itemCells,
      res.totalRawPoints ?? '-',
      res.papTotalPct !== null && res.papTotalPct !== undefined ? `${res.papTotalPct}%` : '-',
      res.finalTotalScore !== null && res.finalTotalScore !== undefined ? formatScore(res.finalTotalScore, 1) : '-',
      ...tpScoreCells,
    ];
  });

  // Footer difficulty index summary row
  body.push([
    '',
    'Indeks Kesukaran (P)',
    ...summary.itemStats.map((st) => (st.pIndex !== null ? `${st.pIndex}\n(${st.difficultyLabel})` : '-')),
    '-',
    '-',
    '-',
    ...tpCols.map(() => ''),
  ]);

  autoTable(doc, {
    startY: yStart,
    margin: { left: 10, right: 10 },
    styles: {
      fontSize: items.length > 15 ? 6.5 : 7.5,
      cellPadding: 1.4,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 44, fontStyle: 'bold' },
    },
    head,
    body,
  });

  // Per-item difficulty table on next block
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 5,
    margin: { left: 10, right: 10 },
    styles: { fontSize: 7.5, cellPadding: 1.5, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [239, 245, 251], textColor: [17, 28, 24], fontStyle: 'bold' },
    head: [['No Soal', 'Jenis Soal', 'Kode TP', 'Terisi', 'Benar Penuh', 'Rata Skor', 'Indeks P', 'Kategori Kesukaran']],
    body: summary.itemStats.map((it) => [
      String(it.no),
      it.type,
      tpLabel(it.tpId),
      String(it.filledCount),
      String(it.fullCorrectCount),
      it.avgScore ?? '-',
      it.pIndex ?? '-',
      it.difficultyLabel,
    ]),
  });

  return doc.output('arraybuffer');
}

export function buildLegerPdfBytes({
  school,
  classId,
  leger,
  activeSubPeriode = 'SAS',
  effectiveAcademic,
  waliName = '',
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const isSTS = activeSubPeriode === 'STS';
  const subjects = leger.subjects || [];

  const y = drawSchoolBanner(
    doc,
    school,
    `LEGER NILAI ${activeSubPeriode} — ${classId.toUpperCase()}`,
    `TA ${effectiveAcademic.tahunAkademik} • Smt ${effectiveAcademic.semester} • Wali Kelas: ${waliName || '-'}`
  );

  const head = [
    ['No', 'Nama Peserta Didik', ...subjects.map((s) => s.kode), 'Jumlah', 'Rata2', 'Pred', 'Rank', 'S', 'I', 'A'],
  ];
  const body = (leger.rows || []).map((r) => {
    const abs = isSTS ? r.absensiSummary.triwulan1 : r.absensiSummary.triwulan2;
    return [
      String(r.student.no),
      r.student.nama,
      ...subjects.map((s) => {
        const res = r.subjectResults?.[s.kode];
        return formatScore(isSTS ? res?.sts : res?.nilaiRaporSAS, isSTS ? 1 : 2);
      }),
      formatScore(isSTS ? r.totalSTS : r.totalSAS, 1),
      formatScore(isSTS ? r.avgSTS : r.avgSAS, 2),
      isSTS ? r.predikatSTS?.huruf || '-' : r.predikatSAS?.huruf || '-',
      String(isSTS ? r.rankSTS : r.rankSAS),
      String(abs.s),
      String(abs.i),
      String(abs.a),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    styles: { fontSize: 7.5, cellPadding: 1.5, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 48, fontStyle: 'bold' },
    },
    head,
    body,
  });

  return doc.output('arraybuffer');
}

export function buildAbsensiPdfBytes({
  school,
  classId,
  students,
  absensiMap,
  effectiveAcademic,
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const months = effectiveAcademic.semester === 'Genap' ? MONTHS_GENAP : MONTHS_GANJIL;

  const y = drawSchoolBanner(
    doc,
    school,
    `REKAP KEHADIRAN BULANAN — ${classId.toUpperCase()}`,
    `TA ${effectiveAcademic.tahunAkademik} • Semester ${effectiveAcademic.semester}`
  );

  const head = [
    ['No', 'Nama Peserta Didik', ...months.map((m) => `${m}\n(S/I/A)`), 'Total S', 'Total I', 'Total A'],
  ];
  const body = students.map((st) => {
    let tS = 0;
    let tI = 0;
    let tA = 0;
    const mCells = months.map((m) => {
      const e = absensiMap?.[st.id]?.[m] || { s: 0, i: 0, a: 0 };
      tS += Number(e.s) || 0;
      tI += Number(e.i) || 0;
      tA += Number(e.a) || 0;
      return `${e.s || 0}/${e.i || 0}/${e.a || 0}`;
    });
    return [String(st.no), st.nama, ...mCells, String(tS), String(tI), String(tA)];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    styles: { fontSize: 7.5, cellPadding: 1.6, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold', halign: 'center' },
    columnStyles: { 0: { cellWidth: 8, halign: 'center' }, 1: { cellWidth: 50, fontStyle: 'bold' } },
    head,
    body,
  });

  return doc.output('arraybuffer');
}

export function buildEkskulPdfBytes({
  school,
  classId,
  legerRows,
  activeSubPeriode = 'SAS',
  effectiveAcademic,
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const isSTS = activeSubPeriode === 'STS';
  const y = drawSchoolBanner(
    doc,
    school,
    `REKAP EKSTRAKURIKULER (${activeSubPeriode}) — ${classId.toUpperCase()}`,
    `TA ${effectiveAcademic.tahunAkademik} • Semester ${effectiveAcademic.semester}`
  );

  const body = [];
  legerRows.forEach((row) => {
    const list = isSTS ? row.ekskulSTS : row.ekskulSAS;
    const summary = (list || [])
      .filter((ek) => ek.nilaiRapor && ek.nilaiRapor !== '-')
      .map((ek) => `${ek.nama}: ${ek.nilaiRapor} (${ek.kehadiranPersen}%)`)
      .join('\n');
    body.push([String(row.student.no), row.student.nama, summary || 'Belum ada nilai ekskul']);
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold' },
    head: [['No', 'Nama Peserta Didik', 'Rekap Ekstrakurikuler']],
    columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 56, fontStyle: 'bold' } },
    body,
  });

  return doc.output('arraybuffer');
}

export function buildProfilPdfBytes({
  school,
  classId,
  legerRows,
  profilRubrik = [],
  profilNilaiMap = {},
  effectiveAcademic,
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const y = drawSchoolBanner(
    doc,
    school,
    `REKAP PROFIL LULUSAN — ${classId.toUpperCase()}`,
    `TA ${effectiveAcademic.tahunAkademik} • Semester ${effectiveAcademic.semester}`
  );

  const head = [['No', 'Nama Peserta Didik', ...profilRubrik.map((d) => d.dimensi), 'Narasi Profil']];
  const body = legerRows.map((row) => {
    const sc = profilNilaiMap?.[row.student.id] || {};
    return [
      String(row.student.no),
      row.student.nama,
      ...profilRubrik.map((d) => String(sc[d.id] ?? '-')),
      row.profilNarasi || '-',
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    styles: { fontSize: 7.5, cellPadding: 1.6, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 8, halign: 'center' }, 1: { cellWidth: 48, fontStyle: 'bold' } },
    head,
    body,
  });

  return doc.output('arraybuffer');
}

function buildManifestPdfBytes({ school, title, subtitle, manifestItems = [] }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const y = drawSchoolBanner(doc, school, title, subtitle);

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [238, 246, 240], textColor: [17, 28, 24], fontStyle: 'bold' },
    head: [['No', 'Folder Arsip', 'Nama File PDF', 'Kategori']],
    columnStyles: { 0: { cellWidth: 10, halign: 'center' } },
    body: manifestItems.map((it, idx) => [String(idx + 1), it.folder, it.fileName, it.category]),
  });

  return doc.output('arraybuffer');
}

/**
 * Collect summary counts of filled assessments ready to be packaged in ZIP.
 */
export function collectFilledAssessmentSummary({
  data,
  currentPeriodStore,
  effectiveAcademic,
  activeSubPeriode = 'SAS',
  classId,
  activeUser,
}) {
  const role = activeUser?.role || 'wali_kelas';
  const deskripsiMode = data.school?.deskripsiMode || 'tp';
  const gradesMap = currentPeriodStore?.grades || {};
  const anabutMap = currentPeriodStore?.anabut || {};

  if (role === 'guru_mapel') {
    const targetClasses = activeUser?.assignedClasses?.length
      ? activeUser.assignedClasses
      : [classId];
    const subjKode = activeUser?.subjectKode;
    let mapelFiles = 0;
    let anabutFiles = 0;
    let studentsCount = 0;

    targetClasses.forEach((cid) => {
      const leger = calcClassLeger({
        students: data.students,
        classId: cid,
        periodStore: currentPeriodStore,
        masterSubjects: data.masterSubjects,
        predikatRules: data.predikatRules,
        ekskulList: data.ekskulList,
        profilRubrik: data.profilRubrik,
        semester: effectiveAcademic.semester,
        deskripsiMode,
      });
      const classStudents = leger.rows.map((r) => r.student);
      studentsCount += classStudents.length;
      if (subjKode && hasAnySubjectScore(subjKode, classStudents, gradesMap)) {
        mapelFiles += 1;
      }
      ['UH', 'STS', 'SAS'].forEach((kind) => {
        const sKey = `${cid}__${subjKode}__${kind}`;
        if (hasAnyAnabutEntry(anabutMap[sKey], classStudents)) {
          anabutFiles += 1;
        }
      });
    });

    return {
      scope: 'guru_mapel',
      raporCount: 0,
      mapelCount: mapelFiles,
      anabutCount: anabutFiles,
      legerCount: mapelFiles,
      extraCount: 0,
      studentsCount,
    };
  }

  const leger = calcClassLeger({
    students: data.students,
    classId,
    periodStore: currentPeriodStore,
    masterSubjects: data.masterSubjects,
    predikatRules: data.predikatRules,
    ekskulList: data.ekskulList,
    profilRubrik: data.profilRubrik,
    semester: effectiveAcademic.semester,
    deskripsiMode,
  });
  const classStudents = leger.rows.map((r) => r.student);
  const filledSubjects = leger.subjects.filter((s) =>
    hasAnySubjectScore(s.kode, classStudents, gradesMap)
  );
  let anabutCount = 0;
  leger.subjects.forEach((s) => {
    ['UH', 'STS', 'SAS'].forEach((kind) => {
      if (hasAnyAnabutEntry(anabutMap[`${classId}__${s.kode}__${kind}`], classStudents)) {
        anabutCount += 1;
      }
    });
  });

  const hasAbsensi = hasAnyAbsensiEntry(
    classStudents,
    currentPeriodStore?.absensi || {},
    effectiveAcademic.semester
  );
  const hasEkskul = hasAnyEkskulEntry(
    classStudents,
    currentPeriodStore?.ekskulData || {},
    activeSubPeriode
  );
  const hasProfil = hasAnyProfilEntry(classStudents, currentPeriodStore?.profilNilai || {});

  return {
    scope: 'class',
    raporCount: leger.rows.length,
    mapelCount: filledSubjects.length,
    anabutCount,
    legerCount: 1 + (hasAbsensi ? 1 : 0),
    extraCount: (hasEkskul ? 1 : 0) + (hasProfil ? 1 : 0),
    studentsCount: leger.rows.length,
  };
}

/**
 * Generate a multi-folder ZIP containing authentic PDFs of all filled assessments:
 * - Class scope (Wali Kelas / Kepsek / Superadmin):
 *     01_Rapor_Siswa/*.pdf
 *     02_Nilai_Per_Mapel/*.pdf
 *     03_Anabut_Analisis_Butir/*.pdf
 *     04_Leger_dan_Kehadiran/*.pdf
 *     05_Ekstrakurikuler_dan_Profil/*.pdf
 * - Guru Mapel scope:
 *     01_Nilai_Per_Mapel/*.pdf
 *     02_Anabut_Analisis_Butir/*.pdf
 *     03_Capaian_Kompetensi_Kelas/*.pdf
 */
export async function buildAllAssessmentsZipBuffer({
  data,
  currentPeriodStore,
  effectiveAcademic,
  activeSubPeriode = 'SAS',
  classId,
  activeUser,
  outputType = 'blob', // 'blob' | 'nodebuffer' | 'uint8array'
}) {
  const zip = new JSZip();
  const manifest = [];
  const role = activeUser?.role || 'wali_kelas';
  const deskripsiMode = data.school?.deskripsiMode || 'tp';
  const gradesMap = currentPeriodStore?.grades || {};
  const anabutMap = currentPeriodStore?.anabut || {};
  const periodLabel = `${sanitizeZipName(effectiveAcademic.tahunAkademik)}_${effectiveAcademic.semester}_${activeSubPeriode}`;

  const pushPdf = (folderName, fileName, bytes, category) => {
    const folder = zip.folder(folderName);
    folder.file(fileName, bytes);
    manifest.push({ folder: folderName, fileName, category });
  };

  if (role === 'guru_mapel') {
    const targetClasses = activeUser?.assignedClasses?.length
      ? activeUser.assignedClasses
      : [classId];
    const subjKode = activeUser?.subjectKode || 'MAPEL';

    targetClasses.forEach((cid) => {
      const leger = calcClassLeger({
        students: data.students,
        classId: cid,
        periodStore: currentPeriodStore,
        masterSubjects: data.masterSubjects,
        predikatRules: data.predikatRules,
        ekskulList: data.ekskulList,
        profilRubrik: data.profilRubrik,
        semester: effectiveAcademic.semester,
        deskripsiMode,
      });
      const subjCfg = leger.subjects.find((s) => s.kode === subjKode) || leger.subjects[0];
      if (!subjCfg) return;
      const classStudents = leger.rows.map((r) => r.student);
      const clsSlug = sanitizeZipName(cid);

      if (hasAnySubjectScore(subjCfg.kode, classStudents, gradesMap)) {
        const mapelPdf = buildMapelRekapPdfBytes({
          school: data.school,
          classId: cid,
          subjectConfig: subjCfg,
          legerRows: leger.rows,
          gradesMap,
          effectiveAcademic,
          waliName: activeUser?.nama,
        });
        pushPdf(
          '01_Nilai_Per_Mapel',
          `${clsSlug}_${sanitizeZipName(subjCfg.kode)}_${sanitizeZipName(subjCfg.nama)}.pdf`,
          mapelPdf,
          'Rekap Nilai Mapel'
        );

        const capaianPdf = buildLegerPdfBytes({
          school: data.school,
          classId: cid,
          leger: { ...leger, subjects: [subjCfg] },
          activeSubPeriode,
          effectiveAcademic,
          waliName: activeUser?.nama,
        });
        pushPdf(
          '03_Capaian_Nilai_Rapor_Mapel',
          `${clsSlug}_Ringkasan_${sanitizeZipName(subjCfg.kode)}.pdf`,
          capaianPdf,
          'Ringkasan Rapor Mapel'
        );
      }

      ['UH', 'STS', 'SAS'].forEach((kind) => {
        const session = anabutMap[`${cid}__${subjCfg.kode}__${kind}`];
        if (hasAnyAnabutEntry(session, classStudents)) {
          const anabutPdf = buildAnabutPdfBytes({
            school: data.school,
            classId: cid,
            subjectConfig: subjCfg,
            kind,
            session,
            students: classStudents,
            effectiveAcademic,
          });
          pushPdf(
            '02_Anabut_Analisis_Butir',
            `${clsSlug}_${sanitizeZipName(subjCfg.kode)}_Anabut_${kind}.pdf`,
            anabutPdf,
            `Analisis Butir (${kind})`
          );
        }
      });
    });

    const summaryPdf = buildManifestPdfBytes({
      school: data.school,
      title: `ARSIP PENILAIAN GURU MAPEL — ${subjKode}`,
      subtitle: `${activeUser?.nama || ''} • TA ${effectiveAcademic.tahunAkademik} (${effectiveAcademic.semester})`,
      manifestItems: manifest,
    });
    zip.file('00_Daftar_Isi_Arsip_Penilaian.pdf', summaryPdf);

    const zipBytes = await zip.generateAsync({
      type: outputType,
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
    return {
      fileName: `Arsip_Penilaian_${sanitizeZipName(subjKode)}_${periodLabel}.zip`,
      fileCount: manifest.length + 1,
      manifest,
      data: zipBytes,
    };
  }

  // Class Archive (Wali Kelas / Kepala Sekolah / Superadmin)
  const currentClass = data.classes.find((c) => c.id === classId) || {
    id: classId,
    nama: classId,
    fase: 'A',
  };
  const waliObj = data.users.find((u) => u.id === currentClass.waliKelasId);
  const leger = calcClassLeger({
    students: data.students,
    classId,
    periodStore: currentPeriodStore,
    masterSubjects: data.masterSubjects,
    predikatRules: data.predikatRules,
    ekskulList: data.ekskulList,
    profilRubrik: data.profilRubrik,
    semester: effectiveAcademic.semester,
    deskripsiMode,
  });
  const classStudents = leger.rows.map((r) => r.student);
  const clsSlug = sanitizeZipName(classId);

  // Folder 01: Rapor per Siswa
  leger.rows.forEach((row) => {
    const snapshots = currentPeriodStore?.studentSnapshots || {};
    const waliDisplay = snapshots?.[row.student.id]?.waliKelasNama || waliObj?.nama || activeUser?.nama || 'Wali Kelas';
    const approval = currentPeriodStore?.approvals?.[`${row.student.id}__${activeSubPeriode}`] || {};
    const raporPdf = buildRaporSiswaPdfBytes({
      school: data.school,
      currentClass,
      waliName: waliDisplay,
      subjects: leger.subjects,
      row,
      effectiveAcademic,
      activeSubPeriode,
      approval,
    });
    const stNo = String(row.student.no).padStart(2, '0');
    pushPdf(
      '01_Rapor_Siswa',
      `${stNo}_${sanitizeZipName(row.student.nama)}_Rapor_${activeSubPeriode}.pdf`,
      raporPdf,
      `Rapor ${activeSubPeriode}`
    );
  });

  // Folder 02: Nilai Per Mapel (yang sudah diisi)
  leger.subjects.forEach((subjCfg) => {
    if (hasAnySubjectScore(subjCfg.kode, classStudents, gradesMap)) {
      const mapelPdf = buildMapelRekapPdfBytes({
        school: data.school,
        classId,
        subjectConfig: subjCfg,
        legerRows: leger.rows,
        gradesMap,
        effectiveAcademic,
        waliName: waliObj?.nama || activeUser?.nama,
      });
      pushPdf(
        '02_Nilai_Per_Mapel',
        `${sanitizeZipName(subjCfg.kode)}_${sanitizeZipName(subjCfg.nama)}_Rekap.pdf`,
        mapelPdf,
        'Nilai & Rekap Mapel'
      );
    }
  });

  // Folder 03: Anabut / Analisis Butir Soal (yang sudah diisi)
  leger.subjects.forEach((subjCfg) => {
    ['UH', 'STS', 'SAS'].forEach((kind) => {
      const session = anabutMap[`${classId}__${subjCfg.kode}__${kind}`];
      if (hasAnyAnabutEntry(session, classStudents)) {
        const anabutPdf = buildAnabutPdfBytes({
          school: data.school,
          classId,
          subjectConfig: subjCfg,
          kind,
          session,
          students: classStudents,
          effectiveAcademic,
        });
        pushPdf(
          '03_Anabut_Analisis_Butir',
          `${sanitizeZipName(subjCfg.kode)}_Anabut_${kind}.pdf`,
          anabutPdf,
          `Anabut ${kind}`
        );
      }
    });
  });

  // Folder 04: Leger & Kehadiran Bulanan
  const legerPdf = buildLegerPdfBytes({
    school: data.school,
    classId,
    leger,
    activeSubPeriode,
    effectiveAcademic,
    waliName: waliObj?.nama || activeUser?.nama,
  });
  pushPdf(
    '04_Leger_dan_Kehadiran',
    `Leger_Nilai_${activeSubPeriode}_${clsSlug}.pdf`,
    legerPdf,
    'Leger Nilai'
  );

  if (hasAnyAbsensiEntry(classStudents, currentPeriodStore?.absensi || {}, effectiveAcademic.semester)) {
    const absPdf = buildAbsensiPdfBytes({
      school: data.school,
      classId,
      students: classStudents,
      absensiMap: currentPeriodStore?.absensi || {},
      effectiveAcademic,
    });
    pushPdf(
      '04_Leger_dan_Kehadiran',
      `Rekap_Kehadiran_Bulanan_${clsSlug}.pdf`,
      absPdf,
      'Kehadiran Bulanan'
    );
  }

  // Folder 05: Ekstrakurikuler & Profil Lulusan (yang sudah diisi)
  if (hasAnyEkskulEntry(classStudents, currentPeriodStore?.ekskulData || {}, activeSubPeriode)) {
    const eksPdf = buildEkskulPdfBytes({
      school: data.school,
      classId,
      legerRows: leger.rows,
      activeSubPeriode,
      effectiveAcademic,
    });
    pushPdf(
      '05_Ekstrakurikuler_dan_Profil',
      `Rekap_Ekstrakurikuler_${activeSubPeriode}_${clsSlug}.pdf`,
      eksPdf,
      'Ekstrakurikuler'
    );
  }

  if (hasAnyProfilEntry(classStudents, currentPeriodStore?.profilNilai || {})) {
    const profPdf = buildProfilPdfBytes({
      school: data.school,
      classId,
      legerRows: leger.rows,
      profilRubrik: data.profilRubrik || [],
      profilNilaiMap: currentPeriodStore?.profilNilai || {},
      effectiveAcademic,
    });
    pushPdf(
      '05_Ekstrakurikuler_dan_Profil',
      `Rekap_Profil_Lulusan_${clsSlug}.pdf`,
      profPdf,
      'Profil Lulusan'
    );
  }

  const summaryPdf = buildManifestPdfBytes({
    school: data.school,
    title: `DAFTAR ISI ARSIP PENILAIAN — ${classId.toUpperCase()}`,
    subtitle: `TA ${effectiveAcademic.tahunAkademik} • Smt ${effectiveAcademic.semester} (${activeSubPeriode}) • Wali: ${waliObj?.nama || '-'}`,
    manifestItems: manifest,
  });
  zip.file('00_Daftar_Isi_Arsip_Penilaian.pdf', summaryPdf);

  const zipBytes = await zip.generateAsync({
    type: outputType,
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    fileName: `Arsip_Seluruh_Penilaian_${clsSlug}_${periodLabel}.zip`,
    fileCount: manifest.length + 1,
    manifest,
    data: zipBytes,
  };
}

export async function downloadAllAssessmentsZip(params) {
  const result = await buildAllAssessmentsZipBuffer({ ...params, outputType: 'blob' });
  const url = URL.createObjectURL(result.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return result;
}
