import * as XLSX from 'xlsx';
import { buildWorkbookWithDropdownsBuffer } from './raporTemplatesHelper.js';

/**
 * Generate Excel Template (.xlsx) for Superadmin bulk account creation:
 * - Sheet 1: AKUN_GURU_KEPSEK (with dropdown Role, Kelas & Kode Mapel)
 * - Sheet 2: AKUN_ORANG_TUA (pre-listed from active students if already imported)
 */
export async function exportAccountTemplateBuffer({
  classes = [],
  students = [],
  masterSubjects = [],
  users = [],
}) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: AKUN_GURU_KEPSEK
  const staffRows = [
    ['PETUNJUK: Pilih ROLE & STATUS KEAKTIFAN dari dropdown. Isi USERNAME, EMAIL (untuk Lupa Password), PASSWORD, dan penugasan Kelas / Mapel.'],
    [
      'ROLE',
      'NAMA LENGKAP & GELAR',
      'USERNAME',
      'EMAIL',
      'PASSWORD',
      'KELAS (KHUSUS WALI)',
      'KODE MAPEL (KHUSUS GURU MAPEL)',
      'KELAS AJAR (PISAH KOMA)',
      'STATUS KEAKTIFAN',
    ],
  ];

  const existingStaff = (users || []).filter((u) => u.role !== 'superadmin' && u.role !== 'orang_tua');
  if (existingStaff.length > 0) {
    existingStaff.forEach((u) => {
      staffRows.push([
        u.role,
        u.nama || '',
        u.username || '',
        u.email || '',
        u.password || '',
        u.classId || '',
        u.subjectKode || '',
        Array.isArray(u.assignedClasses) ? u.assignedClasses.join(', ') : '',
        u.status === 'nonaktif' ? 'Nonaktif' : 'Aktif',
      ]);
    });
  } else {
    // Provide clean starter example rows + blank rows
    staffRows.push([
      'kepala_sekolah',
      '',
      'kepsek',
      'kepsek@sekolah.sch.id',
      'Pass1234',
      '',
      '',
      '',
      'Aktif',
    ]);
    staffRows.push([
      'wali_kelas',
      '',
      'wali1a',
      'wali1a@sekolah.sch.id',
      'Pass1234',
      classes[0]?.id || 'Kelas 1A',
      '',
      '',
      'Aktif',
    ]);
    staffRows.push([
      'guru_mapel',
      '',
      'gurupai',
      'pai@sekolah.sch.id',
      'Pass1234',
      '',
      masterSubjects[0]?.kode || 'PAI',
      classes.map((c) => c.id).slice(0, 3).join(', '),
      'Aktif',
    ]);
  }
  while (staffRows.length < 30) {
    staffRows.push(['', '', '', '', '', '', '', '', '']);
  }

  const wsStaff = XLSX.utils.aoa_to_sheet(staffRows);
  wsStaff['!cols'] = [
    { wch: 18 },
    { wch: 30 },
    { wch: 20 },
    { wch: 28 },
    { wch: 16 },
    { wch: 18 },
    { wch: 22 },
    { wch: 30 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsStaff, 'AKUN_GURU_KEPSEK');

  // Sheet 2: AKUN_ORANG_TUA
  const ortuRows = [
    ['PETUNJUK: Isi USERNAME ORANG TUA, EMAIL ORANG TUA (untuk Lupa Password), PASSWORD, dan STATUS KEAKTIFAN (Aktif/Nonaktif). Siswa dicocokkan via NIS / NISN / Nama.'],
    ['NO', 'NIS', 'NISN', 'NAMA SISWA', 'ROMBEL', 'USERNAME ORANG TUA', 'EMAIL ORANG TUA', 'PASSWORD', 'STATUS KEAKTIFAN'],
  ];

  const activeStudents = (students || []).filter((s) => s.status !== 'nonaktif');
  if (activeStudents.length > 0) {
    activeStudents.forEach((st, idx) => {
      const existingOrtu = (users || []).find(
        (u) => u.role === 'orang_tua' && u.studentId === st.id
      );
      ortuRows.push([
        st.no || idx + 1,
        st.nis || '',
        st.nisn || '',
        st.nama || '',
        st.classId || '',
        existingOrtu?.username || (st.nis ? `ortu.${st.nis}` : ''),
        existingOrtu?.email || '',
        existingOrtu?.password || '123456',
        existingOrtu?.status === 'nonaktif' ? 'Nonaktif' : 'Aktif',
      ]);
    });
  } else {
    for (let i = 1; i <= 15; i++) {
      ortuRows.push([i, '', '', '', '', '', '', '', 'Aktif']);
    }
  }

  const wsOrtu = XLSX.utils.aoa_to_sheet(ortuRows);
  wsOrtu['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 16 },
    { wch: 30 },
    { wch: 14 },
    { wch: 22 },
    { wch: 28 },
    { wch: 16 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsOrtu, 'AKUN_ORANG_TUA');

  const classList = classes.map((c) => c.id).filter(Boolean);
  const subjList = masterSubjects.map((m) => m.kode).filter(Boolean);
  const maxOrtuRow = Math.max(ortuRows.length + 10, 40);

  return buildWorkbookWithDropdownsBuffer(wb, {
    0: [
      {
        sqref: 'A3:A40',
        values: ['kepala_sekolah', 'wali_kelas', 'guru_mapel'],
        promptTitle: 'Peran Akun',
        prompt: 'Pilih kepala_sekolah, wali_kelas, atau guru_mapel',
      },
      ...(classList.length
        ? [
            {
              sqref: 'F3:F40',
              values: classList,
              promptTitle: 'Rombel Wali Kelas',
              prompt: 'Pilih kelas untuk wali_kelas',
            },
          ]
        : []),
      ...(subjList.length
        ? [
            {
              sqref: 'G3:G40',
              values: subjList,
              promptTitle: 'Kode Mapel',
              prompt: 'Pilih kode mata pelajaran untuk guru_mapel',
            },
          ]
        : []),
      {
        sqref: 'I3:I40',
        values: ['Aktif', 'Nonaktif'],
        promptTitle: 'Status Keaktifan Guru',
        prompt: 'Pilih Aktif atau Nonaktif',
      },
    ],
    1: [
      ...(classList.length
        ? [
            {
              sqref: `E3:E${maxOrtuRow}`,
              values: classList,
              errorStyle: 'information',
              promptTitle: 'Rombel Siswa',
              prompt: 'Kelas siswa terdaftar',
            },
          ]
        : []),
      {
        sqref: `I3:I${maxOrtuRow}`,
        values: ['Aktif', 'Nonaktif'],
        promptTitle: 'Status Akun Orang Tua',
        prompt: 'Pilih Aktif atau Nonaktif',
      },
    ],
  });
}

export async function exportAccountTemplateXlsx(params) {
  const buf = await exportAccountTemplateBuffer(params);
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Data_dan_Template_Akun_Guru_ERapor.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Parse uploaded Excel account template (.xlsx/.xls/.csv).
 */
export function parseAccountsWorkbookBuffer(arrayBuffer, { students = [] } = {}) {
  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const accounts = [];
  const waliMappings = {};
  const mapelMappings = {};

  const staffSheetName =
    wb.SheetNames.find((n) => n.toUpperCase().includes('GURU')) || wb.SheetNames[0];
  if (staffSheetName) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[staffSheetName], { header: 1, defval: '' });
    const headerIdx = rows.findIndex(
      (r) => String(r[0] || '').trim().toUpperCase() === 'ROLE'
    );
    const startIdx = headerIdx >= 0 ? headerIdx + 1 : 2;
    for (let i = startIdx; i < rows.length; i++) {
      const r = rows[i] || [];
      const role = String(r[0] || '').trim().toLowerCase();
      const nama = String(r[1] || '').trim();
      const username = String(r[2] || '').trim();
      const email = String(r[3] || '').trim();
      const password = String(r[4] || '').trim();
      const classId = String(r[5] || '').trim();
      const subjectKode = String(r[6] || '').trim();
      const assignedRaw = String(r[7] || '').trim();
      const rawStatus = String(r[8] || 'Aktif').trim().toLowerCase();
      const status = rawStatus.includes('non') ? 'nonaktif' : 'aktif';

      if (!role || !nama || (!username && !email)) continue;
      if (!['kepala_sekolah', 'wali_kelas', 'guru_mapel'].includes(role)) continue;

      const assignedClasses = assignedRaw
        ? assignedRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const cleanUsername = username || email;
      const jabatan =
        role === 'kepala_sekolah'
          ? 'Kepala Sekolah'
          : role === 'wali_kelas'
            ? classId
              ? `Wali ${classId}`
              : 'Wali Kelas'
            : `Guru Mapel ${subjectKode || ''}`.trim();

      accounts.push({
        role,
        nama,
        jabatan,
        username: cleanUsername,
        email,
        password: password || '123456',
        status,
        classId: role === 'wali_kelas' ? classId : undefined,
        subjectKode: role === 'guru_mapel' ? subjectKode : undefined,
        assignedClasses: role === 'guru_mapel' ? assignedClasses : undefined,
      });

      if (role === 'wali_kelas' && classId) {
        waliMappings[classId] = cleanUsername.toLowerCase();
      }
      if (role === 'guru_mapel' && subjectKode) {
        mapelMappings[subjectKode] = {
          username: cleanUsername.toLowerCase(),
          assignedClasses,
        };
      }
    }
  }

  const ortuSheetName = wb.SheetNames.find((n) => n.toUpperCase().includes('ORANG_TUA'));
  if (ortuSheetName) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[ortuSheetName], { header: 1, defval: '' });
    const headerIdx = rows.findIndex(
      (r) => String(r[1] || '').trim().toUpperCase() === 'NIS'
    );
    const startIdx = headerIdx >= 0 ? headerIdx + 1 : 2;
    for (let i = startIdx; i < rows.length; i++) {
      const r = rows[i] || [];
      const nis = String(r[1] || '').trim();
      const nisn = String(r[2] || '').trim();
      const nama = String(r[3] || '').trim();
      const rombel = String(r[4] || '').trim();
      const username = String(r[5] || '').trim();
      const email = String(r[6] || '').trim();
      const password = String(r[7] || '').trim();
      const rawStatus = String(r[8] || 'Aktif').trim().toLowerCase();
      const status = rawStatus.includes('non') ? 'nonaktif' : 'aktif';

      if (!username && !email) continue;
      if (!nis && !nisn && !nama) continue;

      const st = students.find(
        (s) =>
          (nisn && String(s.nisn || '').trim() === nisn) ||
          (nis && String(s.nis || '').trim() === nis) ||
          (nama && s.nama.trim().toLowerCase() === nama.toLowerCase())
      );
      if (!st) continue;

      accounts.push({
        role: 'orang_tua',
        studentId: st.id,
        classId: st.classId || rombel,
        nama: st.nama,
        jabatan: `Orang Tua / Siswa • ${st.classId || rombel}`,
        username: username || email,
        email,
        password: password || '123456',
        status,
      });
    }
  }

  return {
    accounts,
    waliMappings,
    mapelMappings,
    guruCount: accounts.filter((a) => a.role !== 'orang_tua').length,
    ortuCount: accounts.filter((a) => a.role === 'orang_tua').length,
  };
}

export async function importAccountsFromXlsx(file, { students = [] } = {}) {
  const buf = await file.arrayBuffer();
  return parseAccountsWorkbookBuffer(buf, { students });
}
