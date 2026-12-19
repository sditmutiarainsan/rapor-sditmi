import React, { useState } from 'react';
import {
  Home,
  Sparkles,
  ShieldCheck,
  Images,
  Workflow,
  LogIn,
  ArrowRight,
  CalendarDays,
  BookOpenCheck,
  FlaskConical,
  BarChart3,
  QrCode,
  FolderArchive,
  CheckCircle2,
  MapPin,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Lock,
  GraduationCap,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { UserLoginModal } from '../components/auth/UserLoginModal';

const LANDING_NAV = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'solusi', label: 'Fitur Utama', icon: Sparkles },
  { id: 'komitmen', label: 'Komitmen & Data', icon: ShieldCheck },
  { id: 'galeri', label: 'Galeri Sekolah', icon: Images },
  { id: 'alur', label: 'Alur E-Rapor', icon: Workflow },
];

export function LandingPortalPage() {
  const { data, schoolMonitoring, navigateRoute } = useRapor();
  const { school, academicPeriod, classes, students, masterSubjects } = data;
  const landing = school?.landingSettings || {};

  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('beranda');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const avgSchoolProgress = schoolMonitoring.length
    ? Math.round(
        schoolMonitoring.reduce((acc, m) => acc + m.overallPct, 0) / schoolMonitoring.length
      )
    : 0;

  const activeStudentsCount = students.filter((s) => s.status !== 'nonaktif').length;
  const galleryItems = Array.isArray(landing.gallery) && landing.gallery.length
    ? landing.gallery
    : [
        { title: 'Lingkungan Belajar Nyaman', subtitle: 'Kegiatan Akademik', imageUrl: '' },
        { title: 'Evaluasi Terukur', subtitle: 'Kurikulum Merdeka', imageUrl: '' },
        { title: 'Pembiasaan Karakter', subtitle: 'Profil Lulusan', imageUrl: '' },
        { title: 'Kolaborasi Sekolah & Ortu', subtitle: 'Rapor Digital', imageUrl: '' },
      ];

  const scrollToSection = (secId) => {
    setActiveNav(secId);
    setMobileMenuOpen(false);
    const el = document.getElementById(`landing-${secId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderLandingSidebarInner = (isMobile = false) => (
    <div
      style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-sidebar-fg)' }}
      className="flex flex-col h-full rounded-2xl overflow-hidden shadow-soft"
    >
      <div className={`px-4 py-4 border-b border-white/10 flex items-center ${sidebarCollapsed && !isMobile ? 'justify-center' : 'justify-between gap-2'}`}>
        {(!sidebarCollapsed || isMobile) ? (
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden shrink-0"
            >
              {school.logoUrl ? (
                <img src={school.logoUrl} alt="Logo" className="w-7 h-7 object-contain" />
              ) : (
                <GraduationCap className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-white truncate">{school.nama}</p>
              <p className="text-[11px] text-white/65 truncate">Portal E-Rapor</p>
            </div>
          </div>
        ) : (
          <div
            style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }}
            className="w-9 h-9 rounded-full flex items-center justify-center overflow-hidden"
          >
            {school.logoUrl ? (
              <img src={school.logoUrl} alt="Logo" className="w-6 h-6 object-contain" />
            ) : (
              <GraduationCap className="w-4 h-4" />
            )}
          </div>
        )}

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {(!sidebarCollapsed || isMobile) && (
          <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-white/50">
            Navigasi Portal
          </p>
        )}
        {LANDING_NAV.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              title={sidebarCollapsed && !isMobile ? item.label : undefined}
              style={
                active
                  ? { backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }
                  : undefined
              }
              className={`w-full flex items-center ${
                sidebarCollapsed && !isMobile ? 'justify-center px-2 py-2.5' : 'gap-3 px-3.5 py-2.5 text-xs sm:text-sm'
              } rounded-xl transition-all text-left ${
                active ? 'font-extrabold shadow-sm' : 'font-semibold text-white/75 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}

        <div className="pt-3 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setLoginModalOpen(true);
            }}
            style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }}
            className={`w-full flex items-center ${
              sidebarCollapsed && !isMobile ? 'justify-center px-2 py-2.5' : 'justify-center gap-2 px-3.5 py-2.5 text-xs'
            } rounded-xl font-extrabold shadow-sm hover:brightness-95 transition-all`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            {(!sidebarCollapsed || isMobile) && <span>Masuk / Login Akun</span>}
          </button>
        </div>
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1.5">
        {!isMobile && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 text-white/80 hover:text-white hover:bg-white/15"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
            {!sidebarCollapsed && <span>Tutup Sidebar</span>}
          </button>
        )}
        <button
          type="button"
          onClick={() => navigateRoute('/admin')}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 text-white/85 hover:bg-white/15"
        >
          <Lock className="w-3.5 h-3.5 shrink-0" />
          {(!sidebarCollapsed || isMobile) && <span>Admin (/admin)</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div
      style={{ backgroundColor: 'var(--theme-canvas)' }}
      className="min-h-screen flex text-[#111C18]"
    >
      {/* Dedicated Desktop Landing Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen p-3 pr-0 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[84px]' : 'w-[252px]'
        }`}
      >
        {renderLandingSidebarInner(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] p-3">
            {renderLandingSidebarInner(true)}
          </aside>
        </div>
      )}

      {/* Main Scrollable Landing Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 pt-3 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto rounded-2xl bg-white border border-[#DCE5D9] px-4 sm:px-6 py-3 shadow-card flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-[#DCE5D9] text-navy-800"
                aria-label="Buka Menu Landing"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={school.logoUrl || '/logo-sekolah.png'}
                  alt="Logo"
                  className="w-8 h-8 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <h1 className="text-sm font-extrabold text-navy-800 truncate">{school.nama}</h1>
                  <p className="text-[11px] font-semibold text-slate-500 truncate">
                    Sistem E-Rapor Digital
                  </p>
                </div>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-5 text-xs font-bold text-slate-600">
              {LANDING_NAV.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => scrollToSection(n.id)}
                  className={`hover:text-navy-800 transition-colors ${
                    activeNav === n.id ? 'text-navy-800 underline underline-offset-4' : ''
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F7F3] border border-[#DCE5D9] text-[11px] font-bold text-navy-800">
                <CalendarDays className="w-3.5 h-3.5" />
                TA {academicPeriod.tahunAkademik} • {academicPeriod.semester}
              </span>
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-sidebar-fg)' }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold shadow-sm hover:opacity-95 transition-opacity"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk Akun</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-10">
          {/* 1. Hero Section (Image 1 Solid Botanical Split Banner) */}
          <section
            id="landing-beranda"
            className="rounded-2xl overflow-hidden bg-white border border-[#DCE5D9] shadow-soft grid grid-cols-1 lg:grid-cols-12"
          >
            <div
              style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-sidebar-fg)' }}
              className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center space-y-5"
            >
              <span className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-extrabold uppercase tracking-wider text-white/90">
                <Sparkles className="w-3.5 h-3.5" />
                {landing.badgeText || 'PORTAL AKADEMIK KURIKULUM MERDEKA'}
              </span>

              <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.12] tracking-tight text-white">
                {landing.heroTitleTop || 'Bangun Masa Depan.'}{' '}
                <span style={{ color: 'var(--theme-accent)' }} className="block mt-1">
                  {landing.heroTitleAccent || 'Rapor Digital Bermutu.'}
                </span>
              </h2>

              <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-lg">
                {landing.heroDesc ||
                  'Platform penilaian terintegrasi untuk Kepala Sekolah, Wali Kelas, Guru Mapel, dan Orang Tua Siswa dengan analisis butir soal serta arsip PDF.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setLoginModalOpen(true)}
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-fg)',
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-extrabold shadow-sm hover:brightness-95 transition-all"
                >
                  <span>Masuk Akun Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('alur')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-bold bg-white/10 text-white border border-white/20 hover:bg-white/15 transition-colors"
                >
                  Lihat Alur Kerja
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[260px] sm:min-h-[340px] bg-[#E3EBE1] flex items-center justify-center overflow-hidden">
              {landing.heroImageUrl ? (
                <img
                  src={landing.heroImageUrl}
                  alt={`Foto ${school.nama}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-8 text-center space-y-3 max-w-sm">
                  <div
                    style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-accent)' }}
                    className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-card"
                  >
                    <GraduationCap className="w-8 h-8" />
                  </div>
                  <h3 className="text-base font-extrabold text-navy-800">{school.nama}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Foto utama sekolah dapat diunggah kapan saja melalui panel Admin (<b>Pengaturan, Logo &amp; Cloud → Teks &amp; Foto Landing Page</b>).
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* 2. Solusi & Keunggulan (6 Kartu Rapi Sesuai Gambar 1) */}
          <section id="landing-solusi" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-primary-700">
                  Layanan Terpadu
                </p>
                <h3 className="text-2xl font-extrabold text-navy-800 mt-1">
                  Penilaian Terstruktur. <span className="text-primary-600">Transparan &amp; Cepat.</span>
                </h3>
              </div>
              <p className="text-xs text-slate-600 max-w-md">
                Mendukung penuh alur Kurikulum Merdeka mulai dari pemetaan BAB/TP, analisis soal, hingga pelaporan ke orang tua murid.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  icon: BookOpenCheck,
                  title: 'Struktur BAB & TP Fleksibel',
                  desc: 'Pengaturan bobot Formatif, Sumatif TP, UTS/STS, dan UAS/SAS dinamis per mata pelajaran.',
                },
                {
                  icon: FlaskConical,
                  title: 'Dapur Soal (/anabut)',
                  desc: 'Analisis butir soal PG, Isian, dan Uraian lengkap dengan indeks kesukaran & sinkron TP.',
                },
                {
                  icon: BarChart3,
                  title: 'Grafik Capaian Siswa',
                  desc: 'Perbandingan capaian pribadi siswa, rata-rata kelas, dan rata-rata angkatan secara visual.',
                },
                {
                  icon: QrCode,
                  title: 'Validasi QR Barcode',
                  desc: 'Pengesahan berjenjang Wali Kelas dan Kepala Sekolah dengan QR verifikasi keaslian rapor.',
                },
                {
                  icon: FolderArchive,
                  title: 'Arsip ZIP Seluruh PDF',
                  desc: 'Unduh seluruh rapor, nilai mapel, leger, dan anabut terkemas rapi dalam folder PDF.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Akun Aman & Cloud Drive',
                  desc: 'Login Username/Email + Password per peran dengan reset password via email & backup Google Sheets.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-5 rounded-2xl bg-white border border-[#DCE5D9] shadow-card space-y-3"
                  >
                    <div
                      style={{ backgroundColor: 'var(--theme-canvas)', color: 'var(--theme-sidebar)' }}
                      className="w-11 h-11 rounded-xl border border-[#DCE5D9] flex items-center justify-center"
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h4 className="text-sm font-extrabold text-navy-800">{item.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. Dark Commitment & Live Stats Strip */}
          <section
            id="landing-komitmen"
            style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-sidebar-fg)' }}
            className="rounded-2xl p-6 sm:p-8 shadow-soft grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
          >
            <div className="lg:col-span-5 space-y-2">
              <span
                style={{ color: 'var(--theme-accent)' }}
                className="text-[11px] font-extrabold uppercase tracking-widest"
              >
                Statistik Akademik Aktif
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white leading-snug">
                Terintegrasi Seluruh Kelas &amp; Periode Semester
              </h3>
              <p className="text-xs text-white/75 leading-relaxed">
                Akses aman menggunakan akun masing-masing peran (Kepala Sekolah, Wali Kelas, Guru Mapel, dan Orang Tua).
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setLoginModalOpen(true)}
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-fg)',
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold hover:brightness-95"
                >
                  Masuk Sekarang <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { val: classes.length, label: 'Rombel Belajar' },
                { val: activeStudentsCount, label: 'Siswa Aktif' },
                { val: masterSubjects.length, label: 'Mata Pelajaran' },
                { val: `${avgSchoolProgress}%`, label: 'Progres Rapor' },
              ].map((st) => (
                <div
                  key={st.label}
                  className="p-4 rounded-2xl bg-white/10 border border-white/15 text-center space-y-1"
                >
                  <p
                    style={{ color: 'var(--theme-accent)' }}
                    className="text-2xl sm:text-3xl font-extrabold"
                  >
                    {st.val}
                  </p>
                  <p className="text-[11px] text-white/80 font-semibold">{st.label}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Galeri / Dokumentasi Sekolah (4 Kartu Foto Disetting di Admin) */}
          <section id="landing-galeri" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-primary-700">
                  Dokumentasi &amp; Kegiatan
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-navy-800 mt-0.5">
                  Galeri {school.nama}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="text-xs font-extrabold text-navy-800 hover:underline inline-flex items-center gap-1"
              >
                Masuk Portal <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {galleryItems.slice(0, 4).map((g, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl overflow-hidden bg-white border border-[#DCE5D9] shadow-card flex flex-col"
                >
                  <div className="h-36 bg-[#E6EDE4] relative overflow-hidden flex items-center justify-center">
                    {g.imageUrl ? (
                      <img src={g.imageUrl} alt={g.title} className="w-full h-full object-cover" />
                    ) : (
                      <Images className="w-8 h-8 text-slate-400" />
                    )}
                    <span
                      style={{
                        backgroundColor: 'var(--theme-sidebar)',
                        color: 'var(--theme-accent)',
                      }}
                      className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold"
                    >
                      {g.subtitle || 'Program Sekolah'}
                    </span>
                  </div>
                  <div className="p-3.5">
                    <h4 className="text-xs font-extrabold text-navy-800 truncate">{g.title}</h4>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Alur Kerja 5 Langkah */}
          <section
            id="landing-alur"
            className="rounded-2xl bg-white border border-[#DCE5D9] p-6 sm:p-8 shadow-card space-y-6"
          >
            <div className="text-center max-w-xl mx-auto">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-primary-700">
                Proses Terpadu
              </p>
              <h3 className="text-xl sm:text-2xl font-extrabold text-navy-800 mt-1">
                Alur Kerja E-Rapor Digital
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { no: '01', title: 'Setup & Akun', desc: 'Admin impor siswa Dapodik & buat akun via template Excel.' },
                { no: '02', title: 'BAB, TP & Bobot', desc: 'Guru atur BAB, Capaian BAB, Tujuan Pembelajaran & bobot.' },
                { no: '03', title: 'Nilai & /anabut', desc: 'Input formatif & sinkron soal UH/STS/SAS dari /anabut.' },
                { no: '04', title: 'ACC Barcode QR', desc: 'Wali Kelas dan Kepala Sekolah melakukan pengesahan digital.' },
                { no: '05', title: 'Rapor & Arsip ZIP', desc: 'Orang Tua lihat rapor & guru unduh paket PDF dalam ZIP.' },
              ].map((step) => (
                <div key={step.no} className="text-center space-y-2 p-3 rounded-2xl bg-[#F8FAF7] border border-[#E6ECE4]">
                  <div
                    style={{
                      backgroundColor: 'var(--theme-sidebar)',
                      color: 'var(--theme-accent)',
                    }}
                    className="w-11 h-11 rounded-full mx-auto flex items-center justify-center text-xs font-extrabold"
                  >
                    {step.no}
                  </div>
                  <h4 className="text-xs font-extrabold text-navy-800">{step.title}</h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </section>
        </main>

        {/* Solid Dark Footer */}
        <footer
          style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-sidebar-fg)' }}
          className="mt-8 px-4 sm:px-6 py-6"
        >
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-white">
              <MapPin className="w-4 h-4 shrink-0" style={{ color: 'var(--theme-accent)' }} />
              <span>
                {school.nama} — {school.alamat || 'Alamat Sekolah'}
              </span>
            </div>
            <div className="flex items-center gap-4 text-white/75">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                Siap Live
              </span>
              <span>© {new Date().getFullYear()} {school.nama}</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Split-Card Login Modal (Image 2 style, inherits Landing Photo & Admin Colors) */}
      <UserLoginModal open={loginModalOpen} onClose={() => setLoginModalOpen(false)} />
    </div>
  );
}
