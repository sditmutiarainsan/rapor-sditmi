import * as XLSX from 'xlsx';
import { buildWorkbookWithDropdownsBuffer } from './raporTemplatesHelper.js';

/**
 * Ekspor & Template Kelompok Mata Pelajaran per Kelas (.xlsx).
 * - Jika kelompok mapel sudah diisi, seluruh baris ikut terekspor.
 * - Jika masih kosong, menyediakan contoh baris awal berbasis kelas yang sudah terbentuk.
 */
export async function exportClassSubjectTemplateBuffer({
  classes = [],
  periodStore = {},
  masterSubjects = [],
}) {
  const wb = XLSX.utils.book_new();

  const rows = [
    [
      'PETUNJUK: Isi KELAS/ROMBEL (pilih dari daftar kelas), KODE MAPEL, NAMA MATA PELAJARAN, KKM, PENGAMPU (wali_kelas/guru_mapel), dan BOBOT (%). Total bobot disarankan 100%.',
    ],
    [
      'KELAS / ROMBEL',
      'KODE MAPEL',
      'NAMA MATA PELAJARAN',
      'KKM',
      'PENGAMPU',
      'BOBOT TP/FMT (%)',
      'BOBOT STS (%)',
      'BOBOT SAS (%)',
      'SERTAKAN FORMATIF',
    ],
  ];

  const classConfigs = periodStore?.classConfigs || {};
  let hasExisting = false;

  classes.forEach((cls) => {
    const subjs = classConfigs[cls.id]?.subjects || [];
    subjs.forEach((s) => {
      hasExisting = true;
      rows.push([
        cls.id,
        s.kode || '',
        s.nama || '',
        s.kkm ?? 65,
        s.ownerType || 'wali_kelas',
        s.bobot?.formatif ?? 60,
        s.bobot?.sts ?? 20,
        s.bobot?.sas ?? 20,
        s.includeFormatif === false ? 'TIDAK' : 'YA',
      ]);
    });
  });

  if (!hasExisting) {
    const firstCls = classes[0]?.id || 'Kelas 1A';
    if (masterSubjects.length > 0) {
      classes.forEach((cls) => {
        masterSubjects.forEach((ms) => {
          rows.push([
            cls.id,
            ms.kode,
            ms.nama,
            ms.kkm ?? 65,
            ms.ownerType || 'wali_kelas',
            ms.globalBobot?.formatif ?? 60,
            ms.globalBobot?.sts ?? 20,
            ms.globalBobot?.sas ?? 20,
            ms.includeFormatif === false ? 'TIDAK' : 'YA',
          ]);
        });
      });
    } else {
      rows.push([firstCls, 'PAI', 'Pendidikan Agama Islam', 65, 'guru_mapel', 60, 20, 20, 'YA']);
      rows.push([firstCls, 'B. Indonesia', 'Bahasa Indonesia', 65, 'wali_kelas', 60, 20, 20, 'YA']);
      rows.push([firstCls, 'Matematika', 'Matematika', 65, 'wali_kelas', 60, 20, 20, 'YA']);
    }
  }

  while (rows.length < 60) {
    rows.push(['', '', '', '', '', '', '', '', '']);
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 18 },
    { wch: 16 },
    { wch: 38 },
    { wch: 8 },
    { wch: 15 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'KELOMPOK_MAPEL');

  // Sheet 2: Daftar Kelas Aktif saat ini (hasil dari Input Siswa)
  const clsRows = [
    ['DAFTAR KELAS / ROMBEL YANG SUDAH TERBENTUK DARI DATA SISWA'],
    ['NO', 'ID KELAS / ROMBEL', 'TINGKAT', 'FASE'],
  ];
  classes.forEach((c, idx) => {
    clsRows.push([idx + 1, c.id, c.tingkat || '', c.fase || '']);
  });
  const wsCls = XLSX.utils.aoa_to_sheet(clsRows);
  wsCls['!cols'] = [{ wch: 6 }, { wch: 24 }, { wch: 12 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, wsCls, 'DAFTAR_KELAS');

  const classList = classes.map((c) => c.id).filter(Boolean);
  return buildWorkbookWithDropdownsBuffer(wb, {
    0: [
      ...(classList.length
        ? [
            {
              sqref: 'A3:A80',
              values: classList,
              promptTitle: 'Pilih Kelas',
              prompt: 'Pilih kelas/rombel yang sudah terbentuk dari data siswa',
            },
          ]
        : []),
      {
        sqref: 'E3:E80',
        values: ['wali_kelas', 'guru_mapel'],
        promptTitle: 'Pengampu Mapel',
        prompt: 'Pilih wali_kelas atau guru_mapel',
      },
      {
        sqref: 'I3:I80',
        values: ['YA', 'TIDAK'],
        promptTitle: 'Sertakan Formatif',
        prompt: 'Pilih YA atau TIDAK',
      },
    ],
  });
}

export async function exportClassSubjectTemplateXlsx(params) {
  const buf = await exportClassSubjectTemplateBuffer(params);
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Kelompok_Mapel_Per_Kelas_ERapor.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseClassSubjectsWorkbookBuffer(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toUpperCase().includes('MAPEL')) || wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
  const headerIdx = rows.findIndex((r) => {
    const c0 = String(r[0] || '').trim().toUpperCase();
    const c1 = String(r[1] || '').trim().toUpperCase();
    return !c0.startsWith('PETUNJUK') && c0.includes('KELAS') && c1.includes('KODE');
  });
  const startIdx = headerIdx >= 0 ? headerIdx + 1 : 2;

  const parsed = [];
  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i] || [];
    const classId = String(r[0] || '').trim();
    const kode = String(r[1] || '').trim();
    const nama = String(r[2] || '').trim();
    const kkm = Number(r[3]) || 65;
    const rawOwner = String(r[4] || 'wali_kelas').trim().toLowerCase();
    const ownerType = rawOwner.includes('guru') ? 'guru_mapel' : 'wali_kelas';
    const bFmt = r[5] === '' ? 60 : Number(r[5]) || 0;
    const bSts = r[6] === '' ? 20 : Number(r[6]) || 0;
    const bSas = r[7] === '' ? 20 : Number(r[7]) || 0;
    const incFmt = !String(r[8] || 'YA').trim().toUpperCase().startsWith('T');

    if (!classId || !kode) continue;
    parsed.push({
      classId,
      kode,
      nama: nama || kode,
      kkm,
      ownerType,
      bobot: { formatif: bFmt, sts: bSts, sas: bSas },
      includeFormatif: incFmt,
    });
  }
  return parsed;
}

export async function importClassSubjectsFromXlsx(file) {
  const buf = await file.arrayBuffer();
  return parseClassSubjectsWorkbookBuffer(buf);
}
