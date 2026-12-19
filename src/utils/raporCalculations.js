/**
 * Multi-class, Multi-period, Dynamic Bab/TP/UH Calculation Engine
 * for E-Rapor SDIT Mutiara Insan
 */

export const MONTHS_GANJIL = ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const MONTHS_GENAP = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni'];
export const ALL_MONTHS = [...MONTHS_GANJIL, ...MONTHS_GENAP];

export function getPeriodKey(tahunAkademik, semester) {
  return `${tahunAkademik}__${semester}`;
}

export function toNumberOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function roundNum(val, decimals = 2) {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

export function formatScore(val, decimals = 1) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '-';
  const rounded = roundNum(val, decimals);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(decimals);
}

export function getPredikat(score, predikatRules) {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return { huruf: '-', label: 'Belum Ada Nilai' };
  }
  const sorted = [...(predikatRules || [])].sort((a, b) => b.min - a.min);
  for (const rule of sorted) {
    if (score >= rule.min) {
      return { huruf: rule.huruf, label: rule.label };
    }
  }
  const last = sorted[sorted.length - 1];
  return last ? { huruf: last.huruf, label: last.label } : { huruf: 'D', label: 'Perlu Bimbingan' };
}

export function getAutoCatatanWalas(rank) {
  if (!rank || !Number.isFinite(rank)) return 'Tetap Semangat Belajar Ya';
  if (rank <= 6) return 'Pertahankan Prestasimu';
  if (rank <= 13) return 'Tingkatkan Terus Prestasimu';
  return 'Tetap Semangat Belajar Ya';
}

/**
 * Resolve effective bobot for a subject:
 * - If subject is taught by Guru Mapel (`ownerType === 'guru_mapel'`),
 *   use the Guru Mapel's single global bobot across all classes.
 * - Otherwise use the class-specific bobot configured by Wali Kelas.
 */
export function resolveEffectiveSubjectConfig(classSubjConfig, masterSubjects = []) {
  const master = masterSubjects.find((m) => m.kode === classSubjConfig.kode);
  if (classSubjConfig.ownerType === 'guru_mapel' && master) {
    return {
      ...classSubjConfig,
      kkm: master.kkm ?? classSubjConfig.kkm ?? 65,
      bobot: master.globalBobot || classSubjConfig.bobot || { formatif: 60, sts: 20, sas: 20 },
      includeFormatif:
        master.includeFormatif !== undefined
          ? master.includeFormatif
          : classSubjConfig.includeFormatif !== false,
      bobotTp:
        master.globalBobotTp ||
        classSubjConfig.bobotTp || { formatif: 50, sumatif: 50 },
    };
  }
  return {
    ...classSubjConfig,
    includeFormatif: classSubjConfig.includeFormatif !== false,
    bobotTp: classSubjConfig.bobotTp || { formatif: 50, sumatif: 50 },
  };
}

