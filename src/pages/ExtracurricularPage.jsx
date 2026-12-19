import React, { useState, useEffect, useRef } from 'react';
import { Trophy, Plus, Trash2, Users, Download, Upload } from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/FormControls';
import { PredikatBadge, Badge } from '../components/ui/Badge';
import { PageTransition } from '../components/ui/PageTransition';
import { calcEkskulEntry, formatScore } from '../utils/raporCalculations';
import { exportEkskulTemplateXlsx, importEkskulXlsx } from '../utils/raporTemplatesHelper';

const NILAI_KEYS = [
  { key: 'pemahaman', label: 'Pemahaman' },
  { key: 'ujiPengetahuan', label: 'Uji Pengetahuan' },
  { key: 'praktik', label: 'Praktik' },
  { key: 'ujiKeterampilan', label: 'Uji Terampil' },
  { key: 'disiplin', label: 'Disiplin' },
  { key: 'tanggungJawab', label: 'Tanggung Jawab' },
  { key: 'mandiri', label: 'Mandiri' },
];

export function ExtracurricularPage() {
  const {
    data,
    activeClassId,
    setActiveClassId,
    activeSubPeriode,
    setActiveSubPeriode,
    currentPeriodStore,
    updateEkskul,
    bulkImportEkskul,
    addEkskulItem,
    updateEkskulMeta,
    deleteEkskulItem,
    addToast,
  } = useRapor();

  const [selectedEkskul, setSelectedEkskul] = useState(data.ekskulList[0]?.id || 'futsal');
  const [classFilter, setClassFilter] = useState(activeClassId); // classId | 'ALL'
  const [onlyActive, setOnlyActive] = useState(false);
  const [query, setQuery] = useState('');
  const [addModal, setAddModal] = useState(false);
  const [newNama, setNewNama] = useState('');
  const [pembinaInput, setPembinaInput] = useState('');
  const importRef = useRef(null);

  useEffect(() => {
    if (classFilter !== 'ALL') setClassFilter(activeClassId);
  }, [activeClassId]);

  useEffect(() => {
    if (!data.ekskulList.some((e) => e.id === selectedEkskul) && data.ekskulList[0]) {
      setSelectedEkskul(data.ekskulList[0].id);
    }
  }, [data.ekskulList, selectedEkskul]);

  const currentEk = data.ekskulList.find((e) => e.id === selectedEkskul) || data.ekskulList[0];

  const teacherOptions = data.users.filter(
    (u) => u.role === 'wali_kelas' || u.role === 'guru_mapel' || u.role === 'superadmin'
  );

  const filteredStudents = data.students.filter((st) => {
    const matchCls = classFilter === 'ALL' || st.classId === classFilter;
    const q = query.trim().toLowerCase();
    const matchQ = !q || st.nama.toLowerCase().includes(q);
    if (!matchCls || !matchQ) return false;
    if (onlyActive && currentEk) {
      const raw = currentPeriodStore.ekskulData?.[st.id]?.[activeSubPeriode]?.[currentEk.id];
      return Boolean(raw?.aktif);
    }
    return true;
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newNama.trim()) return;
    const pembinas = pembinaInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    addEkskulItem(newNama, pembinas);
    setNewNama('');
    setPembinaInput('');
    setAddModal(false);
  };

  const togglePembina = (teacherName) => {
    const cur = currentEk.pembinaNames || [];
    const next = cur.includes(teacherName)
      ? cur.filter((n) => n !== teacherName)
      : [...cur, teacherName];
    updateEkskulMeta(currentEk.id, { pembinaNames: next });
  };

  return (
    <PageTransition className="space-y-5">
      {!currentEk ? (
        <Card className="p-8 text-center space-y-3">
          <Trophy className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-extrabold text-navy-800">Belum Ada Ekstrakurikuler</h3>
          <p className="text-xs sm:text-sm text-slate-500">
            Tambahkan kegiatan ekstrakurikuler terlebih dahulu agar pembina dan nilai siswa dapat diatur.
          </p>
          <div className="pt-1">
            <Button size="sm" icon={Plus} onClick={() => setAddModal(true)}>
              Tambah Ekstrakurikuler
            </Button>
          </div>
        </Card>
      ) : (
        <>
      <Card className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {data.ekskulList.map((ek) => {
              const active = ek.id === currentEk.id;
              return (
                <button
                  key={ek.id}
                  type="button"
                  onClick={() => setSelectedEkskul(ek.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                    active
                      ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200/70 hover:bg-slate-100'
                  }`}
                >
                  {ek.nama}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAddModal(true)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-dashed border-primary-300 text-primary-700 hover:bg-primary-50"
            >
              <Plus className="w-3.5 h-3.5" /> Ekskul Baru
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70">
              {['STS', 'SAS'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActiveSubPeriode(p)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    activeSubPeriode === p
                      ? 'bg-white text-primary-700 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            {data.ekskulList.length > 1 && (
              <button
                type="button"
                onClick={() => deleteEkskulItem(currentEk.id)}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Penentuan Nama Guru Pembina Ekskul oleh Superadmin */}
      <Card>
        <CardHeader>
          <CardTitle
            icon={Users}
            subtitle="Superadmin menentukan nama-nama guru yang terlibat dalam ekstrakurikuler ini"
          >
            Guru Pembina Ekstrakurikuler: {currentEk.nama}
          </CardTitle>
          <Badge variant="emerald">{(currentEk.pembinaNames || []).length} Guru Terlibat</Badge>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {teacherOptions.map((t) => {
              const selected = (currentEk.pembinaNames || []).includes(t.nama);
              return (
                <label
                  key={t.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                    selected
                      ? 'bg-primary-50 border-primary-300 text-primary-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => togglePembina(t.nama)}
                    className="rounded text-primary-600"
                  />
                  <span>{t.nama}</span>
                  <span className="text-[10px] opacity-70">({t.jabatan})</span>
                </label>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Penilaian Siswa Ekstrakurikuler */}
      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center">
          <CardTitle
            icon={Trophy}
            subtitle={`Tentukan siswa yang terlibat & nilai ekstrakurikuler (${activeSubPeriode})`}
          >
            Nilai Siswa — {currentEk.nama}
          </CardTitle>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={classFilter}
              onChange={(e) => {
                const v = e.target.value;
                setClassFilter(v);
                if (v !== 'ALL') setActiveClassId(v);
              }}
              className="px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">Semua Kelas ({data.students.length} siswa)</option>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={onlyActive}
                onChange={(e) => setOnlyActive(e.target.checked)}
                className="rounded text-primary-600"
              />
              Hanya Peserta Aktif
            </label>
            <Button
              size="xs"
              variant="outline"
              icon={Download}
              onClick={() => {
                exportEkskulTemplateXlsx({
                  classId: classFilter === 'ALL' ? 'Semua_Kelas' : classFilter,
                  students: filteredStudents,
                  ekskul: currentEk,
                  ekskulDataMap: currentPeriodStore.ekskulData,
                  subPeriode: activeSubPeriode,
                });
                addToast(`Template Ekskul ${currentEk.nama} diunduh.`, 'success');
              }}
            >
              Template Excel
            </Button>
            <Button size="xs" variant="soft" icon={Upload} onClick={() => importRef.current?.click()}>
              Import Nilai
            </Button>
            <input
              ref={importRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const { updates, matchedCount } = await importEkskulXlsx(file, {
                    students: data.students,
                  });
                  if (matchedCount === 0) addToast('Tidak ada siswa yang cocok.', 'error');
                  else bulkImportEkskul(activeSubPeriode, currentEk.id, updates);
                } catch (err) {
                  addToast(err.message, 'error');
                }
                e.target.value = '';
              }}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Cari nama siswa..."
            className="sm:w-72"
          />

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3 text-center">Kelas</th>
                  <th className="py-3 px-4 min-w-[190px] sticky left-0 bg-slate-50 z-10">
                    Nama Siswa
                  </th>
                  <th className="py-3 px-3 text-center">Terlibat</th>
                  <th className="py-3 px-2 text-center">S</th>
                  <th className="py-3 px-2 text-center">I</th>
                  <th className="py-3 px-2 text-center">A</th>
                  <th className="py-3 px-3 text-center">Hadir %</th>
                  {NILAI_KEYS.map((nk) => (
                    <th key={nk.key} className="py-3 px-2 text-center whitespace-nowrap">
                      {nk.label}
                    </th>
                  ))}
                  <th className="py-3 px-3 text-center">Rata-rata</th>
                  <th className="py-3 px-3 text-center">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredStudents.map((st) => {
                  const raw = currentPeriodStore.ekskulData?.[st.id]?.[activeSubPeriode]?.[
                    currentEk.id
                  ] || {
                    aktif: false,
                    s: 0,
                    i: 0,
                    a: 0,
                    totalPertemuan: 12,
                    nilai: {},
                  };
                  const calc = calcEkskulEntry(raw);

                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-500 whitespace-nowrap">
                        {st.classId.replace('Kelas ', '')}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-800 sticky left-0 bg-white">
                        {st.nama}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            updateEkskul(st.id, activeSubPeriode, currentEk.id, {
                              aktif: !raw.aktif,
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                            raw.aktif
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {raw.aktif ? 'Iya' : 'Tidak'}
                        </button>
                      </td>
                      {['s', 'i', 'a'].map((field) => (
                        <td key={field} className="py-2 px-1.5 text-center">
                          <input
                            type="number"
                            min={0}
                            disabled={!raw.aktif}
                            value={raw[field] || 0}
                            onChange={(e) =>
                              updateEkskul(st.id, activeSubPeriode, currentEk.id, {
                                [field]: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                              })
                            }
                            className="w-11 py-1 text-center rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40"
                          />
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                        {calc.kehadiranPersen === '-' ? '-' : `${calc.kehadiranPersen}%`}
                      </td>
                      {NILAI_KEYS.map((nk) => (
                        <td key={nk.key} className="py-2 px-1.5 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={!raw.aktif}
                            value={raw.nilai?.[nk.key] ?? ''}
                            placeholder="-"
                            onChange={(e) => {
                              const v = e.target.value === '' ? null : Number(e.target.value);
                              updateEkskul(st.id, activeSubPeriode, currentEk.id, {
                                nilai: { [nk.key]: v },
                              });
                            }}
                            className="w-14 py-1 text-center rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40"
                          />
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                        {formatScore(calc.rataRataNilai, 1)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <PredikatBadge huruf={calc.nilaiRapor} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
        </>
      )}

      <Modal
        open={addModal}
        onClose={() => setAddModal(false)}
        title="Tambah Ekstrakurikuler Baru"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModal(false)}>
              Batal
            </Button>
            <Button type="submit" form="add-ekskul-form">
              Simpan
            </Button>
          </>
        }
      >
        <form id="add-ekskul-form" onSubmit={handleAdd} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nama Ekstrakurikuler *
            </label>
            <input
              type="text"
              required
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              placeholder="Contoh: Pramuka / Panahan"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nama Guru Pembina (pisahkan dengan koma)
            </label>
            <input
              type="text"
              value={pembinaInput}
              onChange={(e) => setPembinaInput(e.target.value)}
              placeholder="Contoh: Rizky Pratama, S.Or., Ahmad Fauzi, S.Pd."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
