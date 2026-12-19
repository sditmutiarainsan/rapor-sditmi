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
  CheckCircle2,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageTransition } from '../components/ui/PageTransition';
import { PromotionArchivePanel } from '../components/rapor/PromotionArchivePanel';
import { GovernanceLocksPanel } from '../components/rapor/GovernanceLocksPanel';
import { parseDapodikExcelFile } from '../utils/dapodikImporter';

export function SuperadminMappingPage({ onNavigate }) {
  const {
    data,
    updateSchool,
    updateAcademicPeriod,
    importDapodikStudents,
    addUser,
    updateUser,
    deleteUser,
    assignWaliKelas,
    assignGuruMapel,
    startBypass,
    addToast,
  } = useRapor();

  const fileRef = useRef(null);
  const [previewImport, setPreviewImport] = useState(null);
  const [replaceMode, setReplaceMode] = useState(true);
  const [newYear, setNewYear] = useState('');
  const [userModal, setUserModal] = useState(false);
  const [newUser, setNewUser] = useState({
    nama: '',
    role: 'wali_kelas',
    classId: data.classes[0]?.id || 'Kelas 1A',
    subjectKode: data.masterSubjects[0]?.kode || 'PAI',
  });

  const waliUsers = data.users.filter((u) => u.role === 'wali_kelas');
  const guruMapelUsers = data.users.filter((u) => u.role === 'guru_mapel');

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
    const payload =
      newUser.role === 'wali_kelas'
        ? {
            nama: newUser.nama.trim(),
            role: 'wali_kelas',
            classId: newUser.classId,
            jabatan: `Wali ${newUser.classId}`,
          }
        : newUser.role === 'guru_mapel'
          ? {
              nama: newUser.nama.trim(),
              role: 'guru_mapel',
              subjectKode: newUser.subjectKode,
              assignedClasses: data.classes.map((c) => c.id),
              jabatan: `Guru Mapel ${newUser.subjectKode}`,
            }
          : {
              nama: newUser.nama.trim(),
              role: newUser.role,
              jabatan: newUser.role === 'kepala_sekolah' ? 'Kepala Sekolah' : 'Super Admin',
            };

    const created = addUser(payload);
    if (newUser.role === 'wali_kelas' && newUser.classId) {
      assignWaliKelas(newUser.classId, created.id);
    }
    setNewUser({
      nama: '',
      role: 'wali_kelas',
      classId: data.classes[0]?.id || 'Kelas 1A',
      subjectKode: data.masterSubjects[0]?.kode || 'PAI',
    });
    setUserModal(false);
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
    else onNavigate('dashboard');
  };

  return (
    <PageTransition className="space-y-6">
      {/* Row 1: Penentuan Periode Rapor & Import Excel Dapodik */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Periode Rapor */}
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

        {/* Import Database Siswa Dapodik */}
        <Card>
          <CardHeader>
            <CardTitle
              icon={Upload}
              subtitle="Saat ini sudah terisi 179 siswa dari file Dapodik di 9 Rombel"
            >
              Import Database Siswa Dapodik (.xlsx)
            </CardTitle>
            <Badge variant="sky">{data.students.length} Siswa</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-2xl border border-dashed border-primary-300 bg-primary-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs sm:text-sm font-bold text-slate-800">
                  Unggah File Excel Dapodik (Daftar Peserta Didik)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Mendukung `.xlsx`, `.xls`, `.csv`. Siswa otomatis dikelompokkan berdasarkan kolom{' '}
                  <b>Rombel Saat Ini</b>.
                </p>
              </div>
              <Button size="sm" icon={Upload} onClick={() => fileRef.current?.click()}>
                Pilih Excel
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Summary chips per class */}
            <div className="flex flex-wrap gap-2">
              {data.classes.map((cls) => {
                const cnt = data.students.filter((s) => s.classId === cls.id).length;
                return (
                  <span
                    key={cls.id}
                    className="px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200/70 text-xs font-semibold text-slate-700"
                  >
                    {cls.nama}: <b className="text-primary-700">{cnt}</b>
                  </span>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pemetaan Wali Kelas per Rombel */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle
            icon={Users}
            subtitle="Tentukan Wali Kelas untuk setiap rombel dan lakukan Bypass Masuk jika perlu"
          >
            Pemetaan Wali Kelas per Rombel
          </CardTitle>
          <Button size="sm" icon={UserPlus} onClick={() => setUserModal(true)}>
            Tambah Guru / Akun
          </Button>
        </CardHeader>
        <CardContent>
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
                    {assignedWali && (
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
        </CardContent>
      </Card>

      {/* Pemetaan Guru Mapel */}
      <Card>
        <CardHeader>
          <CardTitle
            icon={BookOpen}
            subtitle="Tentukan mata pelajaran yang diampu Guru Mapel (1 bobot untuk semua kelas) vs Wali Kelas"
          >
            Pemetaan Guru Mata Pelajaran & Kelas Ajar
          </CardTitle>
        </CardHeader>
        <CardContent>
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
                        {guru && (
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
        </CardContent>
      </Card>

      {/* Daftar Seluruh Akun Guru & Pimpinan */}
      <Card>
        <CardHeader>
          <CardTitle icon={ShieldCheck} subtitle="Daftar akun yang dapat diakses atau di-bypass oleh Superadmin">
            Manajemen Akun Pengguna
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.users.map((u) => (
              <div
                key={u.id}
                className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 bg-white"
              >
                <div className="min-w-0">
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
                  <p className="text-xs font-bold text-slate-800 truncate mt-1">{u.nama}</p>
                  {u.role !== 'superadmin' && (
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-slate-500">PIN:</span>
                      <input
                        type="text"
                        value={u.accessPin || ''}
                        onChange={(e) => updateUser(u.id, { accessPin: e.target.value })}
                        placeholder={data.governanceLocks?.defaultTeacherPin || '123456'}
                        className="w-20 px-1.5 py-0.5 text-[11px] font-mono border border-slate-200 rounded bg-slate-50"
                      />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {u.role !== 'superadmin' && (
                    <>
                      <Button size="xs" variant="soft" onClick={() => handleBypassUser(u)}>
                        Bypass
                      </Button>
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
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Kontrol Kunci Massal Bobot & Poin Anabut (Akses Guru) */}
      <GovernanceLocksPanel />

      {/* Pusat Template & Kenaikan Jenjang + Konfirmasi Keaktifan + Siswa Pindahan */}
      <PromotionArchivePanel />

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
    </PageTransition>
  );
}
