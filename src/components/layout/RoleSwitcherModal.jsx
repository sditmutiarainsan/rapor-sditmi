import React, { useState } from 'react';
import { ShieldCheck, Eye, Users, BookOpen, UserCheck, LogIn } from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { SearchInput } from '../ui/FormControls';

export function RoleSwitcherModal({ open, onClose }) {
  const {
    data,
    baseUser,
    isSuperadminBase,
    switchBaseRole,
    startBypass,
    exitBypass,
  } = useRapor();

  const [selectedParentClass, setSelectedParentClass] = useState(data.classes[0]?.id || 'Kelas 1A');
  const [parentQuery, setParentQuery] = useState('');

  const superadmins = data.users.filter((u) => u.role === 'superadmin');
  const kepseks = data.users.filter((u) => u.role === 'kepala_sekolah');
  const waliList = data.users.filter((u) => u.role === 'wali_kelas');
  const guruMapelList = data.users.filter((u) => u.role === 'guru_mapel');

  const filteredStudents = data.students.filter((s) => {
    const matchClass = s.classId === selectedParentClass;
    const q = parentQuery.trim().toLowerCase();
    const matchQ = !q || s.nama.toLowerCase().includes(q) || s.nisn.includes(q);
    return matchClass && matchQ;
  });

  const handleSelectUser = (user, asBypass = false) => {
    if (asBypass && isSuperadminBase && user.role !== 'superadmin') {
      startBypass(user);
    } else {
      switchBaseRole(user);
    }
    onClose();
  };

  const handleSelectParent = (student, asBypass = false) => {
    const parentUser = {
      id: `ortu-${student.id}`,
      nama: `Orang Tua ${student.nama}`,
      role: 'orang_tua',
      studentId: student.id,
      jabatan: `Wali Murid ${student.classId}`,
    };
    if (asBypass && isSuperadminBase) {
      startBypass(parentUser, student.id);
    } else {
      switchBaseRole(parentUser);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pilih Peran / Bypass Superadmin"
      subtitle="Uji setiap hak akses peran (Superadmin, Kepala Sekolah, Wali Kelas, Guru Mapel, Orang Tua) atau bypass langsung sebagai Superadmin."
      maxWidth="max-w-4xl"
      footer={
        <div className="flex items-center justify-between w-full">
          {baseUser?.role !== 'superadmin' ? (
            <Button
              size="sm"
              variant="soft"
              icon={ShieldCheck}
              onClick={() => {
                switchBaseRole(superadmins[0]);
                onClose();
              }}
            >
              Masuk sebagai Superadmin
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                exitBypass();
                onClose();
              }}
            >
              Reset ke Superadmin Utama
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Superadmin & Kepala Sekolah */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {superadmins.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => handleSelectUser(u, false)}
              className="p-3.5 rounded-2xl border border-primary-200 bg-primary-50/60 hover:bg-primary-100/70 text-left transition-all flex items-center justify-between gap-3"
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700">
                  Super Admin
                </span>
                <p className="text-sm font-extrabold text-slate-800">{u.nama}</p>
                <p className="text-xs text-slate-500">Akses penuh, import Dapodik, pemetaan & bypass</p>
              </div>
              <ShieldCheck className="w-5 h-5 text-primary-600 shrink-0" />
            </button>
          ))}

          {kepseks.map((u) => (
            <div
              key={u.id}
              className="p-3.5 rounded-2xl border border-sky-200 bg-sky-50/50 flex items-center justify-between gap-3"
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                  Kepala Sekolah
                </span>
                <p className="text-sm font-extrabold text-slate-800">{u.nama}</p>
                <p className="text-xs text-slate-500">Monitoring pengisian rapor semua kelas</p>
              </div>
              <div className="flex flex-col gap-1.5 shrink-0">
                {isSuperadminBase && (
                  <Button size="xs" variant="soft" icon={Eye} onClick={() => handleSelectUser(u, true)}>
                    Bypass
                  </Button>
                )}
                <Button size="xs" variant="outline" icon={LogIn} onClick={() => handleSelectUser(u, false)}>
                  Masuk
                </Button>
              </div>
            </div>
          ))}
        </div>

        {/* Wali Kelas */}
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary-600" /> Wali Kelas (Guru Kelas)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {waliList.map((u) => (
              <div
                key={u.id}
                className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                    {u.classId || 'Belum ada kelas'}
                  </span>
                  <p className="text-xs font-bold text-slate-800 truncate mt-1">{u.nama}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  {isSuperadminBase && (
                    <Button size="xs" variant="soft" onClick={() => handleSelectUser(u, true)}>
                      Bypass
                    </Button>
                  )}
                  <Button size="xs" variant="outline" onClick={() => handleSelectUser(u, false)}>
                    Masuk
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Guru Mapel */}
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-violet-600" /> Guru Mata Pelajaran (1 Bobot Lintas Kelas)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {guruMapelList.map((u) => (
              <div
                key={u.id}
                className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded">
                    Mapel {u.subjectKode} • {(u.assignedClasses || []).length} Kelas
                  </span>
                  <p className="text-xs font-bold text-slate-800 truncate mt-1">{u.nama}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  {isSuperadminBase && (
                    <Button size="xs" variant="soft" onClick={() => handleSelectUser(u, true)}>
                      Bypass
                    </Button>
                  )}
                  <Button size="xs" variant="outline" onClick={() => handleSelectUser(u, false)}>
                    Masuk
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Orang Tua Siswa */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-amber-600" /> Portal Orang Tua Siswa (Hanya Profil & Rapor)
          </h4>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={selectedParentClass}
              onChange={(e) => setSelectedParentClass(e.target.value)}
              className="px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white sm:w-44"
            >
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
            <SearchInput
              value={parentQuery}
              onChange={setParentQuery}
              placeholder="Cari nama siswa atau NISN untuk bypass orang tua..."
              className="flex-1"
            />
          </div>
          <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
            {filteredStudents.map((st) => (
              <div
                key={st.id}
                className="p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{st.nama}</p>
                  <p className="text-[11px] text-slate-500">
                    NISN {st.nisn} • Ayah: {st.ayah?.nama || '-'}
                  </p>
                </div>
                <Button
                  size="xs"
                  variant="soft"
                  onClick={() => handleSelectParent(st, isSuperadminBase)}
                >
                  {isSuperadminBase ? 'Bypass Ortu' : 'Masuk Ortu'}
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
