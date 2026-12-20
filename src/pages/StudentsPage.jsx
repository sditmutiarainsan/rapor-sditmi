import React, { useState } from 'react';
import { UserPlus, Edit3, Trash2, FileCheck2, Users, Eye, EyeOff, Download, Upload, UserCheck, UserX, KeyRound } from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { SearchInput, SelectField } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import { PredikatBadge, Badge } from '../components/ui/Badge';
import { PageTransition, EmptyState } from '../components/ui/PageTransition';
import { formatScore } from '../utils/raporCalculations';
import { exportSiswaTemplateXlsx } from '../utils/raporTemplatesHelper';
import { parseDapodikExcelFile } from '../utils/dapodikImporter';

const EMPTY_FORM = {
  nama: '',
  classId: '',
  nisn: '',
  nis: '',
  jk: 'L',
  tempatLahir: '',
  tanggalLahir: '',
  alamat: '',
  hp: '',
  ayahNama: '',
  ibuNama: '',
};

export function StudentsPage({ onNavigate }) {
  const {
    data,
    activeClassId,
    leger,
    activeSubPeriode,
    isSuperadminBase,
    startBypass,
    addStudent,
    updateStudent,
    deleteStudent,
    toggleStudentStatus,
    upsertParentAccountForStudent,
    importDapodikStudents,
    setSelectedStudentId,
    addToast,
  } = useRapor();

  const importSiswaRef = React.useRef(null);

  const [query, setQuery] = useState('');
  const [filterJK, setFilterJK] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL'); // 'ALL' | 'aktif' | 'nonaktif'
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [statusModal, setStatusModal] = useState(null); // { student, status, reason, note }
  const [parentAccModal, setParentAccModal] = useState(null); // { student, username, email, password }
  const [showParentPw, setShowParentPw] = useState(false);

  const isSTS = activeSubPeriode === 'STS';

  const legerMap = new Map(leger.rows.map((r) => [r.student.id, r]));
  const classAllStudents = data.students
    .filter((s) => s.classId === activeClassId)
    .sort((a, b) => a.no - b.no);

  const filteredRows = classAllStudents
    .filter((student) => {
      const q = query.trim().toLowerCase();
      const matchText =
        !q ||
        student.nama.toLowerCase().includes(q) ||
        (student.nis || '').toLowerCase().includes(q) ||
        (student.nisn || '').toLowerCase().includes(q);
      const matchJK = filterJK === 'ALL' || (student.jk || '-') === filterJK;
      const isNonAktif = student.status === 'nonaktif';
      const matchStatus =
        filterStatus === 'ALL' ||
        (filterStatus === 'aktif' && !isNonAktif) ||
        (filterStatus === 'nonaktif' && isNonAktif);
      return matchText && matchJK && matchStatus;
    })
    .map((student) => {
      const lr = legerMap.get(student.id);
      return (
        lr || {
          student,
          avgSTS: 0,
          avgSAS: 0,
          predikatSTS: { huruf: '-' },
          predikatSAS: { huruf: '-' },
          rankSTS: '-',
          rankSAS: '-',
        }
      );
    });

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, classId: activeClassId || data.classes[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (student) => {
    setEditingId(student.id);
    setForm({
      nama: student.nama || '',
      classId: student.classId || activeClassId || data.classes[0]?.id || '',
      nisn: student.nisn || '',
      nis: student.nis || '',
      jk: student.jk || '',
      tempatLahir: student.tempatLahir || '',
      tanggalLahir: student.tanggalLahir || '',
      alamat: student.alamat || '',
      hp: student.hp || '',
      ayahNama: student.ayah?.nama || '',
      ibuNama: student.ibu?.nama || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.nama.trim()) return;
    const cleanClassId = (form.classId || activeClassId || data.classes[0]?.id || '').trim();
    if (!cleanClassId) {
      addToast('Isi nama Kelas / Rombel terlebih dahulu.', 'error');
      return;
    }
    if (editingId) {
      updateStudent(editingId, {
        nama: form.nama,
        classId: cleanClassId,
        nisn: form.nisn,
        nis: form.nis,
        nipd: form.nis,
        jk: form.jk,
        tempatLahir: form.tempatLahir,
        tanggalLahir: form.tanggalLahir,
        alamat: form.alamat,
        hp: form.hp,
        ayah: { nama: form.ayahNama },
        ibu: { nama: form.ibuNama },
      });
    } else {
      addStudent({ ...form, classId: cleanClassId });
    }
    setModalOpen(false);
  };

  const openRapor = (studentId) => {
    setSelectedStudentId(studentId);
    onNavigate('rapor');
  };

  const bypassAsParent = (student) => {
    startBypass(
      {
        id: `ortu-${student.id}`,
        nama: `Orang Tua ${student.nama}`,
        role: 'orang_tua',
        studentId: student.id,
        jabatan: `Wali Murid ${student.classId}`,
      },
      student.id
    );
    onNavigate('orang_tua_portal');
  };

  return (
    <PageTransition className="space-y-5">
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle
            icon={Users}
            subtitle={`Daftar peserta didik ${activeClassId} (${leger.rows.length} siswa)`}
          >
            Data Siswa — {activeClassId}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              onClick={() => {
                exportSiswaTemplateXlsx({
                  students: data.students,
                  classes: data.classes,
                  classId: activeClassId,
                });
                addToast(`Template Data Siswa ${activeClassId} diunduh.`, 'success');
              }}
            >
              Template Siswa (.xlsx)
            </Button>
            <Button
              variant="soft"
              size="sm"
              icon={Upload}
              onClick={() => importSiswaRef.current?.click()}
            >
              Import Siswa (.xlsx)
            </Button>
            <input
              ref={importSiswaRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const parsed = await parseDapodikExcelFile(file);
                  importDapodikStudents(parsed, false);
                } catch (err) {
                  addToast(err.message || 'Gagal membaca file Excel siswa.', 'error');
                }
                e.target.value = '';
              }}
              className="hidden"
            />
            <Button icon={UserPlus} onClick={openAdd} size="sm">
              Tambah Siswa
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Cari nama siswa, NIS/NIPD, atau NISN..."
              className="flex-1"
            />
            <SelectField
              value={filterJK}
              onChange={setFilterJK}
              className="sm:w-44"
              options={[
                { value: 'ALL', label: 'Semua Gender' },
                { value: 'L', label: 'Laki-laki (L)' },
                { value: 'P', label: 'Perempuan (P)' },
              ]}
            />
            <SelectField
              value={filterStatus}
              onChange={setFilterStatus}
              className="sm:w-44"
              options={[
                { value: 'ALL', label: `Semua Status (${classAllStudents.length})` },
                { value: 'aktif', label: 'Siswa Aktif' },
                { value: 'nonaktif', label: 'Tidak Aktif' },
              ]}
            />
          </div>

          {filteredRows.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Tidak ada siswa yang cocok"
              description="Ubah kata kunci pencarian atau tambahkan peserta didik baru."
              action={
                <Button size="sm" icon={UserPlus} onClick={openAdd}>
                  Tambah Siswa
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-3 text-center w-12">No</th>
                    <th className="py-3 px-4">Nama Peserta Didik</th>
                    <th className="py-3 px-3">NIPD / NISN</th>
                    <th className="py-3 px-3 text-center">JK</th>
                    <th className="py-3 px-4">Orang Tua (Ayah / Ibu)</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-center">Rata {activeSubPeriode}</th>
                    <th className="py-3 px-3 text-center">Rank</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredRows.map(({ student, avgSTS, avgSAS, predikatSTS, predikatSAS, rankSTS, rankSAS }) => {
                    const avg = isSTS ? avgSTS : avgSAS;
                    const pred = isSTS ? predikatSTS : predikatSAS;
                    const rank = isSTS ? rankSTS : rankSAS;
                    const isInactive = student.status === 'nonaktif';

                    return (
                      <tr
                        key={student.id}
                        className={`transition-colors ${
                          isInactive ? 'bg-[#FDF0ED]/60 hover:bg-[#FDF0ED]' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3 px-3 text-center font-semibold text-slate-500">
                          {student.no}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800">{student.nama}</div>
                          <div className="text-[11px] text-slate-400">
                            {student.tempatLahir || '-'}, {student.tanggalLahir || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600">
                          <div>{student.nis || '-'}</div>
                          <div className="text-[11px] text-slate-400">{student.nisn || '-'}</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Badge variant={student.jk === 'L' ? 'sky' : student.jk === 'P' ? 'violet' : 'slate'}>
                            {student.jk || '-'}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{student.ayah?.nama || '-'}</div>
                          <div className="text-[11px] text-slate-400">{student.ibu?.nama || '-'}</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          {isInactive ? (
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <Badge variant="rose">Tidak Aktif</Badge>
                              <span className="text-[10px] font-semibold text-[#A8382B]">
                                {student.statusReason || 'Lainnya'}
                                {student.statusNote ? ` • ${student.statusNote}` : ''}
                              </span>
                            </div>
                          ) : (
                            <Badge variant="emerald">Aktif</Badge>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-bold text-slate-700">
                              {avg > 0 ? formatScore(avg, 1) : '-'}
                            </span>
                            <PredikatBadge huruf={pred.huruf} />
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-primary-700">
                          {rank !== '-' ? `#${rank}` : '-'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="xs"
                              variant={isInactive ? 'soft' : 'outline'}
                              icon={isInactive ? UserCheck : UserX}
                              onClick={() =>
                                setStatusModal({
                                  student,
                                  status: isInactive ? 'nonaktif' : 'aktif',
                                  reason: student.statusReason || 'Pindah Sekolah',
                                  note: student.statusNote || '',
                                })
                              }
                              title="Ubah status aktif / tidak aktif siswa"
                            >
                              Status
                            </Button>
                            {isSuperadminBase && !isInactive && (
                              <Button
                                size="xs"
                                variant="outline"
                                icon={Eye}
                                onClick={() => bypassAsParent(student)}
                                title="Bypass sebagai Orang Tua siswa ini"
                              >
                                Ortu
                              </Button>
                            )}
                            <Button
                              size="xs"
                              variant="outline"
                              icon={KeyRound}
                              onClick={() => {
                                const ex = data.users.find(
                                  (u) => u.role === 'orang_tua' && u.studentId === student.id
                                );
                                setShowParentPw(false);
                                setParentAccModal({
                                  student,
                                  username: ex?.username || (student.nis ? `ortu.${student.nis}` : ''),
                                  email: ex?.email || '',
                                  password: ex?.password || '',
                                });
                              }}
                              title="Atur akun & reset password Orang Tua secara manual"
                            >
                              Akun
                            </Button>
                            <Button
                              size="xs"
                              variant="soft"
                              icon={FileCheck2}
                              onClick={() => openRapor(student.id)}
                            >
                              Rapor
                            </Button>
                            <button
                              type="button"
                              onClick={() => openEdit(student)}
                              className="p-1.5 rounded-xl text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(student)}
                              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Data Siswa' : `Tambah Siswa ke ${activeClassId}`}
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="student-form">
              Simpan
            </Button>
          </>
        }
      >
        <form id="student-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Kelas / Rombel *</label>
              <input
                type="text"
                required
                list="existing-classes-list"
                value={form.classId}
                onChange={(e) => setForm((f) => ({ ...f, classId: e.target.value }))}
                placeholder="Mis. Kelas 1A"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
              />
              <datalist id="existing-classes-list">
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id} />
                ))}
              </datalist>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">NIS / NIPD</label>
              <input
                type="text"
                value={form.nis}
                onChange={(e) => setForm((f) => ({ ...f, nis: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">NISN</label>
              <input
                type="text"
                value={form.nisn}
                onChange={(e) => setForm((f) => ({ ...f, nisn: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <SelectField
              label="JK"
              value={form.jk}
              onChange={(val) => setForm((f) => ({ ...f, jk: val }))}
              options={[
                { value: 'L', label: 'L' },
                { value: 'P', label: 'P' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tempat Lahir</label>
              <input
                type="text"
                value={form.tempatLahir}
                onChange={(e) => setForm((f) => ({ ...f, tempatLahir: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Lahir</label>
              <input
                type="text"
                value={form.tanggalLahir}
                onChange={(e) => setForm((f) => ({ ...f, tanggalLahir: e.target.value }))}
                placeholder="YYYY-MM-DD"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Ayah</label>
              <input
                type="text"
                value={form.ayahNama}
                onChange={(e) => setForm((f) => ({ ...f, ayahNama: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Ibu</label>
              <input
                type="text"
                value={form.ibuNama}
                onChange={(e) => setForm((f) => ({ ...f, ibuNama: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat</label>
            <input
              type="text"
              value={form.alamat}
              onChange={(e) => setForm((f) => ({ ...f, alamat: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Hapus Data Siswa?"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                deleteStudent(confirmDelete.id);
                setConfirmDelete(null);
              }}
            >
              Ya, Hapus
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Apakah Anda yakin ingin menghapus <b>{confirmDelete?.nama}</b> dari {activeClassId}?
        </p>
      </Modal>

      {/* Modal Status Keaktifan Siswa (Aktif vs Tidak Aktif + Pindah Sekolah / Lainnya) */}
      <Modal
        open={Boolean(statusModal)}
        onClose={() => setStatusModal(null)}
        title="Status Keaktifan Siswa"
        subtitle={statusModal?.student?.nama}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setStatusModal(null)}>
              Batal
            </Button>
            <Button
              variant={statusModal?.status === 'nonaktif' ? 'danger' : 'primary'}
              onClick={() => {
                if (!statusModal) return;
                toggleStudentStatus(
                  statusModal.student.id,
                  statusModal.status,
                  statusModal.reason,
                  statusModal.note
                );
                setStatusModal(null);
              }}
            >
              Simpan Status
            </Button>
          </>
        }
      >
        {statusModal && (
          <div className="space-y-4 text-xs sm:text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                Pilih Status Peserta Didik
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStatusModal((m) => ({ ...m, status: 'aktif' }))}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                    statusModal.status === 'aktif'
                      ? 'bg-pastel-mint border-primary-500 text-forest-800 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <UserCheck className="w-4 h-4" /> Aktif
                </button>
                <button
                  type="button"
                  onClick={() => setStatusModal((m) => ({ ...m, status: 'nonaktif' }))}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                    statusModal.status === 'nonaktif'
                      ? 'bg-[#FDF0ED] border-[#E4A599] text-[#A8382B] shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <UserX className="w-4 h-4" /> Tidak Aktif
                </button>
              </div>
            </div>

            {statusModal.status === 'nonaktif' && (
              <div className="p-3.5 rounded-2xl bg-[#FDF0ED] border border-[#F4CFC7] space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#A8382B] mb-1.5">
                    Alasan Tidak Aktif
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Pindah Sekolah', 'Lainnya'].map((alasan) => (
                      <button
                        key={alasan}
                        type="button"
                        onClick={() => setStatusModal((m) => ({ ...m, reason: alasan }))}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                          statusModal.reason === alasan
                            ? 'bg-[#A8382B] text-white border-[#A8382B]'
                            : 'bg-white text-slate-700 border-[#F4CFC7]'
                        }`}
                      >
                        {alasan}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Keterangan Tambahan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={statusModal.note}
                    onChange={(e) => setStatusModal((m) => ({ ...m, note: e.target.value }))}
                    placeholder={
                      statusModal.reason === 'Pindah Sekolah'
                        ? 'Contoh: Pindah ke SDIT Al-Hikmah'
                        : 'Contoh: Lulus / Mengundurkan diri'
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Akun & Reset Password Orang Tua (Akses Wali Kelas & Admin) */}
      <Modal
        open={Boolean(parentAccModal)}
        onClose={() => setParentAccModal(null)}
        title={`Akun Orang Tua — ${parentAccModal?.student?.nama || ''}`}
        subtitle={`NIS ${parentAccModal?.student?.nis || '-'} • Atur username, email lupa password, & reset password manual`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setParentAccModal(null)}>
              Batal
            </Button>
            <Button
              variant="primary"
              onClick={() => {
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
              Simpan Akun &amp; Password
            </Button>
          </>
        }
      >
        {parentAccModal && (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Username Login</label>
              <input
                type="text"
                value={parentAccModal.username}
                onChange={(e) => setParentAccModal((m) => ({ ...m, username: e.target.value }))}
                placeholder="Contoh: ortu.72026327"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Email Orang Tua (Untuk Forgot Password)
              </label>
              <input
                type="email"
                value={parentAccModal.email}
                onChange={(e) => setParentAccModal((m) => ({ ...m, email: e.target.value }))}
                placeholder="email.ortu@gmail.com"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Password Baru (Reset Manual oleh Wali Kelas / Admin)
              </label>
              <div className="relative">
                <input
                  type={showParentPw ? 'text' : 'password'}
                  value={parentAccModal.password}
                  onChange={(e) => setParentAccModal((m) => ({ ...m, password: e.target.value }))}
                  placeholder="Isi password baru..."
                  className="w-full pl-3 pr-10 py-2 text-sm border border-slate-200 rounded-xl"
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
