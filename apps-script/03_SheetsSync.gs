/**
 * 03_SheetsSync.gs — Murni Database Google Sheets + Sinkronisasi Seluruh Tabel Terbaca
 */

function readFullJsonDb_(ss) {
  const dbSheet = ss.getSheetByName(ERAPOR_CONFIG.DB_SHEET_NAME);
  if (dbSheet && dbSheet.getLastRow() >= 2) {
    const chunks = dbSheet
      .getRange(2, 1, dbSheet.getLastRow() - 1, 1)
      .getValues()
      .map(function (r) {
        return r[0];
      });
    const rawJson = chunks.join('');
    if (rawJson) {
      return JSON.parse(rawJson);
    }
  }
  // Fallback: cek snapshot JSON di folder Google Drive 04_Backup_Database
  try {
    return readDriveJsonBackup_();
  } catch (e) {
    return null;
  }
}

function writeFullJsonDb_(ss, payload) {
  const jsonStr = JSON.stringify(payload);
  const dbSheet = syncHeaderInPlace_(ss, ERAPOR_CONFIG.DB_SHEET_NAME, ['JSON_CHUNK', 'METADATA_SYNC']);
  if (dbSheet.getLastRow() > 1) {
    dbSheet.getRange(2, 1, dbSheet.getLastRow() - 1, 2).clearContent();
  }
  const chunkSize = 45000;
  const rows = [];
  for (let i = 0; i < jsonStr.length; i += chunkSize) {
    rows.push([jsonStr.substring(i, i + chunkSize), i === 0 ? 'Updated: ' + new Date().toISOString() : '']);
  }
  if (rows.length > 0) {
    dbSheet.getRange(2, 1, rows.length, 2).setValues(rows);
  }
  try {
    if (ss.getSheets().length > 1 && !dbSheet.isSheetHidden()) {
      dbSheet.hideSheet();
    }
  } catch (e) {
    // Abaikan
  }
  // Simpan snapshot ganda ke folder 04_Backup_Database di Google Drive
  try {
    writeDriveJsonBackup_(jsonStr);
  } catch (e) {
    // Jangan gagalkan simpan Sheets jika Drive sibuk
  }
}

function writeTableToSheet(ss, sheetName, rows) {
  const sheet = getOrCreateSheet(ss, sheetName);
  sheet.clearContents();
  if (!rows || rows.length === 0 || rows[0].length === 0) return;
  sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sheet.setFrozenRows(1);
  const hdrRange = sheet.getRange(1, 1, 1, rows[0].length);
  hdrRange.setFontWeight('bold');
  hdrRange.setBackground('#14261C');
  hdrRange.setFontColor('#FFFFFF');
}

