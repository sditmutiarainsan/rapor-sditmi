import React, { useState, useRef } from 'react';
import {
  ArrowUpCircle,
  Download,
  Upload,
  UserPlus,
  CheckCircle2,
  FileSpreadsheet,
  Archive,
  Trash2,
} from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import {
  exportSiswaTemplateXlsx,
  exportAbsensiTemplateXlsx,
  exportProfilTemplateXlsx,
  exportEkskulTemplateXlsx,
  importAbsensiXlsx,
  importProfilXlsx,
  importEkskulXlsx,
} from '../../utils/raporTemplatesHelper';
import { parseDapodikExcelFile } from '../../utils/dapodikImporter';
import {
  exportClassSubjectTemplateXlsx,
  importClassSubjectsFromXlsx,
} from '../../utils/subjectExcelHelper';
import {
  exportAccountTemplateXlsx,
  importAccountsFromXlsx,
} from '../../utils/accountExcelHelper';

function suggestNextAcademicYear(curYear = '2026/2027') {
  const m = String(curYear).match(/(\d{4})\s*\/\s*(\d{4})/);
  if (!m) return '2027/2028';
  return `${Number(m[1]) + 1}/${Number(m[2]) + 1}`;
}

function projectNextClass(curClassId) {
  const m = String(curClassId).match(/^(.*?)(\d+)(.*)$/);
  if (!m) return { targetClassId: curClassId, graduated: false };
  const prefix = m[1];
  const grade = Number(m[2]);
  const suffix = m[3];
  if (grade >= 6) {
    return { targetClassId: curClassId, graduated: true };
  }
  return { targetClassId: `${prefix}${grade + 1}${suffix}`, graduated: false };
}

