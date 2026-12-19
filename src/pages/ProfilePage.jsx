import React, { useState, useRef } from 'react';
import { Sparkles, BookOpen, Check, Plus, Trash2, Download, Upload } from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import { PageTransition } from '../components/ui/PageTransition';
import { exportProfilTemplateXlsx, importProfilXlsx } from '../utils/raporTemplatesHelper';

const LEVEL_OPTIONS = [
  { val: 4, short: 'SB', label: 'Sangat Baik', activeClass: 'bg-primary-600 text-white border-primary-600' },
  { val: 3, short: 'B', label: 'Baik', activeClass: 'bg-cobalt-600 text-white border-cobalt-600' },
  { val: 2, short: 'C', label: 'Cukup', activeClass: 'bg-amber-500 text-white border-amber-500' },
  { val: 1, short: 'K', label: 'Kurang', activeClass: 'bg-rose-600 text-white border-rose-600' },
];

export function ProfilePage() {
  const {
    data,
    activeClassId,
    currentPeriodStore,
    leger,
    updateProfilNilai,
    bulkImportProfil,
    updateProfilRubrik,
    addProfilDimensi,
    deleteProfilDimensi,
    addToast,
  } = useRapor();

  const [query, setQuery] = useState('');
  const [rubrikOpen, setRubrikOpen] = useState(false);
  const [newDim, setNewDim] = useState({ dimensi: '', aspek: '' });
  const importRef = useRef(null);

  const filteredRows = leger.rows.filter(({ student }) => {
    const q = query.trim().toLowerCase();
    return !q || student.nama.toLowerCase().includes(q);
  });

  const handleAddDim = (e) => {
    e.preventDefault();
    if (!newDim.dimensi.trim()) return;
    addProfilDimensi(newDim);
    setNewDim({ dimensi: '', aspek: '' });
  };

  return (
    <PageTransition className="space-y-5">
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle
            icon={Sparkles}
            subtitle={`Customisasi dimensi, aspek, rubrik, dan penilaian siswa — ${activeClassId}`}
          >
            Penilaian Profil Lulusan ({activeClassId})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={Download}
              onClick={() => {
                exportProfilTemplateXlsx({
                  classId: activeClassId,
                  students: leger.rows.map((r) => r.student),
                  profilRubrik: data.profilRubrik,
                  profilNilaiMap: currentPeriodStore.profilNilai,
                });
                addToast(`Template Profil Lulusan ${activeClassId} diunduh.`, 'success');
              }}
            >
              Template Excel
            </Button>
            <Button size="sm" variant="soft" icon={Upload} onClick={() => importRef.current?.click()}>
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
                  const { updates, matchedCount } = await importProfilXlsx(file, {
                    students: leger.rows.map((r) => r.student),
                    profilRubrik: data.profilRubrik,
                  });
                  if (matchedCount === 0) addToast('Tidak ada siswa yang cocok.', 'error');
                  else bulkImportProfil(updates);
                } catch (err) {
                  addToast(err.message, 'error');
                }
                e.target.value = '';
              }}
            />
            <Button variant="primary" size="sm" icon={BookOpen} onClick={() => setRubrikOpen(true)}>
              Customisasi Dimensi & Rubrik
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Cari nama siswa..."
              className="sm:w-72"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              {LEVEL_OPTIONS.map((lvl) => (
                <span
                  key={lvl.val}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F5F9FC] border border-[#E2ECF5] font-semibold"
                >
                  <span className="font-extrabold text-navy-800">{lvl.short}</span> = {lvl.label}
                </span>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2ECF5]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F9FC] border-b border-[#E2ECF5] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3 text-center w-10">No</th>
                  <th className="py-3 px-4 min-w-[190px] sticky left-0 bg-[#F5F9FC] z-10">
                    Nama Siswa
                  </th>
                  {data.profilRubrik.map((dim) => (
                    <th key={dim.id} className="py-3 px-3 text-center min-w-[165px]">
                      <div>{dim.dimensi}</div>
                      <div className="text-[10px] font-normal normal-case text-slate-400 truncate max-w-[160px] mx-auto">
                        {dim.aspek}
                      </div>
                    </th>
                  ))}
                  <th className="py-3 px-4 min-w-[320px]">Narasi Otomatis di Rapor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF3F9] text-xs">
                {filteredRows.map(({ student, profilNarasi }) => {
                  const stProfil = currentPeriodStore.profilNilai?.[student.id] || {};
                  return (
                    <tr key={student.id} className="hover:bg-[#F8FBFE] align-top">
                      <td className="py-3 px-3 text-center font-semibold text-slate-500">
                        {student.no}
                      </td>
                      <td className="py-3 px-4 font-bold text-navy-800 sticky left-0 bg-white">
                        {student.nama}
                      </td>
                      {data.profilRubrik.map((dim) => {
                        const val = Number(stProfil[dim.id] || 0);
                        return (
                          <td key={dim.id} className="py-2.5 px-3 text-center">
                            <div className="inline-flex items-center gap-1">
                              {LEVEL_OPTIONS.map((opt) => {
                                const isActive = val === opt.val;
                                return (
                                  <button
                                    key={opt.val}
                                    type="button"
                                    title={opt.label}
                                    onClick={() => updateProfilNilai(student.id, dim.id, opt.val)}
                                    className={`w-8 h-8 rounded-lg text-xs font-extrabold border transition-all ${
                                      isActive
                                        ? opt.activeClass
                                        : 'bg-white text-slate-500 border-slate-200 hover:bg-[#F5F9FC]'
                                    }`}
                                  >
                                    {opt.short}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        );
                      })}
                      <td className="py-3 px-4 text-xs text-slate-600 leading-relaxed">
                        {profilNarasi}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Customisasi Dimensi + Aspek + Rubrik Modal */}
      <Modal
        open={rubrikOpen}
        onClose={() => setRubrikOpen(false)}
        title="Customisasi Dimensi & Rubrik Profil Lulusan"
        subtitle="Tambah/hapus dimensi, ubah nama dimensi, aspek penilaian, serta deskripsi 4 level rubrik."
        maxWidth="max-w-4xl"
        footer={
          <Button icon={Check} onClick={() => setRubrikOpen(false)}>
            Selesai & Terapkan
          </Button>
        }
      >
        <div className="space-y-5">
          {/* Form Tambah Dimensi Baru */}
          <form
            onSubmit={handleAddDim}
            className="p-4 rounded-2xl border border-dashed border-primary-300 bg-primary-50/40 space-y-3"
          >
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-primary-800 flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Tambah Dimensi Profil Baru
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newDim.dimensi}
                onChange={(e) => setNewDim((d) => ({ ...d, dimensi: e.target.value }))}
                placeholder="Nama Dimensi (mis. Gotong Royong / Bernalar Kritis)"
                className="px-3.5 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={newDim.aspek}
                onChange={(e) => setNewDim((d) => ({ ...d, aspek: e.target.value }))}
                placeholder="Aspek yang diamati..."
                className="px-3.5 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <Button type="submit" size="xs" icon={Plus}>
              Tambahkan Dimensi
            </Button>
          </form>

          {/* Daftar Dimensi Existing (Editable Dimensi, Aspek, & Rubrik) */}
          {data.profilRubrik.map((dim, idx) => (
            <div
              key={dim.id}
              className="p-4 rounded-2xl border border-[#E2ECF5] bg-[#F8FBFE] space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      Nama Dimensi #{idx + 1}
                    </label>
                    <input
                      type="text"
                      value={dim.dimensi}
                      onChange={(e) =>
                        updateProfilRubrik(dim.id, { dimensi: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm font-bold text-navy-800 bg-white border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      Aspek Penilaian
                    </label>
                    <input
                      type="text"
                      value={dim.aspek}
                      onChange={(e) =>
                        updateProfilRubrik(dim.id, { aspek: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>
                {data.profilRubrik.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteProfilDimensi(dim.id)}
                    className="mt-5 p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Hapus dimensi ini"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {['4', '3', '2', '1'].map((lvl) => (
                  <div key={lvl} className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">
                      {dim.rubrik[lvl]?.label}
                    </label>
                    <textarea
                      rows={2}
                      value={dim.rubrik[lvl]?.deskripsi || ''}
                      onChange={(e) =>
                        updateProfilRubrik(dim.id, {
                          rubrik: {
                            ...dim.rubrik,
                            [lvl]: { ...dim.rubrik[lvl], deskripsi: e.target.value },
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </PageTransition>
  );
}
