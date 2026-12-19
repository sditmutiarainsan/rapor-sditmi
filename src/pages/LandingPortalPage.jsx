import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Sparkles,
  Users,
  QrCode,
  ShieldCheck,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  Globe,
  Phone,
  Mail,
  MapPin,
  Menu,
  X,
  Images,
  CheckCircle2,
  CalendarDays,
  Send,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { UserLoginModal } from '../components/auth/UserLoginModal';

const NAV_LINKS = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'tentang', label: 'Visi & Karakter' },
  { id: 'program', label: 'Program & Galeri' },
  { id: 'kontak', label: 'Kontak Sekolah' },
];

export function LandingPortalPage() {
  const { data } = useRapor();
  const { school, academicPeriod } = data;
  const landing = school?.landingSettings || {};

  const [loginOpen, setLoginOpen] = useState(false);
  const [quickId, setQuickId] = useState('');
  const [prefillId, setPrefillId] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const phoneText = landing.phone || '0878-8962-1110';
  const emailText = landing.email || 'sditmutiarainsan@gmail.com';
  const addressText =
    school?.alamat ||
    'Perum Villa Mutiara Blok L33 No. 11, Wanasari, Kec. Cibitung, Kab. Bekasi';

  const galleryItems =
    Array.isArray(landing.gallery) && landing.gallery.length
      ? landing.gallery
      : [
          { title: 'Pembinaan Generasi Qurani', subtitle: 'Religius & Santun', imageUrl: '' },
          { title: 'Pembelajaran Kurikulum Merdeka', subtitle: 'Bernalar Kritis & Kreatif', imageUrl: '' },
          { title: 'Pembiasaan Karakter SMART', subtitle: 'Mandiri & Amanah', imageUrl: '' },
          { title: 'Sinergi Sekolah & Orang Tua', subtitle: 'Terampil & Global', imageUrl: '' },
        ];

  const scrollTo = (secId) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(`landing-${secId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openLoginWith = (preset = '') => {
    setPrefillId(preset);
    setLoginOpen(true);
  };

  return (
    <div
      style={{ backgroundColor: 'var(--theme-canvas)' }}
      className="min-h-screen flex flex-col text-[#111C18]"
    >
      {/* 1. Top Info Bar */}
      <div className="bg-white border-b border-[#DCE5D9] text-[11px] text-slate-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--theme-sidebar)' }} />
            <span>
              Selamat Datang di E-Rapor {school.nama} —{' '}
              <b>Sekolahnya Bintang Anak Muslim</b>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <span className="hidden sm:inline-flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
              TA {academicPeriod.tahunAkademik} • Smt {academicPeriod.semester}
            </span>
            <span className="inline-flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              {phoneText}
            </span>
            <span className="hidden md:inline-flex items-center gap-1">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              {emailText}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Main Header Navbar (Horizontal Navigation, No Sidebar) */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#DCE5D9] shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden shrink-0"
            >
              {school.logoUrl ? (
                <img src={school.logoUrl} alt="Logo Sekolah" className="w-7 h-7 object-contain" />
              ) : (
                <GraduationCap className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-navy-800 truncate leading-tight">
                {school.nama}
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                Portal E-Rapor Digital
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs sm:text-sm font-bold text-slate-700">
            {NAV_LINKS.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => scrollTo(n.id)}
                className="hover:text-navy-800 transition-colors"
              >
                {n.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openLoginWith('')}
              style={{
                backgroundColor: 'var(--theme-sidebar)',
                color: 'var(--theme-sidebar-fg)',
              }}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-extrabold shadow-sm hover:opacity-95 transition-opacity"
            >
              <span>Masuk Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border border-[#DCE5D9] text-navy-800"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-[#DCE5D9] px-4 py-3 space-y-2">
            {NAV_LINKS.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => scrollTo(n.id)}
                className="block w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-navy-800 hover:bg-[#EFF4EE]"
              >
                {n.label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 3. Hero Section Matching GreenRoots Organic Split Banner */}
        <section id="landing-beranda" className="relative overflow-hidden bg-white border-b border-[#DCE5D9]">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 px-4 sm:px-8 lg:px-10 py-10 sm:py-14 space-y-5 z-10">
              <p className="text-xs font-extrabold uppercase tracking-widest text-primary-700">
                {landing.badgeText || 'Sekolahnya Bintang Anak Muslim • Yayasan Nuurut Tauhid'}
              </p>

              <h2 className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold text-navy-800 leading-[1.12] tracking-tight">
                {landing.heroTitleTop || 'Membina Generasi Insan Kamil'}
                <span
                  style={{ color: 'var(--theme-sidebar)' }}
                  className="block mt-1 italic font-extrabold"
                >
                  {landing.heroTitleAccent || 'Santun & Berdaya Saing'}
                </span>
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-lg">
                {landing.heroDesc ||
                  'Terwujudnya generasi yang bernalar kritis, kreatif, mandiri, dan berwawasan global dengan karakter SMART (Santun, Mandiri, Amanah, Religius, Terampil) serta penilaian Kurikulum Merdeka terpadu.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openLoginWith('')}
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-fg)',
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs sm:text-sm font-extrabold shadow-sm hover:brightness-95 transition-all"
                >
                  <span>Masuk Akun Guru &amp; Ortu</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo('tentang')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs sm:text-sm font-bold bg-white text-navy-800 border border-[#C8D5C3] hover:bg-[#F5F9F4] transition-colors"
                >
                  <span>Profil Sekolah</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right Photo Column with Organic Curved Edge */}
            <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[380px] lg:min-h-[430px] flex items-center justify-center overflow-hidden bg-[#E5EDE3]">
              {/* Curved Separator Strip */}
              <svg
                viewBox="0 0 100 400"
                preserveAspectRatio="none"
                className="hidden lg:block absolute left-0 top-0 bottom-0 h-full w-16 z-10 pointer-events-none"
              >
                <path d="M0,0 L42,0 C12,130 12,270 42,400 L0,400 Z" fill="#FFFFFF" />
                <path
                  d="M42,0 C12,130 12,270 42,400"
                  fill="none"
                  stroke="var(--theme-accent)"
                  strokeWidth="8"
                />
              </svg>

              {landing.heroImageUrl ? (
                <img
                  src={landing.heroImageUrl}
                  alt={school.nama}
                  className="w-full h-full object-cover min-h-[280px] sm:min-h-[380px] lg:min-h-[430px]"
                />
              ) : (
                <div className="p-10 text-center space-y-3 max-w-sm">
                  <div
                    style={{
                      backgroundColor: 'var(--theme-sidebar)',
                      color: 'var(--theme-accent)',
                    }}
                    className="w-20 h-20 rounded-full mx-auto flex items-center justify-center shadow-card"
                  >
                    <GraduationCap className="w-10 h-10" />
                  </div>
                  <h3 className="text-lg font-extrabold text-navy-800">{school.nama}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    NPSN 69950310 • Kurikulum Merdeka • Pilar Karakter SMART (Santun, Mandiri, Amanah, Religius, Terampil)
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. Dark Feature Ribbon Floating Right Under Hero (No Rapor Progress) */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-20">
          <div
            style={{
              backgroundColor: 'var(--theme-sidebar)',
              color: 'var(--theme-sidebar-fg)',
            }}
            className="rounded-2xl p-5 sm:p-6 shadow-soft grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            {[
              {
                icon: BookOpenCheck,
                title: 'Kurikulum Merdeka',
                desc: 'Pemetaan BAB, Capaian Pembelajaran & Tujuan Pembelajaran terstruktur.',
              },
              {
                icon: Sparkles,
                title: 'Karakter SMART',
                desc: 'Membentuk pribadi Santun, Mandiri, Amanah, Religius, dan Terampil.',
              },
              {
                icon: Users,
                title: 'Portal Orang Tua',
                desc: 'Akses informasi akademik ananda serta arsip rapor tiap semester.',
              },
              {
                icon: QrCode,
                title: 'Validasi QR Resmi',
                desc: 'Pengesahan elektronik Wali Kelas dan Kepala Sekolah terverifikasi.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="flex items-start gap-3">
                  <div
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.12)',
                      color: 'var(--theme-accent)',
                    }}
                    className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-white">{feat.title}</h3>
                    <p className="text-[11px] text-white/75 leading-relaxed mt-0.5">{feat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. About & Featured Spotlight Section ("Tentang Kami" + Card Box) */}
        <section id="landing-tentang" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Copy & SMART Values */}
            <div className="lg:col-span-5 space-y-5">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-primary-700 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Visi &amp; Misi Sekolah
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-800 mt-1.5 leading-tight">
                  Sekolahnya Bintang Anak Muslim
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-3 leading-relaxed">
                  Berdiri di bawah naungan Yayasan Nuurut Tauhid sejak 2016, SDIT Mutiara Insan mengintegrasikan nilai-nilai Islami dalam pembelajaran guna mencetak generasi Qurani yang berakhlak mulia dan unggul di bidang ilmu pengetahuan serta teknologi.
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-white border border-[#DCE5D9] flex items-center justify-center shrink-0 text-primary-700">
                    <HeartHandshake className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-navy-800">
                      Generasi Qurani &amp; Berakhlak Mulia
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Membiasakan ibadah harian, adab santun, kejujuran, kedisiplinan, dan tanggung jawab.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-white border border-[#DCE5D9] flex items-center justify-center shrink-0 text-primary-700">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-navy-800">
                      Kreatif, Kritis &amp; Berwawasan Global
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Pembelajaran aktif Kurikulum Merdeka untuk mengasah bakat, literasi, numerasi, dan penguasaan IPTEK.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => openLoginWith('')}
                  style={{
                    backgroundColor: 'var(--theme-sidebar)',
                    color: 'var(--theme-sidebar-fg)',
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-sm hover:opacity-95"
                >
                  <span>Akses Portal E-Rapor</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Right Framed Spotlight Card */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-[#E4EDE2] border border-[#D4E1D1] p-4 sm:p-5 space-y-4 shadow-card">
                <div className="h-52 sm:h-64 rounded-2xl overflow-hidden bg-white border border-[#D4E1D1] flex items-center justify-center">
                  {landing.loginImageUrl || landing.heroImageUrl ? (
                    <img
                      src={landing.loginImageUrl || landing.heroImageUrl}
                      alt={`Kegiatan ${school.nama}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-6 space-y-2">
                      <Globe className="w-10 h-10 text-primary-600 mx-auto" />
                      <p className="text-sm font-extrabold text-navy-800">
                        SDIT Mutiara Insan — Cibitung, Bekasi
                      </p>
                      <p className="text-xs text-slate-500">
                        Sinergi pendidik dan orang tua dalam mendampingi tumbuh kembang anak muslim.
                      </p>
                    </div>
                  )}
                </div>

                <div className="px-1 space-y-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-primary-700">
                      Portal Terpadu Sekolah
                    </p>
                    <h3 className="text-base sm:text-lg font-extrabold text-navy-800 mt-0.5">
                      Satu Pintu untuk Guru, Kepala Sekolah &amp; Wali Murid
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Setiap guru, pimpinan sekolah, dan orang tua memiliki akun masing-masing menggunakan username atau email yang telah didaftarkan sekolah.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-white/80 border border-dashed border-[#A8BE9F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        style={{
                          backgroundColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-fg)',
                        }}
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      >
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-navy-800">
                          Mulai Masuk ke Akun Anda
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Gunakan username/email &amp; password resmi (tersedia reset via email jika lupa).
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openLoginWith('')}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy-800 hover:underline shrink-0"
                    >
                      <span>Masuk Sekarang</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. 4-Card Services / Programs Grid ("Program & Ekosistem Sekolah") */}
        <section id="landing-program" className="bg-white border-y border-[#DCE5D9] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-primary-700 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Layanan &amp; Pilar Unggulan
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-800">
                Program &amp; Galeri Sekolah
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {galleryItems.slice(0, 4).map((card, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#F8FAF7] border border-[#DCE5D9] overflow-hidden shadow-card flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-40 bg-[#E4EDE2] flex items-center justify-center overflow-hidden">
                      {card.imageUrl ? (
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Images className="w-9 h-9 text-slate-400" />
                      )}
                      {/* Overlapping Circular Icon Badge matching GreenRoots reference */}
                      <div
                        style={{
                          backgroundColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-fg)',
                        }}
                        className="absolute -bottom-4 left-4 w-9 h-9 rounded-full border-2 border-white flex items-center justify-center shadow-sm font-extrabold text-xs"
                      >
                        0{idx + 1}
                      </div>
                    </div>

                    <div className="pt-6 px-4 pb-3 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary-700">
                        {card.subtitle || 'Program Sekolah'}
                      </span>
                      <h3 className="text-sm font-extrabold text-navy-800">{card.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {idx === 0 &&
                          'Pembinaan tahfidz, adab harian, dan pembiasaan ibadah sesuai tuntunan Qurani.'}
                        {idx === 1 &&
                          'Penilaian formatif, sumatif, dan analisis butir soal terstruktur per tujuan pembelajaran.'}
                        {idx === 2 &&
                          'Penguatan 5 pilar karakter SMART dalam kegiatan intra dan ekstrakurikuler.'}
                        {idx === 3 &&
                          'Kolaborasi transparan antara guru dan wali murid melalui rapor digital resmi.'}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-1">
                    <button
                      type="button"
                      onClick={() => openLoginWith('')}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy-800 hover:text-primary-700"
                    >
                      <span>Akses Portal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Bottom Quick-Access Banner (Matching GreenRoots Newsletter CTA Bar) */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              openLoginWith(quickId.trim());
            }}
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-fg)',
            }}
            className="rounded-2xl p-5 sm:p-6 shadow-soft flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div
                style={{
                  backgroundColor: 'var(--theme-sidebar)',
                  color: 'var(--theme-sidebar-fg)',
                }}
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              >
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold leading-tight">
                  Siap Masuk ke Dashboard Penilaian atau Rapor Ananda?
                </h3>
                <p className="text-xs opacity-85 mt-0.5">
                  Ketik username atau email akun Anda untuk langsung membuka form login.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white rounded-xl p-1.5 border border-black/10 lg:min-w-[380px]">
              <input
                type="text"
                value={quickId}
                onChange={(e) => setQuickId(e.target.value)}
                placeholder="Masukkan username atau email..."
                className="flex-1 px-3 py-2 text-xs sm:text-sm text-navy-800 bg-transparent focus:outline-none"
              />
              <button
                type="submit"
                style={{
                  backgroundColor: 'var(--theme-sidebar)',
                  color: 'var(--theme-sidebar-fg)',
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold hover:opacity-95 shrink-0"
              >
                <span>Lanjut Login</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </section>
      </main>

      {/* 8. Multi-Column Dark Footer Matching Image Reference */}
      <footer
        id="landing-kontak"
        style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-sidebar-fg)' }}
        className="pt-12 pb-6 px-4 sm:px-6"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 text-xs">
            {/* Brand Summary */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div
                  style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }}
                  className="w-9 h-9 rounded-full flex items-center justify-center overflow-hidden"
                >
                  {school.logoUrl ? (
                    <img src={school.logoUrl} alt="Logo" className="w-6 h-6 object-contain" />
                  ) : (
                    <GraduationCap className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-white">{school.nama}</h4>
                  <p className="text-[11px] text-white/70">Sekolahnya Bintang Anak Muslim</p>
                </div>
              </div>
              <p className="text-white/75 leading-relaxed max-w-sm">
                Yayasan Nuurut Tauhid • NPSN 69950310. Membentuk generasi Insan Kamil berkarakter SMART yang santun, mandiri, amanah, religius, dan terampil.
              </p>
            </div>

            {/* Links Col 1 */}
            <div className="lg:col-span-2 space-y-2.5">
              <h5 className="font-extrabold text-white uppercase tracking-wider text-[11px]">
                Navigasi
              </h5>
              <ul className="space-y-1.5 text-white/75">
                {NAV_LINKS.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => scrollTo(n.id)}
                      className="hover:text-white transition-colors"
                    >
                      {n.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Links Col 2 */}
            <div className="lg:col-span-3 space-y-2.5">
              <h5 className="font-extrabold text-white uppercase tracking-wider text-[11px]">
                Pilar Karakter SMART
              </h5>
              <ul className="space-y-1.5 text-white/75">
                <li className="inline-flex items-center gap-1.5 w-full">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-accent)' }} />
                  Santun &amp; Amanah dalam Adab
                </li>
                <li className="inline-flex items-center gap-1.5 w-full">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-accent)' }} />
                  Mandiri &amp; Terampil Berkarya
                </li>
                <li className="inline-flex items-center gap-1.5 w-full">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-accent)' }} />
                  Religius Berlandaskan Al-Qur&apos;an
                </li>
                <li>
                  <a
                    href="https://www.sditmutiarainsan.sch.id/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold underline hover:text-white"
                    style={{ color: 'var(--theme-accent)' }}
                  >
                    Website Resmi: sditmutiarainsan.sch.id ↗
                  </a>
                </li>
              </ul>
            </div>

            {/* Contact Col */}
            <div className="lg:col-span-3 space-y-2.5">
              <h5 className="font-extrabold text-white uppercase tracking-wider text-[11px]">
                Hubungi Kami
              </h5>
              <ul className="space-y-2 text-white/75">
                <li className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-accent)' }} />
                  <span>{phoneText}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-accent)' }} />
                  <span>{emailText}</span>
                </li>
                <li className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--theme-accent)' }} />
                  <span>{addressText}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-5 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/65">
            <span>© {new Date().getFullYear()} {school.nama}. Seluruh hak cipta dilindungi.</span>
            <span>E-Rapor Kurikulum Merdeka</span>
          </div>
        </div>
      </footer>

      <UserLoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        initialIdentifier={prefillId}
      />
    </div>
  );
}