function syncSettingsSheet_(ss, data) {
  const sc = data.school || {};
  const tc = sc.themeColors || {};
  const ls = sc.landingSettings || {};
  const ap = data.academicPeriod || {};
  const gl = data.governanceLocks || {};

  const rows = [['KATEGORI', 'KUNCI_PENGATURAN', 'NILAI']];
  const pushSetting = function (cat, key, val) {
    const str =
      typeof val === 'string' && val.indexOf('data:image/') === 0
        ? '[GAMBAR_BASE64 tersimpan di _ERAPOR_JSON_DB & Backup Drive]'
        : val;
    rows.push([safeSheetCell(cat), safeSheetCell(key), safeSheetCell(str)]);
  };

  pushSetting('Identitas Sekolah', 'nama', sc.nama || '');
  pushSetting('Identitas Sekolah', 'kepalaSekolah', sc.kepalaSekolah || '');
  pushSetting('Identitas Sekolah', 'alamat', sc.alamat || '');
  pushSetting('Identitas Sekolah', 'kota', sc.kota || '');
  pushSetting('Identitas Sekolah', 'deskripsiMode', sc.deskripsiMode || 'tp');

  pushSetting('Tema 3 Warna', 'sidebarBg', tc.sidebarBg || '#14261C');
  pushSetting('Tema 3 Warna', 'accentColor', tc.accentColor || '#8CE000');
  pushSetting('Tema 3 Warna', 'canvasBg', tc.canvasBg || '#EFF4EE');

  pushSetting('Aset Visual', 'faviconUrl', sc.faviconUrl || '');
  pushSetting('Aset Visual', 'logoUrl', sc.logoUrl || '');
  pushSetting('Aset Visual', 'kopUrl', sc.kopUrl || '');

  pushSetting('Landing Page', 'badgeText', ls.badgeText || '');
  pushSetting('Landing Page', 'heroTitleTop', ls.heroTitleTop || '');
  pushSetting('Landing Page', 'heroTitleAccent', ls.heroTitleAccent || '');
  pushSetting('Landing Page', 'heroDesc', ls.heroDesc || '');
  pushSetting('Landing Page', 'phone', ls.phone || '');
  pushSetting('Landing Page', 'email', ls.email || '');
  pushSetting('Landing Page', 'heroImageUrl', ls.heroImageUrl || '');
  pushSetting('Landing Page', 'loginImageUrl', ls.loginImageUrl || '');

  pushSetting('Periode Aktif', 'tahunAkademik', ap.tahunAkademik || '');
  pushSetting('Periode Aktif', 'semester', ap.semester || '');
  pushSetting('Periode Aktif', 'subPeriode', ap.subPeriode || 'SAS');
  pushSetting('Periode Aktif', 'tanggalRaporSTS', ap.tanggalRaporSTS || '');
  pushSetting('Periode Aktif', 'tanggalRaporSAS', ap.tanggalRaporSAS || '');

  pushSetting('Keamanan & Kunci', 'showAnabutInSidebar', String(gl.showAnabutInSidebar !== false));
  pushSetting('Keamanan & Kunci', 'lockBobotAll', String(Boolean(gl.lockBobotAll)));
  pushSetting('Keamanan & Kunci', 'lockAnabutAll', String(Boolean(gl.lockAnabutAll)));
  pushSetting('Keamanan & Kunci', 'requireLoginPin', String(Boolean(gl.requireLoginPin)));

  writeTableToSheet(ss, ERAPOR_CONFIG.SETTINGS_SHEET_NAME, rows);
}