export function calcSubjectResult(
  studentSubjGrade,
  subjectConfig,
  predikatRules,
  deskripsiMode = 'tp'
) {
  const tpScores = studentSubjGrade?.tpScores || {};
  const tpFormatifScores = studentSubjGrade?.tpFormatifScores || {};
  const tpSumatifScores = studentSubjGrade?.tpSumatifScores || {};
  const babs = subjectConfig?.babs || [];
  const includeFormatif = subjectConfig?.includeFormatif !== false;
  const bobotTp = subjectConfig?.bobotTp || { formatif: 50, sumatif: 50 };
  const bobot = subjectConfig?.bobot || { formatif: 60, sts: 20, sas: 20 };
  const kkm = Number(subjectConfig?.kkm ?? 65);

  const wTpFmt = Math.min(100, Math.max(0, Number(bobotTp.formatif ?? 50)));
  const wTpSum = Math.min(100, Math.max(0, Number(bobotTp.sumatif ?? 100 - wTpFmt)));

  const tpResults = {};
  const babResults = {};
  const validBabNAs = [];
  const allValidTpScores = [];
  const tpMasteryCandidates = [];

  babs.forEach((bab) => {
    const tps = bab.tps || [];
    const babTpVals = [];

    tps.forEach((tp) => {
      const rawFmt = toNumberOrNull(tpFormatifScores[tp.id]);
      const rawSum = toNumberOrNull(tpSumatifScores[tp.id]);
      const legacyTp = toNumberOrNull(tpScores[tp.id]);

      let effFmt = null;
      let effSum = null;
      let nilaiTp = null;

      if (includeFormatif) {
        effFmt = rawFmt !== null ? rawFmt : rawSum === null ? legacyTp : null;
        effSum = rawSum;
        if (effFmt !== null && effSum !== null) {
          const denom = wTpFmt + wTpSum || 100;
          nilaiTp = roundNum((effFmt * wTpFmt + effSum * wTpSum) / denom, 2);
        } else if (effSum !== null) {
          nilaiTp = effSum;
        } else if (effFmt !== null) {
          nilaiTp = effFmt;
        }
      } else {
        effFmt = null;
        effSum = rawSum !== null ? rawSum : legacyTp;
        nilaiTp = effSum;
      }

      tpResults[tp.id] = {
        id: tp.id,
        kode: tp.kode,
        formatif: effFmt,
        sumatif: effSum,
        nilai: nilaiTp,
      };

      if (nilaiTp !== null) {
        babTpVals.push(nilaiTp);
        allValidTpScores.push(nilaiTp);
        if (tp.deskripsi && tp.deskripsi.trim()) {
          tpMasteryCandidates.push({
            id: tp.id,
            bab: `${bab.nama} • ${tp.kode}`,
            na: nilaiTp,
            deskripsi: tp.deskripsi.trim(),
          });
        }
      }
    });

    const babNa =
      babTpVals.length > 0
        ? roundNum(babTpVals.reduce((a, b) => a + b, 0) / babTpVals.length, 2)
        : null;

    babResults[bab.id] = {
      id: bab.id,
      nama: bab.nama,
      capaianBab: bab.capaianBab || '',
      nr: babNa,
      na: babNa,
    };

    const primaryTpDesc = (tps.find((t) => t.deskripsi && t.deskripsi.trim()) || {}).deskripsi || '';
    if (babNa !== null) {
      validBabNAs.push({
        id: bab.id,
        bab: bab.nama,
        na: babNa,
        capaianBab: (bab.capaianBab || '').trim(),
        deskripsi: primaryTpDesc.trim(),
      });
    }
  });

  const rataRataTP =
    allValidTpScores.length > 0
      ? roundNum(allValidTpScores.reduce((acc, v) => acc + v, 0) / allValidTpScores.length, 2)
      : null;

  const sts = toNumberOrNull(studentSubjGrade?.sts);
  const sas = toNumberOrNull(studentSubjGrade?.sas);

  const wTpRapor = (bobot.formatif ?? 60) / 100;
  const wSts = (bobot.sts ?? 20) / 100;
  const wSas = (bobot.sas ?? 20) / 100;

  const hasAnySASInput = rataRataTP !== null || sts !== null || sas !== null;
  const nilaiRaporSAS = hasAnySASInput
    ? roundNum((rataRataTP ?? 0) * wTpRapor + (sts ?? 0) * wSts + (sas ?? 0) * wSas, 2)
    : null;

  const predikatSTS = getPredikat(sts, predikatRules);
  const predikatSAS = getPredikat(nilaiRaporSAS, predikatRules);

  const ketSTS = sts === null ? '-' : sts >= kkm ? 'Tuntas' : 'Perlu Bimbingan';
  const ketSAS = nilaiRaporSAS === null ? '-' : nilaiRaporSAS >= kkm ? 'Tuntas' : 'Perlu Bimbingan';

  const useBabMode = deskripsiMode === 'bab';
  const masteryPool = useBabMode
    ? validBabNAs
    : tpMasteryCandidates.length > 0
      ? tpMasteryCandidates
      : validBabNAs;

  let tertinggi = null;
  let terendah = null;
  if (masteryPool.length > 0) {
    const sortedPool = [...masteryPool].sort((a, b) => b.na - a.na);
    tertinggi = sortedPool[0];
    terendah = sortedPool[sortedPool.length - 1];
  }

  let deskripsiTertinggi = 'Capaian pembelajaran belum diinput.';
  let deskripsiTerendah = '';

  if (useBabMode && tertinggi) {
    const capTinggi = tertinggi.capaianBab || tertinggi.deskripsi;
    const capRendah = terendah?.capaianBab || terendah?.deskripsi;
    deskripsiTertinggi = capTinggi
      ? `Ananda tuntas pada ${tertinggi.bab}: ${capTinggi}`
      : `Ananda tuntas pada ${tertinggi.bab} dengan nilai ${formatScore(tertinggi.na)}.`;
    deskripsiTerendah =
      terendah && terendah.id !== tertinggi.id
        ? capRendah
          ? `Ananda perlu bimbingan pada ${terendah.bab}: ${capRendah}`
          : `Ananda perlu pendampingan pada ${terendah.bab} dengan nilai ${formatScore(terendah.na)}.`
        : 'Ananda perlu bimbingan lanjutan untuk menjaga konsistensi penguasaan seluruh materi pada mata pelajaran ini.';
  } else {
    deskripsiTertinggi =
      tertinggi && tertinggi.deskripsi
        ? `Ananda tuntas dalam capaian pembelajaran: ${tertinggi.deskripsi}`
        : validBabNAs.length > 0
          ? `Ananda tuntas pada ${tertinggi.bab} dengan nilai ${formatScore(tertinggi.na)}.`
          : 'Capaian pembelajaran belum diinput.';

    deskripsiTerendah =
      terendah && terendah.id !== tertinggi?.id && terendah.deskripsi
        ? `Ananda perlu bimbingan dalam capaian pembelajaran: ${terendah.deskripsi}`
        : validBabNAs.length > 0
          ? terendah && terendah.id !== tertinggi?.id
            ? `Ananda perlu bimbingan pada ${terendah.bab} dengan nilai ${formatScore(terendah.na)}.`
            : 'Ananda perlu bimbingan lanjutan untuk memperdalam pemahaman dan ketelitian pada materi mata pelajaran ini.'
          : '';
  }

  return {
    tpResults,
    babResults,
    rataRataNA: rataRataTP,
    rataRataTP,
    sts,
    sas,
    nilaiRaporSAS,
    predikatSTS,
    predikatSAS,
    ketSTS,
    ketSAS,
    tertinggi,
    terendah,
    deskripsiTertinggi,
    deskripsiTerendah,
    hasFormatif: rataRataTP !== null,
  };
}

