import React, { useState, useRef } from 'react';
import JSZip from 'jszip';
import {
  Settings,
  School,
  Cloud,
  Copy,
  Check,
  Download,
  Upload,
  RotateCcw,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  GitBranch,
  Globe,
  Code2,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Palette,
  ExternalLink,
  Images,
  Trash2,
  Save,
  Database,
  CheckCircle2,
  Archive,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { PageTransition } from '../components/ui/PageTransition';
import { GovernanceLocksPanel } from '../components/rapor/GovernanceLocksPanel';
import { DEFAULT_THEME_COLORS, THEME_PRESETS } from '../utils/themeColors';
import gasCodeSource from '../../apps-script/Code.gs?raw';
import gasConfigSource from '../../apps-script/01_Config.gs?raw';
import gasSetupSource from '../../apps-script/02_Setup.gs?raw';
import gasSheetsSource from '../../apps-script/03_SheetsSync.gs?raw';
import gasDriveSource from '../../apps-script/04_DriveService.gs?raw';
import gasMailSource from '../../apps-script/05_MailService.gs?raw';

const GAS_SCRIPT_FILES = [
  { name: 'Code.gs', label: 'Code.gs (Router)', content: gasCodeSource },
  { name: '01_Config.gs', label: '01_Config.gs (Konfigurasi)', content: gasConfigSource },
  { name: '02_Setup.gs', label: '02_Setup.gs (Auto Setup)', content: gasSetupSource },
  { name: '03_SheetsSync.gs', label: '03_SheetsSync.gs (Sheets & Settings)', content: gasSheetsSource },
  { name: '04_DriveService.gs', label: '04_DriveService.gs (Drive Arsip)', content: gasDriveSource },
  { name: '05_MailService.gs', label: '05_MailService.gs (Reset Password)', content: gasMailSource },
];

export function SettingsPage({ sectionTab = 'pengaturan_tampilan', onNavigate }) {
  const {
    data,
    gasUrl,
    setGasUrl,
    gasSecret,
    setGasSecret,
    adminPasscode,
    setAdminPasscode,
    syncStatus,
    lastSyncedAt,
    updateSchool,
    updateThemeColors,
    updateLandingSettings,
    updatePredikatRules,
    updateGovernanceLocks,
    testCloudConnection,
    setupCloudDatabase,
    syncPullFromCloud,
    syncPushToCloud,
    autoSaveEnabled,
    setAutoSaveEnabled,
    hasUnsavedChanges,
    resetToSeedData,
    importFullData,
    addToast,
  } = useRapor();

  const [selectedGasFile, setSelectedGasFile] = useState('Code.gs');
  const [copied, setCopied] = useState(false);
  const [driveUrlInfo, setDriveUrlInfo] = useState('');
  const [resetModal, setResetModal] = useState(false);
  const fileInputRef = useRef(null);
  const webLogoInputRef = useRef(null);
  const kopRaporInputRef = useRef(null);
  const faviconInputRef = useRef(null);

  const { school, predikatRules } = data;
  const showAnabutInSidebar = data.governanceLocks?.showAnabutInSidebar !== false;
  const themeColors = { ...DEFAULT_THEME_COLORS, ...(school?.themeColors || {}) };
  const landing = school?.landingSettings || {};
  const galleryList = Array.isArray(landing.gallery) && landing.gallery.length
    ? landing.gallery
    : [
        { title: 'Lingkungan Belajar Nyaman', subtitle: 'Kegiatan Akademik', imageUrl: '' },
        { title: 'Evaluasi Terukur', subtitle: 'Kurikulum Merdeka', imageUrl: '' },
        { title: 'Pembiasaan Karakter', subtitle: 'Profil Lulusan', imageUrl: '' },
        { title: 'Kolaborasi Sekolah & Ortu', subtitle: 'Rapor Digital', imageUrl: '' },
      ];

  const handleLandingPhotoUpload = (onLoaded, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onLoaded(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImageUpload = (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      addToast('Ukuran gambar maksimal 2 MB agar tersimpan optimal.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateSchool({ [field]: String(reader.result) });
      addToast(
        field === 'faviconUrl'
          ? '1. Logo Favicon browser berhasil diperbarui.'
          : field === 'kopUrl'
            ? '3. Kop Sekolah (Header Rapor) berhasil diperbarui.'
            : '2. Logo Dalam Web Rapor berhasil diperbarui.',
        'success'
      );
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-erapor-sdit-mi-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Backup JSON berhasil diunduh.', 'success');
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        importFullData(parsed);
      } catch {
        addToast('File JSON rusak atau tidak dapat dibaca.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const currentGasFileObj =
    GAS_SCRIPT_FILES.find((f) => f.name === selectedGasFile) || GAS_SCRIPT_FILES[0];

  const handleCopyFullGasCode = () => {
    navigator.clipboard?.writeText(currentGasFileObj.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
    addToast(`Kode ${currentGasFileObj.name} disalin ke clipboard!`, 'success');
  };

  const handleDownloadGasFile = () => {
    const blob = new Blob([currentGasFileObj.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentGasFileObj.name;
    a.click();
    URL.revokeObjectURL(url);
    addToast(`File ${currentGasFileObj.name} berhasil diunduh.`, 'success');
  };

  const handleDownloadAllGasZip = async () => {
    try {
      const zip = new JSZip();
      GAS_SCRIPT_FILES.forEach((f) => {
        zip.file(f.name, f.content);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'apps-script-erapor-sditmi.zip';
      a.click();
      URL.revokeObjectURL(url);
      addToast('Paket lengkap 6 file Google Apps Script (.zip) berhasil diunduh!', 'success');
    } catch {
      addToast('Gagal membuat arsip ZIP file Apps Script.', 'error');
    }
  };

  const activeSection = ['pengaturan_tampilan', 'pengaturan_penilaian', 'pengaturan_cloud'].includes(sectionTab)
    ? sectionTab
    : 'pengaturan_tampilan';

  return (
    <PageTransition className="space-y-6">
      {/* Sub-Menu Tab Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-[#DCE5D9] shadow-card">
        {[
          { id: 'pengaturan_tampilan', label: 'Identitas, Logo, Tema & Landing' },
          { id: 'pengaturan_penilaian', label: 'Penilaian, Predikat & Kunci Akses' },
          { id: 'pengaturan_cloud', label: 'Cloud GAS, Passcode & Backup' },
        ].map((tab) => {
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate?.(tab.id)}
              style={
                active
                  ? { backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }
                  : undefined
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                active ? 'shadow-sm' : 'text-slate-600 hover:bg-[#EFF4EE]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeSection === 'pengaturan_tampilan' && (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Identitas Sekolah */}
        <Card>
          <CardHeader>
            <CardTitle icon={School} subtitle="Identitas utama sekolah untuk kop Rapor & sistem">
              Identitas Sekolah
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Sekolah</label>
                <input
                  type="text"
                  value={school.nama}
                  onChange={(e) => updateSchool({ nama: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Kepala Sekolah</label>
                <input
                  type="text"
                  value={school.kepalaSekolah}
                  onChange={(e) => updateSchool({ kepalaSekolah: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat Sekolah</label>
                <input
                  type="text"
                  value={school.alamat}
                  onChange={(e) => updateSchool({ alamat: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pengaturan 3 Aset Identitas Visual: Favicon, Logo Web Rapor & Kop Sekolah */}
        <Card>
          <CardHeader>
            <CardTitle
              icon={ImageIcon}
              subtitle="1. Logo Favicon Browser • 2. Logo Dalam Web Rapor • 3. Kop Sekolah (Bagian Paling Atas Lembar Rapor)"
            >
              Pengaturan Logo &amp; Kop Sekolah (3 Slot Terpisah)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
              {[
                {
                  field: 'faviconUrl',
                  title: '1. Logo Favicon',
                  desc: 'Ikon kecil pada tab browser.',
                  cardCls: 'border-[#DCEADF] bg-pastel-mint',
                  borderCls: 'border-[#DCEADF]',
                  actionCls: 'text-primary-700',
                  actionLabel: 'Reset',
                  onReset: () => updateSchool({ faviconUrl: '/logo-sekolah.png' }),
                  inputRef: faviconInputRef,
                  btnLabel: 'Upload Favicon',
                  placeholder: 'Atau URL favicon...',
                  previewSrc: school.faviconUrl || school.logoUrl || '/logo-sekolah.png',
                  imgCls: 'w-8 h-8 object-contain',
                },
                {
                  field: 'logoUrl',
                  title: '2. Logo Web Rapor',
                  desc: 'Logo di sidebar, portal & verifikasi.',
                  cardCls: 'border-[#D9E8F0] bg-pastel-sky',
                  borderCls: 'border-[#D9E8F0]',
                  actionCls: 'text-cobalt-700',
                  actionLabel: 'Reset',
                  onReset: () => updateSchool({ logoUrl: '/logo-sekolah.png' }),
                  inputRef: webLogoInputRef,
                  btnLabel: 'Upload Logo Web',
                  placeholder: 'Atau URL logo web...',
                  previewSrc: school.logoUrl || '/logo-sekolah.png',
                  imgCls: 'w-9 h-9 object-contain',
                },
                {
                  field: 'kopUrl',
                  title: '3. Kop Sekolah',
                  desc: 'Header paling atas lembar rapor.',
                  cardCls: 'border-[#EAE1CF] bg-pastel-sand',
                  borderCls: 'border-[#EAE1CF]',
                  actionCls: 'text-[#8C6A2E]',
                  actionLabel: 'Hapus',
                  onReset: () => updateSchool({ kopUrl: '' }),
                  inputRef: kopRaporInputRef,
                  btnLabel: 'Upload Kop Sekolah',
                  placeholder: 'Atau URL kop sekolah...',
                  previewSrc: school.kopUrl || '',
                  imgCls: 'h-10 w-full object-contain',
                },
              ].map((slot) => (
                <div
                  key={slot.field}
                  className={`p-3.5 rounded-2xl border ${slot.cardCls} flex flex-col justify-between gap-2.5`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 min-h-[20px]">
                      <span className="text-xs font-extrabold text-navy-800 whitespace-nowrap">
                        {slot.title}
                      </span>
                      <button
                        type="button"
                        onClick={slot.onReset}
                        className={`text-[11px] font-bold hover:underline shrink-0 ${slot.actionCls}`}
                      >
                        {slot.actionLabel}
                      </button>
                    </div>
                    <p className="text-[11px] leading-snug text-slate-600 min-h-[30px]">
                      {slot.desc}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div
                      className={`w-full h-14 rounded-xl bg-white border ${slot.borderCls} flex items-center justify-center overflow-hidden px-2`}
                    >
                      {slot.previewSrc ? (
                        <img
                          src={slot.previewSrc}
                          alt={`Preview ${slot.title}`}
                          className={slot.imgCls}
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400 italic text-center">
                          Belum diunggah (kop teks standar)
                        </span>
                      )}
                    </div>

                    <Button
                      size="xs"
                      variant="outline"
                      icon={Upload}
                      onClick={() => slot.inputRef.current?.click()}
                      className="w-full whitespace-nowrap"
                    >
                      {slot.btnLabel}
                    </Button>
                    <input
                      ref={slot.inputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(slot.field, e)}
                      className="hidden"
                    />

                    <input
                      type="text"
                      value={school[slot.field] || ''}
                      onChange={(e) => updateSchool({ [slot.field]: e.target.value })}
                      placeholder={slot.placeholder}
                      className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Section: Cloud GAS, Passcode Admin & Backup */}
      {activeSection === 'pengaturan_cloud' && (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Backend Google Apps Script + Drive + Passcode Admin */}
        <Card>
          <CardHeader>
            <CardTitle
              icon={Cloud}
              subtitle="Sinkronisasi multi-kelas ke Google Sheets & arsipkan PDF Rapor ke Google Drive"
            >
              Backend Google Apps Script & Drive
            </CardTitle>
            <Badge variant={syncStatus === 'synced' ? 'emerald' : syncStatus === 'error' ? 'rose' : 'slate'}>
              {syncStatus === 'synced' ? 'Terhubung' : syncStatus === 'syncing' ? 'Sinkronisasi...' : 'Lokal'}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                URL Web App Google Apps Script
              </label>
              <input
                type="url"
                value={gasUrl}
                onChange={(e) => setGasUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono border border-slate-200 rounded-xl"
              />
              {lastSyncedAt && (
                <p className="text-[11px] text-primary-700 mt-1 font-medium">
                  Sinkronisasi terakhir pada {lastSyncedAt}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                API Secret Google Apps Script (Opsional Keamanan Live)
              </label>
              <input
                type="password"
                value={gasSecret}
                onChange={(e) => setGasSecret(e.target.value)}
                placeholder="Samakan dengan Script Property ERAPOR_API_SECRET di Apps Script..."
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono border border-slate-200 rounded-xl"
              />
            </div>

            {/* Auto-Save 30 Detik + Status Sinkronisasi */}
            <div className="p-3.5 rounded-2xl bg-[#F4F8F4] border border-[#DCE5D9] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-navy-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-primary-600" />
                  Simpan Otomatis ke Google Sheets Setiap 30 Detik
                </p>
                <p className="text-[11px] text-slate-600">
                  Seluruh pengaturan admin (tema 3 warna, landing page, logo/kop, kunci tata kelola) dan nilai otomatis tersimpan berkala setiap 30 detik jika ada perubahan.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {gasUrl && (
                  <Badge variant={hasUnsavedChanges ? 'amber' : 'emerald'}>
                    {hasUnsavedChanges ? 'Ada Perubahan Baru' : 'Sudah Tersimpan'}
                  </Badge>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAutoSaveEnabled((prev) => {
                      const next = !prev;
                      addToast(
                        next
                          ? 'Auto-save otomatis per 30 detik diaktifkan.'
                          : 'Auto-save 30 detik dinonaktifkan. Gunakan tombol Simpan Manual.',
                        'info'
                      );
                      return next;
                    });
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    autoSaveEnabled
                      ? 'bg-[#A1E635] text-[#0E2417] border-[#8AD124]'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  {autoSaveEnabled ? 'Auto-Save 30s: AKTIF' : 'Auto-Save 30s: MATI'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                icon={RefreshCw}
                disabled={!gasUrl || syncStatus === 'syncing'}
                onClick={async () => {
                  try {
                    const res = await testCloudConnection();
                    if (res?.driveFolderUrl) setDriveUrlInfo(res.driveFolderUrl);
                  } catch {
                    // handled
                  }
                }}
              >
                Tes Koneksi
              </Button>
              <Button
                size="sm"
                variant="soft"
                icon={Database}
                disabled={!gasUrl || syncStatus === 'syncing'}
                onClick={async () => {
                  try {
                    const res = await setupCloudDatabase();
                    if (res?.drive?.rootUrl) setDriveUrlInfo(res.drive.rootUrl);
                  } catch {
                    // handled
                  }
                }}
              >
                Setup Database &amp; Drive Otomatis
              </Button>
              <Button
                size="sm"
                variant="soft"
                icon={DownloadCloud}
                disabled={!gasUrl || syncStatus === 'syncing'}
                onClick={syncPullFromCloud}
              >
                Tarik dari Sheets
              </Button>
              <Button
                size="sm"
                variant="primary"
                icon={Save}
                disabled={!gasUrl || syncStatus === 'syncing'}
                onClick={syncPushToCloud}
              >
                {hasUnsavedChanges ? 'Simpan Manual Sekarang*' : 'Simpan Manual Sekarang'}
              </Button>
              {driveUrlInfo && (
                <a
                  href={driveUrlInfo}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-pastel-mint text-forest-800 border border-[#CDE2D3]"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Buka Folder Drive
                </a>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FBFE] border border-[#E2ECF5] space-y-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-navy-800 flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-primary-600" />
                  Paket Lengkap Google Apps Script (6 File .gs Modular Siap Pakai):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="xs" variant="primary" icon={Archive} onClick={handleDownloadAllGasZip}>
                    Unduh Semua 6 File .gs (.zip)
                  </Button>
                  <Button size="xs" variant="soft" icon={copied ? Check : Copy} onClick={handleCopyFullGasCode}>
                    {copied ? 'Tersalin!' : `Salin ${currentGasFileObj.name}`}
                  </Button>
                  <Button size="xs" variant="outline" icon={Download} onClick={handleDownloadGasFile}>
                    Unduh {currentGasFileObj.name}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {GAS_SCRIPT_FILES.map((fileObj) => (
                  <button
                    key={fileObj.name}
                    type="button"
                    onClick={() => {
                      setSelectedGasFile(fileObj.name);
                      setCopied(false);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors ${
                      selectedGasFile === fileObj.name
                        ? 'bg-[#12372A] text-white border-[#12372A]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {fileObj.label}
                  </button>
                ))}
              </div>

              <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                <li>
                  Buat Google Spreadsheet baru → buka <b>Extensions → Apps Script</b>. Tambahkan file baru (+) sehingga ada 6 file persis seperti daftar di atas: <code className="px-1 bg-white rounded border">Code.gs</code>, <code className="px-1 bg-white rounded border">01_Config.gs</code>, <code className="px-1 bg-white rounded border">02_Setup.gs</code>, <code className="px-1 bg-white rounded border">03_SheetsSync.gs</code>, <code className="px-1 bg-white rounded border">04_DriveService.gs</code>, dan <code className="px-1 bg-white rounded border">05_MailService.gs</code> (bisa unduh sekaligus via tombol <b>Unduh Semua 6 File .gs (.zip)</b>).
                </li>
                <li>
                  Pilih fungsi <code className="px-1 bg-white rounded border">setupDatabase</code> di toolbar editor Apps Script lalu klik <b>Run</b> (atau jalankan langsung setelah deploy via tombol <b>Setup Database &amp; Drive Otomatis</b> di atas) — otomatis membuat 8 sheet termasuk <code className="px-1 bg-white rounded border">PENGATURAN_SEKOLAH</code>, <code className="px-1 bg-white rounded border">DATA_SISWA</code>, <code className="px-1 bg-white rounded border">REKAP_NILAI</code>, <code className="px-1 bg-white rounded border">REKAP_ABSENSI</code>, <code className="px-1 bg-white rounded border">REKAP_ANABUT</code>, serta folder Google Drive (<code className="px-1 bg-white rounded border">01_Rapor_PDF</code>, <code className="px-1 bg-white rounded border">02_Arsip_ZIP_Penilaian</code>, <code className="px-1 bg-white rounded border">03_Asset_Sekolah</code>).
                </li>
                <li>
                  <i>(Opsional Live Aman)</i> Buka <b>Project Settings → Script Properties</b>, tambah <code className="px-1 bg-white rounded border">ERAPOR_API_SECRET</code> agar cocok dengan kolom API Secret di atas.
                </li>
                <li>
                  Klik <b>Deploy → New deployment → Web app</b> (Execute as: <b>Me</b>, Who has access: <b>Anyone</b>) → tempel URL Web App di atas → klik <b>Setup Database &amp; Drive Otomatis</b>. Semua settingan di menu Admin (tema 3 warna, landing page, logo/kop, tata kelola, data kelas/siswa) langsung tersinkronisasi dan selanjutnya otomatis tersimpan setiap <b>30 detik</b>!
                </li>
              </ol>
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Section: Tampilan Tema & Landing (lanjutkan grid tampilan) */}
      {activeSection === 'pengaturan_tampilan' && (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Pengaturan 3 Warna Tema Aplikasi (Sidebar, Aksen, Kanvas) */}
        <Card>
          <CardHeader>
            <CardTitle
              icon={Palette}
              subtitle="Ubah 3 warna utama aplikasi secara dinamis: Sidebar, Aksen Aktif/Tombol, dan Latar Kanvas"
            >
              Pengaturan 3 Warna Tema Aplikasi
            </CardTitle>
            <Button
              size="xs"
              variant="outline"
              icon={RotateCcw}
              onClick={() => {
                updateThemeColors(DEFAULT_THEME_COLORS);
                addToast('Tema 3 warna dikembalikan ke setelan default.', 'info');
              }}
            >
              Reset Default
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {[
                {
                  key: 'sidebarBg',
                  label: '1. Warna Sidebar',
                  desc: 'Latar panel menu kiri',
                  val: themeColors.sidebarBg,
                },
                {
                  key: 'accentColor',
                  label: '2. Warna Aksen',
                  desc: 'Menu aktif & tombol utama',
                  val: themeColors.accentColor,
                },
                {
                  key: 'canvasBg',
                  label: '3. Warna Kanvas',
                  desc: 'Latar belakang area kerja',
                  val: themeColors.canvasBg,
                },
              ].map((c) => (
                <div
                  key={c.key}
                  className="p-3 rounded-2xl border border-[#DCE5D9] bg-[#F8FAF7] space-y-2"
                >
                  <div>
                    <p className="text-xs font-extrabold text-navy-800">{c.label}</p>
                    <p className="text-[11px] text-slate-500">{c.desc}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={c.val}
                      onChange={(e) => updateThemeColors({ [c.key]: e.target.value })}
                      className="w-10 h-9 rounded-lg border border-slate-200 cursor-pointer bg-white p-0.5 shrink-0"
                    />
                    <input
                      type="text"
                      value={c.val}
                      onChange={(e) => updateThemeColors({ [c.key]: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-slate-200 rounded-lg uppercase"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-600">Preset 3 Warna Cepat:</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {THEME_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      updateThemeColors(p.colors);
                      addToast(`Tema "${p.name}" diterapkan.`, 'success');
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-navy-700 text-left space-y-1.5 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className="w-5 h-5 rounded-md border border-black/10"
                        style={{ backgroundColor: p.colors.sidebarBg }}
                      />
                      <span
                        className="w-5 h-5 rounded-md border border-black/10"
                        style={{ backgroundColor: p.colors.accentColor }}
                      />
                      <span
                        className="w-5 h-5 rounded-md border border-black/10"
                        style={{ backgroundColor: p.colors.canvasBg }}
                      />
                    </div>
                    <p className="text-[11px] font-extrabold text-navy-800 leading-tight">{p.name}</p>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pengaturan Teks & Foto Landing Page + Foto Login */}
        <Card>
          <CardHeader>
            <CardTitle
              icon={Images}
              subtitle="Atur foto hero Landing Page, foto panel Login user, teks sambutan, dan 4 foto Galeri Sekolah"
            >
              Teks &amp; Foto Landing Page + Login User
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Judul Baris 1 (Putih)
                </label>
                <input
                  type="text"
                  value={landing.heroTitleTop || ''}
                  onChange={(e) => updateLandingSettings({ heroTitleTop: e.target.value })}
                  placeholder="Bangun Masa Depan."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Judul Baris 2 (Warna Aksen)
                </label>
                <input
                  type="text"
                  value={landing.heroTitleAccent || ''}
                  onChange={(e) => updateLandingSettings({ heroTitleAccent: e.target.value })}
                  placeholder="Rapor Digital Bermutu."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Deskripsi Hero Landing Page
                </label>
                <textarea
                  rows={2}
                  value={landing.heroDesc || ''}
                  onChange={(e) => updateLandingSettings({ heroDesc: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            {/* Hero Photo & Login Split Photo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  key: 'heroImageUrl',
                  title: 'Foto Utama Landing Page (Hero)',
                  hint: 'Juga dipakai otomatis di halaman Login jika Foto Login dikosongkan.',
                  val: landing.heroImageUrl || '',
                },
                {
                  key: 'loginImageUrl',
                  title: 'Foto Panel Kiri Login User (Opsional)',
                  hint: 'Kosongkan untuk memakai Foto Utama Landing Page secara otomatis.',
                  val: landing.loginImageUrl || '',
                },
              ].map((slot) => (
                <div
                  key={slot.key}
                  className="p-3 rounded-2xl border border-[#DCE5D9] bg-[#F8FAF7] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-navy-800">{slot.title}</span>
                    {slot.val && (
                      <button
                        type="button"
                        onClick={() => updateLandingSettings({ [slot.key]: '' })}
                        className="text-[11px] font-bold text-rose-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        <Trash2 className="w-3 h-3" /> Hapus
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">{slot.hint}</p>
                  <div className="h-24 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                    {slot.val ? (
                      <img src={slot.val} alt={slot.title} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">Belum ada foto</span>
                    )}
                  </div>
                  <label className="block">
                    <span className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer text-navy-800">
                      <Upload className="w-3.5 h-3.5" /> Unggah Foto
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleLandingPhotoUpload((url) => {
                          updateLandingSettings({ [slot.key]: url });
                          addToast(`${slot.title} diperbarui.`, 'success');
                        }, e)
                      }
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={slot.val}
                    onChange={(e) => updateLandingSettings({ [slot.key]: e.target.value })}
                    placeholder="Atau tempel URL gambar..."
                    className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              ))}
            </div>

            {/* 4 Galeri Sekolah */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-navy-800">4 Kartu Foto Galeri Landing Page:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {galleryList.slice(0, 4).map((g, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                      <span>Foto Galeri #{idx + 1}</span>
                      {g.imageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...galleryList];
                            next[idx] = { ...g, imageUrl: '' };
                            updateLandingSettings({ gallery: next });
                          }}
                          className="text-rose-600 hover:underline"
                        >
                          Hapus Foto
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={g.title || ''}
                      onChange={(e) => {
                        const next = [...galleryList];
                        next[idx] = { ...g, title: e.target.value };
                        updateLandingSettings({ gallery: next });
                      }}
                      placeholder="Judul kegiatan..."
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={g.subtitle || ''}
                        onChange={(e) => {
                          const next = [...galleryList];
                          next[idx] = { ...g, subtitle: e.target.value };
                          updateLandingSettings({ gallery: next });
                        }}
                        placeholder="Kategori..."
                        className="flex-1 px-2.5 py-1.5 text-[11px] border border-slate-200 rounded-lg"
                      />
                      <label className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#EFF4EE] border border-[#DCE5D9] cursor-pointer hover:bg-[#E2ECE0] shrink-0">
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleLandingPhotoUpload((url) => {
                              const next = [...galleryList];
                              next[idx] = { ...g, imageUrl: url };
                              updateLandingSettings({ gallery: next });
                              addToast(`Foto Galeri #${idx + 1} diperbarui.`, 'success');
                            }, e)
                          }
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Section: Penilaian, Predikat & Kunci Akses */}
      {activeSection === 'pengaturan_penilaian' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle icon={Settings} subtitle="Sumber narasi capaian rapor & visibilitas /anabut di sidebar">
                  Mode Capaian &amp; Navigasi /anabut
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Sumber Narasi Deskripsi Rapor
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      {
                        id: 'tp',
                        title: 'Versi Capaian TP',
                        desc: 'Diambil dari deskripsi Tujuan Pembelajaran tertinggi & terendah.',
                      },
                      {
                        id: 'bab',
                        title: 'Versi Capaian BAB',
                        desc: 'Diambil dari deskripsi Capaian BAB tertinggi & terendah.',
                      },
                    ].map((opt) => {
                      const active = (school.deskripsiMode || 'tp') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            updateSchool({ deskripsiMode: opt.id });
                            addToast(`Sumber narasi rapor diubah ke ${opt.title}.`, 'success');
                          }}
                          className={`text-left p-3 rounded-xl border transition-all ${
                            active
                              ? 'bg-pastel-mint border-primary-500 text-navy-800 shadow-sm'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-extrabold flex items-center justify-between">
                            <span>{opt.title}</span>
                            {active && (
                              <span className="px-2 py-0.5 rounded-md bg-forest-800 text-white text-[10px]">
                                Aktif
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-pastel-cream border border-[#EAE1CF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-navy-800">
                        Menu Dapur Soal (/anabut) di Sidebar
                      </span>
                      <Badge variant={showAnabutInSidebar ? 'emerald' : 'amber'}>
                        {showAnabutInSidebar ? 'Muncul' : 'Hanya Via Link'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Sembunyikan dari sidebar agar guru fokus mengakses via link <code>/anabut</code>.
                    </p>
                  </div>
                  <Button
                    size="xs"
                    variant={showAnabutInSidebar ? 'primary' : 'outline'}
                    icon={showAnabutInSidebar ? Eye : EyeOff}
                    onClick={() => {
                      const nextVal = !showAnabutInSidebar;
                      updateGovernanceLocks({ showAnabutInSidebar: nextVal });
                      addToast(
                        nextVal
                          ? 'Menu /anabut ditampilkan di sidebar.'
                          : 'Menu /anabut disembunyikan dari sidebar (akses via link /anabut).',
                        'info'
                      );
                    }}
                  >
                    {showAnabutInSidebar ? 'Tampil di Sidebar' : 'Tersembunyi'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle icon={Settings} subtitle="Batas minimum nilai predikat A, B, C, dan D">
                  Aturan Rentang Predikat
                </CardTitle>
              </CardHeader>
            <CardContent className="space-y-3">
              {predikatRules.map((rule, idx) => (
                <div
                  key={rule.huruf}
                  className="grid grid-cols-12 items-center gap-2.5 p-2.5 rounded-xl bg-[#F8FBFE] border border-[#E2ECF5]"
                >
                  <div className="col-span-2 text-center font-extrabold text-primary-700">
                    {rule.huruf}
                  </div>
                  <div className="col-span-4">
                    <label className="text-[10px] text-slate-400 block">Nilai Min</label>
                    <input
                      type="number"
                      value={rule.min}
                      onChange={(e) => {
                        const next = [...predikatRules];
                        next[idx] = { ...rule, min: Number(e.target.value) || 0 };
                        updatePredikatRules(next);
                      }}
                      className="w-full px-2.5 py-1 text-xs font-bold bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="col-span-6">
                    <label className="text-[10px] text-slate-400 block">Keterangan</label>
                    <input
                      type="text"
                      value={rule.label}
                      onChange={(e) => {
                        const next = [...predikatRules];
                        next[idx] = { ...rule, label: e.target.value };
                        updatePredikatRules(next);
                      }}
                      className="w-full px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          </div>
          <GovernanceLocksPanel />
        </div>
      )}

      {/* Backup & Passcode Card (hanya di pengaturan_cloud) */}
      {activeSection === 'pengaturan_cloud' && (
          <Card>
            <CardHeader>
              <CardTitle icon={Globe} subtitle="Passcode Admin, Backup lokal JSON & deploy Cloudflare Workers via GitHub">
                Passcode Admin, Backup Data &amp; Cloudflare
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Passcode Login Admin (`/admin`)
                </label>
                <input
                  type="password"
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder="Masukkan passcode baru..."
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl"
                />
                {adminPasscode === 'admin123' && (
                  <p className="text-[11px] font-bold text-[#A8382B] mt-1">
                    Peringatan Keamanan: Masih memakai passcode default (admin123). Segera ganti sebelum aplikasi live!
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" icon={Download} onClick={handleDownloadJson}>
                  Export Backup JSON
                </Button>
                <Button size="sm" variant="outline" icon={Upload} onClick={() => fileInputRef.current?.click()}>
                  Import JSON
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
                <Button size="sm" variant="danger" icon={RotateCcw} onClick={() => setResetModal(true)}>
                  Reset Data Awal
                </Button>
              </div>
              <div className="p-3.5 rounded-2xl bg-primary-50/60 border border-primary-200/70 space-y-1 text-xs text-slate-700">
                <p className="font-bold text-primary-800 flex items-center gap-1.5">
                  <GitBranch className="w-4 h-4" /> Siap GitHub & Cloudflare Workers
                </p>
                <p>
                  Konfigurasi <code className="px-1 bg-white rounded border">wrangler.jsonc</code> dan{' '}
                  <code className="px-1 bg-white rounded border">.github/workflows/deploy-cloudflare.yml</code> tersedia untuk auto-deploy.
                </p>
              </div>
            </CardContent>
          </Card>
      )}

      <Modal
        open={resetModal}
        onClose={() => setResetModal(false)}
        title="Reset ke Data Awal?"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModal(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetToSeedData();
                setResetModal(false);
              }}
            >
              Ya, Reset
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Semua data akan dikembalikan ke kondisi awal kosong siap live (tanpa data siswa atau nilai demo).
        </p>
      </Modal>
    </PageTransition>
  );
}
