import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  School,
  BookOpen,
  Trophy,
  ArrowRight,
  GraduationCap,
  Activity,
  UserCheck,
  CalendarDays,
  CheckCircle2,
  MapPin,
  Lock,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/FormControls';

export function LandingPortalPage() {
  const { data, schoolMonitoring, loginAsUser, verifyTeacherPin, verifyStudentAccess, addToast } = useRapor();
  const { school, academicPeriod, classes, students, masterSubjects, ekskulList, users } = data;
  const requirePin = Boolean(data.governanceLocks?.requireLoginPin);

  const [roleModal, setRoleModal] = useState(null); // null | 'guru' | 'siswa' | 'pin_teacher' | 'pin_student'
  const [guruTab, setGuruTab] = useState('wali'); // 'wali' | 'mapel'
  const [selectedClass, setSelectedClass] = useState(classes[0]?.id || 'Kelas 1A');
  const [studentQuery, setStudentQuery] = useState('');
  const [pendingUser, setPendingUser] = useState(null);
  const [pendingStudent, setPendingStudent] = useState(null);
  const [pinInput, setPinInput] = useState('');

  const kepsekUser = users.find((u) => u.role === 'kepala_sekolah');
  const waliUsers = users.filter((u) => u.role === 'wali_kelas');
  const guruMapelUsers = users.filter((u) => u.role === 'guru_mapel');

  const avgSchoolProgress = schoolMonitoring.length
    ? Math.round(
        schoolMonitoring.reduce((acc, m) => acc + m.overallPct, 0) / schoolMonitoring.length
      )
    : 0;

  const filteredStudents = students.filter((st) => {
    const matchCls = st.classId === selectedClass;
    const q = studentQuery.trim().toLowerCase();
    const matchQ =
      !q || st.nama.toLowerCase().includes(q) || (st.nisn || '').includes(q) || (st.nis || '').includes(q);
    return matchCls && matchQ;
  });

  const attemptTeacherLogin = (userObj) => {
    if (!userObj) return;
    if (requirePin) {
      setPendingUser(userObj);
      setPinInput('');
      setRoleModal('pin_teacher');
      return;
    }
    loginAsUser(userObj);
    setRoleModal(null);
  };

  const handleEnterKepsek = () => {
    if (kepsekUser) {
      attemptTeacherLogin(kepsekUser);
    } else {
      addToast('Akun Kepala Sekolah belum ditambahkan oleh Admin di /admin.', 'info');
    }
  };

  const attemptStudentLogin = (st) => {
    if (requirePin) {
      setPendingStudent(st);
      setPinInput('');
      setRoleModal('pin_student');
      return;
    }
    handleEnterStudent(st);
  };

  const handleEnterStudent = (st) => {
    loginAsUser({
      id: `ortu-${st.id}`,
      nama: st.nama,
      role: 'orang_tua',
      studentId: st.id,
      jabatan: `Siswa / Orang Tua • ${st.classId}`,
    });
    setRoleModal(null);
  };

  return (
    <div className="min-h-screen bg-[#F6F6F2] text-navy-800 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E5E8E3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pastel-mint border border-[#DCEADF] flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={school.logoUrl || '/logo-sekolah.png'}
                alt="Logo Sekolah"
                className="w-8 h-8 object-contain"
              />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-navy-800 leading-tight">
                {school.nama}
              </h1>
              <p className="text-[11px] font-bold text-primary-600">
                Sistem E-Rapor Kurikulum Merdeka
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF5FB] border border-[#D7E4F0] text-xs font-bold text-cobalt-700">
              <CalendarDays className="w-3.5 h-3.5 text-primary-600" />
              TA {academicPeriod.tahunAkademik} • Smt {academicPeriod.semester}
            </span>
            <Button size="sm" onClick={() => setRoleModal('guru')} iconRight={ArrowRight}>
              Portal Guru
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Hero Section (Solid Warm Alabaster + Crisp White Cards) */}
        <div className="relative overflow-hidden rounded-2xl bg-white border border-[#E5E8E3] p-7 sm:p-10 shadow-soft">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-cobalt-50 border border-cobalt-100 text-cobalt-700 text-[11px] font-extrabold uppercase tracking-wider">
                PORTAL AKADEMIK TERPADU • {school.nama}
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-navy-800 leading-tight">
                Penilaian Transparan.{' '}
                <span className="text-primary-600">Rapor Digital Modern.</span>
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                Platform terintegrasi untuk Guru Kelas, Guru Mata Pelajaran, Kepala Sekolah, serta Siswa & Orang Tua dalam mengelola capaian belajar, kehadiran, ekstrakurikuler, hingga arsip rapor PDF.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button size="lg" onClick={() => setRoleModal('guru')} iconRight={ArrowRight}>
                  Masuk sebagai Guru
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => setRoleModal('siswa')}
                  icon={UserCheck}
                >
                  Lihat Rapor Siswa
                </Button>
              </div>
            </div>

            {/* Right Highlight Cards */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              {[
                {
                  icon: CheckCircle2,
                  title: 'Sinkronisasi Dapodik & Sheets',
                  desc: `${students.length} peserta didik di ${classes.length} rombel terkelola rapi.`,
                  cardBg: 'bg-pastel-mint border-[#DCEADF]',
                  tone: 'bg-white text-primary-600 border border-[#DCEADF]',
                },
                {
                  icon: Activity,
                  title: 'Monitoring Real-Time',
                  desc: `Progres pengisian rapor sekolah saat ini ${avgSchoolProgress}% (${academicPeriod.subPeriode}).`,
                  cardBg: 'bg-pastel-sky border-[#D9E8F0]',
                  tone: 'bg-white text-cobalt-600 border border-[#D9E8F0]',
                },
                {
                  icon: GraduationCap,
                  title: 'Akses Multi-Semester & Tahun',
                  desc: 'Siswa & orang tua dapat melihat profil dan arsip rapor setiap semester.',
                  cardBg: 'bg-pastel-sand border-[#EAE1CF]',
                  tone: 'bg-white text-[#8C6A2E] border border-[#EAE1CF]',
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.08 }}
                    className={`p-4 rounded-2xl border shadow-card flex items-start gap-3.5 ${item.cardBg}`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl ${item.tone} flex items-center justify-center shrink-0`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-navy-800">{item.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Floating Role Selection Section ("Pilih Masuk Sebagai") */}
        <section className="space-y-4">
          <div className="text-center max-w-2xl mx-auto">
            <h3 className="text-xl sm:text-2xl font-extrabold text-navy-800">
              Pilih Akses <span className="text-primary-600">Masuk Portal</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Silakan pilih peran Anda di bawah ini untuk melanjutkan ke dashboard masing-masing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* 1. Guru (Mint Sage) */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-pastel-mint rounded-2xl border border-[#DCEADF] shadow-card hover:shadow-soft p-6 flex flex-col justify-between transition-all"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#DCEADF] text-primary-600 flex items-center justify-center">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary-600">
                    Pendidik
                  </span>
                  <h4 className="text-lg font-extrabold text-navy-800 mt-0.5">
                    Masuk sebagai Guru
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Untuk <b>Wali Kelas</b> (absensi, bobot, BAB/TP, formatif &amp; sumatif TP, leger &amp; rapor) dan{' '}
                    <b>Guru Mapel</b> (1 bobot lintas kelas ajar).
                  </p>
                </div>
              </div>
              <div className="pt-5">
                <Button
                  className="w-full"
                  onClick={() => setRoleModal('guru')}
                  iconRight={ArrowRight}
                >
                  Pilih Akun Guru
                </Button>
              </div>
            </motion.div>

            {/* 2. Kepala Sekolah (Soft Powder Sky) */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-pastel-sky rounded-2xl border border-[#D9E8F0] shadow-card hover:shadow-soft p-6 flex flex-col justify-between transition-all"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#D9E8F0] text-cobalt-600 flex items-center justify-center">
                  <Activity className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-cobalt-600">
                    Pimpinan Sekolah
                  </span>
                  <h4 className="text-lg font-extrabold text-navy-800 mt-0.5">
                    Masuk sebagai Kepala Sekolah
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Monitoring progres pengisian TP, UH, UTS/STS, UAS/SAS, rata-rata kelas, leger, dan pratinjau rapor seluruh rombel.
                  </p>
                </div>
              </div>
              <div className="pt-5">
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={handleEnterKepsek}
                  iconRight={ArrowRight}
                >
                  Masuk Kepala Sekolah
                </Button>
              </div>
            </motion.div>

            {/* 3. Siswa / Orang Tua (Warm Cream Sand) */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-pastel-sand rounded-2xl border border-[#EAE1CF] shadow-card hover:shadow-soft p-6 flex flex-col justify-between transition-all"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#EAE1CF] text-[#8C6A2E] flex items-center justify-center">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#8C6A2E]">
                    Peserta Didik & Wali Murid
                  </span>
                  <h4 className="text-lg font-extrabold text-navy-800 mt-0.5">
                    Masuk sebagai Siswa
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Melihat profil lengkap peserta didik serta hasil rapor per semester dan per tahun akademik secara online atau cetak PDF.
                  </p>
                </div>
              </div>
              <div className="pt-5">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setRoleModal('siswa')}
                  iconRight={ArrowRight}
                >
                  Pilih Profil Siswa
                </Button>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Solid Forest Pine School Stats Ribbon (matching Helix bottom banner) */}
        <div className="rounded-2xl bg-forest-800 text-white p-6 shadow-soft grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: School, val: classes.length, label: 'Rombongan Belajar', chip: 'bg-pastel-mint text-forest-800' },
            { icon: Users, val: students.length, label: 'Peserta Didik Aktif', chip: 'bg-pastel-sky text-cobalt-700' },
            { icon: BookOpen, val: masterSubjects.length, label: 'Mata Pelajaran', chip: 'bg-pastel-seafoam text-[#16685C]' },
            { icon: Trophy, val: ekskulList.length, label: 'Ekstrakurikuler', chip: 'bg-pastel-sand text-[#8C6A2E]' },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="flex items-center gap-3.5">
                <div className={`w-12 h-12 rounded-2xl ${stat.chip} flex items-center justify-center shrink-0`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold leading-none">{stat.val}</p>
                  <p className="text-xs text-white/80 mt-1">{stat.label}</p>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-[#E2ECF5] py-5 px-4 sm:px-6 mt-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-navy-800">
            <MapPin className="w-3.5 h-3.5 text-primary-600" />
            <span>
              {school.nama} — {school.alamat}
            </span>
          </div>
          <p>© {new Date().getFullYear()} E-Rapor Digital {school.nama}</p>
        </div>
      </footer>

      {/* Modal Pilih Guru (Wali Kelas / Guru Mapel) */}
      <Modal
        open={roleModal === 'guru'}
        onClose={() => setRoleModal(null)}
        title="Masuk sebagai Guru"
        subtitle="Pilih kategori guru lalu klik nama Anda untuk masuk ke dashboard kerja."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="inline-flex bg-pastel-cream p-1 rounded-xl border border-[#E2E4DE]">
            <button
              type="button"
              onClick={() => setGuruTab('wali')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                guruTab === 'wali'
                  ? 'bg-forest-800 text-white shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              Wali Kelas ({waliUsers.length})
            </button>
            <button
              type="button"
              onClick={() => setGuruTab('mapel')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                guruTab === 'mapel'
                  ? 'bg-forest-800 text-white shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              Guru Mata Pelajaran ({guruMapelUsers.length})
            </button>
          </div>

          {guruTab === 'wali' ? (
            waliUsers.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                Belum ada akun Wali Kelas. Silakan tambahkan akun guru melalui panel <code>/admin</code>.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {waliUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => attemptTeacherLogin(u)}
                    className="p-3.5 rounded-2xl border border-[#E2ECF5] bg-[#F8FBFE] hover:bg-white hover:border-primary-300 hover:shadow-card text-left transition-all group"
                  >
                    <span className="inline-block px-2 py-0.5 rounded-lg bg-primary-50 text-primary-700 text-[10px] font-extrabold">
                      {u.classId || 'Wali Kelas'}
                    </span>
                    <p className="text-xs sm:text-sm font-extrabold text-navy-800 mt-1.5 group-hover:text-cobalt-700">
                      {u.nama}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Klik untuk masuk →</p>
                  </button>
                ))}
              </div>
            )
          ) : guruMapelUsers.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
              Belum ada akun Guru Mata Pelajaran. Silakan tambahkan akun melalui panel <code>/admin</code>.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {guruMapelUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => attemptTeacherLogin(u)}
                  className="p-4 rounded-2xl border border-[#E2ECF5] bg-[#F8FBFE] hover:bg-white hover:border-primary-300 hover:shadow-card text-left transition-all group"
                >
                  <span className="inline-block px-2 py-0.5 rounded-lg bg-cobalt-50 text-cobalt-700 text-[10px] font-extrabold">
                    Mapel {u.subjectKode} • {(u.assignedClasses || []).length} Kelas
                  </span>
                  <p className="text-sm font-extrabold text-navy-800 mt-1.5 group-hover:text-cobalt-700">
                    {u.nama}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Klik untuk masuk →</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Modal Pilih Siswa / Orang Tua */}
      <Modal
        open={roleModal === 'siswa'}
        onClose={() => setRoleModal(null)}
        title="Masuk sebagai Siswa / Orang Tua"
        subtitle="Pilih kelas dan cari nama atau NISN siswa untuk melihat profil & rapor."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-3.5 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white sm:w-44"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
            <SearchInput
              value={studentQuery}
              onChange={setStudentQuery}
              placeholder="Cari nama siswa, NIS, atau NISN..."
              className="flex-1"
            />
          </div>

          <div className="max-h-72 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
            {filteredStudents.length === 0 ? (
              <div className="sm:col-span-2 p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                Belum ada data siswa pada kelas ini. Impor data Dapodik melalui panel <code>/admin</code>.
              </div>
            ) : (
              filteredStudents.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => attemptStudentLogin(st)}
                className="p-3 rounded-xl border border-[#E2ECF5] bg-[#F8FBFE] hover:bg-white hover:border-primary-300 text-left transition-all flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-navy-800 truncate group-hover:text-primary-700">
                    {st.nama}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {requirePin
                      ? `${st.classId} • Verifikasi NIS/NISN`
                      : `NIS ${st.nis || '-'} • NISN ${st.nisn || '-'}`}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-primary-600 shrink-0" />
              </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Modal Verifikasi PIN Guru / Kepala Sekolah (Saat Mode Keamanan Live Aktif) */}
      <Modal
        open={roleModal === 'pin_teacher'}
        onClose={() => setRoleModal(null)}
        title={`Verifikasi PIN — ${pendingUser?.nama || ''}`}
        subtitle={pendingUser?.jabatan || 'Masukkan PIN akses yang diberikan Superadmin'}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (verifyTeacherPin(pendingUser, pinInput)) {
              loginAsUser(pendingUser);
              setRoleModal(null);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-bold text-navy-800 mb-1.5">
              PIN Akses Guru / Kepala Sekolah
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                autoFocus
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Masukkan PIN..."
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-[#D7E4F0] rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRoleModal(null)}>
              Batal
            </Button>
            <Button type="submit" size="sm" iconRight={ArrowRight}>
              Verifikasi &amp; Masuk
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Verifikasi NIS/NISN Orang Tua / Siswa */}
      <Modal
        open={roleModal === 'pin_student'}
        onClose={() => setRoleModal(null)}
        title={`Verifikasi Wali Murid — ${pendingStudent?.nama || ''}`}
        subtitle={`Kelas ${pendingStudent?.classId || ''} • Masukkan NIS atau NISN siswa untuk membuka rapor`}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (verifyStudentAccess(pendingStudent, pinInput)) {
              handleEnterStudent(pendingStudent);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-bold text-navy-800 mb-1.5">
              Nomor Induk Siswa (NIS / NISN)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Contoh: 72026327 atau 3198468159"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-[#D7E4F0] rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRoleModal('siswa')}>
              Kembali
            </Button>
            <Button type="submit" size="sm" iconRight={ArrowRight}>
              Buka Rapor Ananda
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