export function calcAbsensiSummary(absensi = {}, semester = 'Ganjil') {
  const sumMonths = (months) =>
    months.reduce(
      (acc, m) => {
        const entry = absensi[m] || {};
        acc.s += Number(entry.s || 0);
        acc.i += Number(entry.i || 0);
        acc.a += Number(entry.a || 0);
        return acc;
      },
      { s: 0, i: 0, a: 0 }
    );

  if (semester === 'Genap') {
    const triwulan1 = sumMonths(['Januari', 'Februari', 'Maret']);
    const triwulan2 = sumMonths(['April', 'Mei', 'Juni']);
    const semesterAktif = sumMonths(MONTHS_GENAP);
    return { triwulan1, triwulan2, semesterAktif, totalTahun: sumMonths(ALL_MONTHS) };
  }

  const triwulan1 = sumMonths(['Juli', 'Agustus', 'September']);
  const triwulan2 = sumMonths(['Oktober', 'November', 'Desember']);
  const semesterAktif = sumMonths(MONTHS_GANJIL);
  return { triwulan1, triwulan2, semesterAktif, totalTahun: sumMonths(ALL_MONTHS) };
}

export function calcEkskulEntry(entry) {
  if (!entry || !entry.aktif) {
    return {
      aktif: false,
      s: 0,
      i: 0,
      a: 0,
      totalAbsen: 0,
      kehadiranPersen: '-',
      nilaiKehadiran: '-',
      jumlahNilai: 0,
      rataRataNilai: null,
      predikat: '-',
      nilaiRapor: '-',
    };
  }

  const s = Number(entry.s || 0);
  const i = Number(entry.i || 0);
  const a = Number(entry.a || 0);
  const totalPertemuan = Number(entry.totalPertemuan || 12);
  const totalAbsen = s + i + a;
  const kehadiranPersen = Math.max(0, roundNum(((totalPertemuan - totalAbsen) / totalPertemuan) * 100, 1));

  const nilaiFields = Object.values(entry.nilai || {})
    .map(toNumberOrNull)
    .filter((v) => v !== null);
  const jumlahNilai = nilaiFields.reduce((acc, v) => acc + v, 0);
  const rataRataNilai = nilaiFields.length > 0 ? roundNum(jumlahNilai / nilaiFields.length, 1) : null;

  const toPred = (score) => {
    if (score === null) return '-';
    if (score >= 80) return 'A';
    if (score >= 70) return 'B';
    if (score >= 60) return 'C';
    return 'D';
  };

  return {
    aktif: true,
    s,
    i,
    a,
    totalAbsen,
    kehadiranPersen,
    nilaiKehadiran: toPred(kehadiranPersen),
    jumlahNilai,
    rataRataNilai,
    predikat: toPred(rataRataNilai),
    nilaiRapor: toPred(rataRataNilai),
  };
}

