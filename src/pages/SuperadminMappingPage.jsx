import React, { useState, useRef } from 'react';
import {
  ShieldCheck,
  Calendar,
  Upload,
  Users,
  BookOpen,
  UserPlus,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  Download,
  KeyRound,
  Plus,
  ArrowRight,
  UserCheck,
  UserX,
  Search,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageTransition } from '../components/ui/PageTransition';
import { PromotionArchivePanel } from '../components/rapor/PromotionArchivePanel';
import { parseDapodikExcelFile } from '../utils/dapodikImporter';
import { exportSiswaTemplateXlsx } from '../utils/raporTemplatesHelper';
import {
  exportClassTemplateXlsx,
  importClassesFromXlsx,
} from '../utils/classExcelHelper';
import {
  exportClassSubjectTemplateXlsx,
  importClassSubjectsFromXlsx,
} from '../utils/subjectExcelHelper';
import {
  exportAccountTemplateXlsx,
  importAccountsFromXlsx,
} from '../utils/accountExcelHelper';

export function SuperadminMappingPage({ onNavigate, sectionTab = 'import_siswa' }) {
  const {
    data,
    currentPeriodStore,
    updateSchool,
    updateAcademicPeriod,
    addClass,
    bulkImportClasses,
    deleteClass,
    importDapodikStudents,
    bulkImportClassSubjects,
    removeSubjectFromClass,
    addUser,
    toggleUserStatus,
    deleteUser,
    resetUserPasswordManual,
    upsertParentAccountForStudent,
    bulkImportAccounts,
    assignWaliKelas,
    assignGuruMapel,
    startBypass,
    addToast,
  } = useRapor();

  const fileRef = useRef(null);
  const classFileRef = useRef(null);
  const mapelFileRef = useRef(null);
  const accFileRef = useRef(null);
  const [previewImport, setPreviewImport] = useState(null);
  const [replaceMode, setReplaceMode] = useState(true);
  const [newYear, setNewYear] = useState('');
  const [newClassForm, setNewClassForm] = useState({ nama: '', tingkat: 1, fase: 'A' });
  const [userModal, setUserModal] = useState(false);
  const [userFilter, setUserFilter] = useState('ALL'); // 'ALL' | 'staff' | 'orang_tua'
  const [userSearch, setUserSearch] = useState('');
  const [parentClassFilter, setParentClassFilter] = useState('ALL');
  const [parentAccModal, setParentAccModal] = useState(null);
  const [showParentPw, setShowParentPw] = useState(false);
  const [showCreatePw, setShowCreatePw] = useState(false);
  const [resetPwUser, setResetPwUser] = useState(null);
  const [resetPwValue, setResetPwValue] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);

  const [selectedMapelClass, setSelectedMapelClass] = useState('');
  const [newMapel, setNewMapel] = useState({
    kode: '',
    nama: '',
    kkm: 65,
    ownerType: 'wali_kelas',
    applyAllClasses: false,
  });

  const [newUser, setNewUser] = useState({
    nama: '',
    role: 'wali_kelas',
    username: '',
    email: '',
    password: '',
    classId: data.classes[0]?.id || '',
    subjectKode: data.masterSubjects[0]?.kode || '',
  });

  const waliUsers = data.users.filter((u) => u.role === 'wali_kelas' && u.status !== 'nonaktif');
  const guruMapelUsers = data.users.filter((u) => u.role === 'guru_mapel' && u.status !== 'nonaktif');
  const activeMapelClassId =
    selectedMapelClass && data.classes.some((c) => c.id === selectedMapelClass)
      ? selectedMapelClass
      : data.classes[0]?.id || '';

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseDapodikExcelFile(file);
      const counts = {};
      parsed.forEach((s) => {
        counts[s.classId] = (counts[s.classId] || 0) + 1;
      });
      setPreviewImport({ fileName: file.name, students: parsed, counts });
    } catch (err) {
      addToast(err.message, 'error');
    }
    e.target.value = '';
  };

  const confirmImport = () => {
    if (!previewImport) return;
    importDapodikStudents(previewImport.students, replaceMode);
    setPreviewImport(null);
  };

  const handleAddYear = () => {
    const y = newYear.trim();
    if (!y) return;
    updateAcademicPeriod({ tahunAkademik: y });
    setNewYear('');
  };

  const handleCreateUser = (e) => {
    e.preventDefault();
    if (!newUser.nama.trim()) return;
    const cleanUname = (newUser.username || newUser.email || newUser.nama.toLowerCase().replace(/[^a-z0-9]+/g, '.')).trim();
    const cleanPw = (newUser.password || '123456').trim();
    const payload =
      newUser.role === 'wali_kelas'
        ? {
            nama: newUser.nama.trim(),
            role: 'wali_kelas',
            classId: newUser.classId,
            jabatan: `Wali ${newUser.classId}`,
            username: cleanUname,
            email: newUser.email.trim(),
            password: cleanPw,
          }
        : newUser.role === 'guru_mapel'
          ? {
              nama: newUser.nama.trim(),
              role: 'guru_mapel',
              subjectKode: newUser.subjectKode,
              assignedClasses: data.classes.map((c) => c.id),
              jabatan: `Guru Mapel ${newUser.subjectKode}`,
              username: cleanUname,
              email: newUser.email.trim(),
              password: cleanPw,
            }
          : {
              nama: newUser.nama.trim(),
              role: newUser.role,
              jabatan: newUser.role === 'kepala_sekolah' ? 'Kepala Sekolah' : 'Super Admin',
              username: cleanUname,
              email: newUser.email.trim(),
              password: cleanPw,
            };

    const created = addUser(payload);
    if (newUser.role === 'wali_kelas' && newUser.classId) {
      assignWaliKelas(newUser.classId, created.id);
    }
    setNewUser({
      nama: '',
      role: 'wali_kelas',
      username: '',
      email: '',
      password: '',
      classId: data.classes[0]?.id || '',
      subjectKode: data.masterSubjects[0]?.kode || '',
    });
    setUserModal(false);
  };

  const handleCreateClassManual = (e) => {
    e.preventDefault();
    if (!newClassForm.nama.trim()) return;
    if (addClass(newClassForm)) {
      setNewClassForm({ nama: '', tingkat: 1, fase: 'A' });
    }
  };

  const handleImportClasses = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await importClassesFromXlsx(file);
      bulkImportClasses(rows, false);
    } catch (err) {
      addToast(`Gagal import daftar kelas: ${err?.message || 'File tidak valid'}`, 'error');
    }
    e.target.value = '';
  };

  const handleDownloadAccountTemplate = async () => {
    await exportAccountTemplateXlsx({
      classes: data.classes,
      students: data.students,
      masterSubjects: data.masterSubjects,
      users: data.users,
    });
    addToast('Template pembuatan akun (.xlsx) berhasil diunduh.', 'success');
  };

  const handleImportAccounts = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await importAccountsFromXlsx(file, { students: data.students });
      bulkImportAccounts(parsed);
    } catch (err) {
      addToast(`Gagal import akun: ${err?.message || 'File tidak valid'}`, 'error');
    }
    e.target.value = '';
  };

  const handleExportClassSubjects = async () => {
    await exportClassSubjectTemplateXlsx({
      classes: data.classes,
      periodStore: currentPeriodStore,
      masterSubjects: data.masterSubjects,
    });
    addToast('Template & Ekspor Kelompok Mapel per Kelas (.xlsx) diunduh.', 'success');
  };

  const handleImportClassSubjects = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await importClassSubjectsFromXlsx(file);
      bulkImportClassSubjects(rows, false);
    } catch (err) {
      addToast(`Gagal import kelompok mapel: ${err?.message || 'File tidak valid'}`, 'error');
    }
    e.target.value = '';
  };

  const handleCreateMapel = (e) => {
    e.preventDefault();
    const kode = newMapel.kode.trim();
    const nama = newMapel.nama.trim() || kode;
    if (!kode) return;
    const targets = newMapel.applyAllClasses
      ? data.classes.map((c) => c.id)
      : [activeMapelClassId].filter(Boolean);
    if (!targets.length) {
      addToast('Masukkan data siswa terlebih dahulu agar kelas otomatis terbentuk.', 'error');
      return;
    }
    const rows = targets.map((cid) => ({
      classId: cid,
      kode,
      nama,
      kkm: Number(newMapel.kkm) || 65,
      ownerType: newMapel.ownerType || 'wali_kelas',
      bobot: { formatif: 60, sts: 20, sas: 20 },
      includeFormatif: true,
    }));
    bulkImportClassSubjects(rows, false);
    setNewMapel((prev) => ({ ...prev, kode: '', nama: '' }));
  };

  const toggleGuruMapelClass = (subj, clsId) => {
    const cur = subj.assignedClasses || [];
    const next = cur.includes(clsId) ? cur.filter((c) => c !== clsId) : [...cur, clsId];
    assignGuruMapel(subj.kode, subj.guruMapelId, next);
  };

  const handleBypassUser = (u) => {
    startBypass(u);
    if (u.role === 'guru_mapel') onNavigate('guru_mapel_panel');
    else if (u.role === 'kepala_sekolah') onNavigate('monitoring');
    else if (u.role === 'orang_tua') onNavigate('orang_tua_portal');
    else onNavigate('dashboard');
  };

  const activeSection = [
    'import_siswa',
    'kelompok_mapel',
    'import_akun',
    'pusat_template',
    'periode_kenaikan',
  ].includes(sectionTab)
    ? sectionTab
    : 'import_siswa';

  return (
    <PageTransition className="space-y-6">
      {/* Sub-Menu Tab Switcher Urutan Persiapan Awal Superadmin */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-[#DCE5D9] shadow-card">
        {[
          { id: 'import_siswa', label: '1. Data Siswa & Kelas' },
          { id: 'kelompok_mapel', label: '2. Kelompok Mapel Kelas' },
          { id: 'import_akun', label: '3. Akun Guru & Penugasan' },
          { id: 'pusat_template', label: '4. Pusat Template' },
          { id: 'periode_kenaikan', label: '5. Tahun Ajaran & Kenaikan' },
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

      {/* Section: Periode Rapor (hanya di periode_kenaikan) */}
      {activeSection === 'periode_kenaikan' && (
        <Card>
          <CardHeader>
            <CardTitle
              icon={Calendar}
              subtitle="Ditentukan oleh Superadmin: Tahun Akademik & Semester aktif seluruh sekolah"
            >
              Penentuan Periode Rapor
            </CardTitle>
            <Badge variant="emerald">
              TA {data.academicPeriod.tahunAkademik} • {data.academicPeriod.semester}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Tahun Akademik Aktif
                </label>
                <select
                  value={data.academicPeriod.tahunAkademik}
                  onChange={(e) => updateAcademicPeriod({ tahunAkademik: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm font-bold border border-slate-200 rounded-xl bg-white"
                >
                  {(data.academicPeriod.availableYears || ['2026/2027']).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Periode Semester
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {['Ganjil', 'Genap'].map((sem) => (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => updateAcademicPeriod({ semester: sem })}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                        data.academicPeriod.semester === sem
                          ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {sem}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                placeholder="Tambah Tahun Akademik baru, mis. 2027/2028"
                className="flex-1 px-3.5 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl"
              />
              <Button size="sm" variant="outline" onClick={handleAddYear}>
                Tambah Tahun
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tanggal TTD Rapor STS
                </label>
                <input
                  type="text"
                  value={data.academicPeriod.tanggalRaporSTS}
                  onChange={(e) => updateAcademicPeriod({ tanggalRaporSTS: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tanggal TTD Rapor SAS
                </label>
                <input
                  type="text"
                  value={data.academicPeriod.tanggalRaporSAS}
                  onChange={(e) => updateAcademicPeriod({ tanggalRaporSAS: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#EEF0EC] space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600">
                Mode Narasi Deskripsi Rapor (Capaian TP vs Capaian BAB)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'tp', label: 'Capaian TP' },
                  { id: 'bab', label: 'Capaian BAB' },
                ].map((m) => {
                  const active = (data.school?.deskripsiMode || 'tp') === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        updateSchool({ deskripsiMode: m.id });
                        addToast(`Mode narasi rapor diubah ke ${m.label}.`, 'success');
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                        active
                          ? 'bg-forest-800 text-white border-forest-800 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Section 1: Buat Kelas (Manual / Template) & Masukkan Data Siswa */}
      {activeSection === 'import_siswa' && (
        <div className="space-y-6">
          {/* Card 1A: Buat Kelas Manual atau Import Template Excel Kelas */}
          <Card>
            <CardHeader className="flex-col lg:flex-row lg:items-center">
              <CardTitle
                icon={Users}
                subtitle="Buat daftar kelas secara manual, import via template Excel kelas, atau otomatis terbentuk saat import siswa"
              >
                Daftar Kelas / Rombel ({data.classes.length})
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="xs"
                  variant="outline"
                  icon={Download}
                  onClick={async () => {
                    await exportClassTemplateXlsx({ classes: data.classes });
                    addToast('Template & Ekspor Daftar Kelas (.xlsx) diunduh.', 'success');
                  }}
                >
                  Ekspor / Template Kelas (.xlsx)
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  icon={Upload}
                  onClick={() => classFileRef.current?.click()}
                >
                  Import Kelas Excel
                </Button>
                <input
                  ref={classFileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportClasses}
                  className="hidden"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={handleCreateClassManual}
                className="p-3.5 rounded-2xl bg-[#F4F8F4] border border-[#DCE5D9] grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nama Kelas / Rombel *
                  </label>
                  <input
                    type="text"
                    required
                    value={newClassForm.nama}
                    onChange={(e) => {
                      const v = e.target.value;
                      const m = v.match(/\d+/);
                      const t = m ? Number(m[0]) : newClassForm.tingkat;
                      const f = t <= 2 ? 'A' : t <= 4 ? 'B' : 'C';
                      setNewClassForm({ nama: v, tingkat: t, fase: f });
                    }}
                    placeholder="Contoh: Kelas 1A"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Tingkat</label>
                  <select
                    value={newClassForm.tingkat}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      const f = t <= 2 ? 'A' : t <= 4 ? 'B' : 'C';
                      setNewClassForm((c) => ({ ...c, tingkat: t, fase: f }));
                    }}
                    className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl"
                  >
                    {[1, 2, 3, 4, 5, 6].map((t) => (
                      <option key={t} value={t}>
                        Kelas {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Fase</label>
                  <select
                    value={newClassForm.fase}
                    onChange={(e) => setNewClassForm((c) => ({ ...c, fase: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl"
                  >
                    <option value="A">Fase A</option>
                    <option value="B">Fase B</option>
                    <option value="C">Fase C</option>
                  </select>
                </div>
                <Button type="submit" size="sm" icon={Plus}>
                  Tambah Kelas
                </Button>
              </form>

              {data.classes.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {data.classes.map((cls) => {
                    const cnt = data.students.filter((s) => s.classId === cls.id).length;
                    return (
                      <div
                        key={cls.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EEF6F0] border border-[#CDE2D3] text-xs font-bold text-forest-800"
                      >
                        <span>
                          {cls.nama} <span className="text-slate-500">(Fase {cls.fase})</span>: <b className="text-primary-700">{cnt} Siswa</b>
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteClass(cls.id)}
                          className="text-slate-400 hover:text-rose-600"
                          title={`Hapus ${cls.nama}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-pastel-cream border border-[#EAE1CF] text-xs text-slate-700">
                  Belum ada kelas pada Tahun Ajaran <b>{data.academicPeriod?.tahunAkademik}</b>. Buat kelas secara manual di atas, impor template kelas, atau langsung impor Excel siswa di bawah agar kelas otomatis terbentuk.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 1B: Import Data Peserta Didik */}
          <Card>
            <CardHeader>
              <CardTitle
                icon={Upload}
                subtitle={`Masukkan data peserta didik via Excel atau manual (${data.students.length} siswa di ${data.classes.length} kelas)`}
              >
                Import &amp; Tambah Data Peserta Didik
              </CardTitle>
              <Badge variant="sky">
                TA {data.academicPeriod?.tahunAkademik} • {data.students.length} Siswa
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-2xl border border-dashed border-primary-300 bg-primary-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-800">
                    Unggah File Excel Peserta Didik (.xlsx / Dapodik)
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mendukung `.xlsx`, `.xls`, `.csv`. Nama kelas di kolom <b>Rombel</b> otomatis dibuat jika belum ada di daftar kelas.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    icon={Download}
                    onClick={() => {
                      exportSiswaTemplateXlsx({ students: data.students, classes: data.classes });
                      addToast('Template Excel Siswa diunduh.', 'success');
                    }}
                  >
                    Template Siswa
                  </Button>
                  <Button size="sm" icon={Upload} onClick={() => fileRef.current?.click()}>
                    Import Excel Siswa
                  </Button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#EEF0EC] flex flex-wrap items-center justify-between gap-2">
                <Button size="sm" variant="outline" icon={Users} onClick={() => onNavigate?.('siswa')}>
                  Kelola / Tambah Siswa Manual
                </Button>
                <Button size="sm" variant="primary" icon={ArrowRight} onClick={() => onNavigate?.('kelompok_mapel')}>
                  Lanjut: Kelompok Mapel per Kelas
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Section 2: Buat Kelompok Mata Pelajaran Per Kelas */}
      {activeSection === 'kelompok_mapel' && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-col lg:flex-row lg:items-center">
              <CardTitle
                icon={BookOpen}
                subtitle="Langkah 3: Buat kelompok mata pelajaran per kelas dari kelas yang sudah ada, lengkap dengan Ekspor & Import Template Excel"
              >
                Kelompok Mata Pelajaran per Kelas
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <Button size="xs" variant="outline" icon={Download} onClick={handleExportClassSubjects}>
                  Ekspor / Template Mapel (.xlsx)
                </Button>
                <Button size="xs" variant="soft" icon={Upload} onClick={() => mapelFileRef.current?.click()}>
                  Import Mapel Excel
                </Button>
                <input
                  ref={mapelFileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportClassSubjects}
                  className="hidden"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {data.classes.length === 0 ? (
                <div className="p-5 rounded-2xl bg-pastel-cream border border-[#EAE1CF] text-xs space-y-2.5">
                  <p className="font-bold text-navy-800">
                    Belum ada kelas yang terbentuk di Tahun Ajaran {data.academicPeriod?.tahunAkademik}.
                  </p>
                  <p className="text-slate-600">
                    Masukkan data peserta didik terlebih dahulu agar daftar kelas otomatis muncul untuk diisi kelompok mata pelajarannya.
                  </p>
                  <Button size="xs" variant="primary" onClick={() => onNavigate?.('import_siswa')}>
                    Kembali ke Langkah 1: Data Siswa
                  </Button>
                </div>
              ) : (
                <>
                  {/* Form Tambah Mapel ke 1 atau Semua Kelas */}
                  <form
                    onSubmit={handleCreateMapel}
                    className="p-4 rounded-2xl bg-[#F4F8F4] border border-[#DCE5D9] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-navy-800">
                        Tambah Mata Pelajaran ke Kelas
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-forest-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newMapel.applyAllClasses}
                          onChange={(e) =>
                            setNewMapel((m) => ({ ...m, applyAllClasses: e.target.checked }))
                          }
                          className="rounded text-primary-600"
                        />
                        Terapkan ke Semua Kelas ({data.classes.length} Rombel)
                      </label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
                      {!newMapel.applyAllClasses && (
                        <select
                          value={activeMapelClassId}
                          onChange={(e) => setSelectedMapelClass(e.target.value)}
                          className="px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl"
                        >
                          {data.classes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nama}
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="text"
                        required
                        placeholder="Kode (mis. PAI, MTK)"
                        value={newMapel.kode}
                        onChange={(e) => setNewMapel((m) => ({ ...m, kode: e.target.value }))}
                        className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Nama Lengkap Mata Pelajaran *"
                        value={newMapel.nama}
                        onChange={(e) => setNewMapel((m) => ({ ...m, nama: e.target.value }))}
                        className={`${newMapel.applyAllClasses ? 'sm:col-span-3' : 'sm:col-span-2'} px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl`}
                      />
                      <select
                        value={newMapel.ownerType}
                        onChange={(e) => setNewMapel((m) => ({ ...m, ownerType: e.target.value }))}
                        className="px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl"
                      >
                        <option value="wali_kelas">Diampu Wali Kelas</option>
                        <option value="guru_mapel">Diampu Guru Mapel</option>
                      </select>
                      <Button type="submit" size="sm" icon={Plus}>
                        Tambah Mapel
                      </Button>
                    </div>
                  </form>

                  {/* Daftar Mapel Per Kelas */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.classes.map((cls) => {
                      const subjs = currentPeriodStore?.classConfigs?.[cls.id]?.subjects || [];
                      return (
                        <div
                          key={cls.id}
                          className="p-4 rounded-2xl border border-[#DCE5D9] bg-white space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-extrabold text-navy-800">{cls.nama}</h4>
                              <p className="text-[11px] text-slate-500">
                                {subjs.length} Mata Pelajaran • Fase {cls.fase}
                              </p>
                            </div>
                            <Badge variant={subjs.length > 0 ? 'emerald' : 'amber'}>
                              {subjs.length} Mapel
                            </Badge>
                          </div>

                          {subjs.length === 0 ? (
                            <p className="text-xs text-slate-400 italic py-2">
                              Belum ada mapel di kelas ini. Tambahkan di atas atau import Excel.
                            </p>
                          ) : (
                            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                              {subjs.map((s) => (
                                <div
                                  key={s.kode}
                                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#F8FAF7] border border-[#E6ECE4] text-xs"
                                >
                                  <div className="min-w-0">
                                    <span className="font-extrabold text-navy-800">{s.kode}</span>{' '}
                                    <span className="text-slate-600 truncate">— {s.nama}</span>
                                    <span className="ml-1.5 text-[10px] font-bold text-slate-400">
                                      ({s.ownerType === 'guru_mapel' ? 'Guru Mapel' : 'Wali Kelas'} • KKM {s.kkm ?? 65})
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removeSubjectFromClass(cls.id, s.kode)}
                                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                                    title="Hapus mapel dari kelas ini"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-[#EEF0EC] flex justify-end">
                    <Button size="sm" variant="primary" icon={ArrowRight} onClick={() => onNavigate?.('import_akun')}>
                      Lanjut: Buat Akun Guru &amp; Penugasan
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Section 3: Akun Guru, Status Keaktifan & Pemetaan Penugasan */}
      {activeSection === 'import_akun' && (
      <div className="space-y-6">
      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center">
          <CardTitle
            icon={ShieldCheck}
            subtitle="Langkah 4: Buat & impor akun guru, tentukan penugasan, serta kelola status keaktifan (Aktif / Nonaktif)"
          >
            Akun Guru, Kepala Sekolah &amp; Orang Tua ({data.users.length})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="xs" variant="outline" icon={Download} onClick={handleDownloadAccountTemplate}>
              Ekspor / Template Akun (.xlsx)
            </Button>
            <Button size="xs" variant="soft" icon={Upload} onClick={() => accFileRef.current?.click()}>
              Import Akun Excel
            </Button>
            <input
              ref={accFileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportAccounts}
              className="hidden"
            />
            <Button size="xs" variant="primary" icon={UserPlus} onClick={() => setUserModal(true)}>
              Tambah Akun
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="inline-flex bg-[#F4F7F3] p-1 rounded-xl border border-[#DCE5D9] self-start">
              {[
                { id: 'ALL', label: `Semua (${data.users.length})` },
                {
                  id: 'staff',
                  label: `Guru & Pimpinan (${data.users.filter((u) => u.role !== 'orang_tua').length})`,
                },
                {
                  id: 'orang_tua',
                  label: `Orang Tua (${data.students.filter((s) => s.status !== 'nonaktif').length})`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setUserFilter(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    userFilter === t.id ? 'bg-white text-navy-800 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={
                  userFilter === 'orang_tua'
                    ? 'Cari nama siswa, NIS, username, email...'
                    : 'Cari nama, username, email...'
                }
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-[#DCE5D9] rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/30"
              />
            </div>
          </div>

          {userFilter === 'orang_tua' ? (
            (() => {
              const activeStudents = data.students.filter((s) => s.status !== 'nonaktif');
              const parentAccByStudent = new Map(
                data.users
                  .filter((u) => u.role === 'orang_tua' && u.studentId)
                  .map((u) => [u.studentId, u])
              );
              const q = userSearch.trim().toLowerCase();
              const filteredParentRows = activeStudents
                .filter((st) => parentClassFilter === 'ALL' || st.classId === parentClassFilter)
                .map((st) => ({
                  student: st,
                  account: parentAccByStudent.get(st.id) || null,
                }))
                .filter(({ student, account }) => {
                  if (!q) return true;
                  return (
                    (student.nama || '').toLowerCase().includes(q) ||
                    (student.nis || '').toLowerCase().includes(q) ||
                    (student.nisn || '').toLowerCase().includes(q) ||
                    (account?.username || '').toLowerCase().includes(q) ||
                    (account?.email || '').toLowerCase().includes(q)
                  );
                });

              const missingAccounts = filteredParentRows.filter((r) => !r.account);

              const handleGenerateMissingParents = () => {
                if (!missingAccounts.length) return;
                const accounts = missingAccounts.map(({ student }) => ({
                  role: 'orang_tua',
                  studentId: student.id,
                  classId: student.classId,
                  nama: student.nama,
                  jabatan: `Orang Tua / Siswa • ${student.classId}`,
                  username: `ortu.${student.nis || student.nisn || student.id.replace(/[^a-zA-Z0-9]/g, '')}`,
                  email: '',
                  password: '123456',
                  status: 'aktif',
                }));
                bulkImportAccounts({ accounts });
              };

              return (
                <div className="space-y-4">
                  {/* Filter Per Kelas + Semua + Tombol Generate Otomatis */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE5D9]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setParentClassFilter('ALL')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                          parentClassFilter === 'ALL'
                            ? 'bg-[#14261C] text-white border-[#14261C]'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        Semua Kelas ({activeStudents.length})
                      </button>
                      {data.classes.map((cls) => {
                        const cnt = activeStudents.filter((s) => s.classId === cls.id).length;
                        const active = parentClassFilter === cls.id;
                        return (
                          <button
                            key={cls.id}
                            type="button"
                            onClick={() => setParentClassFilter(cls.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              active
                                ? 'bg-[#14261C] text-white border-[#14261C]'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {cls.nama} ({cnt})
                          </button>
                        );
                      })}
                    </div>

                    {missingAccounts.length > 0 && (
                      <Button
                        size="xs"
                        variant="primary"
                        icon={UserPlus}
                        onClick={handleGenerateMissingParents}
                      >
                        Buat Akun Otomatis ({missingAccounts.length})
                      </Button>
                    )}
                  </div>

                  {filteredParentRows.length === 0 ? (
                    <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                      {activeStudents.length === 0
                        ? 'Belum ada data siswa. Import atau tambahkan data siswa di Langkah 1 terlebih dahulu.'
                        : 'Tidak ada data akun orang tua yang cocok dengan filter / pencarian.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {filteredParentRows.map(({ student, account }) => {
                        const isNonAktif = account?.status === 'nonaktif';
                        return (
                          <div
                            key={student.id}
                            className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                              !account
                                ? 'border-amber-200 bg-amber-50/30'
                                : isNonAktif
                                  ? 'border-rose-200 bg-rose-50/40'
                                  : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="sky">{student.classId}</Badge>
                                {account ? (
                                  <Badge variant={isNonAktif ? 'rose' : 'emerald'}>
                                    {isNonAktif ? 'Akun Nonaktif' : 'Akun Aktif'}
                                  </Badge>
                                ) : (
                                  <Badge variant="amber">Belum Ada Akun</Badge>
                                )}
                              </div>
                              <p className="text-xs font-extrabold text-navy-800 truncate">
                                {student.nama}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                NIS: {student.nis || '-'} • NISN: {student.nisn || '-'}
                              </p>
                              {account ? (
                                <p className="text-[11px] font-semibold text-forest-800 truncate">
                                  @{account.username || '-'} {account.email ? `• ${account.email}` : ''}
                                </p>
                              ) : (
                                <p className="text-[11px] text-amber-700 italic">
                                  Klik Atur Akun atau Buat Otomatis di atas.
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-1">
                              <Button
                                size="xs"
                                variant="outline"
                                icon={KeyRound}
                                onClick={() => {
                                  setShowParentPw(false);
                                  setParentAccModal({
                                    student,
                                    username:
                                      account?.username ||
                                      `ortu.${student.nis || student.nisn || student.no}`,
                                    email: account?.email || '',
                                    password: account?.password || '123456',
                                  });
                                }}
                              >
                                {account ? 'Edit Akun' : 'Buat Akun'}
                              </Button>
                              {account && (
                                <>
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    icon={isNonAktif ? UserCheck : UserX}
                                    onClick={() =>
                                      toggleUserStatus(
                                        account.id,
                                        isNonAktif ? 'aktif' : 'nonaktif'
                                      )
                                    }
                                  >
                                    {isNonAktif ? 'Aktifkan' : 'Nonaktif'}
                                  </Button>
                                  {!isNonAktif && (
                                    <Button
                                      size="xs"
                                      variant="soft"
                                      onClick={() => handleBypassUser(account)}
                                    >
                                      Bypass
                                    </Button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => deleteUser(account.id)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                    title="Hapus akun orang tua"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.users
                .filter((u) => {
                  if (userFilter === 'staff' && u.role === 'orang_tua') return false;
                  const q = userSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (u.nama || '').toLowerCase().includes(q) ||
                    (u.username || '').toLowerCase().includes(q) ||
                    (u.email || '').toLowerCase().includes(q) ||
                    (u.jabatan || '').toLowerCase().includes(q)
                  );
                })
                .map((u) => {
                  const isNonAktif = u.status === 'nonaktif';
                  return (
                  <div
                    key={u.id}
                    className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      isNonAktif ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            u.role === 'superadmin'
                              ? 'emerald'
                              : u.role === 'kepala_sekolah'
                                ? 'sky'
                                : u.role === 'guru_mapel'
                                  ? 'violet'
                                  : 'amber'
                          }
                        >
                          {u.jabatan}
                        </Badge>
                        {u.role !== 'superadmin' && (
                          <Badge variant={isNonAktif ? 'rose' : 'emerald'}>
                            {isNonAktif ? 'Nonaktif' : 'Aktif'}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-800 truncate pt-0.5">{u.nama}</p>
                      {u.role !== 'superadmin' && (
                        <p className="text-[11px] text-slate-500 truncate">
                          @{u.username || '-'} {u.email ? `• ${u.email}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {u.role !== 'superadmin' && (
                        <>
                          <Button
                            size="xs"
                            variant="outline"
                            icon={isNonAktif ? UserCheck : UserX}
                            onClick={() =>
                              toggleUserStatus(u.id, isNonAktif ? 'aktif' : 'nonaktif')
                            }
                            title={isNonAktif ? 'Aktifkan akun guru/pengguna' : 'Nonaktifkan akun guru/pengguna'}
                          >
                            {isNonAktif ? 'Aktifkan' : 'Nonaktif'}
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            icon={KeyRound}
                            onClick={() => {
                              setResetPwUser(u);
                              setResetPwValue('');
                              setShowResetPw(false);
                            }}
                            title="Reset Password Manual"
                          >
                            PW
                          </Button>
                          {!isNonAktif && (
                            <Button size="xs" variant="soft" onClick={() => handleBypassUser(u)}>
                              Bypass
                            </Button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteUser(u.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );})}
            </div>
          )}
        </CardContent>
      </Card>

      {userFilter !== 'orang_tua' && (
      <>
      {/* Pemetaan Wali Kelas per Rombel */}
      <Card>
        <CardHeader>
          <CardTitle
            icon={Users}
            subtitle="Tentukan Wali Kelas aktif untuk setiap rombel yang telah terbentuk"
          >
            Pemetaan Penugasan Wali Kelas per Rombel
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.classes.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              Belum ada kelas. Import atau tambahkan data siswa di Langkah 1 terlebih dahulu.
            </p>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {data.classes.map((cls) => {
              const assignedWali = data.users.find((u) => u.id === cls.waliKelasId);
              const studentCount = data.students.filter((s) => s.classId === cls.id).length;
              return (
                <div
                  key={cls.id}
                  className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-800">{cls.nama}</h4>
                      <p className="text-[11px] text-slate-500">
                        Fase {cls.fase} • {studentCount} Siswa
                      </p>
                    </div>
                    {assignedWali && assignedWali.status !== 'nonaktif' && (
                      <Button
                        size="xs"
                        variant="soft"
                        icon={Eye}
                        onClick={() => handleBypassUser(assignedWali)}
                      >
                        Bypass
                      </Button>
                    )}
                  </div>
                  <select
                    value={cls.waliKelasId || ''}
                    onChange={(e) => assignWaliKelas(cls.id, e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl"
                  >
                    <option value="">-- Pilih Wali Kelas --</option>
                    {waliUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nama}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
          )}
        </CardContent>
      </Card>

      {/* Pemetaan Guru Mapel */}
      <Card>
        <CardHeader>
          <CardTitle
            icon={BookOpen}
            subtitle="Tentukan Guru Mapel aktif pengampu mata pelajaran beserta kelas yang diampu"
          >
            Pemetaan Penugasan Guru Mata Pelajaran
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.masterSubjects.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              Belum ada mata pelajaran. Buat kelompok mapel per kelas di Langkah 2 terlebih dahulu.
            </p>
          ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4">Pengampu (Guru Mapel / Wali Kelas)</th>
                  <th className="py-3 px-4">Kelas yang Diampu</th>
                  <th className="py-3 px-4 text-right">Bypass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {data.masterSubjects.map((subj) => {
                  const guru = data.users.find((u) => u.id === subj.guruMapelId);
                  return (
                    <tr key={subj.kode} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">{subj.nama}</div>
                        <span className="text-[11px] text-slate-400">Kode: {subj.kode}</span>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={subj.guruMapelId || ''}
                          onChange={(e) =>
                            assignGuruMapel(subj.kode, e.target.value, subj.assignedClasses)
                          }
                          className="w-full min-w-[200px] px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-xl"
                        >
                          <option value="">Diampu oleh Wali Kelas masing-masing</option>
                          {guruMapelUsers.map((gm) => (
                            <option key={gm.id} value={gm.id}>
                              {gm.nama} (Guru Mapel)
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        {subj.guruMapelId ? (
                          <div className="flex flex-wrap gap-1.5">
                            {data.classes.map((cls) => {
                              const checked = (subj.assignedClasses || []).includes(cls.id);
                              return (
                                <button
                                  key={cls.id}
                                  type="button"
                                  onClick={() => toggleGuruMapelClass(subj, cls.id)}
                                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                    checked
                                      ? 'bg-primary-50 text-primary-700 border-primary-300'
                                      : 'bg-white text-slate-400 border-slate-200'
                                  }`}
                                >
                                  {cls.nama.replace('Kelas ', '')}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            Mengikuti Wali Kelas di semua rombel
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {guru && guru.status !== 'nonaktif' && (
                          <Button
                            size="xs"
                            variant="soft"
                            icon={Eye}
                            onClick={() => handleBypassUser(guru)}
                          >
                            Bypass
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </CardContent>
      </Card>
      </>
      )}
      </div>
      )}

      {/* Pusat Template & Import Excel (khusus tab pusat_template) */}
      {activeSection === 'pusat_template' && <PromotionArchivePanel view="templates" />}

      {/* Kenaikan Jenjang + Konfirmasi Keaktifan (khusus tab periode_kenaikan) */}
      {activeSection === 'periode_kenaikan' && <PromotionArchivePanel view="promotion" />}

      {/* Modal Preview Import Dapodik */}
      <Modal
        open={Boolean(previewImport)}
        onClose={() => setPreviewImport(null)}
        title="Konfirmasi Import Data Siswa Dapodik"
        subtitle={previewImport?.fileName}
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setPreviewImport(null)}>
              Batal
            </Button>
            <Button icon={CheckCircle2} onClick={confirmImport}>
              Impor {previewImport?.students.length} Siswa
            </Button>
          </>
        }
      >
        {previewImport && (
          <div className="space-y-4 text-xs sm:text-sm">
            <p className="text-slate-600">
              Ditemukan <b>{previewImport.students.length} siswa</b> yang terdistribusi ke kelas berikut:
            </p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(previewImport.counts).map(([cls, cnt]) => (
                <Badge key={cls} variant="emerald">
                  {cls}: {cnt} siswa
                </Badge>
              ))}
            </div>
            <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceMode}
                onChange={(e) => setReplaceMode(e.target.checked)}
                className="rounded text-primary-600"
              />
              <span className="text-xs font-semibold text-slate-700">
                Perbarui daftar siswa saat ini (nilai siswa yang NISN-nya cocok tetap dipertahankan)
              </span>
            </label>
          </div>
        )}
      </Modal>

      {/* Modal Tambah Akun Guru */}
      <Modal
        open={userModal}
        onClose={() => setUserModal(false)}
        title="Tambah Akun Guru / Pimpinan"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setUserModal(false)}>
              Batal
            </Button>
            <Button type="submit" form="add-user-form">
              Simpan Akun
            </Button>
          </>
        }
      >
        <form id="add-user-form" onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Lengkap & Gelar *</label>
            <input
              type="text"
              required
              value={newUser.nama}
              onChange={(e) => setNewUser((u) => ({ ...u, nama: e.target.value }))}
              placeholder="Contoh: Siti Aminah, S.Pd."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Peran</label>
            <select
              value={newUser.role}
              onChange={(e) => setNewUser((u) => ({ ...u, role: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="wali_kelas">Wali Kelas</option>
              <option value="guru_mapel">Guru Mapel</option>
              <option value="kepala_sekolah">Kepala Sekolah</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Username Login *</label>
              <input
                type="text"
                required
                value={newUser.username}
                onChange={(e) => setNewUser((u) => ({ ...u, username: e.target.value }))}
                placeholder="Contoh: siti.aminah"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email (Untuk Lupa PW)</label>
              <input
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
                placeholder="nama@sekolah.sch.id"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Password Awal *</label>
            <div className="relative">
              <input
                type={showCreatePw ? 'text' : 'password'}
                required
                value={newUser.password}
                onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))}
                placeholder="Minimal 4 karakter..."
                className="w-full pl-3.5 pr-10 py-2 text-sm border border-slate-200 rounded-xl"
              />
              <button
                type="button"
                onClick={() => setShowCreatePw((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
              >
                {showCreatePw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          {newUser.role === 'wali_kelas' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Ditugaskan ke Kelas</label>
              <select
                value={newUser.classId}
                onChange={(e) => setNewUser((u) => ({ ...u, classId: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>
          )}
          {newUser.role === 'guru_mapel' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mengampu 1 Mata Pelajaran</label>
              <select
                value={newUser.subjectKode}
                onChange={(e) => setNewUser((u) => ({ ...u, subjectKode: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {data.masterSubjects.map((m) => (
                  <option key={m.kode} value={m.kode}>
                    {m.nama} ({m.kode})
                  </option>
                ))}
              </select>
            </div>
          )}
        </form>
      </Modal>

      {/* Modal Reset Password Manual (Superadmin) */}
      <Modal
        open={Boolean(resetPwUser)}
        onClose={() => setResetPwUser(null)}
        title={`Reset Password — ${resetPwUser?.nama || ''}`}
        subtitle={`Username: @${resetPwUser?.username || '-'} • ${resetPwUser?.jabatan || ''}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setResetPwUser(null)}>
              Batal
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (resetUserPasswordManual(resetPwUser.id, resetPwValue)) {
                  setResetPwUser(null);
                }
              }}
            >
              Simpan Password Baru
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-xs font-bold text-navy-800">Password Baru (min. 4 karakter)</label>
          <div className="relative">
            <input
              type={showResetPw ? 'text' : 'password'}
              autoFocus
              value={resetPwValue}
              onChange={(e) => setResetPwValue(e.target.value)}
              placeholder="Masukkan password baru..."
              className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-200 rounded-xl"
            />
            <button
              type="button"
              onClick={() => setShowResetPw((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
            >
              {showResetPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </Modal>
      {/* Modal Buat / Edit Akun Orang Tua */}
      <Modal
        open={Boolean(parentAccModal)}
        onClose={() => setParentAccModal(null)}
        title={`Akun Orang Tua — ${parentAccModal?.student?.nama || ''}`}
        subtitle={`Kelas: ${parentAccModal?.student?.classId || '-'} • NIS: ${parentAccModal?.student?.nis || '-'}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setParentAccModal(null)}>
              Batal
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!parentAccModal) return;
                if (
                  upsertParentAccountForStudent(parentAccModal.student, {
                    username: parentAccModal.username,
                    email: parentAccModal.email,
                    password: parentAccModal.password,
                  })
                ) {
                  setParentAccModal(null);
                }
              }}
            >
              Simpan Akun Orang Tua
            </Button>
          </>
        }
      >
        {parentAccModal && (
          <div className="space-y-3 text-xs sm:text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Username Login *</label>
              <input
                type="text"
                value={parentAccModal.username}
                onChange={(e) =>
                  setParentAccModal((m) => ({ ...m, username: e.target.value }))
                }
                placeholder="Mis. ortu.72026327"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Email (Opsional Lupa Password)</label>
              <input
                type="email"
                value={parentAccModal.email}
                onChange={(e) =>
                  setParentAccModal((m) => ({ ...m, email: e.target.value }))
                }
                placeholder="ortu@email.com"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showParentPw ? 'text' : 'password'}
                  value={parentAccModal.password}
                  onChange={(e) =>
                    setParentAccModal((m) => ({ ...m, password: e.target.value }))
                  }
                  placeholder="Minimal 4 karakter..."
                  className="w-full pl-3.5 pr-10 py-2 border border-slate-200 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setShowParentPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
                >
                  {showParentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  );
}
