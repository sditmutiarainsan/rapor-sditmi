import React, { useState } from 'react';
import {
  ArrowUpCircle,
  Download,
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
} from '../../utils/raporTemplatesHelper';

function suggestNextAcademicYear(curYear = '2026/2027') {
  const m = String(curYear).match(/(\d{4})\s*\/\s*(\d{4})/);
  if (!m) return '2027/2028';
  return `${Number(m[1]) + 1}/${Number(m[2]) + 1}`;
}

function projectNextClass(curClassId, classes = []) {
  const m = String(curClassId).match(/^(.*?)(\d+)(.*)$/);
  if (!m) return { targetClassId: curClassId, graduated: false };
  const prefix = m[1];
  const grade = Number(m[2]);
  const suffix = m[3];
  if (grade >= 6) {
    return { targetClassId: curClassId, graduated: true };
  }
  const exactNext = `${prefix}${grade + 1}${suffix}`;
  const found = classes.find((c) => c.id === exactNext || c.nama === exactNext);
  if (found) return { targetClassId: found.id, graduated: false };
  const sameGrade = classes.find((c) => Number(c.tingkat) === grade + 1);
  return { targetClassId: sameGrade ? sameGrade.id : curClassId, graduated: false };
}

export function PromotionArchivePanel() {
  const {
    data,
    activeClassId,
    activeSubPeriode,
    currentPeriodStore,
    promoteStudentsToNewYear,
    addToast,
  } = useRapor();

  const [sourceYear, setSourceYear] = useState(data.academicPeriod?.tahunAkademik || '2026/2027');
  const [targetYear, setTargetYear] = useState(() =>
    suggestNextAcademicYear(data.academicPeriod?.tahunAkademik || '2026/2027')
  );
  const [targetSemester, setTargetSemester] = useState('Ganjil');
  const [promotionRows, setPromotionRows] = useState(null);
  const [filterClass, setFilterClass] = useState('ALL');
  const [pindahanList, setPindahanList] = useState([]);
  const [pindahanForm, setPindahanForm] = useState({
    nama: '',
    nis: '',
    nisn: '',
    jk: 'L',
    classId: data.classes[0]?.id || 'Kelas 1A',
    sekolahAsal: '',
  });

  const handlePullStudents = () => {
    const rows = data.students
      .filter((st) => st.status !== 'nonaktif')
      .map((st) => {
        const proj = projectNextClass(st.classId, data.classes);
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
      `Berhasil menarik ${rows.length} siswa dari TA ${sourceYear} dengan proyeksi kenaikan jenjang.`,
      'success'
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
      classId: data.classes[0]?.id || 'Kelas 1A',
      sekolahAsal: '',
    });
    addToast('Siswa pindahan ditambahkan ke daftar pengesahan tahun baru.', 'info');
  };

  const handleCommitPromotion = () => {
    if (!promotionRows) {
      addToast('Klik "Tarik Data Siswa" terlebih dahulu.', 'error');
      return;
    }
    promoteStudentsToNewYear({
      sourceYear,
      targetYear,
      targetSemester,
      promotionRows,
      pindahanStudents: pindahanList,
    });
    setPromotionRows(null);
    setPindahanList([]);
  };

  const activeStudents = data.students.filter(
    (s) => s.status !== 'nonaktif' && s.classId === activeClassId
  );

  const visibleRows = (promotionRows || []).filter(
    (r) => filterClass === 'ALL' || r.sourceClassId === filterClass
  );

  return (
    <div className="space-y-6">
      {/* 1. Pusat Template Rapor Siap Pakai */}
      <Card>
        <CardHeader>
          <CardTitle
            icon={FileSpreadsheet}
            subtitle={`Unduh seluruh template Excel siap pakai untuk kebutuhan pengisian E-Rapor (${activeClassId})`}
          >
            Pusat Template Rapor Siap Pakai (.xlsx)
          </CardTitle>
          <Badge variant="emerald">Siap Import</Badge>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-pastel-mint border border-[#DCEADF] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">1. Template Database Siswa</h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Format Dapodik &amp; siswa pindahan seluruh rombel.
                </p>
              </div>
              <Button
                size="xs"
                variant="outline"
                icon={Download}
                onClick={() => {
                  exportSiswaTemplateXlsx({ students: data.students });
                  addToast('Template Database Siswa diunduh.', 'success');
                }}
              >
                Unduh Template Siswa
              </Button>
            </div>

            <div className="p-3.5 rounded-2xl bg-pastel-sky border border-[#D9E8F0] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">2. Template Kehadiran Bulanan</h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Sakit / Izin / Alpha 6 bulan ({activeClassId}).
                </p>
              </div>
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
                Unduh Template Absensi
              </Button>
            </div>

            <div className="p-3.5 rounded-2xl bg-pastel-seafoam border border-[#D6EAE5] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">3. Template Profil Lulusan</h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Skor 1–4 tiap dimensi karakter ({activeClassId}).
                </p>
              </div>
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
                Unduh Template Profil
              </Button>
            </div>

            <div className="p-3.5 rounded-2xl bg-pastel-sand border border-[#EAE1CF] flex flex-col justify-between gap-2.5">
              <div>
                <h5 className="text-xs font-extrabold text-navy-800">4. Template Ekstrakurikuler</h5>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Keaktifan &amp; nilai ekskul {data.ekskulList[0]?.nama || 'Ekskul'}.
                </p>
              </div>
              <Button
                size="xs"
                variant="outline"
                icon={Download}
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
                Unduh Template Ekskul
              </Button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-3">
            * Template <b>Nilai Mapel (Formatif/Sumatif TP, STS, SAS)</b> tersedia langsung di menu Nilai Mapel, sedangkan template <b>Butir Soal</b> tersedia langsung di laman <code>/anabut</code>.
          </p>
        </CardContent>
      </Card>

      {/* 2. Kenaikan Jenjang, Arsip & Siswa Pindahan Tahun Berikutnya */}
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
                  <select
                    value={pindahanForm.classId}
                    onChange={(e) => setPindahanForm((f) => ({ ...f, classId: e.target.value }))}
                    className="px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl"
                  >
                    {data.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama}
                      </option>
                    ))}
                  </select>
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">Filter Asal:</span>
                  <select
                    value={filterClass}
                    onChange={(e) => setFilterClass(e.target.value)}
                    className="px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="ALL">Semua Kelas ({promotionRows.length} siswa)</option>
                    {data.classes.map((c) => (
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
                          <select
                            disabled={!row.aktif}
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
                            className="px-2.5 py-1 text-xs font-bold border border-slate-200 rounded-lg bg-white disabled:bg-slate-100"
                          >
                            {data.classes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nama}
                              </option>
                            ))}
                          </select>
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
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