export function calcProfilNarasi(studentName, studentProfilNilai = {}, profilRubrik = []) {
  const parts = profilRubrik
    .map((dim) => {
      const score = String(studentProfilNilai?.[dim.id] || '');
      const rub = dim.rubrik?.[score];
      return rub ? rub.deskripsi : null;
    })
    .filter(Boolean);

  if (parts.length === 0) {
    return `Ananda ${studentName} menunjukkan perkembangan karakter yang baik dan terus dibimbing dalam pembiasaan 7 Gerakan Anak Indonesia Hebat.`;
  }
  return `Ananda ${studentName} ${parts.join(' ')}`;
}

export function calcClassLeger({
  students = [],
  classId,
  periodStore = {},
  masterSubjects = [],
  predikatRules = [],
  ekskulList = [],
  profilRubrik = [],
  semester = 'Ganjil',
  deskripsiMode = 'tp',
}) {
  const snapshots = periodStore?.studentSnapshots || {};
  const hasSnapshots = Object.keys(snapshots).length > 0;
  const classStudents = hasSnapshots
    ? students
        .filter((s) => snapshots[s.id]?.classId === classId)
        .map((s) => ({
          ...s,
          classId: snapshots[s.id].classId,
          no: snapshots[s.id].no ?? s.no,
        }))
        .sort((a, b) => a.no - b.no)
    : students.filter((s) => s.status !== 'nonaktif' && s.classId === classId);
  const rawSubjects = periodStore?.classConfigs?.[classId]?.subjects || [];
  const subjects = rawSubjects.map((s) => resolveEffectiveSubjectConfig(s, masterSubjects));

  const gradesMap = periodStore?.grades || {};
  const absensiMap = periodStore?.absensi || {};
  const ekskulDataMap = periodStore?.ekskulData || {};
  const profilNilaiMap = periodStore?.profilNilai || {};
  const catatanOverrideMap = periodStore?.catatanWalasOverride || {};

  const rows = classStudents.map((student) => {
    const stGrades = gradesMap[student.id] || {};
    const subjectResults = {};
    let totalSTS = 0;
    let countSTS = 0;
    let totalSAS = 0;
    let countSAS = 0;

    subjects.forEach((subj) => {
      const res = calcSubjectResult(stGrades[subj.kode], subj, predikatRules, deskripsiMode);
      subjectResults[subj.kode] = res;
      if (res.sts !== null) {
        totalSTS += res.sts;
        countSTS += 1;
      }
      if (res.nilaiRaporSAS !== null) {
        totalSAS += res.nilaiRaporSAS;
        countSAS += 1;
      }
    });

    const avgSTS = countSTS > 0 ? roundNum(totalSTS / countSTS, 2) : 0;
    const avgSAS = countSAS > 0 ? roundNum(totalSAS / countSAS, 2) : 0;
    const predikatSTS = getPredikat(countSTS > 0 ? avgSTS : null, predikatRules);
    const predikatSAS = getPredikat(countSAS > 0 ? avgSAS : null, predikatRules);
    const absensiSummary = calcAbsensiSummary(absensiMap[student.id], semester);

    const ekskulSTS = ekskulList.map((ek) => ({
      ...ek,
      ...calcEkskulEntry(ekskulDataMap?.[student.id]?.STS?.[ek.id]),
    }));
    const ekskulSAS = ekskulList.map((ek) => ({
      ...ek,
      ...calcEkskulEntry(ekskulDataMap?.[student.id]?.SAS?.[ek.id]),
    }));

    const profilNarasi = calcProfilNarasi(student.nama, profilNilaiMap[student.id], profilRubrik);

    return {
      student,
      subjectResults,
      totalSTS: roundNum(totalSTS, 2),
      avgSTS,
      predikatSTS,
      totalSAS: roundNum(totalSAS, 2),
      avgSAS,
      predikatSAS,
      absensiSummary,
      ekskulSTS,
      ekskulSAS,
      profilNarasi,
      rankSTS: 1,
      rankSAS: 1,
      catatanSTS: '',
      catatanSAS: '',
    };
  });

  const sortedSTS = [...rows].sort((a, b) => b.avgSTS - a.avgSTS);
  const sortedSAS = [...rows].sort((a, b) => b.avgSAS - a.avgSAS);

  rows.forEach((row) => {
    row.rankSTS = sortedSTS.findIndex((r) => r.avgSTS === row.avgSTS) + 1;
    row.rankSAS = sortedSAS.findIndex((r) => r.avgSAS === row.avgSAS) + 1;

    const customSts = catatanOverrideMap?.[row.student.id]?.STS;
    const customSas = catatanOverrideMap?.[row.student.id]?.SAS;
    row.catatanSTS = customSts && customSts.trim() !== '' ? customSts : getAutoCatatanWalas(row.rankSTS);
    row.catatanSAS = customSas && customSas.trim() !== '' ? customSas : getAutoCatatanWalas(row.rankSAS);
  });

  const subjectStats = subjects.map((subj) => {
    const stsVals = rows.map((r) => r.subjectResults[subj.kode]?.sts).filter((v) => v !== null);
    const sasVals = rows.map((r) => r.subjectResults[subj.kode]?.nilaiRaporSAS).filter((v) => v !== null);
    const avgSts = stsVals.length ? roundNum(stsVals.reduce((a, b) => a + b, 0) / stsVals.length, 1) : 0;
    const avgSas = sasVals.length ? roundNum(sasVals.reduce((a, b) => a + b, 0) / sasVals.length, 1) : 0;
    const tuntasSts = stsVals.filter((v) => v >= subj.kkm).length;
    const tuntasSas = sasVals.filter((v) => v >= subj.kkm).length;
    const missingFormatifCount = rows.filter((r) => !r.subjectResults[subj.kode]?.hasFormatif).length;

    return {
      kode: subj.kode,
      nama: subj.nama,
      kkm: subj.kkm,
      ownerType: subj.ownerType,
      avgSts,
      avgSas,
      tuntasSts,
      tuntasSas,
      stsFilledCount: stsVals.length,
      sasFilledCount: sasVals.length,
      missingFormatifCount,
    };
  });

  const classAvgSTS = rows.length
    ? roundNum(rows.reduce((acc, r) => acc + r.avgSTS, 0) / rows.length, 2)
    : 0;
  const classAvgSAS = rows.length
    ? roundNum(rows.reduce((acc, r) => acc + r.avgSAS, 0) / rows.length, 2)
    : 0;

  return {
    subjects,
    rows,
    subjectStats,
    classAvgSTS,
    classAvgSAS,
  };
}

