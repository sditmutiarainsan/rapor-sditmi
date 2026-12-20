import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Sparkles,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  LogIn,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { UserLoginModal } from '../components/auth/UserLoginModal';

const SMART_PILLARS = [
  {
    letter: 'S',
    title: 'Santun',
    desc: 'Berakhlak baik, sopan dalam tutur kata, dan menghormati guru, orang tua, serta sesama.',
    bg: '#18B852',
  },
  {
    letter: 'M',
    title: 'Mandiri',
    desc: 'Mampu belajar, beribadah, dan bertanggung jawab sesuai tahap perkembangan anak.',
    bg: '#16A3E6',
  },
  {
    letter: 'A',
    title: 'Amanah',
    desc: 'Jujur, dapat dipercaya, dan konsisten menjaga tanggung jawab yang diberikan.',
    bg: '#F59E1B',
  },
  {
    letter: 'R',
    title: 'Religius',
    desc: "Mencintai Al-Qur'an, terbiasa beribadah, dan menerapkan nilai Islami dalam keseharian.",
    bg: '#7B5CE6',
  },
  {
    letter: 'T',
    title: 'Terampil',
    desc: 'Aktif, kreatif, cakap berkomunikasi, dan siap menghadapi perkembangan ilmu pengetahuan.',
    bg: '#EE4B7A',
  },
];

const MISI_LIST = [
  'Membina dan mewujudkan generasi Qurani.',
  'Membangun pola pendidikan dengan mengintegrasikan nilai-nilai Islami dalam proses pembelajaran.',
  'Membentuk pribadi yang disiplin, jujur, adil, kerjasama, peduli, sabar, dan bertanggung jawab.',
  'Menjadikan siswa-siswa yang penuh kreatifitas, inovatif, dan mampu menyerap perkembangan ilmu pengetahuan dan teknologi.',
  'Membangun citra positif sekolah sebagai mitra masyarakat.',
];

