import * as XLSX from 'xlsx';
import { buildWorkbookWithDropdownsBuffer } from './raporTemplatesHelper.js';

/**
 * Ekspor & Template Daftar Kelas / Rombel (.xlsx).
 * - Admin dapat membuat daftar kelas manual atau lewat import template Excel ini.
 */
export async function exportClassTemplateBuffer({ classes = [] }) {
  const wb = XLSX.utils.book_new();
  const rows = [
    ['PETUNJUK: Isi NAMA KELAS / ROMBEL (contoh: Kelas 1A), TINGKAT (1-6), dan FASE (A / B / C).'],
    ['NAMA KELAS / ROMBEL', 'TINGKAT (1-6)', 'FASE (A/B/C)'],
  ];

  if (classes.length > 0) {
    classes.forEach((c) => {
      rows.push([c.id || c.nama || '', c.tingkat || '', c.fase || '']);
    });
  } else {
    // Contoh kosong / panduan baris pertama
    rows.push(['Kelas 1A', 1, 'A']);
  }

  while (rows.length < 30) {
    rows.push(['', '', '']);
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws, 'DAFTAR_KELAS');

  return buildWorkbookWithDropdownsBuffer(wb, {
    0: [
      {
        sqref: 'B3:B40',
        values: ['1', '2', '3', '4', '5', '6'],
        promptTitle: 'Tingkat Kelas',
        prompt: 'Pilih tingkat 1 sampai 6',
      },
      {
        sqref: 'C3:C40',
        values: ['A', 'B', 'C'],
        promptTitle: 'Fase Kurikulum',
        prompt: 'Fase A (Kls 1-2), B (Kls 3-4), C (Kls 5-6)',
      },
    ],
  });
}

export async function exportClassTemplateXlsx(params) {
  const buf = await exportClassTemplateBuffer(params);
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Template_Daftar_Kelas_ERapor.xlsx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseClassesWorkbookBuffer(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toUpperCase().includes('KELAS')) || wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
  const headerIdx = rows.findIndex((r) => {
    const c0 = String(r[0] || '').trim().toUpperCase();
    const c1 = String(r[1] || '').trim().toUpperCase();
    return !c0.startsWith('PETUNJUK') && c0.includes('KELAS') && c1.includes('TINGKAT');
  });
  const startIdx = headerIdx >= 0 ? headerIdx + 1 : 2;

  const parsed = [];
  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i] || [];
    const rawName = String(r[0] || '').trim();
    if (!rawName) continue;
    const numMatch = rawName.match(/\d+/);
    const tingkat = Number(r[1]) || (numMatch ? Number(numMatch[0]) : 1);
    const rawFase = String(r[2] || '').trim().toUpperCase();
    const fase = ['A', 'B', 'C'].includes(rawFase)
      ? rawFase
      : tingkat <= 2
        ? 'A'
        : tingkat <= 4
          ? 'B'
          : 'C';

    parsed.push({
      id: rawName,
      nama: rawName,
      tingkat,
      fase,
    });
  }
  return parsed;
}

export async function importClassesFromXlsx(file) {
  const buf = await file.arrayBuffer();
  return parseClassesWorkbookBuffer(buf);
}