/**
 * School-wide monitoring metrics for Kepala Sekolah & Superadmin
 */
export function calcSchoolMonitoring(data, periodKey) {
  const periodStore = data?.periodData?.[periodKey] || {};
  const semester = data?.academicPeriod?.semester || 'Ganjil';
  const deskripsiMode = data?.school?.deskripsiMode || 'tp';
  const classes = data?.classes || [];
  const users = data?.users || [];

  return classes.map((cls) => {
    const wali = users.find((u) => u.id === cls.waliKelasId);
    const leger = calcClassLeger({
      students: data.students,
      classId: cls.id,
      periodStore,
      masterSubjects: data.masterSubjects,
      predikatRules: data.predikatRules,
      ekskulList: data.ekskulList,
      profilRubrik: data.profilRubrik,
      semester,
      deskripsiMode,
    });

    const totalStudents = leger.rows.length;
    const totalSubjects = leger.subjects.length;

    // Count progress across subjects
    let tpDescReady = 0;
    let babCapaianReady = 0;
    let stsFilled = 0;
    let sasFilled = 0;
    let formatifFilled = 0;

    leger.subjects.forEach((subj) => {
      const hasDesc = (subj.babs || []).some((b) =>
        (b.tps || []).some((t) => t.deskripsi && t.deskripsi.trim() !== '')
      );
      if (hasDesc) tpDescReady += 1;
      const hasBabCap = (subj.babs || []).some((b) => b.capaianBab && b.capaianBab.trim() !== '');
      if (hasBabCap) babCapaianReady += 1;

      const stat = leger.subjectStats.find((s) => s.kode === subj.kode);
      if (stat && totalStudents > 0) {
        stsFilled += stat.stsFilledCount / totalStudents;
        sasFilled += stat.sasFilledCount / totalStudents;
        formatifFilled += (totalStudents - stat.missingFormatifCount) / totalStudents;
      }
    });

    const stsPct = totalSubjects ? Math.round((stsFilled / totalSubjects) * 100) : 0;
    const sasPct = totalSubjects ? Math.round((sasFilled / totalSubjects) * 100) : 0;
    const formatifPct = totalSubjects ? Math.round((formatifFilled / totalSubjects) * 100) : 0;
    const overallPct = Math.round((stsPct + sasPct + formatifPct) / 3);

    return {
      classInfo: cls,
      waliNama: wali?.nama || 'Belum Dipetakan',
      totalStudents,
      totalSubjects,
      tpDescReady,
      babCapaianReady,
      stsPct,
      sasPct,
      formatifPct,
      overallPct,
      classAvgSTS: leger.classAvgSTS,
      classAvgSAS: leger.classAvgSAS,
    };
  });
}