export function PromotionArchivePanel({ view = 'all' }) {
  const {
    data,
    activeClassId,
    activeSubPeriode,
    currentPeriodStore,
    promoteStudentsToNewYear,
    importDapodikStudents,
    bulkImportClassSubjects,
    bulkImportAbsensi,
    bulkImportProfil,
    bulkImportEkskul,
    bulkImportAccounts,
    addToast,
  } = useRapor();

  const siswaImportRef = useRef(null);
  const mapelImportRef = useRef(null);
  const absensiImportRef = useRef(null);
  const profilImportRef = useRef(null);
  const ekskulImportRef = useRef(null);
  const akunImportRef = useRef(null);

  const [sourceYear, setSourceYear] = useState(data.academicPeriod?.tahunAkademik || '2026/2027');
  const [targetYear, setTargetYear] = useState(() =>
    suggestNextAcademicYear(data.academicPeriod?.tahunAkademik || '2026/2027')
  );
  const [targetSemester, setTargetSemester] = useState('Ganjil');
  const [carryOverMapel, setCarryOverMapel] = useState(false);
  const [promotionRows, setPromotionRows] = useState(null);
  const [filterClass, setFilterClass] = useState('ALL');
  const [pindahanList, setPindahanList] = useState([]);
  const [pindahanForm, setPindahanForm] = useState({
    nama: '',
    nis: '',
    nisn: '',
    jk: 'L',
    classId: data.classes[0]?.id || '',
    sekolahAsal: '',
  });

  const curYear = data.academicPeriod?.tahunAkademik || '2026/2027';
  const sourceRoster =
    sourceYear === curYear || !data.yearRosters?.[sourceYear]
      ? { students: data.students, classes: data.classes }
      : data.yearRosters[sourceYear];

  const handlePullStudents = () => {
    const srcStudents = sourceRoster.students || [];
    const rows = srcStudents
      .filter((st) => st.status !== 'nonaktif')
      .map((st) => {
        const proj = projectNextClass(st.classId);
        return {
          studentId: st.id,
          nama: st.nama,
          nis: st.nis || '-',
          sourceClassId: st.classId,
          targetClassId: proj.targetClassId,
          aktif: !proj.graduated,
          graduated: proj.graduated,
        };
      });
    setPromotionRows(rows);
    addToast(
      rows.length
        ? `Berhasil menarik ${rows.length} siswa dari TA ${sourceYear} dengan proyeksi kenaikan kelas otomatis.`
        : `Belum ada siswa aktif di TA ${sourceYear}.`,
      rows.length ? 'success' : 'info'
    );
  };

  const handleAddPindahan = (e) => {
    e.preventDefault();
    if (!pindahanForm.nama.trim()) return;
    setPindahanList((prev) => [...prev, { ...pindahanForm }]);
    setPindahanForm({
      nama: '',
      nis: '',
      nisn: '',
      jk: 'L',
      classId: data.classes[0]?.id || '',
      sekolahAsal: '',
    });
    addToast('Siswa pindahan ditambahkan ke daftar pengesahan tahun baru.', 'info');
  };

  const handleCommitPromotion = () => {
    if (!promotionRows) {
      addToast('Klik "Tarik & Proyeksi Naik Jenjang" terlebih dahulu.', 'error');
      return;
    }
    promoteStudentsToNewYear({
      sourceYear,
      targetYear,
      targetSemester,
      promotionRows,
      pindahanStudents: pindahanList,
      carryOverMapel,
    });
    setPromotionRows(null);
    setPindahanList([]);
  };

  const promoClassOptions = Array.from(
    new Set([
      ...(data.classes || []).map((c) => c.id),
      ...(sourceRoster.classes || []).map((c) => c.id),
      ...(promotionRows || []).map((r) => r.targetClassId).filter(Boolean),
    ])
  ).sort();

  const activeStudents = data.students.filter(
    (s) => s.status !== 'nonaktif' && s.classId === activeClassId
  );

  const visibleRows = (promotionRows || []).filter(
    (r) => filterClass === 'ALL' || r.sourceClassId === filterClass
  );

  return (
    <div className="space-y-6">
      {/* 1. Pusat Template & Import Excel Rapor Siap Pakai */}
      {(view === 'all' || view === 'templates') && (
      <Card>
        <CardHeader>
          <CardTitle
            icon={FileSpreadsheet}
            subtitle={`Setiap template Excel memiliki pasangan tombol Import langsung di sebelahnya (${activeClassId})`}
          >
            Pusat Template &amp; Import Excel (.xlsx)
          </CardTitle>
          <Badge variant="emerald">Ekspor &amp; Import Lengkap</Badge>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* 1. Siswa */}
            <div className="p-3.5 rounded-2xl bg-pastel-mint border border-[#DCEADF] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">1. Database Siswa</h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Format Dapodik &amp; siswa pindahan seluruh rombel.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  icon={Download}
                  onClick={() => {
                    exportSiswaTemplateXlsx({ students: data.students, classes: data.classes });
                    addToast('Template Database Siswa diunduh.', 'success');
                  }}
                >
                  Template
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  icon={Upload}
                  onClick={() => siswaImportRef.current?.click()}
                >
                  Import
                </Button>
                <input
                  ref={siswaImportRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const parsed = await parseDapodikExcelFile(file);
                      importDapodikStudents(parsed, false);
                    } catch (err) {
                      addToast(err.message, 'error');
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>

            {/* 2. Kehadiran */}
            <div className="p-3.5 rounded-2xl bg-pastel-sky border border-[#D9E8F0] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">2. Kehadiran Bulanan</h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Sakit / Izin / Alpha 6 bulan ({activeClassId}).
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  icon={Download}
                  onClick={() => {
                    exportAbsensiTemplateXlsx({
                      classId: activeClassId,
                      students: activeStudents,
                      absensiMap: currentPeriodStore.absensi,
                      semester: data.academicPeriod?.semester || 'Ganjil',
                    });
                    addToast(`Template Kehadiran ${activeClassId} diunduh.`, 'success');
                  }}
                >
                  Template
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  icon={Upload}
                  onClick={() => absensiImportRef.current?.click()}
                >
                  Import
                </Button>
                <input
                  ref={absensiImportRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const { updates, matchedCount } = await importAbsensiXlsx(file, {
                        students: activeStudents,
                        semester: data.academicPeriod?.semester || 'Ganjil',
                      });
                      if (!matchedCount) addToast('Tidak ada siswa cocok.', 'error');
                      else bulkImportAbsensi(updates);
                    } catch (err) {
                      addToast(err.message, 'error');
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>

            {/* 3. Profil */}
            <div className="p-3.5 rounded-2xl bg-pastel-seafoam border border-[#D6EAE5] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">3. Profil Lulusan</h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Skor 1–4 tiap dimensi karakter ({activeClassId}).
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  icon={Download}
                  onClick={() => {
                    exportProfilTemplateXlsx({
                      classId: activeClassId,
                      students: activeStudents,
                      profilRubrik: data.profilRubrik,
                      profilNilaiMap: currentPeriodStore.profilNilai,
                    });
                    addToast(`Template Profil Lulusan ${activeClassId} diunduh.`, 'success');
                  }}
                >
                  Template
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  icon={Upload}
                  onClick={() => profilImportRef.current?.click()}
                >
                  Import
                </Button>
                <input
                  ref={profilImportRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const { updates, matchedCount } = await importProfilXlsx(file, {
                        students: activeStudents,
                        profilRubrik: data.profilRubrik,
                      });
                      if (!matchedCount) addToast('Tidak ada siswa cocok.', 'error');
                      else bulkImportProfil(updates);
                    } catch (err) {
                      addToast(err.message, 'error');
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>

            {/* 4. Ekskul */}
            <div className="p-3.5 rounded-2xl bg-pastel-sand border border-[#EAE1CF] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">4. Ekstrakurikuler</h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Keaktifan &amp; nilai ekskul {data.ekskulList[0]?.nama || '(Tambahkan dulu)'}.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  icon={Download}
                  disabled={!data.ekskulList[0]}
                  onClick={() => {
                    const ek = data.ekskulList[0];
                    if (!ek) return;
                    exportEkskulTemplateXlsx({
                      classId: activeClassId,
                      students: activeStudents,
                      ekskul: ek,
                      ekskulDataMap: currentPeriodStore.ekskulData,
                      subPeriode: activeSubPeriode,
                    });
                    addToast(`Template Ekskul ${ek.nama} diunduh.`, 'success');
                  }}
                >
                  Template
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  icon={Upload}
                  disabled={!data.ekskulList[0]}
                  onClick={() => ekskulImportRef.current?.click()}
                >
                  Import
                </Button>
                <input
                  ref={ekskulImportRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    const ek = data.ekskulList[0];
                    if (!file || !ek) return;
                    try {
                      const { updates, matchedCount } = await importEkskulXlsx(file, {
                        students: activeStudents,
                      });
                      if (!matchedCount) addToast('Tidak ada siswa cocok.', 'error');
                      else bulkImportEkskul(activeSubPeriode, ek.id, updates);
                    } catch (err) {
                      addToast(err.message, 'error');
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>

            {/* 5. Kelompok Mapel per Kelas */}
            <div className="p-3.5 rounded-2xl bg-[#EEF6F0] border border-[#CDE2D3] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">
                  5. Kelompok Mapel per Kelas
                </h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Daftar mata pelajaran, KKM, bobot &amp; pengampu per kelas.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  icon={Download}
                  onClick={async () => {
                    await exportClassSubjectTemplateXlsx({
                      classes: data.classes,
                      periodStore: currentPeriodStore,
                      masterSubjects: data.masterSubjects,
                    });
                    addToast('Template & Ekspor Kelompok Mapel (.xlsx) diunduh.', 'success');
                  }}
                >
                  Ekspor / Template
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  icon={Upload}
                  onClick={() => mapelImportRef.current?.click()}
                >
                  Import
                </Button>
                <input
                  ref={mapelImportRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const rows = await importClassSubjectsFromXlsx(file);
                      bulkImportClassSubjects(rows, false);
                    } catch (err) {
                      addToast(err.message, 'error');
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>

            {/* 6. Akun Guru & Orang Tua */}
            <div className="p-3.5 rounded-2xl bg-[#EFF5FB] border border-[#D7E4F0] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">
                  6. Akun Guru &amp; Orang Tua
                </h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Template pembuatan akun, status keaktifan &amp; mapping kelas/mapel.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  icon={Download}
                  onClick={async () => {
                    await exportAccountTemplateXlsx({
                      classes: data.classes,
                      students: data.students,
                      masterSubjects: data.masterSubjects,
                      users: data.users,
                    });
                    addToast('Template Akun Pengguna (.xlsx) diunduh.', 'success');
                  }}
                >
                  Template Akun
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  icon={Upload}
                  onClick={() => akunImportRef.current?.click()}
                >
                  Import Akun
                </Button>
                <input
                  ref={akunImportRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const parsed = await importAccountsFromXlsx(file, { students: data.students });
                      bulkImportAccounts(parsed);
                    } catch (err) {
                      addToast(err.message, 'error');
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-3">
            * Template + Import <b>Nilai Mapel</b> tersedia di menu <i>Mapel, BAB/TP &amp; Nilai</i>, sedangkan template + import <b>Butir Soal</b> tersedia langsung di laman <code>/anabut</code>.
          </p>
        </CardContent>
      </Card>
      )}

      {/* 2. Kenaikan Jenjang, Arsip & Siswa Pindahan Tahun Berikutnya */}
      {(view === 'all' || view === 'promotion') && (
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle
            icon={ArrowUpCircle}
            subtitle="Tarik siswa dari tahun sebelumnya, naikkan jenjang rombel, konfirmasi keaktifan, dan tambah siswa pindahan tanpa menghapus arsip rapor lama"
          >
            Kenaikan Kelas &amp; Tahun Ajaran Baru (Dengan Arsip Otomatis)
          </CardTitle>
          <Badge variant="sky">
            <Archive className="w-3 h-3" /> Arsip Wali Murid Terjaga
          </Badge>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tarik Data dari TA
              </label>
              <select
                value={sourceYear}
                onChange={(e) => setSourceYear(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white"
              >
                {(data.academicPeriod?.availableYears || ['2026/2027']).map((y) => (
                  <option key={y} value={y}>
                    TA {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tahun Ajaran Baru
              </label>
              <input
                type="text"
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
                placeholder="2027/2028"
                className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Semester Awal
              </label>
              <select
                value={targetSemester}
                onChange={(e) => setTargetSemester(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>

            <Button size="sm" variant="primary" icon={ArrowUpCircle} onClick={handlePullStudents}>
              Tarik &amp; Proyeksi Naik Jenjang
            </Button>
          </div>

          {promotionRows && (
            <div className="space-y-4">
              {/* Tambah Siswa Pindahan Manual */}
              <form
                onSubmit={handleAddPindahan}
                className="p-4 rounded-2xl bg-pastel-sky border border-[#D9E8F0] space-y-3"
              >
                <h5 className="text-xs font-extrabold text-navy-800 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-cobalt-700" />
                  Tambah Siswa Pindahan Manual (Masuk di TA {targetYear})
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Nama Lengkap *"
                    value={pindahanForm.nama}
                    onChange={(e) => setPindahanForm((f) => ({ ...f, nama: e.target.value }))}
                    className="sm:col-span-2 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                  <input
                    type="text"
                    placeholder="NIS"
                    value={pindahanForm.nis}
                    onChange={(e) => setPindahanForm((f) => ({ ...f, nis: e.target.value }))}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                  <input
                    type="text"
                    placeholder="NISN"
                    value={pindahanForm.nisn}
                    onChange={(e) => setPindahanForm((f) => ({ ...f, nisn: e.target.value }))}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                  <input
                    type="text"
                    list="promo-pindahan-classes"
                    placeholder="Kelas tujuan (mis. Kelas 2A)"
                    value={pindahanForm.classId}
                    onChange={(e) => setPindahanForm((f) => ({ ...f, classId: e.target.value }))}
                    className="px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl"
                  />
                  <datalist id="promo-pindahan-classes">
                    {promoClassOptions.map((cid) => (
                      <option key={cid} value={cid} />
                    ))}
                  </datalist>
                  <Button type="submit" size="xs" variant="secondary" icon={UserPlus}>
                    + Pindahan
                  </Button>
                </div>

                {pindahanList.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {pindahanList.map((ps, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-[#D7E4F0] text-xs font-bold text-navy-800"
                      >
                        {ps.nama} → {ps.classId}
                        <button
                          type="button"
                          onClick={() => setPindahanList((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </form>

              {/* Konfirmasi Daftar Siswa & Keaktifan */}
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#EEF6F0] border border-[#CDE2D3] text-xs font-semibold text-forest-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={carryOverMapel}
                  onChange={(e) => setCarryOverMapel(e.target.checked)}
                  className="rounded text-primary-600"
                />
                <span>
                  Ikutkan daftar Kelompok Mapel dari tahun sebelumnya (nilai &amp; absensi tetap kosong; jika tidak dicentang, tahun baru mulai dari 0 mapel)
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">Filter Asal:</span>
                  <select
                    value={filterClass}
                    onChange={(e) => setFilterClass(e.target.value)}
                    className="px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="ALL">Semua Kelas ({promotionRows.length} siswa)</option>
                    {(sourceRoster.classes || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  size="sm"
                  variant="primary"
                  icon={CheckCircle2}
                  onClick={handleCommitPromotion}
                >
                  Arsipkan {sourceYear} &amp; Aktifkan TA {targetYear} ({promotionRows.filter((r) => r.aktif).length + pindahanList.length} Siswa Aktif)
                </Button>
              </div>

              <div className="overflow-x-auto max-h-[380px] rounded-2xl border border-[#E2ECF5]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#EFF5FB] z-10 border-b border-[#D7E4F0] text-[11px] font-bold uppercase text-navy-800">
                    <tr>
                      <th className="py-2.5 px-4">Nama Siswa</th>
                      <th className="py-2.5 px-3">NIS</th>
                      <th className="py-2.5 px-3">Kelas Asal ({sourceYear})</th>
                      <th className="py-2.5 px-3">Naik ke Kelas ({targetYear})</th>
                      <th className="py-2.5 px-3 text-center">Konfirmasi Keaktifan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF3F9]">
                    {visibleRows.map((row) => (
                      <tr key={row.studentId} className={row.aktif ? 'bg-white' : 'bg-[#FDF0ED]'}>
                        <td className="py-2 px-4 font-bold text-navy-800">{row.nama}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">{row.nis}</td>
                        <td className="py-2 px-3 font-semibold text-slate-600">{row.sourceClassId}</td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            disabled={!row.aktif}
                            list="promo-target-classes-list"
                            value={row.targetClassId}
                            onChange={(e) =>
                              setPromotionRows((prev) =>
                                prev.map((r) =>
                                  r.studentId === row.studentId
                                    ? { ...r, targetClassId: e.target.value }
                                    : r
                                )
                              )
                            }
                            className="px-2.5 py-1 text-xs font-bold border border-slate-200 rounded-lg bg-white disabled:bg-slate-100 w-32"
                          />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setPromotionRows((prev) =>
                                prev.map((r) =>
                                  r.studentId === row.studentId ? { ...r, aktif: !r.aktif } : r
                                )
                              )
                            }
                            className={`px-3 py-1 rounded-lg text-[11px] font-extrabold border ${
                              row.aktif
                                ? 'bg-pastel-mint text-forest-800 border-[#CDE2D3]'
                                : 'bg-white text-[#A8382B] border-[#F4CFC7]'
                            }`}
                          >
                            {row.aktif ? 'Aktif (Naik Kelas)' : row.graduated ? 'Non-Aktif (Lulus)' : 'Tidak Aktif'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <datalist id="promo-target-classes-list">
                  {promoClassOptions.map((cid) => (
                    <option key={cid} value={cid} />
                  ))}
                </datalist>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  );
}
