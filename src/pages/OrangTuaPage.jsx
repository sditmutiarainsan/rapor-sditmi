import React, { useState } from 'react';
import { UserCheck, FileCheck2, Printer, User, Calendar, MapPin, Phone } from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { PageTransition } from '../components/ui/PageTransition';
import { ReportCardPage } from './ReportCardPage';
import { RoleWorkflowStepper } from '../components/rapor/RoleWorkflowStepper';

export function OrangTuaPage({ onNavigate }) {
  const {
    data,
    activeUser,
    bypassSession,
    selectedStudentId,
    viewPeriodOverride,
    setViewPeriodOverride,
  } = useRapor();

  const [tab, setTab] = useState('profil'); // 'profil' | 'rapor'

  const studentId = bypassSession?.studentId || activeUser?.studentId || selectedStudentId;
  const student = data.students.find((s) => s.id === studentId) || data.students[0];

  if (!student) {
    return (
      <PageTransition>
        <Card className="p-8 text-center space-y-2">
          <UserCheck className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-extrabold text-navy-800">Belum Ada Data Peserta Didik</h3>
          <p className="text-xs sm:text-sm text-slate-500">
            Database siswa masih kosong. Silakan Superadmin menambahkan/mengimpor data siswa melalui panel <code>/admin</code>.
          </p>
        </Card>
      </PageTransition>
    );
  }

  const cls = data.classes.find((c) => c.id === student.classId);
  const wali = data.users.find((u) => u.id === cls?.waliKelasId);

  const curYear = viewPeriodOverride?.tahunAkademik || data.academicPeriod.tahunAkademik;
  const curSem = viewPeriodOverride?.semester || data.academicPeriod.semester;
  const curSub = viewPeriodOverride?.subPeriode || data.academicPeriod.subPeriode || 'SAS';

  // Collect all archived & active periods where this student has records or snapshots
  const archivePeriods = Object.entries(data.periodData || {})
    .map(([pKey, pStore]) => {
      const [tahun, sem] = pKey.split('__');
      const snap = pStore?.studentSnapshots?.[student.id];
      const hasGrades = Boolean(pStore?.grades?.[student.id] && Object.keys(pStore.grades[student.id]).length > 0);
      const hasAbs = Boolean(pStore?.absensi?.[student.id]);
      if (!snap && !hasGrades && !hasAbs && pKey !== `${data.academicPeriod.tahunAkademik}__${data.academicPeriod.semester}`) {
        return null;
      }
      return {
        pKey,
        tahun,
        sem,
        classLabel: snap?.classId || student.classId,
      };
    })
    .filter(Boolean);

  const setPeriodFilter = (patch) => {
    setViewPeriodOverride({
      tahunAkademik: curYear,
      semester: curSem,
      subPeriode: curSub,
      tanggalRaporSTS: data.academicPeriod.tanggalRaporSTS,
      tanggalRaporSAS: data.academicPeriod.tanggalRaporSAS,
      ...patch,
    });
  };

  return (
    <PageTransition className="space-y-5">
      {/* Header Anak (Solid Forest Pine) */}
      <Card className="p-5 bg-forest-800 text-white border border-forest-800 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary-500 text-white flex items-center justify-center shrink-0">
              <UserCheck className="w-7 h-7 text-white" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-pastel-mint">
                Portal Orang Tua Siswa • {student.classId}
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">{student.nama}</h2>
              <p className="text-xs text-[#DCEADF] mt-0.5">
                NIS/NIPD: {student.nis || '-'} • NISN: {student.nisn || '-'} • Wali Kelas:{' '}
                {wali?.nama || '-'}
              </p>
            </div>
          </div>

          <div className="inline-flex bg-forest-900 p-1 rounded-xl border border-forest-700 shrink-0">
            <button
              type="button"
              onClick={() => setTab('profil')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                tab === 'profil' ? 'bg-white text-forest-800 shadow-sm' : 'text-[#DCEADF] hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" /> Profil Siswa
            </button>
            <button
              type="button"
              onClick={() => setTab('rapor')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                tab === 'rapor' ? 'bg-white text-forest-800 shadow-sm' : 'text-[#DCEADF] hover:text-white'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" /> Rapor Semester
            </button>
          </div>
        </div>
      </Card>

      <RoleWorkflowStepper onOrangTuaTab={setTab} defaultExpanded={false} />

      {tab === 'profil' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle icon={User} subtitle="Data resmi peserta didik dari Dapodik Sekolah">
                Identitas Peserta Didik
              </CardTitle>
              <Badge variant="emerald">{student.classId}</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs sm:text-sm">
              {[
                ['Nama Lengkap', student.nama],
                ['NIPD / NIS', student.nis || '-'],
                ['NISN', student.nisn || '-'],
                ['NIK', student.nik || '-'],
                ['Jenis Kelamin', student.jk === 'L' ? 'Laki-laki' : student.jk === 'P' ? 'Perempuan' : '-'],
                ['Tempat, Tanggal Lahir', `${student.tempatLahir || '-'}, ${student.tanggalLahir || '-'}`],
                ['Agama', student.agama || 'Islam'],
                ['Sekolah Asal / TK', student.sekolahAsal || '-'],
                [
                  'Tinggi / Berat Badan',
                  `${student.tinggiBadan ? `${student.tinggiBadan} cm` : '-'} / ${
                    student.beratBadan ? `${student.beratBadan} kg` : '-'
                  }`,
                ],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">{k}</span>
                  <span className="font-bold text-slate-800 text-right">{v}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={MapPin} subtitle="Kontak & data keluarga terdaftar">
                Alamat & Data Orang Tua
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs sm:text-sm">
              {[
                ['Alamat Lengkap', student.alamat || '-'],
                ['No. HP / Telepon', student.hp || '-'],
                ['Email', student.email || '-'],
                ['Nama Ayah', student.ayah?.nama || '-'],
                ['Pekerjaan Ayah', student.ayah?.pekerjaan || '-'],
                ['Nama Ibu', student.ibu?.nama || '-'],
                ['Pekerjaan Ibu', student.ibu?.pekerjaan || '-'],
                ['Wali Murid', student.wali?.nama || '-'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium shrink-0">{k}</span>
                  <span className="font-bold text-slate-800 text-right">{v}</span>
                </div>
              ))}
              <div className="pt-2 flex items-center gap-2 text-xs text-primary-700 bg-primary-50 p-3 rounded-xl">
                <Phone className="w-4 h-4 shrink-0" />
                <span>
                  Apabila ada pembaruan data kependudukan, silakan hubungi Wali Kelas ({wali?.nama || 'Wali Kelas'}).
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Filter Tahun Akademik, Semester & Arsip Riwayat khusus Orang Tua */}
          <Card className="p-4 no-print space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <Calendar className="w-4 h-4 text-primary-600" />
                <span className="text-xs font-bold text-slate-600">Pilih Periode Rapor:</span>
                <select
                  value={curYear}
                  onChange={(e) => setPeriodFilter({ tahunAkademik: e.target.value })}
                  className="px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-white"
                >
                  {(data.academicPeriod.availableYears || ['2026/2027']).map((y) => (
                    <option key={y} value={y}>
                      TA {y}
                    </option>
                  ))}
                </select>
                <select
                  value={curSem}
                  onChange={(e) => setPeriodFilter({ semester: e.target.value })}
                  className="px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-white"
                >
                  <option value="Ganjil">Semester Ganjil</option>
                  <option value="Genap">Semester Genap</option>
                </select>
                <select
                  value={curSub}
                  onChange={(e) => setPeriodFilter({ subPeriode: e.target.value })}
                  className="px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-white"
                >
                  <option value="STS">Rapor Tengah Semester (STS)</option>
                  <option value="SAS">Rapor Akhir Semester (SAS)</option>
                </select>
              </div>
              <Button size="sm" icon={Printer} onClick={() => window.print()}>
                Cetak / Download PDF
              </Button>
            </div>

            {archivePeriods.length > 0 && (
              <div className="pt-2.5 border-t border-[#EEF0EC] flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Arsip Rapor Ananda:
                </span>
                {archivePeriods.map((arc) => {
                  const isCurrent = arc.tahun === curYear && arc.sem === curSem;
                  return (
                    <button
                      key={arc.pKey}
                      type="button"
                      onClick={() => setPeriodFilter({ tahunAkademik: arc.tahun, semester: arc.sem })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                        isCurrent
                          ? 'bg-forest-800 text-white border-forest-800'
                          : 'bg-pastel-mint text-forest-800 border-[#DCEADF] hover:bg-white'
                      }`}
                    >
                      TA {arc.tahun} • {arc.sem} ({arc.classLabel})
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <ReportCardPage onNavigate={onNavigate} readOnlyParent />
        </div>
      )}
    </PageTransition>
  );
}