/**
 * Compute Grade-Level (Angkatan) subject averages across all parallel classes
 * sharing the same `tingkat`. Returns `hasCohort = cohortClasses.length > 1`.
 */
export function calcCohortSubjectAverages({
  students = [],
  classes = [],
  classId,
  periodStore = {},
  masterSubjects = [],
  predikatRules = [],
  ekskulList = [],
  profilRubrik = [],
  semester = 'Ganjil',
  deskripsiMode = 'tp',
  subPeriode = 'SAS',
}) {
  const targetCls = classes.find((c) => c.id === classId);
  const tingkat = targetCls?.tingkat;
  const cohortClasses =
    tingkat !== undefined
      ? classes.filter((c) => Number(c.tingkat) === Number(tingkat))
      : targetCls
        ? [targetCls]
        : [];

  const hasCohort = cohortClasses.length > 1;
  const isSTS = subPeriode === 'STS';
  const sums = {};
  const counts = {};

  cohortClasses.forEach((cls) => {
    const clsLeger = calcClassLeger({
      students,
      classId: cls.id,
      periodStore,
      masterSubjects,
      predikatRules,
      ekskulList,
      profilRubrik,
      semester,
      deskripsiMode,
    });
    clsLeger.rows.forEach((row) => {
      clsLeger.subjects.forEach((subj) => {
        const res = row.subjectResults[subj.kode];
        const val = isSTS ? res?.sts : res?.nilaiRaporSAS;
        if (val !== null && val !== undefined && Number.isFinite(val)) {
          sums[subj.kode] = (sums[subj.kode] || 0) + val;
          counts[subj.kode] = (counts[subj.kode] || 0) + 1;
        }
      });
    });
  });

  const cohortAvgs = {};
  Object.keys(sums).forEach((kode) => {
    cohortAvgs[kode] = counts[kode] > 0 ? roundNum(sums[kode] / counts[kode], 2) : 0;
  });

  return {
    tingkat,
    cohortClasses,
    hasCohort,
    cohortAvgs,
  };
}