function syncReadableSheets(ss, data) {
  if (!data || !Array.isArray(data.students)) return;

  // 1. PENGATURAN_SEKOLAH
  syncSettingsSheet_(ss, data);

  // 2. AKUN_PENGGUNA
  const akunRows = [['ID', 'ROLE', 'STATUS', 'USERNAME', 'EMAIL', 'NAMA', 'JABATAN', 'KELAS_DITUGASKAN', 'MAPEL_DITUGASKAN']];
  (data.users || []).forEach(function (u) {
    akunRows.push([
      safeSheetCell(u.id || ''),
      safeSheetCell(u.role || ''),
      safeSheetCell(u.status === 'nonaktif' ? 'Nonaktif' : 'Aktif'),
      safeSheetCell(u.username || ''),
      safeSheetCell(u.email || ''),
      safeSheetCell(u.nama || ''),
      safeSheetCell(u.jabatan || ''),
      safeSheetCell(u.classId || (u.assignedClasses || []).join(', ') || ''),
      safeSheetCell(u.subjectKode || ''),
    ]);
  });
  writeTableToSheet(ss, 'AKUN_PENGGUNA', akunRows);

  // 3. DATA_SISWA
  const siswaRows = [
    ['NO', 'ROMBEL', 'STATUS', 'NISN', 'NIPD/NIS', 'NAMA SISWA', 'JK', 'TEMPAT LAHIR', 'TGL LAHIR', 'SEKOLAH ASAL'],
  ];
  data.students.forEach(function (st) {
    const statusText =
      st.status === 'nonaktif'
        ? 'Tidak Aktif (' + (st.statusReason || 'Lainnya') + (st.statusNote ? ' - ' + st.statusNote : '') + ')'
        : 'Aktif';
    siswaRows.push([
      safeSheetCell(st.no),
      safeSheetCell(st.classId || ''),
      safeSheetCell(statusText),
      safeSheetCell(st.nisn || ''),
      safeSheetCell(st.nis || st.nipd || ''),
      safeSheetCell(st.nama || ''),
      safeSheetCell(st.jk || '-'),
      safeSheetCell(st.tempatLahir || ''),
      safeSheetCell(st.tanggalLahir || ''),
      safeSheetCell(st.sekolahAsal || ''),
    ]);
  });
  writeTableToSheet(ss, 'DATA_SISWA', siswaRows);

  // 4. GURU_DAN_KELAS
  const userMap = {};
  (data.users || []).forEach(function (u) {
    userMap[u.id] = u;
  });
  const mapRows = [['JENIS', 'ROMBEL / MAPEL', 'NAMA PETUGAS', 'USERNAME', 'EMAIL', 'KETERANGAN']];
  (data.classes || []).forEach(function (c) {
    const wali = userMap[c.waliKelasId];
    mapRows.push([
      'Wali Kelas',
      safeSheetCell(c.nama || c.id),
      safeSheetCell(wali ? wali.nama : '(Belum dipetakan)'),
      safeSheetCell(wali ? wali.username || '' : ''),
      safeSheetCell(wali ? wali.email || '' : ''),
      safeSheetCell('Fase ' + (c.fase || '-')),
    ]);
  });
  (data.masterSubjects || []).forEach(function (m) {
    const gm = userMap[m.guruMapelId];
    if (m.ownerType === 'guru_mapel' || gm) {
      mapRows.push([
        'Guru Mapel',
        safeSheetCell(m.kode + ' - ' + m.nama),
        safeSheetCell(gm ? gm.nama : '(Belum dipetakan)'),
        safeSheetCell(gm ? gm.username || '' : ''),
        safeSheetCell(gm ? gm.email || '' : ''),
        safeSheetCell((m.assignedClasses || []).join(', ') || 'Semua Rombel'),
      ]);
    }
  });
  writeTableToSheet(ss, 'GURU_DAN_KELAS', mapRows);

  const ap = data.academicPeriod || { tahunAkademik: '2026/2027', semester: 'Ganjil' };
  const periodKey = ap.tahunAkademik + '__' + ap.semester;
  const pStore = (data.periodData && data.periodData[periodKey]) || {};
  const subjects = data.masterSubjects || [];

  // 5. CAPAIAN_BAB_TP
  const babRows = [['ROMBEL', 'KODE_MAPEL', 'MAPEL', 'NAMA_BAB', 'CAPAIAN_BAB', 'DAFTAR_TP']];
  const classSubjects = pStore.classSubjects || {};
  Object.keys(classSubjects).forEach(function (cid) {
    (classSubjects[cid] || []).forEach(function (subj) {
      (subj.babs || []).forEach(function (bab) {
        const tpTexts = (bab.tps || [])
          .map(function (tp, idx) {
            return 'TP ' + (idx + 1) + ': ' + (tp.deskripsi || tp.nama || '');
          })
          .join(' | ');
        babRows.push([
          safeSheetCell(cid),
          safeSheetCell(subj.kode || ''),
          safeSheetCell(subj.nama || ''),
          safeSheetCell(bab.nama || ''),
          safeSheetCell(bab.capaian || ''),
          safeSheetCell(tpTexts),
        ]);
      });
    });
  });
  writeTableToSheet(ss, 'CAPAIAN_BAB_TP', babRows);

  // 6. REKAP_NILAI
  const headers = ['ROMBEL', 'NO', 'NIS', 'NAMA SISWA'];
  subjects.forEach(function (subj) {
    headers.push(subj.kode + ' (STS)');
    headers.push(subj.kode + ' (SAS)');
  });
  const rekapRows = [headers];
  data.students.forEach(function (st) {
    if (st.status === 'nonaktif') return;
    const row = [
      safeSheetCell(st.classId || ''),
      safeSheetCell(st.no),
      safeSheetCell(st.nis || ''),
      safeSheetCell(st.nama),
    ];
    const stGrades = (pStore.grades && pStore.grades[st.id]) || {};
    subjects.forEach(function (subj) {
      const g = stGrades[subj.kode] || {};
      row.push(g.sts !== null && g.sts !== undefined ? g.sts : '');
      row.push(g.sas !== null && g.sas !== undefined ? g.sas : '');
    });
    rekapRows.push(row);
  });
  writeTableToSheet(ss, 'REKAP_NILAI', rekapRows);

  // 7. REKAP_ABSENSI
  const months =
    ap.semester === 'Genap'
      ? ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni']
      : ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const absRows = [['ROMBEL', 'NO', 'NAMA SISWA', 'SAKIT (S)', 'IZIN (I)', 'ALPHA (A)']];
  data.students.forEach(function (st) {
    if (st.status === 'nonaktif') return;
    const stAbs = (pStore.absensi && pStore.absensi[st.id]) || {};
    let s = 0;
    let i = 0;
    let a = 0;
    months.forEach(function (m) {
      const en = stAbs[m] || {};
      s += Number(en.s) || 0;
      i += Number(en.i) || 0;
      a += Number(en.a) || 0;
    });
    absRows.push([safeSheetCell(st.classId || ''), safeSheetCell(st.no), safeSheetCell(st.nama), s, i, a]);
  });
  writeTableToSheet(ss, 'REKAP_ABSENSI', absRows);

  // 8. REKAP_EKSKUL_PROFIL
  const epRows = [['ROMBEL', 'NO', 'NAMA SISWA', 'EKSTRAKURIKULER', 'PROFIL_LULUSAN']];
  data.students.forEach(function (st) {
    if (st.status === 'nonaktif') return;
    const stEks = (pStore.ekskul && pStore.ekskul[st.id]) || {};
    const eksText = Object.keys(stEks)
      .filter(function (k) {
        return stEks[k] && stEks[k].predikat;
      })
      .map(function (k) {
        return k + ': ' + stEks[k].predikat;
      })
      .join(' | ');
    const stProf = (pStore.profil && pStore.profil[st.id]) || {};
    const profText = Object.keys(stProf)
      .map(function (k) {
        return k + ': ' + stProf[k];
      })
      .join(' | ');
    epRows.push([
      safeSheetCell(st.classId || ''),
      safeSheetCell(st.no),
      safeSheetCell(st.nama),
      safeSheetCell(eksText),
      safeSheetCell(profText),
    ]);
  });
  writeTableToSheet(ss, 'REKAP_EKSKUL_PROFIL', epRows);

  // 9. REKAP_ANABUT
  const anabutMap = pStore.anabut || {};
  const anabutKeys = Object.keys(anabutMap);
  const aRows = [['KEY SESI', 'KELAS', 'MAPEL', 'JENIS', 'JUMLAH SOAL', 'TP TERPETA', 'SKALA MIN-MAX']];
  anabutKeys.forEach(function (k) {
    const sess = anabutMap[k] || {};
    const items = sess.items || [];
    aRows.push([
      safeSheetCell(k),
      safeSheetCell(sess.classId || ''),
      safeSheetCell(sess.subjectKode || ''),
      safeSheetCell(sess.kind || 'UH'),
      items.length,
      safeSheetCell((sess.selectedTpIds || []).join(', ')),
      safeSheetCell(
        sess.useScale === false ? '0 - 100 (PAP Murni)' : (sess.scaleMin || 65) + ' - ' + (sess.scaleMax || 100)
      ),
    ]);
  });
  writeTableToSheet(ss, 'REKAP_ANABUT', aRows);

  // 10. ARSIP_VERIFIKASI_RAPOR
  const studentMap = {};
  data.students.forEach(function (st) {
    studentMap[st.id] = st;
  });
  const apprMap = pStore.approvals || {};
  const apprRows = [
    ['SISWA_ID', 'NAMA_SISWA', 'ROMBEL', 'PERIODE', 'ACC_WALI', 'TGL_ACC_WALI', 'ACC_KEPSEK', 'TGL_ACC_KEPSEK', 'TOKEN_VERIFIKASI'],
  ];
  Object.keys(apprMap).forEach(function (k) {
    const parts = k.split('__');
    const sid = parts[0];
    const sub = parts[1] || 'SAS';
    const st = studentMap[sid] || {};
    const a = apprMap[k] || {};
    apprRows.push([
      safeSheetCell(sid),
      safeSheetCell(st.nama || ''),
      safeSheetCell(st.classId || ''),
      safeSheetCell(sub),
      a.wali && a.wali.approved ? 'SUDAH ACC' : 'BELUM',
      safeSheetCell((a.wali && a.wali.signedAt) || ''),
      a.kepsek && a.kepsek.approved ? 'SUDAH ACC' : 'BELUM',
      safeSheetCell((a.kepsek && a.kepsek.signedAt) || ''),
      safeSheetCell((a.kepsek && a.kepsek.token) || (a.wali && a.wali.token) || ''),
    ]);
  });
  writeTableToSheet(ss, 'ARSIP_VERIFIKASI_RAPOR', apprRows);
}
