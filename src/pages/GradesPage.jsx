import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpenCheck,
  Sliders,
  Plus,
  Layers,
  Table as TableIcon,
  Trash2,
  Lock,
  Calculator,
  ClipboardCheck,
  FlaskConical,
  Download,
  Upload,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import { PredikatBadge, Badge } from '../components/ui/Badge';
import { PageTransition } from '../components/ui/PageTransition';
import { MapelRekapPanel } from '../components/rapor/MapelRekapPanel';
import { MapelUjianPanel } from '../components/rapor/MapelUjianPanel';
import { AssessmentTpSyncCard } from '../components/rapor/AssessmentTpSyncCard';
import { exportMapelTemplateXlsx, importMapelGradesXlsx } from '../utils/mapelExcelHelper';
import { formatScore } from '../utils/raporCalculations';

function ScoreCellInput({ value, onChange, placeholder = '-', highlightLow = false }) {
  return (
    <input
      type="number"
      min={0}
      max={100}
      step="any"
      value={value === null || value === undefined ? '' : value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-14 sm:w-16 px-1.5 py-1.5 text-center text-xs font-bold rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 ${
        highlightLow
          ? 'bg-amber-50 border-amber-200 text-amber-800'
          : 'bg-white border-slate-200 text-navy-800'
      }`}
    />
  );
}

export function GradesPage() {
  const {
    data,
    activeClassId,
    activeUser,
    leger,
    currentPeriodStore,
    updateClassSubjectConfig,
    addSubjectToClass,
    removeSubjectFromClass,
    setBabCount,
    setTpCountInBab,
    updateBabName,
    updateBabCapaian,
    updateTpDeskripsi,
    updateGradeValue,
    bulkImportMapelGrades,
    isBobotLockedForActiveUser,
    navigateRoute,
    addToast,
  } = useRapor();

  const subjects = leger.subjects;
  const [selectedSubject, setSelectedSubject] = useState(subjects[0]?.kode || 'PAI');
  const [workflowStep, setWorkflowStep] = useState('nilai'); // 'bobot' | 'bab_tp' | 'nilai' | 'ujian' | 'rekap'
  const [selectedBabId, setSelectedBabId] = useState('bab1');
  const [query, setQuery] = useState('');
  const [addMapelModal, setAddMapelModal] = useState(false);
  const [newMapel, setNewMapel] = useState({ kode: '', nama: '', kkm: 65 });
  const excelImportRef = useRef(null);

  useEffect(() => {
    if (!subjects.some((s) => s.kode === selectedSubject) && subjects[0]) {
      setSelectedSubject(subjects[0].kode);
    }
  }, [subjects, selectedSubject]);

  const subjectObj = subjects.find((s) => s.kode === selectedSubject) || subjects[0];
  useEffect(() => {
    if (subjectObj?.babs?.length && !subjectObj.babs.some((b) => b.id === selectedBabId)) {
      setSelectedBabId(subjectObj.babs[0].id);
    }
  }, [subjectObj, selectedBabId]);

  if (!subjectObj) return null;

  const isManagedByGuruMapel = subjectObj.ownerType === 'guru_mapel';
  const canEditBobot =
    !isBobotLockedForActiveUser &&
    (activeUser?.role === 'superadmin' || !isManagedByGuruMapel);
  const deskripsiMode = data.school?.deskripsiMode || 'tp';
  const includeFormatif = subjectObj.includeFormatif !== false;
  const bobotTp = subjectObj.bobotTp || { formatif: 50, sumatif: 50 };

  const activeBab =
    subjectObj.babs?.find((b) => b.id === selectedBabId) || subjectObj.babs?.[0];

  const filteredRows = leger.rows.filter(({ student }) => {
    const q = query.trim().toLowerCase();
    return !q || student.nama.toLowerCase().includes(q) || (student.nis || '').includes(q);
  });

  const handleSaveNewMapel = (e) => {
    e.preventDefault();
    if (!newMapel.kode.trim()) return;
    addSubjectToClass(activeClassId, newMapel);
    setSelectedSubject(newMapel.kode.trim());
    setNewMapel({ kode: '', nama: '', kkm: 65 });
    setAddMapelModal(false);
  };

  const handleDownloadTemplate = () => {
    exportMapelTemplateXlsx({
      classId: activeClassId,
      subjectConfig: subjectObj,
      students: leger.rows.map((r) => r.student),
      gradesMap: currentPeriodStore.grades,
    });
    addToast(`Template Excel ${subjectObj.kode} (${activeClassId}) berhasil diunduh.`, 'success');
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { updates, matchedCount } = await importMapelGradesXlsx(file, {
        students: leger.rows.map((r) => r.student),
        subjectConfig: subjectObj,
      });
      if (matchedCount === 0) {
        addToast('Tidak ada siswa yang cocok dengan template kelas ini.', 'error');
      } else {
        bulkImportMapelGrades(subjectObj.kode, updates);
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleTpBobotChange = (field, rawVal) => {
    const clamped = Math.min(100, Math.max(0, Number(rawVal) || 0));
    const other = 100 - clamped;
    updateClassSubjectConfig(activeClassId, subjectObj.kode, {
      bobotTp:
        field === 'formatif'
          ? { formatif: clamped, sumatif: other }
          : { formatif: other, sumatif: clamped },
    });
  };

  const totalRaporWeight =
    (subjectObj.bobot?.formatif || 0) + (subjectObj.bobot?.sts || 0) + (subjectObj.bobot?.sas || 0);

  return (
    <PageTransition className="space-y-5">
      {/* Subject Selector */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {subjects.map((subj) => {
              const active = subj.kode === subjectObj.kode;
              return (
                <button
                  key={subj.kode}
                  type="button"
                  onClick={() => setSelectedSubject(subj.kode)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                    active
                      ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200/70 hover:bg-slate-100'
                  }`}
                >
                  {subj.kode}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAddMapelModal(true)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-dashed border-primary-300 text-primary-700 hover:bg-primary-50 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Mapel
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={deskripsiMode === 'bab' ? 'amber' : 'sky'}>
              Narasi Rapor: {deskripsiMode === 'bab' ? 'Capaian BAB' : 'Capaian TP'}
            </Badge>
            <Badge variant={isManagedByGuruMapel ? 'violet' : 'emerald'}>
              {isManagedByGuruMapel ? 'Pengampu: Guru Mapel' : 'Pengampu: Wali Kelas'}
            </Badge>
          </div>
        </div>
      </Card>

      {/* Main Card with Ordered 5-Step Per-Mapel Workflow */}
      <Card>
        <CardHeader className="flex-col !items-stretch gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle
              icon={BookOpenCheck}
              subtitle={`${activeClassId} • KKM ${subjectObj.kkm} • Bobot Rapor: Rata TP ${subjectObj.bobot.formatif}% / STS ${subjectObj.bobot.sts}% / SAS ${subjectObj.bobot.sas}%`}
            >
              {subjectObj.nama}
            </CardTitle>
          </div>

          <div className="inline-flex flex-wrap bg-[#EFF5FB] p-1 rounded-xl border border-[#D7E4F0] gap-1 w-fit">
            {[
              { id: 'bobot', label: 'A. Bobot Nilai', icon: Sliders },
              { id: 'bab_tp', label: 'B. BAB & TP', icon: Layers },
              { id: 'nilai', label: 'C. Nilai TP (Fmt & Sum)', icon: TableIcon },
              { id: 'ujian', label: 'D. UTS/STS & UAS/SAS', icon: ClipboardCheck },
              { id: 'rekap', label: 'E. Rekap & Pengalian', icon: Calculator },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setWorkflowStep(step.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    workflowStep === step.id
                      ? 'bg-forest-800 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {step.label}
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* STEP A: Bobot Penilaian (Rapor & Formatif/Sumatif per TP) */}
          {workflowStep === 'bobot' && (
            <div className="space-y-5">
              {isBobotLockedForActiveUser && (
                <div className="p-3.5 rounded-2xl bg-[#FDF0ED] border border-[#F4CFC7] text-xs text-[#A8382B] flex items-center gap-2 font-semibold">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    Pengaturan Bobot Penilaian dikunci secara massal oleh Superadmin. Hubungi Superadmin jika memerlukan akses perubahan.
                  </span>
                </div>
              )}
              {isManagedByGuruMapel && (
                <div className="p-3.5 rounded-2xl bg-pastel-sky border border-[#D9E8F0] text-xs text-cobalt-800 flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    Mapel <b>{subjectObj.nama}</b> diampu oleh Guru Mapel sehingga bobot penilaian diatur 1 kali secara global oleh Guru Mapel (dapat disesuaikan Superadmin).
                  </span>
                </div>
              )}

              {/* 1. Bobot Nilai Akhir Rapor */}
              <div className="p-4 rounded-2xl border border-[#E5E8E3] bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-navy-800">
                      1. Bobot Nilai Akhir Rapor (Rata-Rata TP + STS + SAS)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Tentukan persentase pengalian masing-masing komponen hingga total 100%.
                    </p>
                  </div>
                  <Badge variant={totalRaporWeight === 100 ? 'emerald' : 'amber'}>
                    Total: {totalRaporWeight}%
                  </Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">KKM</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={!canEditBobot}
                      value={subjectObj.kkm}
                      onChange={(e) =>
                        updateClassSubjectConfig(activeClassId, subjectObj.kode, {
                          kkm: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Rata-Rata TP (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={!canEditBobot}
                      value={subjectObj.bobot.formatif}
                      onChange={(e) =>
                        updateClassSubjectConfig(activeClassId, subjectObj.kode, {
                          bobot: {
                            ...subjectObj.bobot,
                            formatif: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nilai UTS / STS (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={!canEditBobot}
                      value={subjectObj.bobot.sts}
                      onChange={(e) =>
                        updateClassSubjectConfig(activeClassId, subjectObj.kode, {
                          bobot: {
                            ...subjectObj.bobot,
                            sts: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nilai UAS / SAS (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={!canEditBobot}
                      value={subjectObj.bobot.sas}
                      onChange={(e) =>
                        updateClassSubjectConfig(activeClassId, subjectObj.kode, {
                          bobot: {
                            ...subjectObj.bobot,
                            sas: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Komponen Nilai per TP: Formatif + Sumatif TP */}
              <div className="p-4 rounded-2xl border border-[#DCEADF] bg-pastel-mint space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-extrabold text-navy-800">
                      2. Komponen Nilai per TP (Formatif TP & Sumatif TP)
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Tidak ada Sumatif Lingkup Materi (UH) terpisah; nilai harian/formatif melekat pada masing-masing TP.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white border border-[#DCEADF] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      disabled={!canEditBobot}
                      checked={includeFormatif}
                      onChange={(e) =>
                        updateClassSubjectConfig(activeClassId, subjectObj.kode, {
                          includeFormatif: e.target.checked,
                        })
                      }
                      className="w-4 h-4 rounded text-primary-600"
                    />
                    <span className="text-xs font-extrabold text-navy-800">
                      Libatkan Nilai Formatif dalam TP
                    </span>
                  </label>
                </div>

                {includeFormatif ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                    <div className="p-3 rounded-xl bg-white border border-[#DCEADF]">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Bobot Formatif TP % (0–100%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={!canEditBobot}
                        value={bobotTp.formatif}
                        onChange={(e) => handleTpBobotChange('formatif', e.target.value)}
                        className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl disabled:bg-slate-100"
                      />
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#DCEADF]">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Bobot Sumatif TP % (0–100%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={!canEditBobot}
                        value={bobotTp.sumatif}
                        onChange={(e) => handleTpBobotChange('sumatif', e.target.value)}
                        className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl disabled:bg-slate-100"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white border border-[#EAE1CF] text-xs font-semibold text-[#8C6A2E]">
                    Mode Sumatif Murni aktif: Nilai setiap TP dihitung <b>100% dari Sumatif TP</b> (tanpa melibatkan Formatif).
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <Button size="xs" variant="soft" onClick={() => setWorkflowStep('bab_tp')}>
                  Lanjut ke BAB & TP →
                </Button>
                {subjects.length > 1 && !isManagedByGuruMapel && (
                  <Button
                    size="xs"
                    variant="danger"
                    icon={Trash2}
                    onClick={() => removeSubjectFromClass(activeClassId, subjectObj.kode)}
                  >
                    Hapus Mapel dari Kelas Ini
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* STEP B: Jumlah BAB, Capaian BAB & Tujuan Pembelajaran */}
          {workflowStep === 'bab_tp' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                <div className="flex items-center gap-3">
                  <label className="text-xs font-bold text-slate-700">
                    Jumlah BAB untuk {subjectObj.kode}:
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={(subjectObj.babs || []).length}
                    onChange={(e) => setBabCount(activeClassId, subjectObj.kode, e.target.value)}
                    className="w-20 px-3 py-1.5 text-sm font-bold bg-white border border-slate-200 rounded-xl text-center"
                  />
                </div>
                <Button size="xs" variant="soft" onClick={() => setWorkflowStep('nilai')}>
                  Lanjut ke Input Nilai TP →
                </Button>
              </div>

              <AssessmentTpSyncCard classId={activeClassId} subjectObj={subjectObj} />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(subjectObj.babs || []).map((bab) => (
                  <div key={bab.id} className="p-4 rounded-2xl border border-slate-200 space-y-3 bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={bab.nama}
                        onChange={(e) =>
                          updateBabName(activeClassId, subjectObj.kode, bab.id, e.target.value)
                        }
                        className="font-extrabold text-sm text-navy-800 border-b border-transparent focus:border-primary-500 focus:outline-none bg-transparent"
                      />
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-slate-500">Jml TP:</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={(bab.tps || []).length}
                          onChange={(e) =>
                            setTpCountInBab(activeClassId, subjectObj.kode, bab.id, e.target.value)
                          }
                          className="w-14 px-2 py-1 text-center font-bold border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Capaian BAB {deskripsiMode === 'bab' && <span className="text-primary-600">(Aktif di Rapor)</span>}
                      </label>
                      <textarea
                        rows={2}
                        value={bab.capaianBab || ''}
                        onChange={(e) =>
                          updateBabCapaian(activeClassId, subjectObj.kode, bab.id, e.target.value)
                        }
                        placeholder={`Tulis deskripsi capaian keseluruhan untuk ${bab.nama}...`}
                        className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-[#F8FBFE]"
                      />
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] font-bold text-slate-500">
                        Tujuan Pembelajaran (TP) dalam {bab.nama}:
                      </p>
                      {(bab.tps || []).map((tp) => (
                        <div key={tp.id} className="flex items-start gap-2">
                          <span className="px-2 py-1.5 rounded-lg bg-pastel-mint text-primary-700 text-[11px] font-bold shrink-0">
                            {tp.kode}
                          </span>
                          <input
                            type="text"
                            value={tp.deskripsi}
                            onChange={(e) =>
                              updateTpDeskripsi(
                                activeClassId,
                                subjectObj.kode,
                                bab.id,
                                tp.id,
                                e.target.value
                              )
                            }
                            placeholder={`Deskripsi capaian ${tp.kode}...`}
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP C: Input Nilai TP (Formatif + Sumatif TP per BAB) */}
          {workflowStep === 'nilai' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <SearchInput
                  value={query}
                  onChange={setQuery}
                  placeholder="Filter nama siswa..."
                  className="sm:w-64"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="xs" variant="outline" icon={Download} onClick={handleDownloadTemplate}>
                    Template Excel
                  </Button>
                  <Button size="xs" variant="soft" icon={Upload} onClick={() => excelImportRef.current?.click()}>
                    Import Nilai
                  </Button>
                  <input
                    ref={excelImportRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleImportExcel}
                    className="hidden"
                  />
                  <Button size="xs" variant="primary" onClick={() => setWorkflowStep('ujian')}>
                    Input UTS/STS & UAS/SAS →
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(subjectObj.babs || []).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBabId(b.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        activeBab?.id === b.id
                          ? 'bg-pastel-mint text-forest-800 border-primary-400'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {b.nama}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  Bobot TP:{' '}
                  <b className="text-primary-700">
                    {includeFormatif
                      ? `Formatif ${bobotTp.formatif}% + Sumatif ${bobotTp.sumatif}%`
                      : 'Sumatif TP 100%'}
                  </b>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-pastel-sky border border-[#D9E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-cobalt-800 font-semibold">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  Kolom <b>Sumatif TP</b> terkunci di tampilan Rapor — pengisiannya dilakukan melalui Dapur Soal (<code>/anabut</code>).
                </span>
                <Button size="xs" variant="outline" icon={FlaskConical} onClick={() => navigateRoute('/anabut')}>
                  Isi Sumatif TP di /anabut
                </Button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#E2ECF5]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#EFF5FB] border-b border-[#D7E4F0] text-[10px] font-extrabold uppercase tracking-wider text-navy-800">
                      <th rowSpan={2} className="py-2.5 px-3 text-center w-12">
                        No
                      </th>
                      <th
                        rowSpan={2}
                        className="py-2.5 px-4 min-w-[190px] sticky left-0 bg-[#EFF5FB] z-10 border-r border-[#D7E4F0]"
                      >
                        Nama Peserta Didik
                      </th>
                      {(activeBab?.tps || []).map((tp) => (
                        <th
                          key={tp.id}
                          colSpan={includeFormatif ? 3 : 1}
                          title={tp.deskripsi}
                          className="py-2 px-2 text-center border-r border-[#D7E4F0] bg-white"
                        >
                          {tp.kode}
                        </th>
                      ))}
                      <th rowSpan={2} className="py-2.5 px-3 text-center bg-pastel-mint text-forest-800">
                        NA {activeBab?.nama}
                      </th>
                      <th rowSpan={2} className="py-2.5 px-3 text-center bg-pastel-sky text-cobalt-800">
                        Rata-Rata TP
                      </th>
                    </tr>
                    <tr className="bg-[#F8FBFE] border-b border-[#E2ECF5] text-[10px] font-bold text-slate-600">
                      {(activeBab?.tps || []).map((tp) => (
                        <React.Fragment key={`${tp.id}-sub`}>
                          {includeFormatif && (
                            <th className="py-1.5 px-1.5 text-center bg-[#F4F9FC] text-cobalt-700">
                              Fmt ({bobotTp.formatif}%)
                            </th>
                          )}
                          <th className="py-1.5 px-1.5 text-center bg-[#F5FAF6] text-primary-700 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5 text-slate-400" />
                              Sum ({includeFormatif ? `${bobotTp.sumatif}%` : '100%'})
                            </span>
                          </th>
                          {includeFormatif && (
                            <th className="py-1.5 px-1.5 text-center border-r border-[#D7E4F0] text-navy-800">
                              Nilai TP
                            </th>
                          )}
                        </React.Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF3F9] text-xs sm:text-sm">
                    {filteredRows.map(({ student, subjectResults }) => {
                      const raw =
                        currentPeriodStore.grades?.[student.id]?.[subjectObj.kode] || {};
                      const res = subjectResults[subjectObj.kode] || {};
                      const babRes = res.babResults?.[activeBab?.id] || {};
                      return (
                        <tr key={student.id} className="hover:bg-[#F8FBFE]">
                          <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                            {student.no}
                          </td>
                          <td className="py-2.5 px-4 font-bold text-navy-800 sticky left-0 bg-white border-r border-[#EDF3F9]">
                            {student.nama}
                          </td>
                          {(activeBab?.tps || []).map((tp) => {
                            const tpRes = res.tpResults?.[tp.id] || {};
                            const fmtVal =
                              raw.tpFormatifScores?.[tp.id] ??
                              (raw.tpSumatifScores?.[tp.id] === undefined ? raw.tpScores?.[tp.id] : undefined);
                            const sumVal =
                              raw.tpSumatifScores?.[tp.id] ??
                              (!includeFormatif ? raw.tpScores?.[tp.id] : undefined);

                            return (
                              <React.Fragment key={`${student.id}-${tp.id}`}>
                                {includeFormatif && (
                                  <td className="py-2 px-1.5 text-center bg-[#F4F9FC]">
                                    <ScoreCellInput
                                      value={fmtVal}
                                      onChange={(val) =>
                                        updateGradeValue(
                                          student.id,
                                          subjectObj.kode,
                                          'tp_fmt',
                                          tp.id,
                                          val
                                        )
                                      }
                                    />
                                  </td>
                                )}
                                <td
                                  className="py-2 px-1.5 text-center bg-[#F5FAF6]"
                                  title="Sumatif TP terkunci di Rapor; diisi otomatis dari sinkronisasi /anabut"
                                >
                                  <span className="inline-flex items-center justify-center gap-1 w-14 sm:w-16 px-1.5 py-1.5 text-xs font-bold rounded-lg bg-[#EDF2F7] border border-[#D7E4F0] text-slate-600 cursor-not-allowed select-none">
                                    <Lock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                    {sumVal !== null && sumVal !== undefined ? formatScore(sumVal, 1) : '-'}
                                  </span>
                                </td>
                                {includeFormatif && (
                                  <td className="py-2 px-2 text-center font-extrabold text-navy-800 border-r border-[#EDF3F9]">
                                    {formatScore(tpRes.nilai, 1)}
                                  </td>
                                )}
                              </React.Fragment>
                            );
                          })}
                          <td className="py-2.5 px-3 text-center font-extrabold text-primary-700 bg-pastel-mint">
                            {formatScore(babRes.na, 2)}
                          </td>
                          <td className="py-2.5 px-3 text-center font-extrabold text-cobalt-700 bg-pastel-sky">
                            {formatScore(res.rataRataTP, 2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP D: Input & Rekap UTS/STS & UAS/SAS */}
          {workflowStep === 'ujian' && (
            <MapelUjianPanel
              classId={activeClassId}
              subjectObj={subjectObj}
              legerRows={filteredRows}
              onDownloadTemplate={handleDownloadTemplate}
              onImportUpdates={handleImportExcel}
              onGoRekap={() => setWorkflowStep('rekap')}
            />
          )}

          {/* STEP E: Rekap Keseluruhan per Mapel */}
          {workflowStep === 'rekap' && (
            <MapelRekapPanel
              classId={activeClassId}
              subjectObj={subjectObj}
              legerRows={filteredRows}
            />
          )}
        </CardContent>
      </Card>

      {/* Add Mapel Modal */}
      <Modal
        open={addMapelModal}
        onClose={() => setAddMapelModal(false)}
        title={`Tambah Mata Pelajaran di ${activeClassId}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddMapelModal(false)}>
              Batal
            </Button>
            <Button type="submit" form="add-mapel-form">
              Tambah Mapel
            </Button>
          </>
        }
      >
        <form id="add-mapel-form" onSubmit={handleSaveNewMapel} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Kode / Singkatan Mapel *
            </label>
            <input
              type="text"
              required
              value={newMapel.kode}
              onChange={(e) => setNewMapel((m) => ({ ...m, kode: e.target.value }))}
              placeholder="Contoh: IPAS atau Tahfidz"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Nama Lengkap di Rapor *
            </label>
            <input
              type="text"
              required
              value={newMapel.nama}
              onChange={(e) => setNewMapel((m) => ({ ...m, nama: e.target.value }))}
              placeholder="Contoh: Ilmu Pengetahuan Alam dan Sosial"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">KKM</label>
            <input
              type="number"
              value={newMapel.kkm}
              onChange={(e) => setNewMapel((m) => ({ ...m, kkm: Number(e.target.value) || 65 }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