export function LandingPortalPage() {
  const { data } = useRapor();
  const { school } = data;
  const landing = school?.landingSettings || {};

  const [loginOpen, setLoginOpen] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  const uploadedPhotos = [
    landing.heroImageUrl
      ? {
          title: school.nama || 'SDIT Mutiara Insan',
          subtitle: 'Sekolahnya Bintang Anak Muslim',
          imageUrl: landing.heroImageUrl,
        }
      : null,
    ...(Array.isArray(landing.gallery) ? landing.gallery : []).filter(
      (g) => g && g.imageUrl
    ),
  ].filter(Boolean);

  const fallbackSlides = [
    {
      title: school.nama || 'SDIT Mutiara Insan',
      subtitle: 'Sekolahnya Bintang Anak Muslim • Cibitung - Bekasi',
      accentBg: '#14261C',
      badge: 'E-Rapor Digital',
    },
    {
      title: 'Generasi Qurani & Islami',
      subtitle: 'Membina akhlak mulia, santun, mandiri, dan amanah',
      accentBg: '#00875A',
      badge: 'Karakter SMART',
    },
    {
      title: 'Kurikulum Merdeka Terpadu',
      subtitle: 'Pemantauan capaian belajar siswa secara transparan & akurat',
      accentBg: '#1B4332',
      badge: 'Akademik',
    },
    {
      title: 'Kolaborasi Sekolah & Orang Tua',
      subtitle: 'Akses rapor digital semester kapan saja dari semua perangkat',
      accentBg: '#12372A',
      badge: 'Portal Orang Tua',
    },
  ];

  const slides = uploadedPhotos.length > 0 ? uploadedPhotos : fallbackSlides;
  const activeSlide = slides[slideIdx % slides.length];

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <div
      style={{ backgroundColor: 'var(--theme-canvas)' }}
      className="min-h-screen flex flex-col text-[#111C18]"
    >
      {/* Header Minimalis: Hanya Logo Sekolah + Tombol Login (Tanpa Menu Navigasi & Tanpa Footer) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#DCE5D9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden shrink-0"
            >
              {school.logoUrl ? (
                <img src={school.logoUrl} alt="Logo" className="w-7 h-7 object-contain" />
              ) : (
                <GraduationCap className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-navy-800 truncate leading-tight">
                {school.nama || 'SDIT Mutiara Insan'}
              </h1>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                Portal E-Rapor Digital
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLoginOpen(true)}
            style={{
              backgroundColor: 'var(--theme-sidebar)',
              color: 'var(--theme-sidebar-fg)',
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-extrabold shadow-sm hover:opacity-95 transition-opacity shrink-0"
          >
            <LogIn className="w-4 h-4" />
            <span>Login</span>
          </button>
        </div>
      </header>

      <main className="flex-1 pb-16">
        {/* 1. Hero Section dengan Foto Animasi Bergantian */}
        <section className="bg-white border-b border-[#DCE5D9]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF6F0] border border-[#CDE2D3] text-[11px] font-extrabold uppercase tracking-wider text-forest-800">
                <Sparkles className="w-3.5 h-3.5 text-primary-600" />
                {landing.badgeText || 'SELAMAT DATANG DI'}
              </span>

              <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-navy-800 leading-[1.15] tracking-tight">
                {landing.heroTitleTop || 'Sekolah Dasar Islam Terpadu'}
                <span
                  style={{ color: 'var(--theme-sidebar)' }}
                  className="block mt-1 font-extrabold"
                >
                  {landing.heroTitleAccent || 'Mutiara Insan'}
                </span>
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md">
                {landing.heroDesc ||
                  '"Sekolahnya Bintang Anak Muslim" — Portal E-Rapor Digital Guru, Kepala Sekolah & Orang Tua.'}
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-fg)',
                  }}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold shadow-sm hover:brightness-95 transition-all"
                >
                  <span>Masuk ke E-Rapor</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Panel Foto Animasi Bergantian */}
            <div className="lg:col-span-7">
              <div className="relative h-[270px] sm:h-[360px] lg:h-[400px] rounded-2xl overflow-hidden border border-[#DCE5D9] bg-[#E8F0E7] shadow-card">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={slideIdx % slides.length}
                    initial={{ opacity: 0, scale: 1.03 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.55, ease: 'easeInOut' }}
                    className="absolute inset-0 w-full h-full"
                  >
                    {activeSlide?.imageUrl ? (
                      <div className="relative w-full h-full">
                        <img
                          src={activeSlide.imageUrl}
                          alt={activeSlide.title || school.nama}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-md bg-[#111C18]/80 backdrop-blur-sm text-white px-4 py-3 rounded-2xl">
                          <p className="text-xs sm:text-sm font-extrabold">{activeSlide.title}</p>
                          {activeSlide.subtitle && (
                            <p className="text-[11px] text-white/80 mt-0.5">{activeSlide.subtitle}</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{ backgroundColor: activeSlide.accentBg }}
                        className="w-full h-full flex flex-col items-center justify-center text-center px-6 text-white relative overflow-hidden"
                      >
                        <div className="w-56 h-56 rounded-full bg-white/5 absolute -top-16 -right-16 pointer-events-none" />
                        <div className="w-44 h-44 rounded-full bg-white/5 absolute -bottom-12 -left-12 pointer-events-none" />
                        <div className="relative z-10 max-w-md space-y-3">
                          <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-[11px] font-extrabold tracking-wider uppercase">
                            {activeSlide.badge}
                          </span>
                          <div className="w-16 h-16 rounded-2xl bg-white/15 mx-auto flex items-center justify-center">
                            {school.logoUrl ? (
                              <img src={school.logoUrl} alt="Logo" className="w-10 h-10 object-contain" />
                            ) : (
                              <GraduationCap className="w-8 h-8" />
                            )}
                          </div>
                          <h3 className="text-xl sm:text-2xl font-extrabold">{activeSlide.title}</h3>
                          <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                            {activeSlide.subtitle}
                          </p>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                {slides.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)}
                      aria-label="Foto sebelumnya"
                      className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 text-navy-800 border border-[#DCE5D9] flex items-center justify-center shadow-sm hover:bg-white transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                      aria-label="Foto berikutnya"
                      className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 text-navy-800 border border-[#DCE5D9] flex items-center justify-center shadow-sm hover:bg-white transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5 bg-white/90 px-2.5 py-1.5 rounded-full border border-[#DCE5D9]">
                      {slides.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSlideIdx(idx)}
                          aria-label={`Slide ${idx + 1}`}
                          className={`h-2 rounded-full transition-all ${
                            slideIdx % slides.length === idx
                              ? 'w-5 bg-[#14261C]'
                              : 'w-2 bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Jargon Sekolah SMART (5 Kartu Warna Solid Sesuai Referensi) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-14 space-y-7">
          <div className="text-center">
            <h2
              style={{ color: '#00875A' }}
              className="text-2xl sm:text-3xl font-extrabold tracking-wide"
            >
              SMART
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {SMART_PILLARS.map((item) => (
              <div
                key={item.letter}
                style={{ backgroundColor: item.bg }}
                className="relative overflow-hidden rounded-2xl p-6 text-white shadow-card flex flex-col justify-between min-h-[225px]"
              >
                <div className="w-24 h-24 rounded-full bg-white/10 absolute -bottom-6 -right-6 pointer-events-none" />
                <div className="space-y-4 relative z-10">
                  <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center text-lg font-extrabold">
                    {item.letter}
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-extrabold">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-white/95">{item.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Visi Utama & Misi Sekolah (Sesuai Referensi Gambar 2) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Kiri: Visi Utama */}
            <div className="lg:col-span-5 rounded-2xl bg-[#D6FCEB] border border-[#B8F0D8] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#009966] text-white flex items-center justify-center shadow-sm">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-600 mt-5">
                  VISI UTAMA
                </p>
                <blockquote className="font-serif italic font-bold text-xl sm:text-2xl text-[#0F291E] leading-snug mt-3">
                  &ldquo;Terbentuknya Generasi Insan Kamil yang Bernalar Kritis, Kreatif, Mandiri dan Berwawasan Global.&rdquo;
                </blockquote>
              </div>

              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#00875A] mt-8">
                SDIT MUTIARA INSAN CIBITUNG
              </p>
            </div>

            {/* Kanan: Misi Sekolah (5 Baris Bernomor) */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 mb-3">
                MISI SEKOLAH
              </p>
              <div className="space-y-3">
                {MISI_LIST.map((misi, idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-[#CBD5E1] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-sm"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#009966] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-[#111C18] leading-snug">
                      {misi}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <UserLoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
}
